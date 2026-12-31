'use strict';
/*
 * 2027 新年页跨屏同步（Miaoda 静态页调用）
 *   GET  /api/newyear/state?since=<eventId>  取愿望墙 + 增量烟花事件
 *   POST /api/newyear/wish     { text }      提交愿望（同步到所有屏幕）
 *   POST /api/newyear/firework { count, x, y } 触发烟花（同步到所有屏幕）
 *
 * 愿望存 DATA_DIR/newyear.json；烟花事件只放内存，带未来 at 时间戳，
 * 各客户端在同一个绝对时间发射同一发烟花。
 */
const fs = require('fs');
const path = require('path');

const DEFAULTS = ['平安喜乐', '万事胜意', '心想事成', '所愿皆所得', '岁岁常欢愉'];
const MAX_WISHES = 200;
const MAX_EVENTS = 160;
const EVENT_DELAY_MS = 650;   // 给各端轮询留出同步时间
const AUTO_GAP_MIN = 1500;
const AUTO_GAP_MAX = 2800;

module.exports = function createNewyearSync(ctx) {
  const { dataDir, sendJSON, readBody, atomicWrite, hasBannedWord } = ctx;
  const FILE = path.join(dataDir, 'newyear.json');

  let db = { wishRev: 0, wishes: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (raw && Array.isArray(raw.wishes)) {
      db = {
        wishRev: Number(raw.wishRev) || 0,
        wishes: raw.wishes
          .filter((w) => w && typeof w.text === 'string' && w.text.trim())
          .map((w, i) => ({ id: Number(w.id) || i + 1, text: String(w.text).slice(0, 40), at: Number(w.at) || Date.now() }))
          .slice(-MAX_WISHES)
      };
    }
  } catch (e) { /* first run */ }

  if (!db.wishes.length) {
    const t = Date.now();
    db.wishes = DEFAULTS.map((text, i) => ({ id: i + 1, text, at: t }));
    db.wishRev = 1;
  }
  let nextWishId = db.wishes.reduce((m, w) => Math.max(m, Number(w.id) || 0), 0) + 1;

  let saveTimer = null;
  function writeDb() {
    try {
      const fn = typeof atomicWrite === 'function'
        ? atomicWrite
        : (f, d) => { const tmp = f + '.new'; fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, f); };
      fn(FILE, db);
    } catch (e) { console.warn('[newyear] 存盘失败', e && e.message); }
  }
  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = null; writeDb(); }, 300);
    if (saveTimer.unref) saveTimer.unref();
  }

  const theNow = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp01 = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return Math.max(0, Math.min(1, n));
  };

  let eventSeq = 0;
  const events = [];

  function addEvent(fields) {
    const ev = Object.assign({
      id: ++eventSeq,
      type: 'fw',
      at: theNow() + EVENT_DELAY_MS,
      sx: rand(0.2, 0.8),
      tx: rand(0.2, 0.8),
      ty: rand(0.16, 0.42),
      p: Math.floor(Math.random() * 5),
      dur: 38
    }, fields);
    events.push(ev);
    while (events.length > MAX_EVENTS) events.shift();
    return ev;
  }

  function createFireworks(count, base) {
    count = Math.max(1, Math.min(3, Math.floor(Number(count) || 1)));
    base = base || {};
    const now = theNow();
    const startAt = now + EVENT_DELAY_MS;
    const out = [];
    for (let i = 0; i < count; i++) {
      const txFixed = clamp01(base.tx);
      const tyFixed = clamp01(base.ty);
      const tx = txFixed == null ? rand(0.18, 0.82) : txFixed;
      const ty = tyFixed == null ? rand(0.16, 0.42) : tyFixed;
      const sxFixed = clamp01(base.sx);
      const sx = sxFixed == null ? Math.max(0.06, Math.min(0.94, tx + rand(-0.14, 0.14))) : sxFixed;
      out.push(addEvent({
        sx,
        tx,
        ty,
        p: Math.floor(Math.random() * 5),
        dur: 38,
        at: startAt + (i === 0 ? 0 : 180 * i)
      }));
    }
    return out;
  }

  // 全局烟花配额：3 秒内最多 20 发，防止连点器把服务端和所有屏幕压垮
  const fwGlobal = [];
  const FW_GLOBAL_MAX = 20;
  const FW_GLOBAL_WINDOW = 3000;
  function fwRoom() {
    const now = theNow();
    while (fwGlobal.length && now - fwGlobal[0] >= FW_GLOBAL_WINDOW) fwGlobal.shift();
    return Math.max(0, FW_GLOBAL_MAX - fwGlobal.length);
  }
  function recordFireworks(n) {
    const now = theNow();
    for (let i = 0; i < n; i++) fwGlobal.push(now);
  }

  // 有客户端在轮询时自动放烟花；所有人收到同一批事件
  let lastPollAt = 0;
  let nextAutoAt = theNow() + 1400;
  const autoTimer = setInterval(() => {
    const now = theNow();
    if (now - lastPollAt > 8000) return;
    if (now < nextAutoAt) return;
    const want = Math.random() < 0.22 ? 2 : 1;
    if (fwRoom() >= want) {
      createFireworks(want, {});
      recordFireworks(want);
    }
    nextAutoAt = now + rand(AUTO_GAP_MIN, AUTO_GAP_MAX);
  }, 250);
  if (autoTimer.unref) autoTimer.unref();

  const hits = new Map();
  function clientIp(req) {
    const xf = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
    return xf || (req.socket && req.socket.remoteAddress) || '';
  }
  function allowRate(ip, kind, ms) {
    const k = ip + ':' + kind;
    const now = theNow();
    const last = hits.get(k) || 0;
    if (now - last < ms) return false;
    hits.set(k, now);
    if (hits.size > 3000) hits.clear();
    return true;
  }
  // 滑动窗口：同一 IP 在 windowMs 内最多 max 次
  const windows = new Map();
  function allowWindow(ip, kind, max, windowMs) {
    const k = ip + ':' + kind;
    const now = theNow();
    let arr = windows.get(k);
    if (!Array.isArray(arr)) { arr = []; windows.set(k, arr); }
    while (arr.length && now - arr[0] >= windowMs) arr.shift();
    if (arr.length >= max) return false;
    arr.push(now);
    if (windows.size > 3000) windows.clear();
    return true;
  }

  async function handle(req, res, urlPath) {
    const sub = urlPath.slice('/api/newyear'.length);

    if (req.method === 'GET' && sub === '/state') {
      lastPollAt = theNow();
      const qs = new URL(req.url, 'http://x').searchParams;
      const sinceRaw = qs.get('since');
      const since = sinceRaw == null || sinceRaw === '' ? null : Number(sinceRaw);
      let evs = [];
      let reset = false;
      if (since != null && Number.isFinite(since)) {
        if (since > eventSeq) { reset = true; }
        else evs = events.filter((e) => e.id > since).slice(-16);
      }
      return sendJSON(res, 200, {
        ok: true,
        now: theNow(),
        wishes: db.wishes,
        wishRev: db.wishRev,
        events: evs,
        lastEvent: eventSeq,
        reset
      }, { 'Cache-Control': 'no-store' });
    }

    if (req.method === 'POST' && sub === '/wish') {
      if (!allowRate(clientIp(req), 'wish', 900)) {
        return sendJSON(res, 429, { ok: false, msg: '太频繁了，稍后再试' }, { 'Cache-Control': 'no-store' });
      }
      const body = await readBody(req, 4096);
      if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误' });
      const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!text) return sendJSON(res, 400, { ok: false, msg: '愿望不能为空' });
      if (typeof hasBannedWord === 'function' && hasBannedWord(text)) {
        return sendJSON(res, 400, { ok: false, msg: '包含不合适的内容' });
      }
      const exists = db.wishes.find((w) => w.text === text);
      if (exists) {
        return sendJSON(res, 200, { ok: true, duplicate: true, wish: exists, wishes: db.wishes, wishRev: db.wishRev }, { 'Cache-Control': 'no-store' });
      }
      const wish = { id: nextWishId++, text, at: theNow() };
      db.wishes.push(wish);
      if (db.wishes.length > MAX_WISHES) db.wishes = db.wishes.slice(-MAX_WISHES);
      db.wishRev++;
      saveSoon();
      return sendJSON(res, 200, { ok: true, wish, wishes: db.wishes, wishRev: db.wishRev }, { 'Cache-Control': 'no-store' });
    }

    if (req.method === 'POST' && sub === '/firework') {
      const ip = clientIp(req);
      if (!allowRate(ip, 'fw', 180) || !allowWindow(ip, 'fw', 4, 8000)) {
        return sendJSON(res, 429, { ok: false, msg: '点太快啦，歇一会儿再放' }, { 'Cache-Control': 'no-store' });
      }
      const body = (await readBody(req, 2048)) || {};
      const count = Math.max(1, Math.min(3, Math.floor(Number(body.count) || 1)));
      if (fwRoom() < 1) {
        return sendJSON(res, 429, { ok: false, msg: '烟花太多啦，稍后再放' }, { 'Cache-Control': 'no-store' });
      }
      const allowed = Math.min(count, fwRoom());
      const base = {};
      if (body.x != null) base.tx = body.x;
      if (body.y != null) base.ty = body.y;
      const evs = createFireworks(allowed, base);
      recordFireworks(evs.length);
      return sendJSON(res, 200, { ok: true, events: evs, lastEvent: eventSeq }, { 'Cache-Control': 'no-store' });
    }

    return sendJSON(res, 404, { ok: false, msg: 'not found' });
  }

  return { handle };
};
