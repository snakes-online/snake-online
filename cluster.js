'use strict';
/*
 * 多实例模式（Hostless / 任意容器平台都可以）：
 *   - Redis 里选一个 Leader，只有 Leader 跑有状态的服务（账号、房间、WebSocket）；
 *   - 其它实例是 Follower：静态文件自己发，/api、/u、WebSocket 全部通过 Redis 转给 Leader；
 *   - Leader 定期把 data/*.json 快照到 Redis，切换时新 Leader 先恢复再开门；
 *   - 这样多实例不会出现玩家进不同房间、JSON 各写各的、数据不同步。
 *
 * 不设 REDIS_URL 时完全不启用，行为和单机版一样。
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const os = require('os');
const Redis = require('ioredis');

const CHANNEL = 'snake:ha:channel';
const LOCK_KEY = 'snake:ha:leader';
const FILES_KEY = 'snake:ha:files';
const TOKENS_KEY = 'snake:ha:tokens';
const GUESTS_KEY = 'snake:ha:guests';
const LOCK_TTL = 4000;
const SNAP_GAP = 800;

function createCluster(opts){
  const redisUrl = String(opts.redisUrl || '').trim();
  if (!redisUrl) return null;

  const dataDir = opts.dataDir;
  const port = opts.port;
  const nodeId = String(opts.nodeId || process.env.HOSTLESS_INSTANCE_ID || process.env.HOSTNAME || os.hostname()) + '-' + crypto.randomBytes(3).toString('hex');
  const log = (...a) => console.log('[ha]', ...a);
  const tlsOpt = redisUrl.startsWith('rediss:') ? { tls: { servername: new URL(redisUrl).hostname } } : {};
  const redisOpts = Object.assign({ maxRetriesPerRequest: null, enableReadyCheck: false, lazyConnect: true, connectTimeout: 4000, retryStrategy: t => Math.min(t * 200, 2000) }, tlsOpt);
  const cmd = new Redis(redisUrl, redisOpts);
  const sub = new Redis(redisUrl, redisOpts);

  let leader = false;
  let started = false;
  let stopping = false;
  let promoteRunning = false;
  let snapTimer = null;
  let localSeq = 0;
  let leaderOnlineAt = 0;
  const localSockets = new Map();     // connId -> WSSocket（本机的真实连接）
  const remoteSockets = new Map();    // connId -> RemoteWS（Leader 上的代理 socket）
  const pendingHttp = new Map();      // reqId -> { resolve, timer }
  let tokenCache = new Map();         // 仅用于启动时恢复

  function publish(obj){
    try { cmd.publish(CHANNEL, JSON.stringify(obj)); } catch {}
  }

  // ---------- data 快照 ----------
  function listDataFiles(dir, base){
    base = base || '';
    const out = [];
    let names;
    try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
    for (const ent of names){
      const abs = path.join(dir, ent.name);
      const rel = base ? base + '/' + ent.name : ent.name;
      if (ent.isDirectory()){
        if (ent.name === 'forum-uploads' || ent.name.startsWith('.')) continue;
        out.push(...listDataFiles(abs, rel));
      } else if (ent.isFile()){
        if (/\.(tmp|new)$/.test(ent.name) || ent.name === '.writable') continue;
        try { if (fs.statSync(abs).size <= 4 * 1024 * 1024) out.push([rel, abs]); } catch {}
      }
    }
    return out;
  }

  async function saveSnapshot(){
    if (!leader || stopping) return;
    try {
      const files = listDataFiles(dataDir);
      const pipe = cmd.pipeline();
      pipe.del(FILES_KEY);
      for (const [rel, abs] of files){
        try { pipe.hset(FILES_KEY, rel, fs.readFileSync(abs).toString('base64')); } catch {}
      }
      pipe.set('snake:ha:snapAt', String(Date.now()));
      await pipe.exec();
    } catch (e) { log('快照写入失败：' + e.message); }
  }

  function scheduleSnapshot(){
    if (snapTimer || !leader) return;
    snapTimer = setTimeout(async () => {
      snapTimer = null;
      await saveSnapshot();
    }, SNAP_GAP);
    if (snapTimer.unref) snapTimer.unref();
  }

  async function restoreSnapshot(){
    try {
      const all = await cmd.hgetall(FILES_KEY);
      if (!all || !Object.keys(all).length) return false;
      for (const rel of Object.keys(all)){
        const safe = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
        if (!safe || safe.startsWith('..') || path.isAbsolute(safe)) continue;
        const dest = path.join(dataDir, safe);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        const tmp = dest + '.new';
        fs.writeFileSync(tmp, Buffer.from(all[rel], 'base64'));
        fs.renameSync(tmp, dest);
      }
      log('已从 Redis 恢复数据快照（' + Object.keys(all).length + ' 个文件）');
      return true;
    } catch (e) { log('恢复快照失败：' + e.message); return false; }
  }

  async function loadTokensAndGuests(){
    try {
      const h = await cmd.hgetall(TOKENS_KEY);
      const out = new Map();
      for (const t of Object.keys(h || {})){
        try { const v = JSON.parse(h[t]); out.set(t, v); } catch {}
      }
      const gs = await cmd.smembers(GUESTS_KEY);
      if (opts.onRestoreSession) opts.onRestoreSession(out, gs || []);
    } catch (e) { log('恢复登录态失败：' + e.message); }
  }

  function rememberToken(t, user, ts){
    try { cmd.hset(TOKENS_KEY, t, JSON.stringify({ u:user, ts:ts || Date.now() })); } catch {}
  }
  function forgetToken(t){
    try { cmd.hdel(TOKENS_KEY, t); } catch {}
  }
  function rememberGuest(u){
    try { cmd.sadd(GUESTS_KEY, u); } catch {}
  }
  function forgetGuest(u){
    try { cmd.srem(GUESTS_KEY, u); } catch {}
  }

  // ---------- Leader 选举 ----------
  async function promote(){
    if (promoteRunning || leader || stopping) return;
    promoteRunning = true;
    try {
      log('成为 Leader，恢复数据...');
      await restoreSnapshot();
      await loadTokensAndGuests();
      if (opts.onReload) { try { opts.onReload(); } catch (e) { log('重载数据失败：' + e.message); } }
      // 之前作为 Follower 挂在旧 Leader 上的本机连接：断开让客户端自动重连
      for (const ws of [...localSockets.values()]) { try { ws.close(); } catch {} }
      localSockets.clear();
      leader = true;
      leaderOnlineAt = Date.now();
      await saveSnapshot();
      log('Leader 就绪：' + nodeId);
    } finally { promoteRunning = false; }
  }

  function loseLeader(){
    if (!leader) return;
    leader = false;
    log('失去 Leader 身份，断开本地长连接等待重连');
    for (const r of [...remoteSockets.values()]) { try { r.close(); } catch {} }
    remoteSockets.clear();
  }

  async function electionTick(){
    if (stopping || !started) return;
    try {
      if (leader){
        const cur = await cmd.get(LOCK_KEY);
        if (cur === nodeId) { await cmd.pexpire(LOCK_KEY, LOCK_TTL); return; }
        loseLeader();
        return;
      }
      if (promoteRunning) return;
      const ok = await cmd.set(LOCK_KEY, nodeId, 'PX', LOCK_TTL, 'NX');
      if (ok === 'OK') await promote();
    } catch (e) {
      if (!/Connection is closed|ECONNREFUSED|ETIMEDOUT/.test(e.message)) log('选举出错：' + e.message);
      if (leader) loseLeader();
    }
  }

  // ---------- HTTP 代理（Follower -> Leader） ----------
  function waitForLeader(timeoutMs){
    const until = Date.now() + (timeoutMs || 6000);
    return new Promise(resolve => {
      (function loop(){
        if (leader || stopping) return resolve(leader);
        if (Date.now() >= until) return resolve(false);
        cmd.get(LOCK_KEY).then(cur => {
          if (cur) return resolve(true);
          setTimeout(loop, 150);
        }).catch(() => setTimeout(loop, 200));
      })();
    });
  }

  function localForwardToLeader(msg){
    // Leader 收到 Follower 转来的 HTTP 请求：在本机回环发一次，走正常处理流程
    const headers = Object.assign({}, msg.headers || {});
    // 保留原始 Host（Cookie 域、同源校验、子域判断都依赖它），别改成 127.0.0.1
    if (!headers.host) headers.host = '127.0.0.1:' + port;
    headers.connection = 'close';
    delete headers['content-length'];
    const bodyBuf = msg.body ? Buffer.from(msg.body, 'base64') : Buffer.alloc(0);
    headers['content-length'] = String(bodyBuf.length);
    const req = http.request({
      host: '127.0.0.1', port: port, method: msg.method || 'GET', path: msg.url || '/', headers
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        publish({ to:msg.from, type:'http_res', reqId:msg.reqId, status:res.statusCode || 500,
                  headers:res.headers || {}, body:Buffer.concat(chunks).toString('base64') });
      });
    });
    req.on('error', e => {
      publish({ to:msg.from, type:'http_res', reqId:msg.reqId, status:502,
                headers:{ 'content-type':'application/json; charset=utf-8' },
                body:Buffer.from(JSON.stringify({ ok:false, msg:'主服务暂时不可用，请稍后重试', key:'haUnavailable' })).toString('base64') });
    });
    req.setTimeout(20000, () => { try { req.destroy(new Error('timeout')); } catch {} });
    req.end(bodyBuf);
  }

  function proxyHttp(req, res){
    const chunks = [];
    let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total <= 32 * 1024 * 1024) chunks.push(c);
    });
    req.on('end', async () => {
      try {
        const ok = leader ? true : await waitForLeader(8000);
        if (!ok && !leader){
          res.writeHead(503, { 'Content-Type':'application/json; charset=utf-8', 'Retry-After':'1' });
          return res.end(JSON.stringify({ ok:false, msg:'服务正在切换，请稍后再试', key:'haSwitching' }));
        }
        if (leader) {
          // 等待期间自己当上 Leader 了：回环走本地处理
          const reqId = 'self-' + (++localSeq);
          pendingHttp.set(reqId, { res, timer: setTimeout(() => finish(null), 20000) });
          const headers = Object.assign({}, req.headers);
          delete headers['content-length'];
          const body = Buffer.concat(chunks);
          headers['content-length'] = String(body.length);
          const lr = http.request({ host:'127.0.0.1', port, method:req.method, path:req.url, headers }, r2 => {
            const out = [];
            r2.on('data', c => out.push(c));
            r2.on('end', () => finish({ status:r2.statusCode || 500, headers:r2.headers || {}, body:Buffer.concat(out) }));
          });
          lr.on('error', () => finish(null));
          function finish(msg){
            const p = pendingHttp.get(reqId); if (!p) return;
            pendingHttp.delete(reqId); clearTimeout(p.timer);
            const r = p.res;
            if (!msg){ try { r.writeHead(502, {'Content-Type':'application/json; charset=utf-8'}); r.end('{"ok":false,"msg":"主服务不可用"}'); } catch {} return; }
            try { r.writeHead(msg.status, msg.headers); r.end(Buffer.from(msg.body || '', 'base64')); } catch {}
          }
          return lr.end(body);
        }
        const reqId = nodeId + '-' + (++localSeq) + '-' + crypto.randomBytes(3).toString('hex');
        const timer = setTimeout(() => {
          const p = pendingHttp.get(reqId);
          if (p){ pendingHttp.delete(reqId); try { res.writeHead(504, {'Content-Type':'application/json; charset=utf-8'}); res.end('{"ok":false,"msg":"请求超时，请稍后重试"}'); } catch {} }
        }, 12000);
        pendingHttp.set(reqId, { res, timer });
        publish({
          to:'leader', type:'http', from:nodeId, reqId, method:req.method, url:req.url,
          headers:req.headers, body:Buffer.concat(chunks).toString('base64')
        });
      } catch (e) {
        try { if (!res.headersSent) { res.writeHead(500, {'Content-Type':'application/json; charset=utf-8'}); res.end('{"ok":false,"msg":"服务器内部错误"}'); } } catch {}
      }
    });
  }

  // ---------- WebSocket 代理（Follower -> Leader） ----------
  function proxyUpgrade(req, socket){
    const headers = req.headers;
    const accept = crypto.createHash('sha1').update(headers['sec-websocket-key'] + opts.wsGuid).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    const ws = opts.createLocalWS(socket, opts.cookieTokenOf(req));
    const connId = nodeId + ':' + (++localSeq);
    localSockets.set(connId, ws);
    ws.onMessage = text => publish({ to:'leader', type:'ws_text', from:nodeId, connId, text });
    ws.onClose = () => {
      localSockets.delete(connId);
      publish({ to:'leader', type:'ws_close', from:nodeId, connId });
    };
    publish({ to:'leader', type:'ws_open', from:nodeId, connId, cookieToken:ws.cookieToken || '' });
  }

  function makeRemoteWS(nodeId0, connId, cookieToken){
    const r = {
      user:null, playerId:null, room:null, closed:false, lastSeen:Date.now(),
      cookieToken: cookieToken || '', _connId: connId, _nodeId: nodeId0, _isRemote:true,
      sendText(str){ if (!this.closed) publish({ to:nodeId0, type:'ws_out', connId, op:'text', data:str }); },
      ping(){ if (!this.closed) publish({ to:nodeId0, type:'ws_out', connId, op:'ping' }); },
      close(){
        if (this.closed) return;
        this.closed = true;
        remoteSockets.delete(connId);
        if (opts.cleanupSocket) { try { opts.cleanupSocket(this); } catch {} }
        publish({ to:nodeId0, type:'ws_out', connId, op:'close' });
      }
    };
    return r;
  }

  // ---------- 消息分发 ----------
  function onMessage(raw){
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || !msg.type) return;

    // 发给指定节点的响应/推送；to:'leader' 表示发给当前 Leader
    if (msg.to && msg.to !== nodeId && !(msg.to === 'leader' && leader)) return;

    if (msg.type === 'http'){
      if (leader) localForwardToLeader(msg);
      return;
    }
    if (msg.type === 'http_res'){
      const p = pendingHttp.get(msg.reqId);
      if (!p) return;
      pendingHttp.delete(msg.reqId);
      clearTimeout(p.timer);
      try { p.res.writeHead(msg.status || 200, msg.headers || {}); p.res.end(Buffer.from(msg.body || '', 'base64')); } catch {}
      return;
    }
    if (msg.type === 'ws_out'){
      const ws = localSockets.get(msg.connId);
      if (!ws) return;
      if (msg.op === 'text') ws.sendText(msg.data);
      else if (msg.op === 'ping') ws.ping();
      else if (msg.op === 'close') ws.close();
      return;
    }
    if (msg.type === 'ws_open'){
      if (!leader) return;
      const key = msg.from + ':' + msg.connId;
      const old = remoteSockets.get(key);
      if (old) { try { old.close(); } catch {} }
      const r = makeRemoteWS(msg.from, msg.connId, msg.cookieToken);
      remoteSockets.set(key, r);
      if (opts.onConnection) { try { opts.onConnection(r); } catch (e) { log('onConnection 异常：' + e.message); } }
      return;
    }
    if (msg.type === 'ws_text'){
      if (!leader) return;
      const r = remoteSockets.get(msg.from + ':' + msg.connId);
      if (r && r.onMessage && !r.closed){ r.lastSeen = Date.now(); try { r.onMessage(msg.text); } catch (e) { log('ws 消息异常：' + e.message); } }
      return;
    }
    if (msg.type === 'ws_close'){
      if (!leader) return;
      const key = msg.from + ':' + msg.connId;
      const r = remoteSockets.get(key);
      if (r){ r.closed = true; remoteSockets.delete(key); if (opts.cleanupSocket) { try { opts.cleanupSocket(r); } catch {} } }
      return;
    }
  }

  async function start(){
    if (started) return;
    await cmd.connect();
    await sub.connect();
    await sub.subscribe(CHANNEL);
    sub.on('message', (ch, raw) => { if (ch === CHANNEL) onMessage(raw); });
    started = true;
    // 先把快照恢复出来（如果已有）
    await restoreSnapshot();
    await loadTokensAndGuests();
    if (opts.onReload) { try { opts.onReload(); } catch (e) { log('重载数据失败：' + e.message); } }
    // 尝试抢一次 Leader，抢不到就做 Follower
    await electionTick();
    const timer = setInterval(electionTick, 1000);
    if (timer.unref) timer.unref();
    setInterval(() => { if (leader) scheduleSnapshot(); }, 2000).unref();
    log('启动完成，角色：' + (leader ? 'Leader' : 'Follower') + '，节点 ' + nodeId);
  }

  async function shutdown(){
    if (stopping) return;
    stopping = true;
    try { if (leader){ await saveSnapshot(); await cmd.del(LOCK_KEY); } } catch {}
    try { for (const r of remoteSockets.values()) r.close(); } catch {}
    try { await cmd.quit(); } catch {}
    try { await sub.quit(); } catch {}
  }

  process.once('SIGTERM', () => { shutdown().finally(() => process.exit(0)); });
  process.once('SIGINT', () => { shutdown().finally(() => process.exit(0)); });

  return {
    enabled: true,
    nodeId,
    isLeader(){ return leader; },
    start, shutdown, proxyHttp, proxyUpgrade,
    saveSnapshot, scheduleSnapshot, waitForLeader,
    rememberToken, forgetToken, rememberGuest, forgetGuest,
    get leader(){ return leader; }
  };
}

module.exports = { createCluster };