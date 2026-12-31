// ============================================================
//  通行密钥（WebAuthn / Passkey）：注册、登录、吊销
//  不依赖任何第三方库，只用 Node 自带的 crypto
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const RP_NAME = '联机贪吃蛇';
const CHALLENGE_TTL = 5 * 60 * 1000; // 5 分钟
const MAX_CREDS_PER_USER = 10;

// ---------- base64url ----------
function b64u(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

// ---------- 极简 CBOR 解码（够 WebAuthn 用） ----------
function cborDecode(buf, off = 0) {
  const first = buf[off++];
  const major = first >> 5;
  const info = first & 0x1f;
  let val;
  if (info < 24) val = info;
  else if (info === 24) { val = buf[off]; off += 1; }
  else if (info === 25) { val = buf.readUInt16BE(off); off += 2; }
  else if (info === 26) { val = buf.readUInt32BE(off); off += 4; }
  else if (info === 27) {
    const hi = buf.readUInt32BE(off), lo = buf.readUInt32BE(off + 4); off += 8;
    val = hi * 4294967296 + lo;
  } else if (info === 31) { val = null; }
  else throw new Error('CBOR 长度字段不认识');

  if (major === 0) return [val, off];
  if (major === 1) return [-1 - val, off];
  if (major === 2) { const b = buf.subarray(off, off + val); return [b, off + val]; }
  if (major === 3) { const b = buf.subarray(off, off + val).toString('utf8'); return [b, off + val]; }
  if (major === 4) {
    const arr = [];
    for (let i = 0; i < val; i++) { const [v, o] = cborDecode(buf, off); arr.push(v); off = o; }
    return [arr, off];
  }
  if (major === 5) {
    const map = {};
    for (let i = 0; i < val; i++) {
      const [k, o1] = cborDecode(buf, off);
      const [v, o2] = cborDecode(buf, o1);
      map[typeof k === 'string' ? k : String(k)] = v;
      off = o2;
    }
    return [map, off];
  }
  if (major === 6) { const [, o] = cborDecode(buf, off); return [null, o]; }
  // simple / float
  if (info === 20) return [false, off];
  if (info === 21) return [true, off];
  if (info === 22) return [null, off];
  if (info === 25) return [null, off];
  if (info === 26) return [null, off];
  if (info === 27) return [null, off];
  return [null, off];
}

// ---------- authData 解析 ----------
function parseAuthData(buf) {
  if (buf.length < 37) throw new Error('认证数据太短');
  const rpIdHash = buf.subarray(0, 32);
  const flags = buf[32];
  const counter = buf.readUInt32BE(33);
  let off = 37, credId = null, cose = null;
  if (flags & 0x40) { // AT：带证明数据
    off += 16; // aaguid
    const idLen = buf.readUInt16BE(off); off += 2;
    credId = buf.subarray(off, off + idLen); off += idLen;
    const [key] = cborDecode(buf, off);
    cose = key;
  }
  return { rpIdHash, flags, counter, credId, cose };
}

// ---------- COSE 公钥 → Node KeyObject ----------
function coseToKey(cose) {
  const kty = cose[1];
  if (kty === 2) { // EC2
    const crv = cose[-1];
    const crvName = crv === 1 ? 'P-256' : crv === 2 ? 'P-384' : crv === 3 ? 'P-521' : null;
    if (!crvName) throw new Error('不支持的椭圆曲线');
    const x = b64u(cose[-2]), y = b64u(cose[-3]);
    const key = crypto.createPublicKey({ key: { kty: 'EC', crv: crvName, x, y }, format: 'jwk' });
    return { key, alg: -7 === cose[3] ? 'ES256' : 'ES' + crvName.slice(2) };
  }
  if (kty === 3) { // RSA
    const n = b64u(cose[-1]), e = b64u(cose[-2]);
    const key = crypto.createPublicKey({ key: { kty: 'RSA', n, e }, format: 'jwk' });
    return { key, alg: 'RS256' };
  }
  throw new Error('不支持的密钥类型');
}

// WebAuthn/CTAP2 的 ECDSA 签名是 ASN.1 DER（不是裸 r||s），少数实现会给裸格式，两种都试
function verifySig(keyInfo, data, sig) {
  const alg = keyInfo.alg || 'ES256';
  const hash = alg === 'ES384' ? 'sha384' : alg === 'ES512' ? 'sha512' : 'sha256';
  const tries = alg.startsWith('ES')
    ? [{ key: keyInfo.key }, { key: keyInfo.key, dsaEncoding: 'ieee-p1363' }]
    : [{ key: keyInfo.key }];
  for (const opts of tries) {
    try { if (crypto.verify(hash, data, opts, sig)) return true; } catch {}
  }
  return false;
}

function sha256(b) { return crypto.createHash('sha256').update(b).digest(); }

// ============================================================
//  主逻辑
// ============================================================
function createPasskey(opts) {
  const { dataDir, sendJSON, readBody, authFromReq, newToken, authCookie, muteLeftOf, isGuest } = opts;
  const FILE = path.join(dataDir, 'passkeys.json');

  let store = {};        // { user: [ { id, pk, counter, transports, name, created } ] }
  const flows = new Map(); // flowId -> { challenge, user, kind, exp }

  function load() {
    try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch { store = {}; }
  }
  function save() {
    try {
      const tmp = FILE + '.new';
      fs.writeFileSync(tmp, JSON.stringify(store));
      fs.renameSync(tmp, FILE);
    } catch {}
  }
  load();

  function prune() {
    const now = Date.now();
    for (const [k, v] of flows) if (v.exp < now) flows.delete(k);
  }
  function newFlow(user, kind) {
    prune();
    const flowId = crypto.randomBytes(16).toString('hex');
    flows.set(flowId, { challenge: crypto.randomBytes(32), user, kind, exp: Date.now() + CHALLENGE_TTL });
    return flowId;
  }
  function takeFlow(flowId, kind) {
    const f = flows.get(String(flowId || ''));
    if (!f || f.kind !== kind || f.exp < Date.now()) return null;
    flows.delete(flowId);
    return f;
  }
  function credsOf(user) { return store[user] || []; }
  function saveCreds(user, list) {
    if (list.length) store[user] = list; else delete store[user];
    save();
  }

  function hostOf(req) {
    const h = req.headers['x-forwarded-host'] || req.headers.host || '';
    return String(h).split(',')[0].trim();
  }
  function rpIdOf(req) { return hostOf(req).replace(/:\d+$/, ''); }
  function originHostOk(clientDataJSON, req) {
    try {
      const cd = JSON.parse(Buffer.from(clientDataJSON).toString('utf8'));
      const origin = String(cd.origin || '');
      const oHost = origin.replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '');
      return oHost === hostOf(req);
    } catch { return false; }
  }
  function clientDataOf(raw) {
    try { return JSON.parse(Buffer.from(unb64u(raw)).toString('utf8')); } catch { return null; }
  }

  // ---------- 注册 ----------
  async function beginRegister(req, res) {
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, { ok: false, msg: '先登录再添加通行密钥' });
    if (isGuest(me)) return sendJSON(res, 403, { ok: false, msg: '游客不能设通行密钥，注册账号再来', key: 'passkeyGuest' });
    const rpId = rpIdOf(req);
    if (!rpId) return sendJSON(res, 400, { ok: false, msg: '域名信息读不到，换个方式打开试试' });
    const list = credsOf(me);
    if (list.length >= MAX_CREDS_PER_USER)
      return sendJSON(res, 400, { ok: false, msg: '这个账号最多绑 ' + MAX_CREDS_PER_USER + ' 个通行密钥' });
    const flowId = newFlow(me, 'register');
    return sendJSON(res, 200, {
      ok: true, flowId,
      publicKey: {
        rp: { name: RP_NAME, id: rpId },
        user: { id: b64u(sha256(Buffer.from(me, 'utf8'))), name: me, displayName: me },
        challenge: b64u(flows.get(flowId).challenge),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        timeout: 120000,
        attestation: 'none',
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
        excludeCredentials: list.map(c => ({ type: 'public-key', id: c.id }))
      }
    });
  }

  async function finishRegister(req, res) {
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, { ok: false, msg: '先登录' });
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误' });
    const flow = takeFlow(body.flowId, 'register');
    if (!flow) return sendJSON(res, 400, { ok: false, msg: '这一步超时了，重新点一次', key: 'passkeyExpired' });

    try {
      const cd = clientDataOf(body.clientDataJSON);
      if (!cd || cd.type !== 'webauthn.create') throw new Error('客户端数据类型不对');
      if (unb64u(cd.challenge).toString('hex') !== flow.challenge.toString('hex')) throw new Error('挑战值不匹配');
      if (!originHostOk(unb64u(body.clientDataJSON), req)) throw new Error('来源站点不匹配');
      const att = cborDecode(unb64u(body.attestationObject))[0];
      const auth = parseAuthData(att.authData);
      if (auth.rpIdHash.toString('hex') !== sha256(Buffer.from(rpIdOf(req), 'utf8')).toString('hex'))
        throw new Error('域名不匹配');
      if (!(auth.flags & 0x01)) throw new Error('用户没有完成验证');
      if (!auth.credId || !auth.cose) throw new Error('没拿到凭据公钥');
      const k = coseToKey(auth.cose);
      const id = b64u(auth.credId);
      const list = credsOf(me).filter(c => c.id !== id);
      const jwk = k.key.export({ format: 'jwk' });
      list.push({
        id,
        pk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, n: jwk.n, e: jwk.e },
        alg: k.alg,
        counter: auth.counter,
        transports: Array.isArray(body.transports) ? body.transports.slice(0, 5) : [],
        name: String(body.name || '').slice(0, 30) || ('通行密钥 ' + (credsOf(me).length + 1)),
        created: Date.now()
      });
      saveCreds(me, list);
      return sendJSON(res, 200, { ok: true, count: list.length, id });
    } catch (e) {
      return sendJSON(res, 400, { ok: false, msg: '注册失败：' + e.message, key: 'passkeyRegFail' });
    }
  }

  // ---------- 登录 ----------
  async function beginLogin(req, res) {
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误' });
    const u = String(body.u || '').trim();
    if (!u) return sendJSON(res, 400, { ok: false, msg: '先填用户名' });
    const list = credsOf(u);
    if (!list.length) return sendJSON(res, 400, { ok: false, msg: '这个账号还没设通行密钥，先用密码登录，登录后在设置里添加', key: 'passkeyNone' });
    const rpId = rpIdOf(req);
    const flowId = newFlow(u, 'login');
    return sendJSON(res, 200, {
      ok: true, flowId,
      publicKey: {
        challenge: b64u(flows.get(flowId).challenge),
        rpId,
        timeout: 120000,
        userVerification: 'preferred',
        allowCredentials: list.map(c => ({ type: 'public-key', id: c.id, transports: c.transports && c.transports.length ? c.transports : undefined }))
      }
    });
  }

  async function finishLogin(req, res) {
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误' });
    const u = String(body.u || '').trim();
    const flow = takeFlow(body.flowId, 'login');
    if (!flow || flow.user !== u) return sendJSON(res, 400, { ok: false, msg: '这一步超时了，重新点一次', key: 'passkeyExpired' });

    try {
      const cd = clientDataOf(body.clientDataJSON);
      if (!cd || cd.type !== 'webauthn.get') throw new Error('客户端数据类型不对');
      if (unb64u(cd.challenge).toString('hex') !== flow.challenge.toString('hex')) throw new Error('挑战值不匹配');
      if (!originHostOk(unb64u(body.clientDataJSON), req)) throw new Error('来源站点不匹配');

      const authData = unb64u(body.authenticatorData);
      const auth = parseAuthData(authData);
      if (auth.rpIdHash.toString('hex') !== sha256(Buffer.from(rpIdOf(req), 'utf8')).toString('hex'))
        throw new Error('域名不匹配');
      if (!(auth.flags & 0x01)) throw new Error('用户没有完成验证');

      const id = String(body.rawId || body.id || '');
      const list = credsOf(u);
      const cred = list.find(c => c.id === id);
      if (!cred) throw new Error('这个通行密钥不在这台账号下');

      const sig = unb64u(body.signature);
      const signedData = Buffer.concat([authData, sha256(unb64u(body.clientDataJSON))]);
      let ok = false;
      if (cred.pk.kty === 'EC') {
        const key = crypto.createPublicKey({ key: { kty: 'EC', crv: cred.pk.crv, x: cred.pk.x, y: cred.pk.y }, format: 'jwk' });
        ok = verifySig({ key, alg: cred.alg || 'ES256' }, signedData, sig);
      } else {
        const key = crypto.createPublicKey({ key: { kty: 'RSA', n: cred.pk.n, e: cred.pk.e }, format: 'jwk' });
        ok = verifySig({ key, alg: 'RS256' }, signedData, sig);
      }
      if (!ok) throw new Error('签名校验不通过');

      if (cred.counter && auth.counter && auth.counter <= cred.counter)
        throw new Error('计数器异常，这把密钥可能被复制过');
      cred.counter = auth.counter || cred.counter;
      cred.lastUsed = Date.now();
      saveCreds(u, list);

      if (!accounts || !accounts.has(u)) throw new Error('账号不存在');
      const acc = accounts.get(u);
      if (acc && acc.activatedAt === 0) {
        return sendJSON(res, 403, { ok: false, msg: '账号还没有激活，请先点击激活邮件里的链接', key: 'needActivate', user: u });
      }
      const token = newToken(u, req);
      if (!token) return sendJSON(res, 403, { ok: false, msg: '这个账号只能在授权设备上登录', key: 'officialGuard' });
      return sendJSON(res, 200, {
        ok: true, token, user: u, guest: false, muteLeft: muteLeftOf(u), method: 'passkey'
      }, { 'Set-Cookie': authCookie(token, req) });
    } catch (e) {
      return sendJSON(res, 401, { ok: false, msg: '通行密钥登录失败：' + e.message, key: 'passkeyLoginFail' });
    }
  }

  // ---------- 管理 ----------
  async function list(req, res) {
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, { ok: false, msg: '未登录' });
    return sendJSON(res, 200, {
      ok: true,
      items: credsOf(me).map(c => ({ id: c.id, name: c.name, created: c.created, lastUsed: c.lastUsed || 0 }))
    });
  }
  async function remove(req, res) {
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, { ok: false, msg: '未登录' });
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误' });
    const list = credsOf(me).filter(c => c.id !== String(body.id || ''));
    saveCreds(me, list);
    return sendJSON(res, 200, { ok: true, count: list.length });
  }

  let accounts = null;

  return {
    setAccounts(a) { accounts = a; },
    renameUser(oldName, newName) {
      if (!store[oldName]) return;
      store[newName] = store[oldName];
      delete store[oldName];
      save();
    },
    dropUser(name) { if (store[name]) { delete store[name]; save(); } },
    async handle(req, res, urlPath) {
      if (req.method === 'POST' && urlPath === '/api/passkey/register/begin') return beginRegister(req, res);
      if (req.method === 'POST' && urlPath === '/api/passkey/register/finish') return finishRegister(req, res);
      if (req.method === 'POST' && urlPath === '/api/passkey/login/begin') return beginLogin(req, res);
      if (req.method === 'POST' && urlPath === '/api/passkey/login/finish') return finishLogin(req, res);
      if (req.method === 'GET' && urlPath === '/api/passkey/list') return list(req, res);
      if (req.method === 'POST' && urlPath === '/api/passkey/remove') return remove(req, res);
      return false;
    }
  };
}

module.exports = { createPasskey };
