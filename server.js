'use strict';
/*
 * 多人联机贪吃蛇 —— 完整版：账号 + 房间 + 排行榜 + 聊天
 * 零 npm 依赖，只用 Node.js 内置模块
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const zlib = require('zlib');
const qagent = require('./bot/qagent'); // 派派 AI（Q 学习账本，见 bot/qtable.json）
const mail = require('./mail'); // 注册验证码邮件
const { createPasskey } = require('./passkey'); // 通行密钥（WebAuthn）

// 派派的账本：第一次用到才读，读不到就只靠安全网走位
let QTABLE = null;
function qtable(){
  if (QTABLE) return QTABLE;
  try {
    QTABLE = qagent.unpack(JSON.parse(fs.readFileSync(path.join(__dirname, 'bot', 'qtable.json'), 'utf8')));
  } catch (e) {
    console.log('[pai] 读不到 bot/qtable.json，先用空账本：', e.message);
    QTABLE = Object.create(null);
  }
  return QTABLE;
}

const PORT = Number(process.env.PORT) || 8180;
const PUBLIC_DIR = path.join(__dirname, 'dist');
// 定期维护：按固定周期进入真正的维护状态（默认每 6 小时 10 分钟）：
// 新页面、普通接口和新 WebSocket 全部拒绝；已经建立连接的在房间对局继续运行。
const MAINT = (() => {
  const everyMin = Math.max(1, Number(process.env.MAINTENANCE_EVERY_MIN) || 360);
  const lastSec = Math.max(5, Number(process.env.MAINTENANCE_LAST_SEC) || 600);
  const offsetMin = Number(process.env.MAINTENANCE_OFFSET_MIN) || 0;
  const everyMs = everyMin * 60000;
  return {
    enabled: String(process.env.MAINTENANCE_ENABLED ?? '1') !== '0',
    everyMs,
    lastMs: Math.min(lastSec * 1000, everyMs - 1000),
    offsetMs: offsetMin * 60000
  };
})();
let manualMaint = null;   // { startedAt, endsAt }：后台手动开启的一次性维护
let skipMaintUntil = 0;   // 后台手动停止后，跳过当前这一轮定期维护的截止时间
function maintenanceInfo(now){
  now = Number(now) || Date.now();
  const base = { enabled: MAINT.enabled, maintenance: false, manual: false, startedAt: null, endsAt: null,
    remainingMs: 0, nextStartAt: null, intervalMs: MAINT.everyMs, durationMs: MAINT.lastMs, now };
  let nextStartAt = null;
  let periodic = null;
  if (MAINT.enabled){
    const cycle = Math.floor((now + MAINT.offsetMs) / MAINT.everyMs);
    const start = cycle * MAINT.everyMs - MAINT.offsetMs;
    const end = start + MAINT.lastMs;
    nextStartAt = (cycle + 1) * MAINT.everyMs - MAINT.offsetMs;
    periodic = { start, end, active: now >= start && now < end };
  }
  if (manualMaint){
    if (now < manualMaint.endsAt){
      return Object.assign(base, {
        maintenance: true,
        manual: true,
        startedAt: manualMaint.startedAt,
        endsAt: manualMaint.endsAt,
        remainingMs: Math.max(0, manualMaint.endsAt - now),
        nextStartAt
      });
    }
    manualMaint = null;
  }
  if (!periodic) return base;
  if (skipMaintUntil && now >= skipMaintUntil) skipMaintUntil = 0;
  const scheduledActive = periodic.active && now >= skipMaintUntil;
  return Object.assign(base, {
    maintenance: scheduledActive,
    startedAt: scheduledActive ? periodic.start : null,
    endsAt: scheduledActive ? periodic.end : null,
    remainingMs: scheduledActive ? Math.max(0, periodic.end - now) : 0,
    nextStartAt
  });
}
function maintWsPayload(){
  return Object.assign({ t: 'maintenance' }, maintenanceInfo());
}
// 维护期间仍可访问的页面：状态页和后台管理页（管理员要能停止维护）
const MAINT_EXEMPT_PAGES = new Set(['/status.html', '/admin.html', '/activate.html']);
function maintenanceRetryAfter(info){
  const left = (info && info.endsAt ? info.endsAt : Date.now() + 60000) - Date.now();
  return Math.max(1, Math.ceil(left / 1000));
}
function serveMaintenancePage(req, res){
  const retry = maintenanceRetryAfter(maintenanceInfo());
  return fs.readFile(path.join(PUBLIC_DIR, 'status.html'), (e, page) => {
    if (e){
      res.writeHead(503, {'Content-Type':'text/plain; charset=utf-8','Retry-After':String(retry)});
      return res.end('Maintenance');
    }
    res.writeHead(503, {
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Snake-Maintenance':'1',
      'Retry-After':String(retry)
    });
    res.end(req.method === 'HEAD' ? undefined : page);
  });
}
function sendMaintenanceJSON(res){
  const info = maintenanceInfo();
  sendJSON(res, 503,
    Object.assign({ok:false, msg:'服务器正在维护，请稍后再试', key:'maintenance', maintenance:true}, info),
    {'Cache-Control':'no-store', 'Retry-After':String(maintenanceRetryAfter(info))});
}
function isMaintenanceApiAllowed(req, urlPath){
  // 后台接口保留，管理员才能登录后台并停止维护
  if (urlPath.startsWith('/api/admin/')) return true;
  // 激活邮件里的链接任何时候都能用
  if (req.method === 'GET' && urlPath === '/api/activate') return true;
  // 对局收尾和局内道具：已打开的客户端还能正常结算，但不能用来开始新对局
  if (req.method === 'POST' && (urlPath === '/api/use-item' || urlPath === '/api/solo/round')) return true;
  // 正在房间里的玩家保留必要读取接口，避免局内界面报错
  if (req.method === 'GET' && (urlPath === '/api/me' || urlPath === '/api/scores' ||
      urlPath === '/api/inventory' || urlPath === '/api/config')){
    const u = authFromReq(req);
    return !!(u && socketOfPlayer(u));
  }
  return false;
}
// 页面里脚本的 ?v= 由这里自动填：谁最后改过 js/css，版本号就跟谁走，
// 免得「代码已经发上去了，浏览器还在用缓存里的旧文件」。
const ASSET_STAMP = (() => {
  try {
    let newest = 0;
    for (const f of fs.readdirSync(PUBLIC_DIR)) {
      if (!/\.(js|css)$/i.test(f)) continue;
      const m = fs.statSync(path.join(PUBLIC_DIR, f)).mtimeMs;
      if (m > newest) newest = m;
    }
    return newest ? String(Math.floor(newest)) : 'v1';
  } catch { return 'v1'; }
})();
let DATA_DIR = path.join(__dirname, 'data');
let CLUSTER = null;   // 多实例模式：设了 REDIS_URL 才有值，见 cluster.js

const COLS = 42, ROWS = 30;
const START_LEN = 3, FOOD_TARGET = 7, FOOD_MAX = 60;
const MAX_PLAYERS_PER_ROOM = 12;
// 永久公共大房间：地图面积是普通房的 4 倍，最多 100 人同图，游客也能进
const PUBLIC_ROOM_ID = 'public';
const PUBLIC_COLS = 84, PUBLIC_ROWS = 60;
const PUBLIC_MAX_PLAYERS = 100;
const PUBLIC_FOOD_TARGET = FOOD_TARGET * (PUBLIC_COLS * PUBLIC_ROWS) / (COLS * ROWS);
const PUBLIC_FOOD_MAX = FOOD_MAX * (PUBLIC_COLS * PUBLIC_ROWS) / (COLS * ROWS);
// 地址里的语言前缀，比如 /zh-CN/play/home
const LANG_SEG_RE = new RegExp('^/(zh\-CN|zh\-TW|pt\-PT|pt\-BR|en|uk|cs|hu|es|fa|fr|de|pl|id|fi|ml|ja|nl|it|ru|eo|ko|ar|vi|da|el|tr|no|ro|ka|af|sq|am|az|be|bn|bs|bg|ca|cy|et|eu|ga|gl|hr|is|he|hi|hy|km|kk|ky|lo|lt|lv|mk|mt|mn|my|ne|nb|nn|uz|pa|sr|si|sk|sl|sv|sw|ta|te|th|ur|en\-[A-Za-z]{2})(?:/|$)', 'i');

const INPUT_BUFFER = 2;
const COLORS = [
  '#ef4444','#3b82f6','#22c55e','#eab308','#a855f7','#f97316',
  '#06b6d4','#ec4899','#84cc16','#6366f1','#14b8a6','#f43f5e'
];
// —— 皮肤商店目录（服务端是唯一权威，价格/颜色都以这里为准）——
const SKINS = [
  { id:'classic', name:'经典原色', price:0,   color:null,      desc:'系统分配的颜色，免费' },
  { id:'neon',    name:'霓虹紫',   price:25,  color:'#a855f7', desc:'紫得发光' },
  { id:'ice',     name:'冰蓝',     price:25,  color:'#38bdf8', desc:'冷静的水蓝' },
  { id:'lime',    name:'柠檬绿',   price:40,  color:'#a3e635', desc:'比草地更亮一等' },
  { id:'gold',    name:'黄金',     price:80,  color:'#facc15', glow:1, desc:'自带金边光晕' },
  { id:'rose',    name:'玫瑰',     price:80,  color:'#fb7185', glow:1, desc:'带光晕的粉' },
  { id:'rainbow', name:'彩虹',     price:150, color:'#f472b6', rainbow:1, desc:'每一节换一个颜色' },
  { id:'shadow',  name:'墨影',     price:200, color:'#f8fafc', glow:1, desc:'黑底上的白色残影' }
];
const SKIN_MAP = new Map(SKINS.map(s => [s.id, s]));
// —— 头像框目录：4 个免费 + 6 个金币买（服务端是唯一权威）——
const FRAMES = [
  { id:'none',    name:'无框', nameEn:'None',    price:0 },
  { id:'ring',    name:'蓝环', nameEn:'Blue ring', price:0 },
  { id:'leaf',    name:'苔绿', nameEn:'Moss',      price:0 },
  { id:'dash',    name:'虚线', nameEn:'Dashed',    price:0 },
  { id:'gold',    name:'金环', nameEn:'Gold ring', price:30 },
  { id:'flame',   name:'烈焰', nameEn:'Flame',     price:45 },
  { id:'neon',    name:'霓虹', nameEn:'Neon',      price:60 },
  { id:'rainbow', name:'彩虹', nameEn:'Rainbow',   price:80 },
  { id:'star',    name:'星光', nameEn:'Starlight', price:120 },
  { id:'aurora',  name:'极光', nameEn:'Aurora',    price:160 }
];
const FRAME_MAP = new Map(FRAMES.map(f => [f.id, f]));
function frameById(id){ return FRAME_MAP.get(String(id || '')) || null; }
// 拥有哪些框：免费的默认都有，官方号全解锁
function ownedFramesOf(u, a){
  const base = new Set((a && Array.isArray(a.fo)) ? a.fo.slice() : []);
  FRAMES.forEach(f => { if (!f.price) base.add(f.id); });
  if (isOfficial(u)) FRAMES.forEach(f => base.add(f.id));
  return [...base];
}
function frameIdOf(u){
  const a = accounts.get(u);
  const id = a && a.fr;
  return (id && frameById(id) && ownedFramesOf(u, a).includes(id)) ? id : 'none';
}
function skinById(id){ return SKIN_MAP.get(String(id||'')) || null; }
// 官方账号是展示号：全部皮肤默认解锁，不用签到攒金币
function ownedSkinsOf(u, a){
  const base = new Set((a && Array.isArray(a.owned)) ? a.owned.slice() : []);
  base.add('classic');
  if (isOfficial(u)) SKINS.forEach(s => base.add(s.id));
  return [...base];
}
// 账号身上的皮肤（没买过/没装备就是 classic）
function skinOfUser(u){
  const a = accounts.get(u);
  return skinById(a && a.skin) || SKINS[0];
}
function skinIdOfUser(u){ return skinOfUser(u).id; }
function colorOfUser(u){ return skinOfUser(u).color; }
// 北京时间「今天」，签到按自然日算
function dayKey(d){
  const t = new Date((d ? d.getTime() : Date.now()) + 8 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}
function prevDayKey(key){
  const t = new Date(key + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}
// 签到奖励：基础 10，连签 3 天起 +5，连签 7 天起再 +5（封顶 20/天）
function checkinReward(streak){
  if (streak >= 7) return 20;
  if (streak >= 3) return 15;
  return 10;
}

// —— 年度报告：按自然年累积的对局数据（老账号没有这份数据时用历史 xp/最高分兜底）——
function chinaYear(ts){ return Number(dayKey(new Date(Number(ts) || Date.now())).slice(0, 4)); }
function freshYearStats(year){
  return { y:year, g:0, sc:0, b:0, sec:0, d:[], dr:{}, sk:{}, md:{}, f:0, l:0 };
}
function yearStatsOf(acc, ts, create){
  if (!acc) return null;
  const year = chinaYear(ts);
  let ys = acc.ys;
  if (!ys || ys.y !== year){
    if (!create) return null;
    ys = freshYearStats(year);
    acc.ys = ys;
  }
  return ys;
}
function deathReasonKey(r){
  if (!r) return 'quit';
  if (r === '与对手迎头相撞') return 'headOn';
  return String(r);
}
function annualTopEntries(obj, limit){
  return Object.keys(obj || {}).map(k => ({ key:k, n:Math.max(0, Math.floor(Number(obj[k]) || 0)) }))
    .filter(x => x.n > 0).sort((a,b) => b.n - a.n || String(a.key).localeCompare(String(b.key)))
    .slice(0, limit || 8);
}
function buildAnnualReport(user){
  const now = Date.now();
  const year = chinaYear(now);
  const acc = accounts.get(user) || {};
  const ys = yearStatsOf(acc, now, false);
  const exact = !!(ys && ((Number(ys.g) || 0) > 0 || (Number(ys.sc) || 0) > 0 || (Number(ys.sec) || 0) > 0));
  const lvi = levelOfUser(user);
  const bestAll = bestOf(user);
  const rankIdx = leaderboard.findIndex(x => x.u === user);
  const stats = {
    exact,
    source: exact ? 'year' : 'legacy',
    games: exact ? Math.max(0, Number(ys.g) || 0) : 0,
    totalScore: exact ? Math.max(0, Number(ys.sc) || 0) : Math.max(0, Number(acc.xp) || 0),
    bestScore: (ys && Number(ys.b) > 0) ? Math.max(0, Number(ys.b) || 0) : bestAll,
    totalSeconds: exact ? Math.max(0, Number(ys.sec) || 0) : 0,
    activeDays: exact && Array.isArray(ys.d) ? ys.d.length : 0,
    firstPlayAt: exact ? Math.max(0, Number(ys.f) || 0) : 0,
    lastPlayAt: exact ? Math.max(0, Number(ys.l) || 0) : 0,
    deathCounts: exact && ys.dr ? ys.dr : {},
    skinCounts: exact && ys.sk ? ys.sk : {},
    modeCounts: exact && ys.md ? ys.md : {}
  };
  stats.topDeaths = annualTopEntries(stats.deathCounts, 6);
  stats.topSkins = annualTopEntries(stats.skinCounts, 6);
  stats.topModes = annualTopEntries(stats.modeCounts, 6);
  let totalGames = 0, totalScore = 0, totalSeconds = 0, activePlayers = 0;
  for (const a of accounts.values()){
    const y = a && a.ys && a.ys.y === year ? a.ys : null;
    if (!y) continue;
    const g = Math.max(0, Number(y.g) || 0);
    const sc = Math.max(0, Number(y.sc) || 0);
    const sec = Math.max(0, Number(y.sec) || 0);
    totalGames += g; totalScore += sc; totalSeconds += sec;
    if (g > 0 || sc > 0 || sec > 0) activePlayers++;
  }
  const totalPlayers = Math.max(accounts.size, leaderboard.length, rankIdx + 1);
  return {
    ok:true,
    year,
    user,
    av: avatarOf(user),
    lv: lvi.lv,
    xp: lvi.xp,
    coins: Math.max(0, Number(acc.coins) || 0),
    streak: Math.max(0, Number(acc.streak) || 0),
    skin: acc.skin || 'classic',
    owned: ownedSkinsOf(user, acc),
    rank: rankIdx >= 0 ? rankIdx + 1 : 0,
    totalPlayers,
    bestAll,
    stats,
    global: {
      players: accounts.size,
      activePlayers,
      games: totalGames,
      score: totalScore,
      seconds: totalSeconds
    }
  };
}

const DIRS = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} };
const OPPOSITE = { up:'down', down:'up', left:'right', right:'left' };
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

// 官方账号名：徽章、默认好友、免处罚、自动回复都围绕它
const OFFICIAL_NAME = 'SnakeOnline官方';

// 官方账号登录门禁：密码对了之后，还要往「官方邮箱」发一封 6 位验证码，收得到才算本人
// OFFICIAL_EMAIL 可换收件人；OFFICIAL_ALLOW_IPS 里的本机/局域网地址直接放行
const OFFICIAL_EMAIL = String(process.env.OFFICIAL_EMAIL || 'nqzyy@hotmail.com').trim();
const OFFICIAL_CODE_TTL = 10 * 60 * 1000;   // 验证码 10 分钟有效
const OFFICIAL_ALLOW_IPS = String(process.env.OFFICIAL_ALLOW_IPS || '127.0.0.1,::1,192.168.1.6,192.168.1.21,111.196.214.94,2408:8207:7874:c500:7971:4359:f36:4c9b')
  .split(',').map(s => s.trim()).filter(Boolean);

function officialAllowed(req){
  if (!req) return false;
  const ip = String(clientIp(req) || '').replace(/^::ffff:/, '');
  return OFFICIAL_ALLOW_IPS.includes(ip);
}

function randInt(n){ return (Math.random()*n)|0; }

// ============================================================
//  AUTH（账号/排行榜持久化）
// ============================================================
// 有些托管环境的代码目录是只读的，建不了也写不了 data/，就退到系统临时目录
function pickDataDir(){
  const candidates = [process.env.SNAKE_DATA_DIR, path.join(__dirname, 'data'), path.join(os.tmpdir(), 'snake-online-data')].filter(Boolean);
  for (const dir of candidates){
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, '.writable'), 'ok');
      return dir;
    } catch {}
  }
  return path.join(os.tmpdir(), 'snake-online-data');
}
DATA_DIR = pickDataDir();

const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SCORES_FILE = path.join(DATA_DIR, 'scores.json');
const ITEMS_FILE = path.join(DATA_DIR, 'items.json');
const TOKENS_FILE = path.join(DATA_DIR, 'tokens.json');

// —— 消耗道具（按次购买，用一次扣一次）——
const ITEM_SKUS = ['revive', 'speed', 'through'];
const ITEM_NAMES = { revive:'复活卡', speed:'加速卡', through:'穿墙卡' };
const KILL_DROP_RATE = 0.05;   // 击杀掉落概率
let inventories = new Map();   // Map<username, { sku: qty }>

function loadItems(){
  try {
    const raw = JSON.parse(fs.readFileSync(ITEMS_FILE, 'utf8'));
    inventories = new Map(Object.entries(raw || {}));
  } catch { inventories = new Map(); }
}
function saveItems(){
  try { atomicWrite(ITEMS_FILE, Object.fromEntries(inventories)); } catch {}
}
function invGet(user){
  if (!user) return {};
  return inventories.get(user) || {};
}
function invAdd(user, sku, n){
  if (!user || !ITEM_SKUS.includes(sku)) return 0;
  const inv = Object.assign({}, invGet(user));
  inv[sku] = Math.max(0, (inv[sku] || 0) + (n || 0));
  inventories.set(user, inv);
  saveItems();
  return inv[sku];
}
function invTake(user, sku, n){
  if (!user || !ITEM_SKUS.includes(sku)) return false;
  const inv = Object.assign({}, invGet(user));
  if ((inv[sku] || 0) < (n || 1)) return false;
  inv[sku] -= (n || 1);
  inventories.set(user, inv);
  saveItems();
  return true;
}
function invRollDrop(user){
  const inv = invGet(user);
  const pool = [];
  for (const sku of ITEM_SKUS) for (let i = 0; i < (inv[sku] || 0); i++) pool.push(sku);
  if (!pool.length) return null;
  return pool[crypto.randomInt(0, pool.length)];
}
function invTotal(user){
  const inv = invGet(user);
  return ITEM_SKUS.reduce((s, k) => s + (inv[k] || 0), 0);
}

// —— 卡密（一个码 = 某个道具 × N 次）——
const CODES_FILE = path.join(DATA_DIR, 'codes.json');
const ITEM_PRICES = { revive: 1, speed: 0.6, through: 0.8 }; // 单次参考价（元），改这里就改价
let codes = new Map();   // Map<code, { sku, qty, by, at }>
const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 去掉 0O1I，防止看错

function loadCodes(){
  try {
    const raw = JSON.parse(fs.readFileSync(CODES_FILE, 'utf8'));
    codes = new Map(Object.entries(raw || {}));
  } catch { codes = new Map(); }
}
function saveCodes(){
  try { atomicWrite(CODES_FILE, Object.fromEntries(codes)); } catch {}
}
function randomCode(){
  const seg = n => { let s = ''; for (let i = 0; i < n; i++) s += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)]; return s; };
  return seg(4) + '-' + seg(4) + '-' + seg(4);
}
function makeCode(sku, qty){
  if (!ITEM_SKUS.includes(sku)) return null;
  const n = Math.max(1, Math.min(100, Math.round(Number(qty) || 1)));
  let code = randomCode();
  for (let i = 0; i < 20 && codes.has(code); i++) code = randomCode();
  codes.set(code, { sku, qty: n, by: '', at: 0 });
  saveCodes();
  return { code, sku, qty: n };
}
// 批量发码：一次循环、只落盘一次（后台发码用）
function makeCodesBatch(sku, qty, count, extra){
  if (!ITEM_SKUS.includes(sku)) return [];
  const per = Math.max(1, Math.min(100, Math.round(Number(qty) || 1)));
  const n = Math.max(1, Math.min(200, Math.round(Number(count) || 1)));
  const price = Math.max(0, Number((extra && extra.price) || 0));
  const note = String((extra && extra.note) || '').slice(0, 40);
  const out = [];
  for (let i = 0; i < n; i++){
    let code = randomCode();
    for (let t = 0; t < 20 && codes.has(code); t++) code = randomCode();
    if (codes.has(code)) continue;
    codes.set(code, { sku, qty: per, by: '', at: 0, ct: Date.now(), price, note });
    out.push({ code, sku, qty: per, price });
  }
  saveCodes();
  return out;
}

// 兑换：一张码只能用一次，换成等量库存
function redeemCode(code, user){
  const c = String(code || '').trim().toUpperCase();
  const rec = codes.get(c);
  if (!rec) return { ok: false, key: 'codeInvalid', msg: '这个卡密不存在，检查一下有没有打错' };
  if (rec.by) return { ok: false, key: 'codeUsed', msg: '这个卡密已经被用过了' };
  if (!ITEM_SKUS.includes(rec.sku)) return { ok: false, key: 'codeInvalid', msg: '卡密内容异常，找卖家换一张' };
  rec.by = user; rec.at = Date.now();
  codes.set(c, rec);
  saveCodes();
  const left = invAdd(user, rec.sku, rec.qty);
  return { ok: true, sku: rec.sku, name: ITEM_NAMES[rec.sku], qty: rec.qty, left, items: invGet(user) };
}

// 内存缓存：Map<username, { hash, salt }>、Map<username, best>
let accounts = new Map();
let leaderboard = []; // [{u, s}]

function loadUsers(){
  try {
    // x = 累计经验（每局得分累加，用来算等级）；老数据没有就按 0 算
    const raw = JSON.parse(fs.readFileSync(USERS_FILE,'utf8'));
    accounts = new Map(raw.map(a => [a.u, { hash:a.h, salt:a.s, strikes:a.n||0, muteUntil:a.m||0, email:a.e||'', ip:a.i||'', coins:a.c||0, lastCheckin:a.l||'', streak:a.st||0, owned:Array.isArray(a.o)?a.o.slice():[], skin:a.k||'classic', av:typeof a.av==='string'&&a.av?a.av:(typeof a.avp==='string'?a.avp:''), avp:typeof a.avp==='string'?a.avp:'', avpts:a.at||0, fr:a.r||'none', fo:Array.isArray(a.fo)?a.fo.slice():[], xp:Math.max(0, Math.floor(Number(a.x)||0)), totpSecret:typeof a.tf==='string'?a.tf:'', totpEnabled:!!a.te, uiTheme:(a.ut && typeof a.ut==='object') ? a.ut : null, ys:(a.ys && typeof a.ys==='object') ? a.ys : null, activatedAt:(a.ac === undefined || a.ac === null) ? 1 : (Number(a.ac)||0), activationHash:typeof a.ah==='string'?a.ah:'', activationExp:Number(a.ax)||0 }]));
  } catch { accounts = new Map(); }
}
function loadScores(){
  try { leaderboard = JSON.parse(fs.readFileSync(SCORES_FILE,'utf8')); }
  catch { leaderboard = []; }
}
loadUsers(); loadScores(); loadItems(); loadCodes();

const createAiCoach = require('./ai-coach.js');
const createUiTheme = require('./ui-theme.js');

// 通行密钥：数据文件也放 DATA_DIR，跟账号一套走
const passkey = createPasskey({
  dataDir: DATA_DIR,
  sendJSON, readBody, authFromReq, newToken, authCookie,
  muteLeftOf: (u) => muteLeftOf(u),
  isGuest: (u) => isGuest(u)
});
passkey.setAccounts(accounts);

// 原子写：写 .new 再 rename，防止并发写坏
function atomicWrite(file, data){
  const tmp = file + '.new';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
  if (CLUSTER && CLUSTER.isLeader()) { try { CLUSTER.scheduleSnapshot(); } catch {} }
}

// ============================================================
//  GitHub 加密云备份（存到仓库 save-data 分支，AES 加密，重启不丢账号；
//  需要环境变量 GH_TOKEN + BACKUP_KEY，本地不设则不启用）
// ============================================================
// GH_TOKEN_WRITE 优先：原来的 GH_TOKEN 是只读的细粒度令牌，推备份一直 403
const GH_TOKEN = process.env.GH_TOKEN_WRITE || process.env.GH_TOKEN || '';
const BACKUP_KEY = process.env.BACKUP_KEY || '';
const AI_MEMORY_FILE = path.join(DATA_DIR, 'ai_memory.json');
const GH_REPO = process.env.GH_REPO || 's2ys9jgn4d-star/snake-online';
const BACKUP_BRANCH = 'save-data';
const BACKUP_FILE = 'save-data.enc.json';

function encryptBackup(plain){
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(BACKUP_KEY, salt, 32, { cost: 16384, blockSize: 8, parallelization: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([salt, iv, tag, enc]).toString('base64');
}
function decryptBackup(b64){
  const raw = Buffer.from(b64, 'base64');
  const salt = raw.subarray(0, 16), iv = raw.subarray(16, 28), tag = raw.subarray(28, 44);
  const key = crypto.scryptSync(BACKUP_KEY, salt, 32, { cost: 16384, blockSize: 8, parallelization: 1 });
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(raw.subarray(44)), decipher.final()]).toString('utf8');
}
function ghHeaders(){
  return { 'Authorization': 'Bearer ' + GH_TOKEN, 'Accept': 'application/vnd.github+json', 'User-Agent': 'snake-online' };
}

// 启动时从 save-data 分支恢复（仅本地数据为空时才覆盖；设 FORCE_RESTORE=1 则强制覆盖）
async function cloudRestore(){
  if (!GH_TOKEN || !BACKUP_KEY) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${BACKUP_FILE}?ref=${BACKUP_BRANCH}`, { headers: ghHeaders() });
    if (!res.ok) { console.log('云备份恢复：暂无备份（HTTP ' + res.status + '）'); return; }
    const j = await res.json();
    const payload = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8'));
    const plain = JSON.parse(decryptBackup(payload.data));
    const force = !!process.env.FORCE_RESTORE;
    if (plain.users && (accounts.size === 0 || force)){ fs.writeFileSync(USERS_FILE, plain.users); loadUsers(); }
    if (plain.scores && (leaderboard.length === 0 || force)){ fs.writeFileSync(SCORES_FILE, plain.scores); loadScores(); }
    if (plain.friends && (!fs.existsSync(FRIENDS_FILE) || force)){ fs.writeFileSync(FRIENDS_FILE, plain.friends); loadSocial(); }
    if (plain.banned && (!fs.existsSync(BANNED_FILE) || force)){ fs.writeFileSync(BANNED_FILE, plain.banned); loadBanned(); }
    if (plain.forum && typeof forum.load === 'function'){ forum.load(plain.forum, force); }
    if (plain.bugs && typeof bugs.load === 'function'){ bugs.load(plain.bugs, force); }
    if (plain.groups && (!fs.existsSync(GROUPS_FILE) || force)){ fs.writeFileSync(GROUPS_FILE, plain.groups); loadGroups(); }
    if (plain.ai_memory && (!fs.existsSync(AI_MEMORY_FILE) || fs.statSync(AI_MEMORY_FILE).size < 3 || force)){
      try { fs.writeFileSync(AI_MEMORY_FILE, plain.ai_memory); if (aiCoach && typeof aiCoach.reload === 'function') aiCoach.reload(); } catch (e) { console.warn('[ai] 云端恢复失败', e && e.message); }
    }
    if (plain.support_chats && (!fs.existsSync(SUPPORT_FILE) || fs.statSync(SUPPORT_FILE).size < 3 || force)){
      try { fs.writeFileSync(SUPPORT_FILE, plain.support_chats); loadSupportChats(); } catch (e) { console.warn('[support] 云端恢复失败', e && e.message); }
    }
    if (plain.tokens && (tokens.size === 0 || force)){
      try {
        const list = JSON.parse(plain.tokens);
        if (Array.isArray(list)){
          tokens.clear(); tokenTs.clear();
          for (const row of list){
            if (!Array.isArray(row)) continue;
            const [t,u,ts] = row;
            if (t && u && (accounts.has(u) || u === OFFICIAL_NAME)){ tokens.set(t,u); tokenTs.set(t, ts || Date.now()); }
          }
          saveTokens();
        }
      } catch {}
    }
    // 聊天记录（ai_memory.json）的明文备份也放在数据仓库；本地缺失时从 GitHub 补回
    if (!fs.existsSync(AI_MEMORY_FILE) || fs.statSync(AI_MEMORY_FILE).size < 3){
      try {
        const ar = await fetch(`https://api.github.com/repos/${SEED_REPO}/contents/ai_memory.json`, { headers: ghHeaders() });
        if (ar.ok){
          const aj = await ar.json();
          const text = Buffer.from(String(aj.content || ''), 'base64').toString('utf8');
          if (text && text.trim().startsWith('{')){ fs.writeFileSync(AI_MEMORY_FILE, text); if (aiCoach && typeof aiCoach.reload === 'function') aiCoach.reload(); console.log('已从 GitHub 恢复聊天记录'); }
        }
      } catch {}
    }
    // 客服记录也放在明文数据仓库；本地缺失时从 GitHub 补回
    if (!fs.existsSync(SUPPORT_FILE) || fs.statSync(SUPPORT_FILE).size < 3){
      try {
        const sr = await fetch(`https://api.github.com/repos/${SEED_REPO}/contents/support_chats.json`, { headers: ghHeaders() });
        if (sr.ok){
          const sj = await sr.json();
          const text = Buffer.from(String(sj.content || ''), 'base64').toString('utf8');
          if (text && text.trim().startsWith('{')){ fs.writeFileSync(SUPPORT_FILE, text); loadSupportChats(); console.log('已从 GitHub 恢复客服记录'); }
        }
      } catch {}
    }
    console.log('云备份恢复完成：' + accounts.size + ' 个账号，' + leaderboard.length + ' 条分数' + (force ? '（强制恢复）' : ''));
  } catch (e) { console.log('云备份恢复出错：' + e.message); }
}

// 空库自举：本地没有任何账号时，从私有数据仓库拉 users/friends/scores
// 需要环境变量 SNAKE_SEED_REPO（如 s2ys9jgn4d-star/snake-online-data）+ GH_TOKEN
// 数据快照固定写入组织的数据仓库；避免旧环境变量仍指向主仓库
const SEED_REPO = 'snakes-online/snake-online-data';

async function seedFromRepo(){
  if (!SEED_REPO || !GH_TOKEN) return;
  if (accounts.size > 0) return;
  try {
    const files = [
      ['users.json', USERS_FILE, loadUsers],
      ['scores.json', SCORES_FILE, loadScores],
      ['friends.json', FRIENDS_FILE, loadSocial],
      ['support_chats.json', SUPPORT_FILE, loadSupportChats]
    ];
    let got = 0;
    for (const [name, dest, reload] of files){
      const res = await fetch(`https://api.github.com/repos/${SEED_REPO}/contents/${name}`, { headers: ghHeaders() });
      if (!res.ok){ console.log('自举：' + name + ' 拉取失败 HTTP ' + res.status); continue; }
      const j = await res.json();
      fs.writeFileSync(dest, Buffer.from(j.content, 'base64').toString('utf8'));
      reload();
      got++;
    }
    if (got) console.log('空库自举完成：' + accounts.size + ' 个账号，' + leaderboard.length + ' 条分数（来源 ' + SEED_REPO + '）');
  } catch (e) { console.log('空库自举出错：' + e.message); }
}

// 把三份数据原样推回私有仓库（没有 BACKUP_KEY 时的持久化兜底）
async function pushSeedPlain(){
  if (!SEED_REPO || !GH_TOKEN) return;
  const files = [['users.json', USERS_FILE], ['scores.json', SCORES_FILE], ['friends.json', FRIENDS_FILE], ['support_chats.json', SUPPORT_FILE]];
  for (const [name, src] of files){
    try {
      if (!fs.existsSync(src)) continue;
      const api = `https://api.github.com/repos/${SEED_REPO}/contents/${name}`;
      const cur = await fetch(api, { headers: ghHeaders() });
      let sha = cur.ok ? (await cur.json()).sha : null;
      const body = { message: 'sync ' + name + ' ' + new Date().toISOString(), content: Buffer.from(fs.readFileSync(src, 'utf8')).toString('base64') };
      if (sha) body.sha = sha;
      const put = await fetch(api, { method: 'PUT', headers: ghHeaders(), body: JSON.stringify(body) });
      if (!put.ok) console.log('数据同步失败 ' + name + '：HTTP ' + put.status);
    } catch (e) { console.log('数据同步出错 ' + name + '：' + e.message); }
  }
}

// ============================================================
//  论坛图片/视频镜像：附件单独推到数据仓库（每条一个文件），
//  容器重建后本地文件没了，第一次被访问时按需拉回来
// ============================================================
const UPLOAD_DIR = path.join(DATA_DIR, 'forum-uploads');
const UP_REPO = process.env.UPLOAD_REPO || GH_REPO;
const UP_BRANCH = 'save-data';
const UP_MIRROR_MAX = 900 * 1024;   // GitHub contents 接口单文件上限约 1 MB，留点余量

async function mirrorUpload(name){
  if (!GH_TOKEN || !/^[a-f0-9]{18}\.(png|jpg|gif|webp|mp4|webm|mov)$/.test(name)) return;
  try {
    const p = path.join(UPLOAD_DIR, name);
    const buf = fs.readFileSync(p);
    if (buf.length > UP_MIRROR_MAX) { console.log('[upload] ' + name + ' 太大（' + Math.round(buf.length/1024) + ' KB），不镜像'); return; }
    const api = `https://api.github.com/repos/${UP_REPO}/contents/forum-uploads/${name}`;
    const put = await fetch(api, {
      method: 'PUT', headers: ghHeaders(),
      body: JSON.stringify({ message: 'upload ' + name, content: buf.toString('base64'), branch: UP_BRANCH })
    });
    if (!put.ok) console.log('[upload] 镜像失败 ' + name + ' HTTP ' + put.status);
  } catch (e) { console.log('[upload] 镜像出错 ' + e.message); }
}

async function fetchUpload(name){
  if (!GH_TOKEN || !/^[a-f0-9]{18}\.(png|jpg|gif|webp|mp4|webm|mov)$/.test(name)) return false;
  try {
    const api = `https://api.github.com/repos/${UP_REPO}/contents/forum-uploads/${name}?ref=${UP_BRANCH}`;
    const r = await fetch(api, { headers: ghHeaders() });
    if (!r.ok) return false;
    const j = await r.json();
    const buf = Buffer.from(String(j.content || ''), 'base64');
    if (!buf.length) return false;
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    console.log('[upload] 已从数据仓库取回 ' + name + '（' + Math.round(buf.length/1024) + ' KB）');
    return true;
  } catch (e) { return false; }
}

// 每次保存后 5 秒防抖：有 BACKUP_KEY 走加密备份，否则推私有仓库
let backupTimer = null;
function cloudBackup(){
  if (!GH_TOKEN) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(async () => {
    if (!BACKUP_KEY){ await pushSeedPlain(); scheduleJsonSnapshot(); return; }
    try {
      const plain = JSON.stringify({
        users: fs.existsSync(USERS_FILE) ? fs.readFileSync(USERS_FILE, 'utf8') : '[]',
        scores: fs.existsSync(SCORES_FILE) ? fs.readFileSync(SCORES_FILE, 'utf8') : '[]',
        friends: fs.existsSync(FRIENDS_FILE) ? fs.readFileSync(FRIENDS_FILE, 'utf8') : null,
        banned: fs.existsSync(BANNED_FILE) ? fs.readFileSync(BANNED_FILE, 'utf8') : null,
        forum: (typeof forum !== 'undefined' && forum.dump) ? forum.dump() : null,
        bugs: (typeof bugs !== 'undefined' && bugs.dump) ? bugs.dump() : null,
        groups: fs.existsSync(GROUPS_FILE) ? fs.readFileSync(GROUPS_FILE, 'utf8') : null,
        ai_memory: fs.existsSync(AI_MEMORY_FILE) ? fs.readFileSync(AI_MEMORY_FILE, 'utf8') : null,
        support_chats: fs.existsSync(SUPPORT_FILE) ? fs.readFileSync(SUPPORT_FILE, 'utf8') : null,
        tokens: JSON.stringify([...tokens.entries()].filter(([,u])=>accounts.has(u)||u===OFFICIAL_NAME).map(([t,u])=>[t,u,tokenTs.get(t)||0]))
      }, null, 0);
      const content = Buffer.from(JSON.stringify({ v: 1, data: encryptBackup(plain) })).toString('base64');
      const kb = Math.round(content.length / 1024);
      if (kb > 900) console.warn('云备份体积 ' + kb + ' KB，快到 GitHub 单文件上限了');
      const api = `https://api.github.com/repos/${GH_REPO}/contents/${BACKUP_FILE}`;
      let sha;
      const cur = await fetch(api + '?ref=' + BACKUP_BRANCH, { headers: ghHeaders() });
      if (cur.ok) sha = (await cur.json()).sha;
      const body = { message: 'backup ' + new Date().toISOString(), content, branch: BACKUP_BRANCH };
      if (sha) body.sha = sha;
      const put = await fetch(api, { method: 'PUT', headers: ghHeaders(), body: JSON.stringify(body) });
      if (!put.ok) console.log('云备份推送失败：HTTP ' + put.status);
    } catch {}
    scheduleJsonSnapshot();
  }, 5000);
}

function saveUsers(){ atomicWrite(USERS_FILE, [...accounts.entries()].map(([u,a])=>({u, h:a.hash, s:a.salt, n:a.strikes||0, m:a.muteUntil||0, e:a.email||'', i:a.ip||'', c:a.coins||0, l:a.lastCheckin||'', st:a.streak||0, o:a.owned||[], k:a.skin||'classic', av:a.av||'', avp:a.avp||'', at:a.avpts||0, r:a.fr||'none', fo:a.fo||[], x:a.xp||0, tf:a.totpSecret||'', te:a.totpEnabled?1:0, ut:a.uiTheme||null, ys:a.ys||null, ac:a.activatedAt||0, ah:a.activationHash||'', ax:a.activationExp||0}))); cloudBackup(); }
function saveScores(){ atomicWrite(SCORES_FILE, leaderboard); cloudBackup(); }

// ============================================================
//  注册验证码（只存在内存里，10 分钟过期，服务器重启就失效）
// ============================================================
const emailCodes = new Map();     // email -> { code, exp }
const loginCodes = new Map();     // email -> { u, code, exp, tries }
const resetCodes = new Map();     // username -> { code, exp, tries } —— 重置密码用
const codeCooldown = new Map();   // email -> 上次发送时间
const CODE_TTL = 10 * 60 * 1000;
const CODE_GAP = 60 * 1000;
// 邮箱格式：用户名@域名.后缀，比如 abc@example.com
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
function normalizeEmail(s){ return String(s || '').trim().toLowerCase(); }

// 发信刚失败过就先认为邮箱不可用（10 分钟后自动重试），期间注册不强制验证码
let mailBrokenUntil = 0;
const MAIL_BROKEN_MS = 10 * 60 * 1000;
// 邮箱验证码：REQUIRE_EMAIL_CODE=0 强制关；配了 HTTPS 发信接口自动开；只有 SMTP 时要 =1 才开
const REQUIRE_EMAIL_CODE = process.env.REQUIRE_EMAIL_CODE;
// 能不能真的发信（官方验证码不看 REQUIRE_EMAIL_CODE，永远要发）
function mailSendable(){ return !!(mail.apiConfig() || mail.isConfigured()); }

// —— 官方邮箱（Resend 收件箱）自动转发到目标邮箱 ——
// Resend 的收件箱没有 POP/IMAP；这里定时把官方邮箱收到的信（含历史邮件）用官方地址转发到目标邮箱。
const MAIL_FORWARD_FILE = path.join(DATA_DIR, 'mail_forward.json');
const MAIL_FORWARD_TO = normalizeEmail(process.env.MAIL_FORWARD_TO || 'nqzyy@hotmail.com');
let mailForwardState = null;
let mailForwardRunning = false;
function loadMailForward(){
  if (mailForwardState) return mailForwardState;
  try {
    const raw = JSON.parse(fs.readFileSync(MAIL_FORWARD_FILE, 'utf8')) || {};
    mailForwardState = { forwarded: (raw.forwarded && typeof raw.forwarded === 'object') ? raw.forwarded : {} };
  } catch { mailForwardState = { forwarded: {} }; }
  return mailForwardState;
}
function saveMailForward(){
  try { atomicWrite(MAIL_FORWARD_FILE, loadMailForward()); } catch (e) { console.log('[mail-forward] 保存进度失败：' + e.message); }
}
async function resendReceivingListAll(){
  const key = process.env.MAIL_RECEIVE_KEY || '';
  if (!key) throw new Error('没配置 MAIL_RECEIVE_KEY');
  const out = [];
  let after = '';
  for (let page = 0; page < 20; page++){
    const url = new URL('https://api.resend.com/emails/receiving');
    url.searchParams.set('limit', '100');
    if (after) url.searchParams.set('after', after);
    const r = await fetch(url, { headers: { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !Array.isArray(j.data)) throw new Error('读取收件箱失败：' + ((j && j.message) || ('HTTP ' + r.status)));
    out.push(...j.data);
    if (!j.has_more || !j.data.length) break;
    after = j.data[j.data.length - 1].id;
  }
  return out;
}
function mailForwardHtml(d, html){
  const head = '<div style="font:13px/1.6 -apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;color:#555;background:#f6f7f9;border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;margin:0 0 14px">'
    + '<b>📮 转发自官方邮箱</b><br>发件人：' + String(d.from || '').replace(/[<>&]/g, '') + '<br>'
    + '时间：' + String(d.created_at || '') + '<br>主题：' + String(d.subject || '(无主题)').replace(/[<>&]/g, '') + '</div>';
  return head + html;
}
function mailForwardText(d, text){
  return '📮 转发自官方邮箱\n发件人：' + (d.from || '') + '\n时间：' + (d.created_at || '') + '\n主题：' + (d.subject || '(无主题)') + '\n\n' + text;
}
async function forwardIncomingMail(){
  if (mailForwardRunning) return { ok: true, skipped: true };
  const key = process.env.MAIL_RECEIVE_KEY || '';
  if (!key || !MAIL_FORWARD_TO || !mailSendable()) return { ok: false, msg: '邮箱服务未配置' };
  mailForwardRunning = true;
  let sent = 0, failed = 0;
  try {
    const st = loadMailForward();
    const list = await resendReceivingListAll();
    const fkey = id => MAIL_FORWARD_TO + ':' + id;
    const pending = list.filter(x => x && x.id && !st.forwarded[fkey(x.id)]).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    for (const item of pending){
      try {
        const r = await fetch('https://api.resend.com/emails/receiving/' + encodeURIComponent(item.id), { headers: { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(15000) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.id) throw new Error('读取邮件失败：' + ((d && d.message) || ('HTTP ' + r.status)));
        const text = String(d.text || '').trim() || String(d.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '（无正文）';
        const subject = String(d.subject || '(无主题)').slice(0, 180);
        const extra = {};
        if (d.from) extra['Reply-To'] = d.from;
        await mail.sendMail({ to: MAIL_FORWARD_TO, subject, text: mailForwardText(d, text), html: d.html ? mailForwardHtml(d, d.html) : undefined, headers: extra });
        st.forwarded[fkey(d.id)] = new Date().toISOString();
        saveMailForward();
        sent++;
      } catch (e) {
        failed++;
        console.log('[mail-forward] 转发失败 ' + item.id + '：' + e.message);
      }
    }
    if (sent) console.log('[mail-forward] 已转发 ' + sent + ' 封邮件 → ' + MAIL_FORWARD_TO);
    return { ok: true, sent, failed, total: list.length, pending: pending.length, to: MAIL_FORWARD_TO };
  } catch (e) {
    console.log('[mail-forward] ' + e.message);
    return { ok: false, msg: e.message };
  } finally { mailForwardRunning = false; }
}
function startMailForwardLoop(){
  const run = () => {
    if (CLUSTER && !CLUSTER.isLeader()) return;
    forwardIncomingMail().catch(() => {});
  };
  setTimeout(run, 5000).unref();
  setInterval(run, 60 * 1000).unref();
}

// ============================================================
//  小游戏乐园：最高分与排行榜（存 data/arcade_scores.json）
// ============================================================
const ARCADE_FILE = path.join(DATA_DIR, 'arcade_scores.json');
const ARCADE_GAMES = {
  balloon:{}, '2048':{}, tetris:{}, breakout:{}, gomoku:{}, memory:{lower:true},
  minesweeper:{}, tictactoe:{}, shooter:{}, jump:{}, asteroid:{}, catch:{}, pong:{},
  simon:{}, slide15:{lower:true}, sokoban:{lower:true}, flappy:{}, whack:{},
  reaction:{lower:true}, lights:{lower:true}, rps:{}, math:{}, maze:{lower:true},
  runner:{}, laser:{}, target:{}, fish:{}, tug:{}, longjump:{}, basketball:{},
  penalty:{}, blackjack:{}, slots:{}, wheel:{}, hanoi:{lower:true}, sudoku:{lower:true},
  piano:{}, numbers:{lower:true}, curling:{}, ringtoss:{}, archery:{}, defense:{},
  pattern:{}, racing:{}, dice:{}, claw:{}, nail:{}, plinko:{}, stacking:{}, tank:{}
};
const ARCADE_NO_RANK = new Set(['gomoku','tictactoe','pong','rps','tug','blackjack']);
let arcadeScores = { games: {} };
function loadArcadeScores(){
  try {
    const raw = JSON.parse(fs.readFileSync(ARCADE_FILE, 'utf8'));
    arcadeScores = (raw && raw.games && typeof raw.games === 'object') ? { games: raw.games } : { games: {} };
  } catch { arcadeScores = { games: {} }; }
}
loadArcadeScores();
function saveArcadeScores(){
  try { atomicWrite(ARCADE_FILE, arcadeScores); }
  catch (e) { console.log('[arcade] 保存失败：' + e.message); }
}
function arcadeIdentity(req, visitorId){
  const me = authFromReq(req);
  if (me) return { key: 'u:' + me, name: String(me).slice(0, 24), guest: guests.has(me) };
  const vid = String(visitorId || '').trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(vid)) return null;
  const tag = (vid.replace(/[^A-Za-z0-9]/g, '').slice(-4) || '0000').toUpperCase();
  return { key: 'g:' + vid, name: '游客' + tag, guest: true };
}
function arcadeSort(game, list){
  const lower = !!(ARCADE_GAMES[game] && ARCADE_GAMES[game].lower);
  return list.sort((a, b) => lower
    ? (a.score - b.score || a.ts - b.ts)
    : (b.score - a.score || a.ts - b.ts));
}
function arcadeBoardView(game, meKey){
  const rec = (arcadeScores.games[game] && typeof arcadeScores.games[game] === 'object') ? arcadeScores.games[game] : {};
  let list = Object.entries(rec)
    .filter(([, r]) => r && typeof r.s === 'number' && Number.isFinite(r.s))
    .map(([key, r]) => ({ key, name: String(r.n || '玩家'), score: r.s, ts: Number(r.t) || 0 }));
  list = arcadeSort(game, list);
  const meIdx = meKey ? list.findIndex(x => x.key === meKey) : -1;
  const top = list.slice(0, 50).map((x, i) => ({ rank: i + 1, name: x.name, score: x.score, ts: x.ts, me: x.key === meKey }));
  return {
    top, total: list.length,
    me: meIdx >= 0 ? { rank: meIdx + 1, name: list[meIdx].name, score: list[meIdx].score } : null
  };
}

// ============================================================
//  在线客服：玩家网页留言 → 管理员后台回复（存 data/support_chats.json）
// ============================================================
const SUPPORT_FILE = path.join(DATA_DIR, 'support_chats.json');
let supportChats = { chats: {} };
function loadSupportChats(){
  try {
    const raw = JSON.parse(fs.readFileSync(SUPPORT_FILE, 'utf8'));
    supportChats = (raw && raw.chats && typeof raw.chats === 'object') ? { chats: raw.chats } : { chats: {} };
  } catch { supportChats = { chats: {} }; }
}
loadSupportChats();
function saveSupportChats(){
  try { atomicWrite(SUPPORT_FILE, supportChats); cloudBackup(); } catch (e) { console.log('[support] 保存失败：' + e.message); }
}
function newSupportChatId(){
  return 's' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
}
function findSupportByVisitor(visitorId){
  for (const c of Object.values(supportChats.chats)) if (c.visitorId === visitorId) return c;
  return null;
}
function supportChatView(c, forAdmin){
  if (!c) return null;
  const msgs = (c.messages || []).slice(-200).map(m => ({
    id: m.id, from: m.from, text: m.text, ts: m.ts, lang: m.lang || ''
  }));
  return {
    id: c.id, name: c.name || '访客',
    page: c.page || '',
    createdAt: c.createdAt, updatedAt: c.updatedAt,
    unreadUser: forAdmin ? 0 : (c.unreadUser || 0),
    unreadAdmin: forAdmin ? (c.unreadAdmin || 0) : 0,
    messages: msgs
  };
}
const supportLast = new Map();
function supportRateOk(visitorId){
  const now = Date.now();
  const last = supportLast.get(visitorId) || 0;
  if (now - last < 700) return false;
  supportLast.set(visitorId, now);
  if (supportLast.size > 2000){
    for (const [k, v] of supportLast) if (now - v > 10 * 60 * 1000) supportLast.delete(k);
  }
  return true;
}

function mailUsable(){
  if (REQUIRE_EMAIL_CODE === '0') return false;
  if (Date.now() < mailBrokenUntil) return false;
  if (mail.apiConfig()) return true;
  return REQUIRE_EMAIL_CODE === '1' && mail.isConfigured();
}

// —— 图片验证码：不依赖任何外部服务，4 个字符，10 分钟有效 ——
const captchas = new Map();
const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function captchaSvg(code){
  const w = 120, h = 40;
  let noise = '';
  for (let i = 0; i < 5; i++){
    const x1 = (Math.random()*w)|0, y1 = (Math.random()*h)|0;
    const x2 = (Math.random()*w)|0, y2 = (Math.random()*h)|0;
    noise += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#9aa6b2" stroke-width="1" opacity=".55"/>';
  }
  let chars = '';
  code.split('').forEach((ch, i) => {
    const x = 16 + i * 25, y = 28, rot = (Math.random()*24 - 12).toFixed(0);
    chars += '<text x="' + x + '" y="' + y + '" font-size="24" font-family="monospace" font-weight="bold" fill="#1f2937" transform="rotate(' + rot + ' ' + x + ' ' + y + ')">' + ch + '</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="100%" height="100%" fill="#eef2f7"/>' + noise + chars + '</svg>';
}
function newCaptcha(){
  for (const [k, v] of captchas) if (v.exp < Date.now()) captchas.delete(k);
  let code = '';
  for (let i = 0; i < 4; i++) code += CAPTCHA_CHARS[crypto.randomInt(CAPTCHA_CHARS.length)];
  const id = crypto.randomBytes(8).toString('hex');
  captchas.set(id, { code, exp: Date.now() + 10 * 60 * 1000 });
  return { id, svg: captchaSvg(code) };
}
function checkCaptcha(id, text){
  const rec = captchas.get(id);
  if (!rec) return false;
  captchas.delete(id);
  if (rec.exp < Date.now()) return false;
  return String(text || '').trim().toUpperCase() === rec.code;
}

// ============================================================
//  好友：关系 / 申请 / 私聊记录（存 data/friends.json，重启不丢）
//  friends[我] = [好友名...]
//  reqs[我]    = [{from, ts}]        —— 别人发给我、还没处理的申请
//  msgs['a|b'] = [{from, text, ts}]  —— 两个人的私聊记录（最多 100 条）
// ============================================================
const FRIENDS_FILE = path.join(DATA_DIR, 'friends.json');
let social = { friends:{}, reqs:{}, msgs:{}, likes:{}, likedBy:{} };
function loadSocial(){
  try {
    const raw = JSON.parse(fs.readFileSync(FRIENDS_FILE, 'utf8'));
    social = { friends: raw.friends || {}, reqs: raw.reqs || {}, msgs: raw.msgs || {}, likes: raw.likes || {}, likedBy: raw.likedBy || {} };
  } catch { social = { friends:{}, reqs:{}, msgs:{}, likes:{}, likedBy:{} }; }
}
loadSocial();
function saveSocial(){ atomicWrite(FRIENDS_FILE, social); cloudBackup(); }
function pairKey(a, b){ return [a, b].sort().join('|'); }

// —— 消息 id 与撤回 ——
// 私聊、群聊的每条消息都带一个短 id，撤回时靠它对上号；老数据没有 id，读的时候补上
const RECALL_TTL = 5 * 60 * 1000;   // 发出去 5 分钟内可以撤回
let msgSeq = 0;
function nextMid(){ msgSeq = (msgSeq + 1) % 1e7; return Date.now().toString(36) + '-' + msgSeq.toString(36); }
function ensureMsgIds(list){
  let changed = false;
  for (const m of list || []) if (m && !m.id){ m.id = nextMid(); changed = true; }
  return changed;
}

// 好友列表：官方账号与所有人默认互为好友（不用申请）
function friendListOf(u){
  const list = social.friends[u] || [];
  if (u !== OFFICIAL_NAME && accounts.has(OFFICIAL_NAME) && !list.includes(OFFICIAL_NAME))
    return [...list, OFFICIAL_NAME];
  return list;
}
function areFriends(a, b){ return friendListOf(a).includes(b); }
function addFriendPair(a, b){
  social.friends[a] = social.friends[a] || [];
  social.friends[b] = social.friends[b] || [];
  if (!social.friends[a].includes(b)) social.friends[a].push(b);
  if (!social.friends[b].includes(a)) social.friends[b].push(a);
}
// 私聊官方时的自动回复（同一个人 10 分钟内最多回一次，避免刷屏）
const OFFICIAL_AUTO_REPLY = '你好，我是本游戏的官方，发现什么 Bug 请联系邮箱：admin@snake-online.pc.ci，谢谢您对联机贪吃蛇的支持！';
const OFFICIAL_REPLY_GAP = 10 * 60 * 1000;
const officialReplyAt = new Map();   // 发送者 -> 上次自动回复时间
function maybeOfficialReply(from){
  if (from === OFFICIAL_NAME) return;
  if (Date.now() - (officialReplyAt.get(from) || 0) < OFFICIAL_REPLY_GAP) return;
  officialReplyAt.set(from, Date.now());
  const k = pairKey(from, OFFICIAL_NAME);
  const arr = social.msgs[k] = social.msgs[k] || [];
  // 欢迎语在打开聊天时就已经放进去了，这里再回一次就是重复的同一条
  if (arr.some(m => m.from === OFFICIAL_NAME && m.text === OFFICIAL_AUTO_REPLY)) return;
  const item = { id: nextMid(), from: OFFICIAL_NAME, text: OFFICIAL_AUTO_REPLY, key: 'officialHello', ts: Date.now() };
  arr.push(item);
  if (arr.length > 100) arr.splice(0, arr.length - 100);
  saveSocial();
  pushToUser(from, { t:'friend_msg', id: item.id, from: OFFICIAL_NAME, text: OFFICIAL_AUTO_REPLY, key: 'officialHello', ts: item.ts });
}
// 账号注销时，把它从别人的好友/申请/聊天里摘干净
function cleanupSocial(u){
  for (const k of Object.keys(social.friends)){
    social.friends[k] = social.friends[k].filter(x => x !== u);
    if (!social.friends[k].length) delete social.friends[k];
  }
  for (const k of Object.keys(social.reqs)){
    social.reqs[k] = social.reqs[k].filter(r => r.from !== u);
    if (!social.reqs[k].length) delete social.reqs[k];
  }
  for (const k of Object.keys(social.msgs)) if (k.split('|').includes(u)) delete social.msgs[k];
  if (social.likes) delete social.likes[u];
  if (social.likedBy){
    delete social.likedBy[u];
    for (const k of Object.keys(social.likedBy)) social.likedBy[k] = (social.likedBy[k] || []).filter(x => x !== u);
  }
  saveSocial();
}

// ============================================================
//  群组：每人最多建 5 个群，加入要申请，群主可踢人/解散
// ============================================================
const GROUPS_FILE = path.join(DATA_DIR, 'groups.json');
let groups = {};
function loadGroups(){
  try { groups = JSON.parse(fs.readFileSync(GROUPS_FILE, 'utf8')) || {}; } catch { groups = {}; }
}
loadGroups();
function saveGroups(){ atomicWrite(GROUPS_FILE, groups); cloudBackup(); }

// ============================================================
//  明文 JSON 快照：把论坛、群、Bug 反馈等原样推到私有数据仓库，
//  GitHub 上直接能看 forum.json / groups.json / bugs.json，也能手工捞回来
// ============================================================
const JSON_SYNC_GAP = 60000;      // 每分钟同步一次
let jsonSyncTimer = null, jsonSyncLast = 0, jsonSyncRunning = false;
const jsonSnapCache = new Map();

function jsonSnapFiles(){
  // 只推公开内容；users.json（密码哈希、邮箱、IP）和好友关系不进明文仓库
  return [
    ['scores.json', SCORES_FILE],
    ['groups.json', GROUPS_FILE],
    ['forum.json', path.join(DATA_DIR, 'forum.json')],
    ['bugs.json', path.join(DATA_DIR, 'bugs.json')],
    ['newyear.json', path.join(DATA_DIR, 'newyear.json')],
    ['support_chats.json', SUPPORT_FILE],
    ['ai_memory.json', AI_MEMORY_FILE]
  ];
}

async function putRepoFile(name, text){
  const api = `https://api.github.com/repos/${SEED_REPO}/contents/${name}`;
  for (let attempt = 0; attempt < 3; attempt++){
    const cur = await fetch(api, { headers: ghHeaders() });
    let sha = null;
    if (cur.ok){ try { sha = (await cur.json()).sha; } catch (e) {} }
    const body = { message: 'snapshot ' + name + ' ' + new Date().toISOString(), content: Buffer.from(text, 'utf8').toString('base64') };
    if (sha) body.sha = sha;
    const put = await fetch(api, { method: 'PUT', headers: ghHeaders(), body: JSON.stringify(body) });
    if (put.ok) return true;
    if (put.status === 409 && attempt < 2){ await new Promise(r => setTimeout(r, 800 + attempt * 1200)); continue; }
    console.log('[snapshot] 写入失败 ' + name + '：HTTP ' + put.status);
    return false;
  }
  return false;
}

async function syncJsonSnapshot(){
  if (!SEED_REPO || !GH_TOKEN || jsonSyncRunning) return;
  jsonSyncRunning = true;
  try {
    console.log('[snapshot] 同步 ' + SEED_REPO);
    for (const [name, src] of jsonSnapFiles()){
      try {
        if (!fs.existsSync(src)){ console.log('[snapshot] 跳过 ' + name + '：文件不存在'); continue; }
        const text = fs.readFileSync(src, 'utf8');
        if (!text.trim()) continue;
        const sig = crypto.createHash('sha1').update(text).digest('hex');
        if (jsonSnapCache.get(name) === sig) continue;
        if (await putRepoFile(name, text)){ jsonSnapCache.set(name, sig); console.log('[snapshot] 已同步 ' + name); }
      } catch (e) { console.log('[snapshot] 出错 ' + name + '：' + e.message); }
    }
  } finally { jsonSyncRunning = false; }
}

function scheduleJsonSnapshot(){
  if (!SEED_REPO || !GH_TOKEN) return;
  if (jsonSyncTimer) return;
  const wait = Math.max(1000, JSON_SYNC_GAP - (Date.now() - jsonSyncLast));
  jsonSyncTimer = setTimeout(function(){
    jsonSyncTimer = null;
    jsonSyncLast = Date.now();
    syncJsonSnapshot();
  }, wait);
}
const GROUP_MAX_OWNED = 5;
const GROUP_MSG_KEEP = 200;
function groupsOwnedBy(u){ return Object.values(groups).filter(g => g.owner === u); }
function isGroupMember(g, u){ return !!g && (g.members || []).includes(u); }
function groupBrief(g, u){
  return { id: g.id, name: g.name, owner: g.owner, count: (g.members || []).length,
           isOwner: g.owner === u, reqs: g.owner === u ? (g.reqs || []).length : 0 };
}
function newGroupId(){
  let id;
  do { id = 'g' + Math.random().toString(36).slice(2, 8); } while (groups[id]);
  return id;
}
function pushGroupMembers(g, msg, except){
  for (const m of g.members || []) if (m !== except) pushToUser(m, msg);
}
// 账号注销时把群里的痕迹清理干净：退群、撤回申请，群主注销则解散
function cleanupGroups(u){
  for (const id of Object.keys(groups)){
    const g = groups[id];
    if (g.owner === u){
      delete groups[id];
      pushGroupMembers(g, { t:'group_delete', id, name: g.name });
      continue;
    }
    const before = (g.members || []).length;
    g.members = (g.members || []).filter(x => x !== u);
    g.reqs = (g.reqs || []).filter(r => r.from !== u);
    if (g.members.length !== before) pushGroupMembers(g, { t:'group_member', id, name: g.name, from: u });
  }
  saveGroups();
}
// ============================================================
//  黑名单：封号时记下邮箱和注册 IP，禁止再用同一邮箱/IP 注册
// ============================================================
const BANNED_FILE = path.join(DATA_DIR, 'banned.json');
let banned = { emails: [], ips: [] };
function loadBanned(){
  try {
    const raw = JSON.parse(fs.readFileSync(BANNED_FILE, 'utf8'));
    banned = { emails: raw.emails || [], ips: raw.ips || [] };
  } catch { banned = { emails: [], ips: [] }; }
}
loadBanned();
function saveBanned(){ try { atomicWrite(BANNED_FILE, banned); } catch (e) { console.log('黑名单保存失败：' + e.message); } }
// 封号时调用：把该账号的邮箱和注册 IP 拉黑
function banAccount(a, ip){
  if (a && a.email && !banned.emails.includes(a.email)) banned.emails.push(a.email);
  const realIp = ip || (a && a.ip);
  if (realIp && !banned.ips.includes(realIp)) banned.ips.push(realIp);
  saveBanned();
}
// 注册前检查：命中黑名单就返回提示文字，没命中返回空串
function bannedHit(email, ip){
  if (email && banned.emails.includes(email)) return '这个邮箱以前有账号因违规被封，不能再注册了';
  if (ip && banned.ips.includes(ip)) return '这个网络下有账号因违规被封，换个网络试试，或联系管理员';
  return '';
}
// 只有从代理后面转发过来的请求才看 X-Forwarded-For，而且取最后一跳
// （第一段是客户端自己写的，可以随便伪造；最后一跳才是最近的代理填的）
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';
function clientIp(req){
  const sock = (req.socket && req.socket.remoteAddress) || '';
  if (!req.headers) return sock;
  // Cloudflare 会覆盖这个头，客户端伪造不了
  const cf = String(req.headers['cf-connecting-ip'] || '').trim();
  if (cf) return cf;
  if (!TRUST_PROXY) return sock;
  const xf = String(req.headers['x-forwarded-for'] || '').split(',').map(v => v.trim()).filter(Boolean);
  if (xf.length) return xf[xf.length - 1];
  const real = String(req.headers['x-real-ip'] || '').trim();
  return real || sock;
}

// 等长常数时间比较，验证码 / 密码一律用它
function safeEq(a, b){
  const ba = Buffer.from(String(a == null ? '' : a));
  const bb = Buffer.from(String(b == null ? '' : b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// —— 人机验证 ——
// 两套都支持：极验 GeeTest v4 优先，没配就退回 hCaptcha。
// 只有成对配齐才算启用（ID + KEY），避免只填一半导致前端显示组件、服务端却不校验。
const HCAPTCHA_SITE_KEY = process.env.HCAPTCHA_SITE_KEY || '';
const HCAPTCHA_SECRET = process.env.HCAPTCHA_SECRET || '';
const GEETEST_ID = process.env.GEETEST_ID || '';
const GEETEST_KEY = process.env.GEETEST_KEY || '';
const CAPTCHA_PROVIDER = (GEETEST_ID && GEETEST_KEY) ? 'geetest'
  : ((HCAPTCHA_SITE_KEY && HCAPTCHA_SECRET) ? 'hcaptcha' : 'none');

function postFormOnce(urlStr, fields, extraHeaders){
  return new Promise(resolve => {
    let u;
    try { u = new URL(urlStr); } catch (_) { return resolve(null); }
    const data = new URLSearchParams(fields).toString();
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + (u.search || ''),
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(data),
        ...(extraHeaders || {})
      },
      timeout: 8000
    }, res => {
      let buf = '';
      res.on('data', c => { buf += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(buf)); } catch (_) { resolve({ __status: res.statusCode, __raw: buf.slice(0, 200) }); }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.write(data);
    req.end();
  });
}

async function verifyCaptcha(token, ip){
  if (!HCAPTCHA_SECRET) return true;        // 没配置就跳过
  // 没带票据：前端没渲染出验证码、没做验证、或者被脚本直接调接口，一律拒绝。
  // 和以前一样，必须真的完成人机验证才放行（前端会提示「请先完成人机验证」）。
  if (!token) return false;
  const r = await postFormOnce('https://api.hcaptcha.com/siteverify', {
    secret: HCAPTCHA_SECRET,
    response: String(token),
    remoteip: ip || '',
    sitekey: HCAPTCHA_SITE_KEY
  });
  const ok = !!(r && r.success === true);
  // 校验失败时把 hCaptcha 的 error-codes 打进日志，免得只能猜是「过期」还是「重复使用」
  if (!ok) console.log('hCaptcha 校验未通过: ' + JSON.stringify((r && r['error-codes']) || r || 'no-response'));
  return ok;
}

// 极验 v4 二次校验：sign_token = HMAC-SHA256(captcha_key, lot_number)
// 文档：https://docs.geetest.com/gt4/deploy/server/node
async function verifyGeeTest(g, ip){
  if (CAPTCHA_PROVIDER !== 'geetest') return true;
  if (!g || !g.lot_number || !g.captcha_output || !g.pass_token || !g.gen_time) return false;
  const sign_token = crypto.createHmac('sha256', GEETEST_KEY).update(String(g.lot_number), 'utf8').digest('hex');
  const r = await postFormOnce('https://gcaptcha4.geetest.com/validate?captcha_id=' + encodeURIComponent(GEETEST_ID), {
    lot_number: String(g.lot_number),
    captcha_output: String(g.captcha_output),
    pass_token: String(g.pass_token),
    gen_time: String(g.gen_time),
    sign_token
  });
  // 注意：响应里的 status 只是「这次接口调用成不成功」，真正表示验证结果的是 result。
  // 写成 result||status 会让任何假票据都通过（status 总是 success），这里只能认 result。
  const ok = !!(r && r.result === 'success');
  // 校验失败时把极验给的原因打出来（比如 captcha_id 不对、票据过期、重复使用）
  if (!ok) console.log('GeeTest 校验未通过: ' + JSON.stringify(r || 'no-response'));
  // 降级策略：只有「连不上极验」和「极验自己 5xx」才放行，
  // 4xx（captcha_id 配错、票据被伪造）照拦，免得配置写错时验证形同虚设。
  const status = (r && r.__status) || 0;
  if (!r || status >= 500) {
    console.log('GeeTest 接口不可用（' + (r ? 'HTTP ' + status : '网络错误') + '），本次按放行处理');
    return true;
  }
  return ok;
}

// 统一入口：按当前启用的厂商校验
async function verifyHuman(body, ip){
  if (CAPTCHA_PROVIDER === 'geetest') return verifyGeeTest(body && body.geetest, ip);
  return verifyCaptcha(body && body.hcaptcha, ip);
}

// ============================================================
//  第三方快捷登录：Microsoft / Google / GitHub / QQ
//  配了 CLIENT_ID + CLIENT_SECRET 才启用，没配的按钮前端不显示
//  Apple 不做：邮箱是私密转发地址（@privaterelay.appleid.com），
//  而且 client_secret 要现签 ES256 JWT，收益很低
// ============================================================
const OAUTH_BASE = (process.env.PUBLIC_BASE_URL || 'https://snake-online.pc.ci').replace(/\/+$/, '');
const OAUTH_RETURN_HOSTS = new Set([
  'snake-online.pc.ci',
  'www.snake-online.pc.ci',
  'snake-online.us.ci',
  'snake-online.hostless.app',
  '37jufc1enq2k6cj3uvh.traesite.cn',
  'localhost',
  '127.0.0.1'
]);
const OAUTH_PROVIDERS = {
  microsoft: {
    id: process.env.MICROSOFT_CLIENT_ID || '',
    secret: process.env.MICROSOFT_CLIENT_SECRET || '',
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'openid email profile User.Read'
  },
  google: {
    id: process.env.GOOGLE_CLIENT_ID || '',
    secret: process.env.GOOGLE_CLIENT_SECRET || '',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile'
  },
  github: {
    id: process.env.GITHUB_CLIENT_ID || '',
    secret: process.env.GITHUB_CLIENT_SECRET || '',
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email'
  },
  qq: {
    id: process.env.QQ_APP_ID || process.env.QQ_CLIENT_ID || '',
    secret: process.env.QQ_APP_KEY || process.env.QQ_CLIENT_SECRET || '',
    authUrl: 'https://graph.qq.com/oauth2.0/authorize',
    tokenUrl: 'https://graph.qq.com/oauth2.0/token',
    scope: 'get_user_info'
  }
};
function oauthReady(p){ const c = OAUTH_PROVIDERS[p]; return !!(c && c.id && c.secret); }
const oauthStates = new Map();   // state -> {p, ret, exp}，防止伪造回调
const oauthTickets = new Map();  // 一次性票据 -> 登录用户，避免 token 出现在地址栏

function getJsonOnce(urlStr, headers){
  return new Promise(resolve => {
    let u;
    try { u = new URL(urlStr); } catch (_) { return resolve(null); }
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + (u.search || ''),
      method: 'GET',
      headers: { 'Accept':'application/json', 'User-Agent':'snake-online', ...(headers || {}) },
      timeout: 8000
    }, res => {
      let buf = '';
      res.on('data', c => { buf += c; });
      res.on('end', () => { try { resolve(JSON.parse(buf)); } catch (_) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.end();
  });
}

function getTextOnce(urlStr){
  return new Promise(resolve => {
    let u;
    try { u = new URL(urlStr); } catch (_) { return resolve(''); }
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + (u.search || ''),
      method: 'GET',
      headers: { 'Accept':'*/*', 'User-Agent':'snake-online' },
      timeout: 8000
    }, res => {
      let buf = '';
      res.on('data', c => { buf += c; });
      res.on('end', () => resolve(buf));
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
    req.end();
  });
}
// QQ 的不少接口返回 JSONP（callback( {...} );）或 querystring，这里一并兼容
function parseLooseJson(buf){
  if (!buf) return null;
  try { return JSON.parse(buf); } catch (_) {}
  const m = String(buf).match(/callback\s*\(\s*([\s\S]*?)\s*\)\s*;?\s*$/);
  if (m){ try { return JSON.parse(m[1]); } catch (_) {} }
  if (String(buf).includes('=')){
    const o = {};
    new URLSearchParams(String(buf).trim()).forEach((v, k) => { o[k] = v; });
    if (o.access_token || o.openid) return o;
  }
  return null;
}
async function qqGetJson(urlStr){
  return parseLooseJson(await getTextOnce(urlStr));
}

// 各平台拿资料：QQ 没有邮箱，返回 openid + 昵称
async function oauthProfile(p, token, conf){
  if (p === 'qq'){
    const me = await qqGetJson('https://graph.qq.com/oauth2.0/me?' + new URLSearchParams({ access_token: token, fmt: 'json' }).toString());
    const openid = me && me.openid;
    if (!openid) return null;
    const info = await qqGetJson('https://graph.qq.com/user/get_user_info?' + new URLSearchParams({
      access_token: token,
      oauth_consumer_key: (conf && conf.id) || '',
      openid
    }).toString()) || {};
    return { email: '', name: String(info.nickname || '').trim(), oauthId: String(openid) };
  }
  if (p === 'google'){
    const j = await getJsonOnce('https://www.googleapis.com/oauth2/v3/userinfo', { Authorization: 'Bearer ' + token }) || {};
    if (!j.email || j.email_verified === false) return null;
    return { email: normalizeEmail(j.email), name: j.name || '' };
  }
  if (p === 'microsoft'){
    const j = await getJsonOnce('https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName', { Authorization: 'Bearer ' + token }) || {};
    const email = j.mail || j.userPrincipalName || '';
    if (!EMAIL_RE.test(email)) return null;
    return { email: normalizeEmail(email), name: j.displayName || '' };
  }
  if (p === 'github'){
    const j = await getJsonOnce('https://api.github.com/user', { Authorization: 'Bearer ' + token, 'Accept': 'application/vnd.github+json' }) || {};
    const list = await getJsonOnce('https://api.github.com/user/emails', { Authorization: 'Bearer ' + token, 'Accept': 'application/vnd.github+json' });
    const arr = Array.isArray(list) ? list : [];
    const pick = arr.find(e => e.primary && e.verified) || arr.find(e => e.verified);
    const email = pick ? pick.email : '';
    if (!EMAIL_RE.test(email)) return null;
    return { email: normalizeEmail(email), name: j.name || j.login || '' };
  }
  return null;
}

function accountByEmail(email){
  if (!email) return '';
  for (const [u, a] of accounts) if (a.email === email) return u;
  return '';
}
// 用邮箱前缀当昵称，重名就加数字，实在不行随机
function usernameFromEmail(email, name){
  let base = String(name || email.split('@')[0] || '').replace(/[^0-9A-Za-z_\u4e00-\u9fa5]/g, '');
  if (base.length < 2) base = email.split('@')[0].replace(/[^0-9A-Za-z_]/g, '');
  if (base.length < 2) base = 'player';
  base = base.slice(0, 14);
  for (let i = 1; i <= 999; i++){
    const cand = i === 1 ? base : base + i;
    if (!accounts.has(cand) && !guests.has(cand) && cand !== OFFICIAL_NAME && !hasBannedWord(cand)) return cand;
  }
  return 'player' + crypto.randomBytes(3).toString('hex');
}

function oauthRedirect(res, location){
  res.writeHead(302, { 'Location': location, 'Cache-Control': 'no-store' });
  res.end();
}
function oauthBack(res, ret, reason){
  return oauthRedirect(res, ret + (ret.includes('?') ? '&' : '?') + 'oauth=' + reason);
}

async function handleOauth(req, res, urlPath){
  // 前端用一次性票据换登录态（避免 token 出现在地址栏/历史记录里）
  if (urlPath === '/api/oauth/exchange' && req.method === 'POST'){
    const body = await readBody(req);
    const code = String(body.code || '');
    const t = oauthTickets.get(code);
    if (!t || t.exp < Date.now()){
      return sendJSON(res, 400, { ok:false, msg:'登录已过期，请重试', key:'oauthFail' });
    }
    oauthTickets.delete(code);
    const a = accounts.get(t.user);
    if (!accountActivated(a)) {
      return sendJSON(res, 403, { ok:false, msg:'账号还没有激活，请先点击激活邮件里的链接', key:'needActivate', user:t.user });
    }
    if (a && a.totpEnabled){
      const ticket = crypto.randomBytes(18).toString('hex');
      totpTickets.set(ticket, { u: t.user, exp: Date.now() + TOTP_TICKET_TTL, tries: 0, force: t.user === OFFICIAL_NAME });
      for (const [k, v] of totpTickets) if (v.exp < Date.now()) totpTickets.delete(k);
      return sendJSON(res, 200, { ok:false, needTotp:true, ticket, msg:'请输入验证器 App 中的 6 位验证码', key:'needTotp' });
    }
    const token = newToken(t.user, req);

    if (!token) return sendJSON(res, 403, { ok:false, msg:'官方账号只能在授权设备上登录', key:'officialGuard' });
    return sendJSON(res, 200, { ok:true, token, user:t.user, muteLeft: muteLeftOf(t.user) }, { 'Set-Cookie': authCookie(token, req) });
  }

  const m = urlPath.match(/^\/api\/oauth\/([a-z]+)\/(start|callback)$/);
  if (!m || req.method !== 'GET'){ res.writeHead(404, { 'Content-Type':'text/plain; charset=utf-8' }); return res.end('404'); }
  const p = m[1], kind = m[2];
  if (!oauthReady(p)){
    res.writeHead(400, { 'Content-Type':'text/html; charset=utf-8' });
    return res.end('<meta charset="utf-8"><p style="font:16px sans-serif;padding:24px">这个登录方式还没配置，请联系管理员。</p>');
  }
  const conf = OAUTH_PROVIDERS[p];
  const redirectUri = OAUTH_BASE + '/api/oauth/' + p + '/callback';

  if (kind === 'start'){
    let ret = String(new URL(req.url, 'http://x').searchParams.get('return') || '');
    try {
      const ru = new URL(ret);
      if (!/^https?:$/.test(ru.protocol) || !OAUTH_RETURN_HOSTS.has(ru.hostname)) ret = '';
    } catch (_) { ret = ''; }
    if (!ret) ret = OAUTH_BASE + '/mobile/login';

    const state = crypto.randomBytes(16).toString('hex');
    oauthStates.set(state, { p, ret, exp: Date.now() + 5 * 60 * 1000 });
    if (oauthStates.size > 500){ for (const [k, v] of oauthStates) if (v.exp < Date.now()) oauthStates.delete(k); }

    const params = new URLSearchParams({
      client_id: conf.id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: conf.scope,
      state
    });
    if (p === 'google') params.set('prompt', 'select_account');
    if (p === 'microsoft') params.set('response_mode', 'query');
    return oauthRedirect(res, conf.authUrl + '?' + params.toString());
  }

  // 回调：先验 state，再换 token，再拿邮箱
  const state = String(new URL(req.url, 'http://x').searchParams.get('state') || '');
  const ent = oauthStates.get(state);
  oauthStates.delete(state);
  if (!ent || ent.exp < Date.now() || ent.p !== p) return oauthRedirect(res, OAUTH_BASE + '/mobile/login?oauth=state');
  const ret = ent.ret;
  const q = new URL(req.url, 'http://x').searchParams;
  if (q.get('error')) return oauthBack(res, ret, 'denied');
  const code = String(q.get('code') || '');
  if (!code) return oauthBack(res, ret, 'nocode');

  const tokenFields = {
    client_id: conf.id,
    client_secret: conf.secret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri
  };
  const tr = p === 'qq'
    ? await qqGetJson(conf.tokenUrl + '?' + new URLSearchParams({ ...tokenFields, fmt: 'json' }).toString())
    : await postFormOnce(conf.tokenUrl, tokenFields, p === 'github' ? { 'Accept': 'application/json' } : null);
  const at = tr && tr.access_token;
  if (!at) return oauthBack(res, ret, 'token');

  const prof = await oauthProfile(p, at, conf);
  if (!prof) return oauthBack(res, ret, 'email');

  const ip = clientIp(req);
  const banMsg = bannedHit(prof.email || '', ip);
  if (banMsg) return oauthBack(res, ret, 'banned');

  let user = '';
  if (prof.oauthId){
    for (const [u, a] of accounts) if (a.oauth === p && a.oauthId === prof.oauthId){ user = u; break; }
  }
  if (!user && prof.email) user = accountByEmail(prof.email);
  if (!user){
    user = usernameFromEmail(prof.email || 'oauth@local', prof.name);
    const { hash, salt } = hashPass(crypto.randomBytes(12).toString('hex'));
    const needAct = !!(prof.email && mailSendable());
    accounts.set(user, { hash, salt, email: prof.email || '', ip, oauth: p, oauthId: prof.oauthId || '', activatedAt: needAct ? 0 : 1 });
    saveUsers();
  } else if (prof.oauthId){
    const a = accounts.get(user);
    if (a && (a.oauthId !== prof.oauthId || a.oauth !== p)){
      a.oauth = p; a.oauthId = prof.oauthId;
      if (!a.email && prof.email) a.email = prof.email;
      saveUsers();
    }
  }

  const oacc = accounts.get(user);
  if (!accountActivated(oacc)){
    if (oacc && oacc.email) sendActivationEmail(user, oacc.email, langFromReq(req, 'zh-CN')).catch(() => {});
    return oauthBack(res, ret, 'needActivate');
  }
  const ticket = crypto.randomBytes(18).toString('hex');
  oauthTickets.set(ticket, { user, exp: Date.now() + 60 * 1000 });
  if (oauthTickets.size > 500){ for (const [k, v] of oauthTickets) if (v.exp < Date.now()) oauthTickets.delete(k); }
  return oauthRedirect(res, ret + (ret.includes('?') ? '&' : '?') + 'oauthCode=' + ticket);
}

// ============================================================
//  手机号验证码登录已移除：短信服务要花钱，后门 SMS_DEV_ECHO 也有风险。
// ============================================================
// 我和某人的关系：friend 好友 / outgoing 我已申请 / incoming 他申请了我 / '' 陌生人
function relationOf(me, other){
  if (areFriends(me, other)) return 'friend';
  if ((social.reqs[me] || []).some(r => r.from === other)) return 'incoming';
  if ((social.reqs[other] || []).some(r => r.from === me)) return 'outgoing';
  return '';
}
function bestOf(u){ const s = leaderboard.find(x => x.u === u); return s ? s.s : 0; }

// 官方账号不上榜：它只用来发公告、当管理员，成绩不参与排行
const OFFICIAL_BEST = 0;
function ensureOfficialScore(){
  const before = leaderboard.length;
  leaderboard = leaderboard.filter(x => x.u !== OFFICIAL_NAME);
  if (leaderboard.length !== before) saveScores();
}

// 在线连接：同一个账号可能电脑和手机同时开着
const socketsByUser = new Map();
function isOnline(u){ return socketsByUser.has(u); }
function addSocket(ws){
  let set = socketsByUser.get(ws.user);
  if (!set){ set = new Set(); socketsByUser.set(ws.user, set); }
  set.add(ws);
  if (set.size === 1) notifyFriendsPresence(ws.user, true);
}
function removeSocket(ws){
  const set = socketsByUser.get(ws.user);
  if (!set) return;
  set.delete(ws);
  if (!set.size){ socketsByUser.delete(ws.user); notifyFriendsPresence(ws.user, false); }
}
function pushToUser(u, obj){
  const set = socketsByUser.get(u);
  if (!set) return;
  const s = JSON.stringify(obj);
  for (const ws of set) ws.sendText(s);
}
function notifyFriendsPresence(u, online){
  for (const f of friendListOf(u)) pushToUser(f, { t:'presence', user:u, online });
}

// scrypt 密码哈希（使用 Node 内置 crypto，不依赖第三方包）
function hashPass(pass){
  const salt = crypto.randomBytes(16).toString('base64');
  const hash = crypto.scryptSync(pass, salt, 32, { cost: 16384, blockSize: 8, parallelization: 1 }).toString('base64');
  return { hash, salt };
}
function verifyPass(pass, salt, hash){
  try {
    const h = crypto.scryptSync(pass, salt, 32, { cost: 16384, blockSize: 8, parallelization: 1 }).toString('base64');
    return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(hash));
  } catch { return false; }
}
// 账号不存在时也做一次同等开销的 scrypt，避免通过响应时间探测用户名是否存在
const DUMMY_PASS = hashPass('snake-online-dummy-password');

// —— TOTP 两步验证（RFC 6238，兼容 Google Authenticator / 1Password）——
const TOTP_B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf){
  let bits = 0, value = 0, out = '';
  for (const byte of buf){
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5){ out += TOTP_B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += TOTP_B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(s){
  const clean = String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0; const out = [];
  for (const ch of clean){
    const idx = TOTP_B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8){ out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function totpCode(secret, step){
  const key = base32Decode(secret);
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(Math.floor(step / 0x100000000), 0);
  counter.writeUInt32BE(step >>> 0, 4);
  const mac = crypto.createHmac('sha1', key).update(counter).digest();
  const off = mac[mac.length - 1] & 0x0f;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 1000000).padStart(6, '0');
}
function verifyTotp(secret, token, window = 1){
  const code = String(token || '').replace(/[^0-9]/g, '');
  if (!secret || code.length !== 6) return false;
  const step = Math.floor(Date.now() / 30000);
  for (let d = -window; d <= window; d++){
    const want = totpCode(secret, step + d);
    try { if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(want))) return true; } catch {}
  }
  return false;
}
function newTotpSecret(){ return base32Encode(crypto.randomBytes(20)); }
function totpUri(user, secret){
  const issuer = 'Snake Online';
  const label = issuer + ':' + user;
  return 'otpauth://totp/' + encodeURIComponent(label) + '?secret=' + secret + '&issuer=' + encodeURIComponent(issuer) + '&algorithm=SHA1&digits=6&period=30';
}
const totpTickets = new Map(); // 一次性票据：密码/邮箱验证通过后，TOTP 通过才发令牌
const TOTP_TICKET_TTL = 5 * 60 * 1000;

// token 管理：Map<token, username>
const tokens = new Map();
// 官方账号两步登录用的一次性票据：密码通过后先给票据，密钥对了才换令牌
const officialTickets = new Map();
const cliLogins = new Map();      // CLI 浏览器授权登录：id -> {secret, exp, approved, token, user, guest}
// 游客：只存在内存里，重启就没了（不写 users.json，不进排行榜，不改好友数据）
const guests = new Set();
// 游客名以前只进不出，长期运行会越攒越多。这里记住最近活跃时间，
// 掉线超过 6 小时就回收身份并作废它的令牌，让集合和 tokens 都能被回收。
const guestSeen = new Map();
const GUEST_TTL = 6 * 3600 * 1000;
function isGuest(u){ return guests.has(u); }
function touchGuest(u){
  if (u && guests.has(u)) guestSeen.set(u, Date.now());
}
function sweepGuests(){
  const now = Date.now();
  for (const u of [...guests]){
    if (isOnline(u)){ guestSeen.set(u, now); continue; }
    if (now - (guestSeen.get(u) || 0) < GUEST_TTL) continue;
    guests.delete(u);
    guestSeen.delete(u);
    if (CLUSTER) { try { CLUSTER.forgetGuest(u); } catch {} }
    for (const [t, name] of tokens) if (name === u){ tokens.delete(t); tokenTs.delete(t); }
  }
}
setInterval(sweepGuests, 30 * 60 * 1000).unref();
function newGuestName(lang){
  const prefix = String(lang || '').toLowerCase().startsWith('en') ? 'Guest' : '游客';
  for (let i = 0; i < 50; i++){
    const n = prefix + crypto.randomInt(1000, 10000);
    if (!accounts.has(n) && !guests.has(n) && n !== OFFICIAL_NAME) return n;
  }
  return prefix + Date.now().toString().slice(-6);
}
const tokenTs = new Map();          // token -> 签发时间
const TOKEN_TTL = 30 * 24 * 3600 * 1000;   // 30 天不用就失效

function loadTokens(){
  try {
    if (!fs.existsSync(TOKENS_FILE)) return;
    const list = JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8'));
    if (!Array.isArray(list)) return;
    tokens.clear(); tokenTs.clear();
    for (const row of list){
      if (!Array.isArray(row)) continue;
      const [t, u, ts] = row;
      if (!t || !u) continue;
      if (!accounts.has(u) && u !== OFFICIAL_NAME) continue;
      if (ts && Date.now() - ts > TOKEN_TTL) continue;
      tokens.set(t, u); tokenTs.set(t, ts || Date.now());
    }
  } catch {}
}
function saveTokens(){
  try {
    const list = [...tokens.entries()].filter(([,u])=>accounts.has(u)||u===OFFICIAL_NAME).map(([t,u])=>[t,u,tokenTs.get(t)||0]);
    atomicWrite(TOKENS_FILE, JSON.stringify(list));
  } catch {}
}
function newToken(user, req, force){
  // 官方账号不给门禁外的请求发令牌；force 只给「管理员密钥已校验通过」的路径用
  if (user === OFFICIAL_NAME && !force && !officialAllowed(req)) return null;
  const t = crypto.randomBytes(24).toString('hex');
  tokens.set(t, user);
  tokenTs.set(t, Date.now());
  if (CLUSTER) { try { CLUSTER.rememberToken(t, user, tokenTs.get(t)); } catch {} }
  saveTokens(); cloudBackup();
  return t;
}

// 取 token 对应的用户，顺手处理过期
function tokenUser(t){
  if (!t) return null;
  const u = tokens.get(t);
  if (!u) return null;
  const ts = tokenTs.get(t) || 0;
  if (ts && Date.now() - ts > TOKEN_TTL){
    tokens.delete(t); tokenTs.delete(t);
    if (CLUSTER) { try { CLUSTER.forgetToken(t); } catch {} }
    saveTokens();
    return null;
  }
  return u;
}

// —— 等级：按累计经验（每局得分累加）升级 ——
// 从 L 级升到 L+1 级需要 10×L 经验；升到 L 级总共需要 5×(L-1)×L 经验
function levelOf(xp){
  xp = Math.max(0, Math.floor(Number(xp) || 0));
  let lv = Math.max(1, Math.floor((1 + Math.sqrt(1 + xp * 0.8)) / 2));
  while (5 * lv * (lv + 1) <= xp) lv++;
  while (lv > 1 && 5 * (lv - 1) * lv > xp) lv--;
  return { lv, xp, base: 5 * (lv - 1) * lv, next: 5 * lv * (lv + 1) };
}
function xpOf(u){ const a = accounts.get(u); return a ? (a.xp || 0) : 0; }
// 官方账号固定满级展示：Lv.1000
function levelOfUser(u){
  if (isOfficial(u)){ const base = 5 * 999 * 1000; return { lv: 1000, xp: base, base: base, next: base + 5000 }; }
  return levelOf(xpOf(u));
}
function lvOf(u){ return (accounts.has(u) || isOfficial(u)) ? levelOfUser(u).lv : 0; }

// 只写年度报告统计（局数/得分/时长/死因/皮肤/模式），不碰经验值和排行榜
function recordAnnualRound(acc, score, sec, meta, now){
  if (!acc) return false;
  score = Math.max(0, Math.floor(Number(score) || 0));
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  if (score <= 0 && sec < 5) return false;
  const m = meta || {};
  const ts = Number(now) || Date.now();
  const ys = yearStatsOf(acc, ts, true);
  ys.g = (Number(ys.g) || 0) + 1;
  ys.sc = (Number(ys.sc) || 0) + score;
  if (score > (Number(ys.b) || 0)) ys.b = score;
  ys.sec = (Number(ys.sec) || 0) + sec;
  if (!Array.isArray(ys.d)) ys.d = [];
  const dk = dayKey(new Date(ts));
  if (!ys.d.includes(dk)) ys.d.push(dk);
  if (m.reason){
    if (!ys.dr || typeof ys.dr !== 'object') ys.dr = {};
    const rk = deathReasonKey(m.reason);
    ys.dr[rk] = (Number(ys.dr[rk]) || 0) + 1;
  }
  if (m.skin){
    if (!ys.sk || typeof ys.sk !== 'object') ys.sk = {};
    const sk = String(m.skin).slice(0, 24);
    ys.sk[sk] = (Number(ys.sk[sk]) || 0) + 1;
  }
  if (m.mode){
    if (!ys.md || typeof ys.md !== 'object') ys.md = {};
    const md = String(m.mode).slice(0, 16);
    ys.md[md] = (Number(ys.md[md]) || 0) + 1;
  }
  if (!ys.f) ys.f = ts;
  ys.l = ts;
  return true;
}

function updateScore(user, score, meta){
  score = Math.max(0, Math.floor(Number(score) || 0));
  if (!user) return;
  if (isGuest(user)) return;   // 游客的成绩不进排行榜
  const acc = accounts.get(user);
  const m = meta || {};
  const sec = Math.max(0, Math.floor(Number(m.sec) || 0));
  const countRound = score > 0 || sec >= 5;
  let usersChanged = false, scoresChanged = false;
  if (acc && countRound){
    if (recordAnnualRound(acc, score, sec, m, Date.now())) usersChanged = true;
  }
  if (score > 0){
    // 每局得分累加为经验，用来升级
    if (acc){ acc.xp = (Number(acc.xp) || 0) + score; accounts.set(user, acc); usersChanged = true; }
    let found = false;
    for (const entry of leaderboard){
      if (entry.u === user){
        if (score > entry.s){ entry.s = score; scoresChanged = true; }
        found = true;
        break;
      }
    }
    if (!found){
      leaderboard.push({ u: user, s: score });
      scoresChanged = true;
    }
    if (scoresChanged){
      leaderboard.sort((a,b)=>b.s-a.s);
      leaderboard = leaderboard.slice(0, 50);
    }
  }
  if (scoresChanged) saveScores();
  if (usersChanged) saveUsers();
}

// ============================================================
//  Room 类（游戏房间）
// ============================================================
class Room {
  constructor(id, name, owner, pass, opts){
    const o = opts || {};
    this.id = id;
    this.name = name;
    this.owner = owner;
    this.pass = pass || null;
    this.players = new Map(); // id -> player
    this.foods = [];
    this.isSolo = false;      // 单人房：不显示在房间列表里，别人也进不来
    this.isPermanent = !!o.permanent; // 永久公共房：空了也不销毁
    this.cols = o.cols || COLS;
    this.rows = o.rows || ROWS;
    this.maxPlayers = o.maxPlayers || MAX_PLAYERS_PER_ROOM;
    this.foodTarget = o.foodTarget || FOOD_TARGET;
    this.foodMax = o.foodMax || FOOD_MAX;
    this.tickMs = 200;
    this.tick = 0;
    this.nextPlayerId = 1;
    this.timer = setInterval(() => this.step(), this.tickMs);
    // 每 30s 心跳
    this.hbTimer = setInterval(() => {
      const now = Date.now();
      for (const p of this.players.values()){
        p.ws.ping();
        if (now - p.ws.lastSeen > 75000) p.ws.close();
      }
    }, 30000);
  }
  hasPassword(){ return !!this.pass; }
  get count(){ return this.players.size; }

  // —— 食物 / 出生点 ——
  cellOccupied(x,y){
    for (const p of this.players.values()){
      if (!p.alive) continue;
      for (const s of p.body) if (s.x===x && s.y===y) return true;
    }
    for (const f of this.foods) if (f.x===x && f.y===y) return true;
    return false;
  }
  // 加速卡用：这一格是否完全空着（不越界、没食物、没任何蛇身）
  cellFreeFor(pos){
    if (pos.x<0||pos.y<0||pos.x>=this.cols||pos.y>=this.rows) return false;
    if (this.foods.some(f=>f.x===pos.x&&f.y===pos.y)) return false;
    for (const q of this.players.values()){
      if (!q.alive) continue;
      for (let i=0;i<q.body.length;i++) if (q.body[i].x===pos.x&&q.body[i].y===pos.y) return false;
    }
    return true;
  }
  spawnFood(){
    for (let i=0;i<200;i++){
      const x=randInt(this.cols), y=randInt(this.rows);
      if (!this.cellOccupied(x,y)) { this.foods.push({x,y}); return; }
    }
  }
  // 这一格是不是还压在某条活蛇身上（死者的尸体不算，那些格子本来就要变成食物）
  bodyOfLiving(x, y, exceptId){
    for (const q of this.players.values()){
      if (!q.alive || q.id === exceptId) continue;
      for (let i=0;i<q.body.length;i++) if (q.body[i].x===x && q.body[i].y===y) return true;
    }
    return false;
  }
  // 死亡掉落：蛇尸体每隔一节变成食物（上限 FOOD_MAX）
  dropFoodFromBody(p){
    for (let i=0;i<p.body.length;i+=2){
      if (this.foods.length >= this.foodMax) break;
      const s = p.body[i];
      // 压在别的活蛇身下的格子吃不到，别生成食物白占位
      if (this.bodyOfLiving(s.x, s.y, p.id)) continue;
      if (!this.foods.some(f=>f.x===s.x&&f.y===s.y)) this.foods.push({x:s.x,y:s.y});
    }
  }
  // 击杀夺道具：撞死带道具的人，有 5% 概率从他背包里夺走 1 件（从死者扣，不凭空生成）
  handleKillDrop(victim, killerId){
    if (!victim || !killerId) return;
    if (victim.isBot || isGuest(victim.name)) return;
    const killer = this.players.get(killerId);
    if (!killer || killer.isBot || isGuest(killer.name)) return;
    if (!this._dropCd) this._dropCd = new Map();
    const ckey = victim.name + '>' + killer.name;
    const now = Date.now();
    if (now - (this._dropCd.get(ckey) || 0) < 60000) return; // 同一对玩家 60 秒内只触发一次
    if (Math.random() >= KILL_DROP_RATE) return;
    const sku = invRollDrop(victim.name);
    if (!sku) return;
    if (!invTake(victim.name, sku, 1)) return;
    invAdd(killer.name, sku, 1);
    this._dropCd.set(ckey, now);
    const label = ITEM_NAMES[sku] || sku;
    const msg = killer.name + ' 撞死了 ' + victim.name + '，夺走 1 张' + label;
    try { this.broadcast(JSON.stringify({ t:'sys', msg, key:'killDrop', args:{ killer:killer.name, victim:victim.name, item:label } })); } catch {}
    try { if (killer.ws) killer.ws.sendText(JSON.stringify({ t:'inventory', items: invGet(killer.name) })); } catch {}
    try { if (victim.ws) victim.ws.sendText(JSON.stringify({ t:'inventory', items: invGet(victim.name) })); } catch {}
  }
  findSpawn(minLen){
    const need = Math.max(START_LEN, minLen || 0) + 2;
    for (let i=0;i<300;i++){
      const x=6+randInt(this.cols-12), y=2+randInt(this.rows-4);
      let ok=true;
      for (let k=0;k<need;k++) if (x-k<0 || this.cellOccupied(x-k,y)) { ok=false; break; }
      if (ok) return {x,y};
    }
    return {x:6, y:randInt(this.rows-4)+2};
  }
  resetPlayer(p){
    const c = this.findSpawn(p.startLen);
    p.body = [];
    // 高难度机器人出场就更长，身子本身就是一道墙（真人永远是 START_LEN）
    const len = p.startLen || START_LEN;
    for (let i=0;i<len;i++) p.body.push({x:c.x-i, y:c.y});
    p.dir='right'; p.queue=[]; p.alive=true; p.score=0; p.deathReason='';
    p.spawnAt = Date.now();
    p.usedItems = new Set(); p.burst = 0; p.ghost = 0;
  }

  // —— 主循环（和旧版 step 完全一致，只是移到实例方法） ——
  step(){
    this.tick++;
    // 派派 AI：单人模式的电脑对手
    for (const p of this.players.values()){
      if (!p.isBot) continue;
      if (!p.alive){
        // 撞死了就等 2 秒复活，否则单人房会变成空房
        const now = Date.now();
        if (!p.botRespawnAt) p.botRespawnAt = now + 2000;
        else if (now >= p.botRespawnAt){
          p.botRespawnAt = 0;
          this.resetPlayer(p);
          this.broadcast(JSON.stringify({t:'chat', from:'系统', sys:1, key:'botRevived', args:{name:(p.name || '派派')}, text:(p.name || '派派') + ' 复活了'}));
        }
        continue;
      }
      const d = qagent.decide(this, p, this.cols, this.rows, qtable(), qagent.profileOf(p.botDiff));
      if (d) p.dir = d;
    }
    for (const p of this.players.values()){
      if (!p.alive) continue;
      while (p.queue.length){
        const d = p.queue.shift();
        if (DIRS[d] && d !== OPPOSITE[p.dir]) { p.dir = d; break; }
      }
    }
    for (const p of this.players.values()){
      if (!p.alive) continue;
      const d = DIRS[p.dir];
      p.newHead = { x: p.body[0].x + d.x, y: p.body[0].y + d.y };
    }
    const dead = new Map();
    for (const p of this.players.values()){
      if (!p.alive) continue;
      const h = p.newHead;
      if (h.x<0||h.y<0||h.x>=this.cols||h.y>=this.rows) dead.set(p.id,'deadWall');
    }
    const headCells = new Map();
    for (const p of this.players.values()){
      if (!p.alive||dead.has(p.id)) continue;
      const k = p.newHead.x+','+p.newHead.y;
      if (!headCells.has(k)) headCells.set(k,[]);
      headCells.get(k).push(p);
    }
    for (const g of headCells.values()) if (g.length>1) for (const p of g) dead.set(p.id,'与对手迎头相撞');

    const eats = new Map();
    for (const p of this.players.values()){
      if (!p.alive||dead.has(p.id)) continue;
      const idx = this.foods.findIndex(f=>f.x===p.newHead.x&&f.y===p.newHead.y);
      if (idx>=0) eats.set(p.id, idx);
    }
    // 加速卡：本回合多爬一格（目标格空着才生效）
    for (const p of this.players.values()){
      if (!p.alive||dead.has(p.id)||!p.burst) continue;
      p.burst = 0;
      const d2 = DIRS[p.dir];
      const h2 = { x: p.newHead.x + d2.x, y: p.newHead.y + d2.y };
      if (this.cellFreeFor(h2)) p.newHead2 = h2;
    }
    const bodyCells = new Map();
    for (const p of this.players.values()){
      if (!p.alive||dead.has(p.id)) continue;
      const keep = eats.has(p.id) ? p.body.length : p.body.length-1;
      for (let i=0;i<keep;i++) bodyCells.set(p.body[i].x+','+p.body[i].y, p.id);
    }
    const killerOf = new Map(); // 死者 id -> 撞死他的那条蛇的 owner
    for (const p of this.players.values()){
      if (!p.alive||dead.has(p.id)) continue;
      const owner = bodyCells.get(p.newHead.x+','+p.newHead.y);
      if (owner !== undefined){
        if (p.ghost){ p.ghost = 0; continue; } // 穿墙卡：这一格身体直接穿过去
        dead.set(p.id, owner===p.id ? 'deadSelf' : 'deadOther');
        if (owner !== p.id) killerOf.set(p.id, owner);
      }
    }
    for (const p of this.players.values()){
      if (!p.alive) continue;
      if (dead.has(p.id)){
        p.alive = false;
        p.deathReason = dead.get(p.id);
        if (!p.isBot) updateScore(p.name, p.score, {
          sec: p.spawnAt ? Math.max(0, Math.round((Date.now() - p.spawnAt) / 1000)) : 0,
          skin: p.skin || 'classic',
          mode: this.isPermanent ? 'public' : (this.isSolo ? 'solo' : 'room'),
          reason: deathReasonKey(p.deathReason)
        }); // 死亡时持久化分数与年度数据（机器人不上榜）
        this.dropFoodFromBody(p); // 死亡掉落食物
        try { this.handleKillDrop(p, killerOf.get(p.id)); } catch {} // 击杀有概率夺走一件道具
        p.burst = 0; p.ghost = 0; p.newHead2 = null;
      } else {
        p.body.unshift(p.newHead);
        if (eats.has(p.id)) p.score++;
        else p.body.pop();
        if (p.newHead2){ // 加速卡的第二格
          p.body.unshift(p.newHead2);
          p.body.pop();
          p.newHead2 = null;
        }
      }
    }
    for (const idx of [...eats.values()].sort((a,b)=>b-a)) this.foods.splice(idx,1);
    // 棋盘被蛇身占满时 spawnFood 会一直找不到空格，加个上限免得死循环把整个进程卡住
    let spawnGuard = this.foodTarget * 3;
    while (this.foods.length < this.foodTarget && spawnGuard-- > 0) this.spawnFood();

    this.broadcastState();
  }

  // 只有房主能改，且 5 秒内只能改一次：防止有人（脚本/扩展/连点）反复抢着调速度
  setSpeed(ms, by){
    const v = Math.round(Number(ms));
    if (!Number.isFinite(v)) return { ok:false, msg:'速度值无效', key:'speedInvalid' };
    if (by !== this.owner) return { ok:false, msg:'只有房主能调速度，你可以自己开一个房间', key:'speedOwner' };
    const now = Date.now();
    if (now - (this.lastSpeedAt || 0) < 5000) return { ok:false, msg:'调得太频繁了，等几秒再试', key:'speedTooFast' };
    this.lastSpeedAt = now;
    this.tickMs = Math.min(500, Math.max(50, v));
    clearInterval(this.timer);
    this.timer = setInterval(() => this.step(), this.tickMs);
    return { ok:true };
  }

  // —— 协议 ——
  snapshot(){
    return JSON.stringify({
      t:'state',
      tick: this.tick,
      tickMs: this.tickMs,
      cols: this.cols,
      rows: this.rows,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, lv: lvOf(p.name), av: avatarOf(p.name), fr: frameIdOf(p.name), color: p.color, skin: p.skin || 'classic', score: p.score,
        mic: !!p.mic,
        alive: p.alive, dir: p.dir, seq: p.lastSeq||0,
        deathReason: p.deathReason,
        body: p.alive ? p.body.map(s=>[s.x,s.y]) : []
      })),
      foods: this.foods.map(f=>[f.x,f.y])
    });
  }
  broadcast(msg){
    for (const p of this.players.values()) p.ws.sendText(msg);
  }
  broadcastState(){ this.broadcast(this.snapshot()); }

  addPlayer(ws, username){
    if (this.players.size >= this.maxPlayers){
      ws.sendText(JSON.stringify({t:'sys',msg:'房间已满（最多'+this.maxPlayers+'人）', key:'roomFullMax', args:{n:this.maxPlayers}}));
      ws.sendText(JSON.stringify({t:'room_full'}));
      return null;
    }
    const id = this.nextPlayerId++;
    const p = {
      id, ws, name: username, color: colorOfUser(username) || COLORS[(id-1)%COLORS.length], skin: skinIdOfUser(username),
      body:[], queue:[], dir:'right', alive:false, score:0, deathReason:'', newHead:null, mic:false
    };
    this.resetPlayer(p);
    this.players.set(id, p);
    ws.playerId = id; ws.room = this;
    ws.sendText(JSON.stringify({t:'joined_room', roomId:this.id, roomName:this.name, solo:this.isSolo, soloOf:this.owner, id, cols:this.cols, rows:this.rows, maxPlayers:this.maxPlayers, permanent:this.isPermanent, tickMs:this.tickMs}));
    ws.sendText(this.snapshot());
    this.broadcast(JSON.stringify({t:'chat', from:'系统', sys:1, key:'sysJoined', args:{name:username}, text:username+' 加入了房间'}));
    return p;
  }
  // 单人模式的电脑对手：没有真 socket，用一个空壳占位
  addBot(username, kind, diff){
    const id = this.nextPlayerId++;
    const stub = { sendText(){}, ping(){}, close(){}, lastSeen: Infinity, playerId: id, room: this };
    const p = {
      id, ws: stub, name: username, color: COLORS[(id-1)%COLORS.length], skin: 'classic',
      body:[], queue:[], dir:'right', alive:false, score:0, deathReason:'', newHead:null,
      isBot: true, botKind: kind || 'pai', botDiff: diff || 'normal',
      // 难度越高出场越长：长身子才有“堵人”的本钱
      startLen: ({ easy: 3, normal: 3, hard: 5, nightmare: 8 })[diff] || START_LEN
    };
    this.resetPlayer(p);
    this.players.set(id, p);
    this.broadcast(JSON.stringify({t:'chat', from:'系统', sys:1, key:'sysJoined', args:{name:username}, text:username+' 加入了房间'}));
    return p;
  }

  removePlayer(player){
    // 活着直接退房也要把本局分数记进排行榜，不然只有撞死才算
    if (player && player.alive && !player.isBot){
      player.alive = false;
      updateScore(player.name, player.score, {
        sec: player.spawnAt ? Math.max(0, Math.round((Date.now() - player.spawnAt) / 1000)) : 0,
        skin: player.skin || 'classic',
        mode: this.isPermanent ? 'public' : (this.isSolo ? 'solo' : 'room'),
        reason: 'quit'
      });
    }
    this.players.delete(player.id);
    // 房主走了就把房主交给下一位真人，否则这间房再也没人能调速度
    if (!this.isPermanent && player.name === this.owner){
      const next = [...this.players.values()].find(p => !p.isBot);
      if (next) this.owner = next.name;
    }
    this.broadcast(JSON.stringify({t:'chat', from:'系统', sys:1, key:'sysLeft', args:{name:player.name}, text:player.name+' 离开了房间'}));
    this.broadcastState();
    // 单人房：真人走了就整间销毁，别留一个空房间给机器人自己玩
    if (this.isSolo && ![...this.players.values()].some(p => !p.isBot)){
      this.destroy();
      rooms.delete(this.id);
      broadcastRooms();
    }
  }
  destroy(){
    clearInterval(this.timer); clearInterval(this.hbTimer);
  }
}

// —— 全局房间索引 ——
const rooms = new Map(); // id -> Room

function roomId(){
  // 6 位随机数字，冲突重试
  for (let i=0;i<20;i++){
    const id = String(crypto.randomInt(100000, 1000000));
    if (!rooms.has(id)) return id;
  }
  return 'r'+crypto.randomBytes(6).toString('hex');
}
function roomListItems(){
  const list = [...rooms.values()].filter(r => !r.isSolo);
  // 永久公共大房间置顶，方便所有玩家一眼看到
  list.sort((a, b) => (b.isPermanent ? 1 : 0) - (a.isPermanent ? 1 : 0));
  return list.map(r => ({
    id: r.id, name: r.name, owner: r.owner,
    count: r.count, max: r.maxPlayers, hasPwd: r.hasPassword(),
    public: !!r.isPermanent
  }));
}
function sendRooms(ws){
  ws.sendText(JSON.stringify({t:'rooms', items: roomListItems()}));
}
function broadcastRooms(){
  const msg = JSON.stringify({t:'rooms', items: roomListItems()});
  // 发给所有已登录但未加入房间的 ws
  for (const ws of loggedInSockets){
    if (!ws.room) ws.sendText(msg);
  }
}
// 常驻公共大房间：服务启动就建好，空了也保留
function ensurePublicRoom(){
  if (rooms.has(PUBLIC_ROOM_ID)) return rooms.get(PUBLIC_ROOM_ID);
  const r = new Room(PUBLIC_ROOM_ID, '🌍 公共大房间', '系统', null, {
    permanent: true,
    cols: PUBLIC_COLS,
    rows: PUBLIC_ROWS,
    maxPlayers: PUBLIC_MAX_PLAYERS,
    foodTarget: PUBLIC_FOOD_TARGET,
    foodMax: PUBLIC_FOOD_MAX
  });
  rooms.set(PUBLIC_ROOM_ID, r);
  return r;
}

// —— 已登录连接索引（不区分在哪个房间） ——
const loggedInSockets = new Set(); // WSSocket

// 大厅聊天记录（只留最近 50 条，新进来的人也能看到刚才在聊什么）
const LOBBY_HISTORY_MAX = 50;
const lobbyHistory = [];

// 维护开始时通知还在大厅里的连接切到维护页；房间内的对局连接不动
function notifyLobbyMaintenance(){
  if (!maintenanceInfo().maintenance) return;
  const msg = JSON.stringify(maintWsPayload());
  for (const ws of loggedInSockets){
    if (ws.room) continue;
    try { ws.sendText(msg); } catch {}
  }
}
let maintWasActive = maintenanceInfo().maintenance;
setInterval(function(){
  const active = maintenanceInfo().maintenance;
  if (active && !maintWasActive) notifyLobbyMaintenance();
  maintWasActive = active;
}, 5000).unref();

// ============================================================
// ============================================================
//  注册后的激活邮件（多语言）
// ============================================================
const ACTIVATION_TTL = 48 * 60 * 60 * 1000;
const ACT_LANG_CODES = new Set(['zh-CN','zh-TW','en','en-GB','ja','ko','es','fr','de','ru','pt-PT','pt-BR','it','ar','vi','id','tr','nl','pl','uk','cs','hu','fa','ml','fi','eo','da','el','ro','no']);
function activationBase(){
  return String(process.env.PUBLIC_BASE_URL || 'https://snake-online.pc.ci').replace(/\/+$/, '');
}
function pickActivationLang(raw){
  const v = String(raw || '').trim().toLowerCase().replace('_', '-');
  if (!v) return 'en';
  if (v === 'zh-tw' || v === 'zh-hk' || v === 'zh-mo' || v === 'zh-hant' || v.indexOf('zh-tw') === 0) return 'zh-TW';
  if (v.indexOf('zh') === 0) return 'zh-CN';
  if (v.indexOf('pt-br') === 0) return 'pt-BR';
  if (v.indexOf('pt') === 0) return 'pt-PT';
  if (v.indexOf('ja') === 0) return 'ja';
  if (v.indexOf('ko') === 0) return 'ko';
  if (v.indexOf('es') === 0) return 'es';
  if (v.indexOf('fr') === 0) return 'fr';
  if (v.indexOf('de') === 0) return 'de';
  if (v.indexOf('ru') === 0) return 'ru';
  if (v.indexOf('it') === 0) return 'it';
  if (v.indexOf('ar') === 0) return 'ar';
  if (v.indexOf('vi') === 0) return 'vi';
  if (v.indexOf('id') === 0) return 'id';
  if (v.indexOf('tr') === 0) return 'tr';
  if (v.indexOf('nl') === 0) return 'nl';
  if (v.indexOf('pl') === 0) return 'pl';
  if (v.indexOf('uk') === 0) return 'uk';
  if (v.indexOf('en') === 0) return 'en';
  return 'en';
}
function langFromReq(req, fallback){
  const h = String((req && req.headers && req.headers['accept-language']) || '').split(',')[0].trim();
  if (h) return pickActivationLang(h);
  return pickActivationLang(fallback);
}
const ACT_MAIL = {
  'zh-CN': { subject:'联机贪吃蛇 · 激活你的账号', title:'欢迎加入联机贪吃蛇 🐍', hi:'你好，{u}：', intro:'你的账号已经注册成功，点击下面的按钮激活账号（48 小时内有效）：', button:'激活我的账号', fallback:'如果按钮打不开，请复制链接到浏览器：', ignore:'如果不是你本人注册，忽略这封邮件即可。', textIntro:'欢迎注册联机贪吃蛇！你的账号已经注册成功，请打开下面的链接激活账号（48 小时内有效）：', textIgnore:'如果不是你本人注册，忽略这封邮件即可。' },
  'zh-TW': { subject:'聯機貪吃蛇 · 啟用你的帳號', title:'歡迎加入聯機貪吃蛇 🐍', hi:'你好，{u}：', intro:'你的帳號已經註冊成功，點擊下面的按鈕啟用帳號（48 小時內有效）：', button:'啟用我的帳號', fallback:'如果按鈕打不開，請複製連結到瀏覽器：', ignore:'如果不是你本人註冊，忽略這封郵件即可。', textIntro:'歡迎註冊聯機貪吃蛇！你的帳號已經註冊成功，請開啟下面的連結啟用帳號（48 小時內有效）：', textIgnore:'如果不是你本人註冊，忽略這封郵件即可。' },
  'en': { subject:'Snake Online · Activate your account', title:'Welcome to Snake Online 🐍', hi:'Hi {u},', intro:'Your account has been created. Click the button below to activate it (valid for 48 hours):', button:'Activate my account', fallback:'If the button does not work, copy this link into your browser:', ignore:'If you did not create this account, you can safely ignore this email.', textIntro:'Welcome to Snake Online! Your account has been created. Open the link below to activate it (valid for 48 hours):', textIgnore:'If you did not create this account, you can safely ignore this email.' },
  'ja': { subject:'Snake Online · アカウントを有効化してください', title:'Snake Online へようこそ 🐍', hi:'{u} さん、こんにちは。', intro:'アカウントの登録が完了しました。下のボタンをクリックして有効化してください（48 時間有効）：', button:'アカウントを有効化', fallback:'ボタンが開けない場合は、このリンクをブラウザにコピーしてください：', ignore:'このメールに心当たりがない場合は無視してください。', textIntro:'Snake Online へようこそ！アカウントを有効化するには、下のリンクを開いてください（48 時間有効）：', textIgnore:'このメールに心当たりがない場合は無視してください。' },
  'ko': { subject:'Snake Online · 계정을 활성화하세요', title:'Snake Online에 오신 것을 환영합니다 🐍', hi:'{u}님, 안녕하세요.', intro:'계정이 등록되었습니다. 아래 버튼을 눌러 계정을 활성화하세요 (48시간 유효):', button:'내 계정 활성화', fallback:'버튼이 열리지 않으면 아래 링크를 브라우저에 복사하세요:', ignore:'본인이 가입하지 않았다면 이 메일을 무시하세요.', textIntro:'Snake Online에 오신 것을 환영합니다! 아래 링크를 열어 계정을 활성화하세요 (48시간 유효):', textIgnore:'본인이 가입하지 않았다면 이 메일을 무시하세요.' },
  'es': { subject:'Snake Online · Activa tu cuenta', title:'Bienvenido a Snake Online 🐍', hi:'Hola {u}:', intro:'Tu cuenta se ha creado correctamente. Haz clic en el botón de abajo para activarla (válido durante 48 horas):', button:'Activar mi cuenta', fallback:'Si el botón no funciona, copia este enlace en tu navegador:', ignore:'Si no creaste esta cuenta, puedes ignorar este correo.', textIntro:'¡Bienvenido a Snake Online! Tu cuenta se ha creado. Abre el siguiente enlace para activarla (válido durante 48 horas):', textIgnore:'Si no creaste esta cuenta, puedes ignorar este correo.' },
  'fr': { subject:'Snake Online · Activez votre compte', title:'Bienvenue sur Snake Online 🐍', hi:'Bonjour {u},', intro:'Votre compte a bien été créé. Cliquez sur le bouton ci-dessous pour l’activer (valable 48 heures) :', button:'Activer mon compte', fallback:'Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :', ignore:'Si vous n’êtes pas à l’origine de cette inscription, ignorez cet e-mail.', textIntro:'Bienvenue sur Snake Online ! Votre compte a été créé. Ouvrez le lien ci-dessous pour l’activer (valable 48 heures) :', textIgnore:'Si vous n’êtes pas à l’origine de cette inscription, ignorez cet e-mail.' },
  'de': { subject:'Snake Online · Konto aktivieren', title:'Willkommen bei Snake Online 🐍', hi:'Hallo {u},', intro:'Dein Konto wurde erstellt. Klicke auf die Schaltfläche unten, um es zu aktivieren (48 Stunden gültig):', button:'Mein Konto aktivieren', fallback:'Falls die Schaltfläche nicht funktioniert, kopiere diesen Link in den Browser:', ignore:'Falls du dieses Konto nicht erstellt hast, ignoriere diese E-Mail.', textIntro:'Willkommen bei Snake Online! Dein Konto wurde erstellt. Öffne den folgenden Link, um es zu aktivieren (48 Stunden gültig):', textIgnore:'Falls du dieses Konto nicht erstellt hast, ignoriere diese E-Mail.' },
  'ru': { subject:'Snake Online · Активируйте аккаунт', title:'Добро пожаловать в Snake Online 🐍', hi:'Здравствуйте, {u}!', intro:'Ваш аккаунт зарегистрирован. Нажмите кнопку ниже, чтобы активировать его (действует 48 часов):', button:'Активировать аккаунт', fallback:'Если кнопка не работает, скопируйте ссылку в браузер:', ignore:'Если вы не регистрировались, просто проигнорируйте это письмо.', textIntro:'Добро пожаловать в Snake Online! Аккаунт создан. Откройте ссылку ниже, чтобы активировать его (действует 48 часов):', textIgnore:'Если вы не регистрировались, просто проигнорируйте это письмо.' },
  'pt-PT': { subject:'Snake Online · Ative a sua conta', title:'Bem-vindo ao Snake Online 🐍', hi:'Olá {u}:', intro:'A sua conta foi criada com sucesso. Clique no botão abaixo para a ativar (válido durante 48 horas):', button:'Ativar a minha conta', fallback:'Se o botão não funcionar, copie esta ligação para o navegador:', ignore:'Se não criou esta conta, pode ignorar este e-mail.', textIntro:'Bem-vindo ao Snake Online! A sua conta foi criada. Abra a ligação abaixo para a ativar (válido durante 48 horas):', textIgnore:'Se não criou esta conta, pode ignorar este e-mail.' },
  'pt-BR': { subject:'Snake Online · Ative sua conta', title:'Bem-vindo ao Snake Online 🐍', hi:'Olá {u}:', intro:'Sua conta foi criada com sucesso. Clique no botão abaixo para ativá-la (válido por 48 horas):', button:'Ativar minha conta', fallback:'Se o botão não funcionar, copie este link no navegador:', ignore:'Se você não criou esta conta, ignore este e-mail.', textIntro:'Bem-vindo ao Snake Online! Sua conta foi criada. Abra o link abaixo para ativá-la (válido por 48 horas):', textIgnore:'Se você não criou esta conta, ignore este e-mail.' },
  'it': { subject:'Snake Online · Attiva il tuo account', title:'Benvenuto su Snake Online 🐍', hi:'Ciao {u},', intro:'Il tuo account è stato creato. Fai clic sul pulsante qui sotto per attivarlo (valido per 48 ore):', button:'Attiva il mio account', fallback:'Se il pulsante non funziona, copia questo link nel browser:', ignore:'Se non hai creato tu questo account, ignora questa email.', textIntro:'Benvenuto su Snake Online! Il tuo account è stato creato. Apri il link qui sotto per attivarlo (valido per 48 ore):', textIgnore:'Se non hai creato tu questo account, ignora questa email.' },
  'ar': { subject:'Snake Online · فعّل حسابك', title:'مرحبًا بك في Snake Online 🐍', hi:'مرحبًا {u}:', intro:'تم إنشاء حسابك. اضغط على الزر أدناه لتفعيله (صالح لمدة 48 ساعة):', button:'تفعيل حسابي', fallback:'إذا لم يعمل الزر، انسخ هذا الرابط إلى المتصفح:', ignore:'إذا لم تكن أنت من أنشأ هذا الحساب، تجاهل هذه الرسالة.', textIntro:'مرحبًا بك في Snake Online! تم إنشاء حسابك. افتح الرابط أدناه لتفعيله (صالح لمدة 48 ساعة):', textIgnore:'إذا لم تكن أنت من أنشأ هذا الحساب، تجاهل هذه الرسالة.' },
  'vi': { subject:'Snake Online · Kích hoạt tài khoản', title:'Chào mừng đến với Snake Online 🐍', hi:'Xin chào {u},', intro:'Tài khoản của bạn đã được tạo. Nhấn nút bên dưới để kích hoạt (có hiệu lực 48 giờ):', button:'Kích hoạt tài khoản', fallback:'Nếu nút không hoạt động, hãy sao chép liên kết này vào trình duyệt:', ignore:'Nếu bạn không tạo tài khoản này, hãy bỏ qua email này.', textIntro:'Chào mừng đến với Snake Online! Tài khoản đã được tạo. Mở liên kết bên dưới để kích hoạt (có hiệu lực 48 giờ):', textIgnore:'Nếu bạn không tạo tài khoản này, hãy bỏ qua email này.' },
  'id': { subject:'Snake Online · Aktifkan akun Anda', title:'Selamat datang di Snake Online 🐍', hi:'Halo {u},', intro:'Akun Anda telah dibuat. Klik tombol di bawah untuk mengaktifkannya (berlaku 48 jam):', button:'Aktifkan akun saya', fallback:'Jika tombol tidak berfungsi, salin tautan ini ke browser:', ignore:'Jika Anda tidak membuat akun ini, abaikan email ini.', textIntro:'Selamat datang di Snake Online! Akun Anda telah dibuat. Buka tautan di bawah untuk mengaktifkannya (berlaku 48 jam):', textIgnore:'Jika Anda tidak membuat akun ini, abaikan email ini.' },
  'tr': { subject:'Snake Online · Hesabınızı etkinleştirin', title:'Snake Online’a hoş geldiniz 🐍', hi:'Merhaba {u},', intro:'Hesabınız oluşturuldu. Etkinleştirmek için aşağıdaki düğmeye tıklayın (48 saat geçerli):', button:'Hesabımı etkinleştir', fallback:'Düğme çalışmazsa bu bağlantıyı tarayıcınıza kopyalayın:', ignore:'Bu hesabı siz oluşturmadıysanız bu e-postayı yok sayabilirsiniz.', textIntro:'Snake Online’a hoş geldiniz! Hesabınız oluşturuldu. Etkinleştirmek için aşağıdaki bağlantıyı açın (48 saat geçerli):', textIgnore:'Bu hesabı siz oluşturmadıysanız bu e-postayı yok sayabilirsiniz.' }
};
function actMailTpl(lang){
  const key = pickActivationLang(lang);
  return ACT_MAIL[key] || ACT_MAIL[key.split('-')[0]] || ACT_MAIL.en;
}
function issueActivationToken(u){
  const a = accounts.get(u);
  if (!a) return '';
  const raw = crypto.randomBytes(24).toString('hex');
  a.activationHash = crypto.createHash('sha256').update(raw).digest('hex');
  a.activationExp = Date.now() + ACTIVATION_TTL;
  if (a.activatedAt !== 0 && !a.activatedAt) a.activatedAt = 0;
  saveUsers();
  return raw;
}
function activationEmailHtml(u, link, tpl){
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const hi = esc(String(tpl.hi || '').replace('{u}', u));
  const dir = (tpl === ACT_MAIL.ar) ? ' dir="rtl"' : '';
  return '<div' + dir + ' style="background:#0f1226;padding:28px 16px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#e9ecff">'
    + '<div style="max-width:520px;margin:0 auto;background:#171b38;border:1px solid #2b3060;border-radius:16px;padding:28px 26px">'
    + '<div style="font-size:13px;letter-spacing:2px;color:#8f97d6;margin-bottom:10px">2027 · SNAKE ONLINE</div>'
    + '<h1 style="margin:0 0 14px;font-size:22px;color:#ffd36e">' + esc(tpl.title) + '</h1>'
    + '<p style="margin:0 0 10px;font-size:15px;line-height:1.7;color:#d9ddff">' + hi + '</p>'
    + '<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#d9ddff">' + esc(tpl.intro) + '</p>'
    + '<a href="' + esc(link) + '" style="display:inline-block;background:#ffd36e;color:#1b1a33;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">' + esc(tpl.button) + '</a>'
    + '<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8f97d6">' + esc(tpl.fallback) + '<br><span style="word-break:break-all">' + esc(link) + '</span></p>'
    + '<p style="margin:16px 0 0;font-size:12px;color:#8f97d6">' + esc(tpl.ignore) + '</p>'
    + '</div></div>';
}
function activationLink(u, lang, raw){
  const code = pickActivationLang(lang);
  const seg = ACT_LANG_CODES.has(code) ? ('/' + encodeURIComponent(code)) : '';
  return activationBase() + seg + '/activate?token=' + encodeURIComponent(raw);
}
async function sendActivationEmail(u, email, lang){
  if (!email || !mailSendable()) return false;
  const raw = issueActivationToken(u);
  if (!raw) return false;
  const code = pickActivationLang(lang);
  const tpl = actMailTpl(code);
  const link = activationLink(u, code, raw);
  const hiPlain = String(tpl.hi || '').replace('{u}', u);
  try {
    await mail.sendMail({
      to: email,
      subject: tpl.subject,
      text: hiPlain + '\n\n' + tpl.textIntro + '\n' + link + '\n\n' + tpl.textIgnore,
      html: activationEmailHtml(u, link, tpl)
    });
    return true;
  } catch (e) {
    console.log('激活邮件发送失败（' + u + '）：' + e.message);
    return false;
  }
}
function accountActivated(a){
  return !!(a && a.activatedAt !== 0 && a.activatedAt != null);
}

//  HTTP API（注册/登录/排行榜）
// ============================================================
// 按请求头 UA 判断设备，下载页用服务端的结果（跟 KukeChat 一样的思路）
function detectPlatform(ua){
  ua = String(ua || '');
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Windows NT|Win64|WOW64|WindowsPhone/i.test(ua)) return 'win';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac';
  if (/CrOS/i.test(ua)) return 'linux';
  if (/Linux|X11/i.test(ua)) return 'linux';
  return '';
}

// 允许跨域带 Cookie 的来源白名单，其它站点一律不回显 Origin
const CORS_ALLOW = String(process.env.CORS_ORIGINS ||
  'https://snake-online.pc.ci,https://www.snake-online.pc.ci,https://snake-online.hostless.app,https://snake-online.us.ci,https://www.snake-online.dynv6.net,' +
  'https://acn0mplbi707.doubao.link,' +
  'http://localhost:8000,http://127.0.0.1:8000,http://localhost:8899,http://127.0.0.1:8899,' +
  'http://tauri.localhost,https://tauri.localhost,capacitor://localhost,ionic://localhost')
  .split(',').map(v => v.trim()).filter(Boolean);

// 同源判定：Origin 的 host 和请求的 Host 一致就放行。
// 这样本地任意端口、临时隧道、以后换域名都不用改白名单，跨站仍然进不来。
function sameOriginAsHost(req, o){
  try {
    const u = new URL(o);
    const host = String((req.headers && req.headers.host) || '').toLowerCase();
    return !!host && u.host.toLowerCase() === host;
  } catch (e) { return false; }
}

// 本机调试来源（任意端口）：localhost / 127.0.0.1 / [::1]
function isLocalDevOrigin(o){
  try {
    const h = new URL(o).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  } catch (e) { return false; }
}

function corsOrigin(req){
  const o = String((req && req.headers && req.headers.origin) || '');
  if (!o) return '';                 // 同源请求不需要这个头
  if (o === 'null') return 'null';   // file:// 打开的桌面客户端
  if (sameOriginAsHost(req, o)) return o;
  if (isLocalDevOrigin(o)) return o;
  return CORS_ALLOW.indexOf(o) >= 0 ? o : '';
}

function sendJSON(res, code, obj, extraHeaders){
  const body = JSON.stringify(obj);
  // 登录态放在 httpOnly Cookie 里，前端挂了 withCredentials，所以不能用 *
  const allow = corsOrigin(res.req);
  const cors = allow
    ? { 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Credentials': 'true' }
    : {};
  res.writeHead(code, {
    'Content-Type':'application/json; charset=utf-8',
    ...cors,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
    ...(extraHeaders || {})
  });
  res.end(body);
}
function readBody(req, limit){
  const cap = limit || 1024 * 1024;   // 默认 1 MB，上传接口自己传大一点的
  return new Promise(resolve => {
    let data = '', tooBig = false;
    req.on('data', c => {
      if (tooBig) return;
      data += c;
      if (data.length > cap){ tooBig = true; data = ''; }
    });
    req.on('end', () => {
      if (tooBig) return resolve(null);
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}
// —— 登录态 Cookie ——
// httpOnly 让页面脚本读不到，XSS 也偷不走；SameSite=None + Secure 是为了让
// file:// 打开的离线客户端请求线上接口时也能带上（否则跨站请求会被丢弃）。
const AUTH_COOKIE = 'snakeToken';
const AUTH_COOKIE_AGE = 60 * 60 * 24 * 30;
function parseCookies(req){
  const raw = (req && req.headers && req.headers.cookie) || '';
  const out = {};
  raw.split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}
function reqHostName(req){
  try {
    const h = req && req.headers;
    if (!h) return '';
    const raw = String(h['x-forwarded-host'] || h.host || '').split(',')[0].trim();
    return raw.split(':')[0].toLowerCase();
  } catch (e) { return ''; }
}
function authCookieDomain(req){
  const host = reqHostName(req);
  if (host === 'snake-online.pc.ci' || host.endsWith('.snake-online.pc.ci')) return '; Domain=snake-online.pc.ci';
  return '';
}
function authCookie(token, req){
  return AUTH_COOKIE + '=' + encodeURIComponent(token) +
    '; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=' + AUTH_COOKIE_AGE + authCookieDomain(req);
}
function authCookieClear(req){
  return AUTH_COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0' + authCookieDomain(req);
}

function authFromReq(req){
  // 优先 Cookie；旧客户端没有 Cookie，继续认 Authorization
  const h = (req.headers.authorization||'').trim();
  if (h.startsWith('Bearer ')){
    const u = tokenUser(h.slice(7));
    if (u) return u;
  }
  const c = parseCookies(req)[AUTH_COOKIE];
  return c ? tokenUser(c) : null;
}

// ============================================================
//  违禁词过滤
//  中英文词表分开：中文按包含匹配，英文要求前后不是字母数字（避免 abs 里的 sb 被误伤）
//  词与词之间允许插空格、标点、零宽字符，防止用「傻 逼」「傻.逼」绕过
// ============================================================
const BANNED_CJK = [
  '傻逼','煞笔','沙比','傻b','草泥马','操你妈','草你妈','你妈死了','你妈的','妈的',
  '他妈','去死','滚蛋','废物','智障','脑残','狗东西','杂种','贱人','死全家','垃圾东西'
];
const BANNED_EN = [
  'fuck','fucking','shit','bitch','asshole','dick','pussy','nmsl','cnm','tmd','mdzz','sb'
];
const BANNED_SEP = '[\\s\\p{P}\\p{S}\\u200b-\\u200f\\ufeff]*';

function escapeRe(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// 把每个词拆成单字，中间允许夹填空隙，再拼成一条正则
function buildBannedRegExp(words, ascii){
  const body = words.map(w => [...w].map(escapeRe).join(BANNED_SEP)).join('|');
  return ascii
    ? new RegExp('(?<![A-Za-z0-9])(?:' + body + ')(?![A-Za-z0-9])', 'giu')
    : new RegExp('(?:' + body + ')', 'gu');
}
const BANNED_CJK_RE = buildBannedRegExp(BANNED_CJK, false);
const BANNED_EN_RE  = buildBannedRegExp(BANNED_EN, true);

// 有没有违禁词
function hasBannedWord(text){
  const s = String(text || '');
  BANNED_CJK_RE.lastIndex = 0; BANNED_EN_RE.lastIndex = 0;
  return BANNED_CJK_RE.test(s) || BANNED_EN_RE.test(s);
}

// ============================================================
//  违禁词处罚：第 1 次禁言 24 小时 → 第 2 次禁言 7 天 → 第 3 次直接注销
//  记过次数和禁言到期时间存在 accounts 里，跟着 users.json 一起备份，重启不丢
// ============================================================
const DAY_MS = 24 * 3600 * 1000;
const WEEK_MS = 7 * DAY_MS;

// 官方账号：界面上显示「官方」徽章，且不受违禁词处罚（防止测试时把自己封掉）
const OFFICIAL_USERS = new Set(['SnakeOnline官方']);
function isOfficial(u){ return OFFICIAL_USERS.has(u); }
// 头像：存成小尺寸 data URL（前端缩到 128px 再传），没设就返回空串
function avatarOf(u){
  const a = accounts.get(u);
  const v = a && a.av;
  return (typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(v)) ? v : '';
}
// 待审头像只给本人看（预览用），别人看到的仍是已通过的
function avatarFor(me, u){
  const a = accounts.get(u);
  if (a && me && me === u && typeof a.avp === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(a.avp)) return a.avp;
  return avatarOf(u);
}

// —— 头像审核 ——
// 默认不依赖任何境外 AI 服务：上传即放行，同时进后台「头像审核」队列，由人工复核/下架。
// 想接自动审核就给 MODERATION_URL（国内/自建都能用，见 README）。
const NSFW_BLOCK = Number(process.env.NSFW_BLOCK || 0.6);
const AV_REVIEW_FILE = path.join(DATA_DIR, 'avatar-review.json');
let AV_REVIEW = [];       // {id,u,av,ts,why}
try {
  const raw = JSON.parse(fs.readFileSync(AV_REVIEW_FILE, 'utf8'));
  if (Array.isArray(raw)) AV_REVIEW = raw.filter(x => x && x.id && x.av);
} catch {}
function saveReview(){
  try { atomicWrite(AV_REVIEW_FILE, AV_REVIEW); } catch {}
}
function pushReview(u, av, why){
  AV_REVIEW.unshift({ id: crypto.randomBytes(6).toString('hex'), u, av, ts: Date.now(), why: why || '' });
  while (AV_REVIEW.length > 200) AV_REVIEW.pop();
  saveReview();
}
// MODERATION_URL：任意审核接口（POST JSON {image}，返回 {ok:bool} 或 {nsfw:0..1}）
// NSFW_FAIL_CLOSED=1：审核服务不可用时拒绝上传（默认放行并进人工队列）
const MODERATION_URL = process.env.MODERATION_URL || '';
const MODERATION_KEY = process.env.MODERATION_KEY || '';
// 视觉大模型审核：AI_PROVIDER=zhipu（glm-4v-flash，免费、国内直连）或 siliconflow（Qwen2-VL，免费）
const AI_PROVIDER = String(process.env.AI_PROVIDER || '').toLowerCase();
const AI_KEY = process.env.AI_KEY || '';
const AI_MODEL = process.env.AI_MODEL || '';
const AI_BASE = process.env.AI_BASE || '';
const AI_PRESETS = {
  zhipu:       { base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4.6v-flash', fallback: ['glm-4v-flash'] },
  siliconflow: { base: 'https://api.siliconflow.cn/v1',        model: 'Qwen/Qwen2-VL-7B-Instruct', fallback: [] }
};
const AI_PROMPT = '你是游戏头像审核员。判断这张图能不能当头像：色情裸露、性暗示、暴力血腥、恐怖惊悚、辱骂或仇恨符号，判为不合格；普通人物、卡通、风景、宠物都合格。只输出一行 JSON，不要解释：{"safe":true,"nsfw":0.02,"why":"卡通人物"}（safe 为布尔，nsfw 为 0~1 的小数，why 不超过 10 个字的中文原因）。';
function aiTarget(){
  const p = AI_PRESETS[AI_PROVIDER];
  if (p && AI_KEY) return { kind: 'vl', base: AI_BASE || p.base, model: AI_MODEL || p.model, fallback: AI_MODEL ? [] : (p.fallback || []) };
  if (MODERATION_URL) return { kind: 'url', base: MODERATION_URL, model: 'custom' };
  return null;
}
const NSFW_FAIL_CLOSED = String(process.env.NSFW_FAIL_CLOSED || '') === '1';
// AI 陪玩（小蛇）：复用同一把 AI_KEY，聊天模型单独可配
const AI_CHAT_MODEL = process.env.AI_CHAT_MODEL || '';
const aiCoach = createAiCoach({
  dataDir: DATA_DIR, sendJSON, readBody, authFromReq, isGuest, atomicWrite,
  onSave: () => { try { cloudBackup(); } catch {} },
  ai: { key: AI_KEY, base: AI_BASE || (AI_PRESETS[AI_PROVIDER] || AI_PRESETS.zhipu).base, chatModel: AI_CHAT_MODEL }
});
// AI 自定义界面主题（同样复用 AI_KEY；只允许固定字段，不执行模型给的 CSS/HTML）
const uiTheme = createUiTheme({
  sendJSON, readBody, authFromReq,
  getThemePrefs: (u) => { const a = accounts.get(u); return (a && a.uiTheme && typeof a.uiTheme === 'object') ? a.uiTheme : null; },
  saveThemePrefs: (u, prefs) => { const a = accounts.get(u); if (!a) return false; if (prefs) a.uiTheme = prefs; else delete a.uiTheme; saveUsers(); return true; },
  ai: { key: AI_KEY, base: AI_BASE || (AI_PRESETS[AI_PROVIDER] || AI_PRESETS.zhipu).base, chatModel: AI_CHAT_MODEL, uiModel: process.env.UI_THEME_MODEL || '' }
});
// 论坛：版块 / 帖子 / 回复 / 点赞，数据存 data/forum.json
const forum = require('./forum.js')({
  dataDir: DATA_DIR, sendJSON, readBody, authFromReq, isGuest, atomicWrite,
  hasBannedWord, muteLeftOf, isOfficial, isAdmin,
  onSave: () => cloudBackup(),
  onUpload: (name) => { mirrorUpload(name); },
  getUpload: (name) => fetchUpload(name)
});
// Bug 追踪站：编号 SN-1 起，数据存 data/bugs.json
const bugs = require('./bugs.js')({
  dataDir: DATA_DIR, sendJSON, readBody, authFromReq, isGuest, atomicWrite,
  hasBannedWord, muteLeftOf, isOfficial, isAdmin,
  onSave: () => cloudBackup()
});
// 2027 新年页跨屏同步：愿望墙 + 烟花事件
const newyearSync = require('./newyear-sync.js')({
  dataDir: DATA_DIR, sendJSON, readBody, atomicWrite, hasBannedWord
});
function migrateForumBugThreads(){
  try {
    const moved = forum.extractBugThreads();
    if (!moved.length) return;
    const n = bugs.importLegacyThreads(moved);
    console.log('  [bugs] 已从论坛导入 ' + n + ' 条历史 Bug 反馈');
  } catch (e) { console.warn('[bugs] 迁移论坛 Bug 反馈失败', e && e.message); }
}
const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 9000);
const BLOCK_LEVELS = new Set(['BLOCK', 'REJECT', 'HIGH']);

// 智谱专用内容安全接口：POST /paas/v4/moderations，直接给 PASS/REVIEW/BLOCK/REJECT/HIGH
async function zhipuModerations(av, signal){
  const base = (AI_BASE || AI_PRESETS.zhipu.base).replace(/\/+$/, '');
  const r = await fetch(base + '/moderations', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_KEY },
    body: JSON.stringify({ model: 'moderation', input: { type: 'image_url', image_url: { url: av } } })
  });
  const j = await r.json().catch(() => null);
  if (!j || !Array.isArray(j.result_list)){
    console.warn('[avatar] 内容安全接口不可用，改用视觉模型：', JSON.stringify((j && j.error) || j).slice(0, 160));
    return null;
  }
  const levels = j.result_list.map(x => String(x.risk_level || '').toUpperCase());
  const risks = [...new Set(j.result_list.flatMap(x => x.risk_type || []))].join(',');
  const block = levels.some(l => BLOCK_LEVELS.has(l));
  const review = levels.includes('REVIEW');
  if (block) return { ok: false, skipped: false, score: 1, reason: risks.slice(0, 20) || '违规' };
  return { ok: true, skipped: false, score: review ? 0.5 : 0, reason: risks.slice(0, 20), review };
}

// 视觉模型兜底：让模型按固定 JSON 回答（首选模型不可用时自动退到备用模型）
async function vlModerate(av, tgt, signal){
  const models = [tgt.model, ...(tgt.fallback || [])];
  let j = null;
  for (let i = 0; i < models.length; i++){
    const r = await fetch(tgt.base.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_KEY },
      body: JSON.stringify({
        model: models[i], temperature: 0, stream: false, max_tokens: 160,
        messages: [{ role: 'user', content: [
          { type: 'image_url', image_url: { url: av } },
          { type: 'text', text: AI_PROMPT }
        ] }]
      })
    });
    j = await r.json().catch(() => null);
    if (j && j.choices && j.choices[0] && j.choices[0].message) break;
    if (i < models.length - 1) console.warn('[avatar] 模型 ' + models[i] + ' 不可用，换下一个：', JSON.stringify((j && j.error) || j).slice(0, 160));
  }
  const msg = j && j.choices && j.choices[0] && j.choices[0].message;
  let txt = msg && msg.content;
  if (Array.isArray(txt)) txt = txt.map(x => (x && (x.text || x.content)) || '').join('');
  if (typeof txt !== 'string' || !txt){
    const why = (j && j.error && (j.error.message || j.error.code)) || '';
    return { ok: !NSFW_FAIL_CLOSED, skipped: true, err: 'vl bad response: ' + String(why).slice(0, 160) };
  }
  const m = txt.replace(/```[a-z]*/gi, '').match(/\{[\s\S]*\}/);
  let o = null;
  try { o = m ? JSON.parse(m[0]) : null; } catch {}
  if (!o || (typeof o.safe !== 'boolean' && typeof o.nsfw !== 'number'))
    return { ok: !NSFW_FAIL_CLOSED, skipped: true, err: 'vl unparsable: ' + txt.slice(0, 80) };
  const nsfw = Number(o.nsfw || 0);
  return { ok: o.safe !== false && nsfw < NSFW_BLOCK, skipped: false, score: nsfw, reason: String(o.why || '').slice(0, 20) };
}

// —— 论坛内容自动翻译：复用 AI_KEY / AI_CHAT_MODEL，不另配密钥 ——
const TRANSLATE_CACHE = new Map();          // "目标语言|原文" -> 译文
const TRANSLATE_HITS = new Map();           // ip -> {n, ts}
const TRANSLATE_LIMIT = Number(process.env.TRANSLATE_LIMIT || 40);   // 每个 IP 每分钟最多 40 次
const TRANSLATE_LANGS = {
  'en':'English','en-GB':'British English','zh-CN':'简体中文','zh-TW':'繁體中文',
  'uk':'Ukrainian (Українська)','cs':'Czech (Čeština)','hu':'Hungarian (Magyar)','es':'Spanish (Español)',
  'fa':'Persian (فارسی)','fr':'French (Français)','de':'German (Deutsch)','pl':'Polish (Polski)',
  'id':'Indonesian','fi':'Finnish (Suomi)','ml':'Malayalam (മലയാളം)','ja':'Japanese (日本語)',
  'nl':'Dutch (Nederlands)','it':'Italian (Italiano)','ru':'Russian (Русский)',
  'pt-PT':'European Portuguese (Português)','pt-BR':'Brazilian Portuguese (Português)',
  'eo':'Esperanto','ko':'Korean (한국어)','ar':'Arabic (العربية)','vi':'Vietnamese (Tiếng Việt)',
  'da':'Danish (Dansk)','el':'Greek (Ελληνικά)','tr':'Turkish (Türkçe)','no':'Norwegian (Norsk)',
  'ro':'Romanian (Română)','ka':'Georgian (ქართული)','af':'Afrikaans','sq':'Albanian (Shqip)',
  'am':'Amharic (አማርኛ)','az':'Azerbaijani (Azərbaycan)','be':'Belarusian (Беларуская)',
  'bn':'Bengali (বাংলা)','bs':'Bosnian (Bosanski)','bg':'Bulgarian (Български)','ca':'Catalan (Català)',
  'cy':'Welsh (Cymraeg)','et':'Estonian (Eesti)','eu':'Basque (Euskara)','ga':'Irish (Gaeilge)',
  'gl':'Galician (Galego)','hr':'Croatian (Hrvatski)','is':'Icelandic (Íslenska)','he':'Hebrew (עברית)',
  'hi':'Hindi (हिन्दी)','hy':'Armenian (Հայերեն)','km':'Khmer (ខ្មែរ)','kk':'Kazakh (Қазақша)',
  'ky':'Kyrgyz (Кыргызча)','lo':'Lao (ລາວ)','lt':'Lithuanian (Lietuvių)','lv':'Latvian (Latviešu)',
  'mk':'Macedonian (Македонски)','mt':'Maltese (Malti)','mn':'Mongolian (Монгол)','my':'Burmese (မြန်မာ)',
  'ne':'Nepali (नेपाली)','nb':'Norwegian Bokmål','nn':'Norwegian Nynorsk','uz':'Uzbek (Oʻzbekcha)',
  'pa':'Punjabi (ਪੰਜਾਬੀ)','sr':'Serbian (Српски)','si':'Sinhala (සිංහල)','sk':'Slovak (Slovenčina)',
  'sl':'Slovenian (Slovenščina)','sv':'Swedish (Svenska)','sw':'Swahili (Kiswahili)','ta':'Tamil (தமிழ்)',
  'te':'Telugu (తెలుగు)','th':'Thai (ไทย)','ur':'Urdu (اردو)'
};
// 翻译专用模型：默认走 GLM 的免费 flash，不和陪玩聊天模型抢配置
const TRANSLATE_MODEL = process.env.TRANSLATE_MODEL || '';
const TRANSLATE_MODELS = [TRANSLATE_MODEL, 'glm-4-flash', 'glm-4.6-flash'].filter(Boolean);

// 只做最明显的不必要翻译判断：英文→英文、中文→中文才跳过；
// 英文译成威尔士语/捷克语这类同样用拉丁字母的语言，仍然要翻
function translateNeeded(text, to){
  const cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text);
  const kana = /[\u3040-\u30ff]/.test(text);
  const hangul = /[\uac00-\ud7af]/.test(text);
  if (/^en(-|$)/i.test(to)) return cjk;
  if (/^zh(-|$)/i.test(to)) return !cjk || kana || hangul;
  if (/^ja(-|$)/i.test(to)) return !cjk || hangul;
  if (/^ko(-|$)/i.test(to)) return !cjk || kana;
  return true;
}
async function aiTranslate(text, to){
  const key = to + '|' + text;
  const cached = TRANSLATE_CACHE.get(key);
  if (cached) return cached;
  if (!AI_KEY) return '';
  const name = TRANSLATE_LANGS[to] || to;
  const base = (AI_BASE || (AI_PRESETS[AI_PROVIDER] || AI_PRESETS.zhipu).base).replace(/\/+$/, '');
  const models = TRANSLATE_MODELS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  let out = '';
  try {
    for (const m of models){
      const r = await fetch(base + '/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_KEY },
        body: JSON.stringify({
          model: m, temperature: 0.2, stream: false, max_tokens: 1200,
          messages: [
            { role: 'system', content: '你是翻译器。把用户给的文本翻译成' + name +
              '，只输出译文本身，不要解释、不要加引号、不要附原文。保留换行和语气；用户名、游戏 ID、代码片段保持原样。' },
            { role: 'user', content: text }
          ]
        })
      });
      const j = await r.json().catch(() => null);
      const msg = j && j.choices && j.choices[0] && j.choices[0].message;
      let c = msg && msg.content;
      if (Array.isArray(c)) c = c.map(x => (x && (x.text || x.content)) || '').join('');
      if (typeof c === 'string' && c.trim()){ out = c.trim(); break; }
    }
  } catch (e){ /* 超时/网络错误就静默失败，前端不显示译文 */ }
  finally { clearTimeout(timer); }
  if (!out) return '';
  // 模型偶尔会把原文照抄回来：不要把它当译文缓存，也不要在界面上显示
  if (out === text && !/^en(-|$)/i.test(to)) return '';
  if (TRANSLATE_CACHE.size >= 800) TRANSLATE_CACHE.delete(TRANSLATE_CACHE.keys().next().value);
  TRANSLATE_CACHE.set(key, out);
  return out;
}

async function aiTranslateBatch(texts, to){
  if (!texts.length) return [];
  if (texts.length === 1) return [await aiTranslate(texts[0], to)];
  if (!AI_KEY) return [];
  const name = TRANSLATE_LANGS[to] || to;
  const base = (AI_BASE || (AI_PRESETS[AI_PROVIDER] || AI_PRESETS.zhipu).base).replace(/\/+$/, '');
  const models = TRANSLATE_MODELS;
  const ask = '把下面这个 JSON 字符串数组里的每一条翻译成' + name +
    '。规则：保持数组长度和顺序，只输出严格 JSON 数组，不要代码块标记、不要解释；' +
    '{name} {n} 这类花括号占位符原样保留；纯数字、URL、代码保持不译。\n' + JSON.stringify(texts);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  let raw = '';
  try {
    for (const m of models){
      const r = await fetch(base + '/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_KEY },
        body: JSON.stringify({
          model: m, temperature: 0.1, stream: false, max_tokens: 2000,
          messages: [
            { role: 'system', content: '你是翻译器，只输出 JSON 数组，不输出任何其它字符。' },
            { role: 'user', content: ask }
          ]
        })
      });
      const j = await r.json().catch(() => null);
      const msg = j && j.choices && j.choices[0] && j.choices[0].message;
      let c = msg && msg.content;
      if (Array.isArray(c)) c = c.map(x => (x && (x.text || x.content)) || '').join('');
      if (typeof c === 'string' && c.trim()){ raw = c.trim(); break; }
    }
  } catch (e){ /* 静默失败 */ }
  finally { clearTimeout(timer); }
  if (!raw) return [];
  const m2 = raw.replace(/```[a-z]*/gi, '').match(/\[[\s\S]*\]/);
  let arr = null;
  try { arr = m2 ? JSON.parse(m2[0]) : null; } catch (e){ arr = null; }
  if (!Array.isArray(arr) || arr.length !== texts.length) return [];
  return arr.map(x => (typeof x === 'string' ? x : ''));
}

async function aiAvatarCheck(av){
  const tgt = aiTarget();
  if (!tgt) return { ok: true, skipped: true, offline: false };   // 没配审核服务：不算「连不上」
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    if (tgt.kind === 'url'){
      const r = await fetch(tgt.base, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', ...(MODERATION_KEY ? { authorization: 'Bearer ' + MODERATION_KEY } : {}) },
        body: JSON.stringify({ image: av })
      });
      const j = await r.json().catch(() => null);
      if (j && typeof j.ok === 'boolean') return { ok: j.ok, skipped: false, score: Number(j.score) || 0 };
      if (j && typeof j.nsfw === 'number') return { ok: j.nsfw < NSFW_BLOCK, skipped: false, score: j.nsfw };
      return { ok: !NSFW_FAIL_CLOSED, skipped: true, err: 'bad response' };
    }
    // 智谱：先走专用内容安全（快且准），接口不可用再退到视觉模型
    if (AI_PROVIDER === 'zhipu'){
      const m = await zhipuModerations(av, ctrl.signal);
      if (m) return m;
    }
    return await vlModerate(av, tgt, ctrl.signal);
  } catch (e) {
    // 网络不通/超时：默认放行（进人工队列），开了 NSFW_FAIL_CLOSED 就拒绝
    return { ok: !NSFW_FAIL_CLOSED, skipped: true, offline: true, err: String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

function fmtLeft(ms){
  const hours = Math.ceil(ms / 3600000);
  return hours <= 24 ? hours + ' 小时' : Math.ceil(hours / 24) + ' 天';
}

// 还要被禁言多久（0 = 没在禁言）
function muteLeftOf(user){
  const a = accounts.get(user);
  if (!a || !a.muteUntil) return 0;
  const left = a.muteUntil - Date.now();
  return left > 0 ? left : 0;
}

// 把某个用户的所有连接踢下线
function kickUser(user, text){
  for (const s of loggedInSockets){
    if (s.user === user){
      s.sendText(JSON.stringify({t:'sys', msg:text}));
      s.close();
    }
  }
}

// 记一次过并处罚，返回给当事人看的提示；账号不存在返回 null
function punishBannedWord(user){
  if (isOfficial(user)) return '官方账号不受违禁词处罚（这条消息被拦下，不记过）';
  const a = accounts.get(user);
  if (!a) return null;
  a.strikes = (a.strikes || 0) + 1;

  if (a.strikes >= 3){
    banAccount(a);           // 拉黑邮箱和注册 IP，防止换个用户名再来
    accounts.delete(user);
    saveUsers();
    cleanupSocial(user);
    cleanupGroups(user);
    leaderboard = leaderboard.filter(x => x.u !== user);
    saveScores();
    for (const [t, u2] of [...tokens.entries()]) if (u2 === user) tokens.delete(t);
    kickUser(user, '你已 3 次发送违禁词，账号已被注销');
    return '你已 3 次发送违禁词，账号已被注销';
  }

  const dur = a.strikes === 1 ? DAY_MS : WEEK_MS;
  a.muteUntil = Date.now() + dur;
  saveUsers();
  return '你发送了违禁词，已被禁言 ' + fmtLeft(dur) + '（第 ' + a.strikes + ' 次，第 3 次将注销账号）';
}

// 发聊天前的检查：禁言中拦下；含违禁词则处罚。返回 true 表示这条不该广播
function blockChatIfNeeded(ws, text){
  const left = muteLeftOf(ws.user);
  if (left > 0){
    ws.sendText(JSON.stringify({t:'sys', msg:'你正在禁言中，还需等待 ' + fmtLeft(left), key:'mutedLeft', args:{ t: fmtLeft(left) }, key:'mutedFor', args:{t:fmtLeft(left)}}));
    return true;
  }
  if (hasBannedWord(text)){
    const msg = punishBannedWord(ws.user);
    if (msg) ws.sendText(JSON.stringify({t:'sys', msg}));
    return true;
  }
  return false;
}

// ============================================================
//  测试账号清理（一次性）：只删邮箱为空或 @test/@example 的，真用户不受影响，也不拉黑
const CLEANUP_NAMES = ["小明", "t1", "手机测试", "手机", "违禁词测试", "豆包", "豆包1", "豆包2", "豆包3", "路人甲", "单人测试36264", "单人测试61304", "单人测试8542", "单人测试53988", "单人测试29490", "单人测试99830", "诊断37456", "观察60702", "抓帧4882", "观察83067", "单人测试41389", "观察85777", "solo96638", "solo12896", "solo74108", "solo35180", "solo60861", "solo31785", "小测A726", "小测B890", "小测A445", "小测B672", "观察员", "界面测试1", "免验证码用户", "兜底甲", "无邮箱小伙", "验证码小伙", "图码小伙", "界面图码833", "界面图码X3", "普通66384", "甲281208", "乙281208", "小测215449", "复测232251", "tester43733", "tester73473", "host26921", "rt837475", "ag523972"];
function applyCleanupList(){
  let removed = 0;
  for (const name of CLEANUP_NAMES){
    const a = accounts.get(name);
    if (!a) continue;
    if (a.email && !/@(test|example)\.com$/i.test(a.email)) continue;
    accounts.delete(name);
    cleanupSocial(name);
    cleanupGroups(name);
    leaderboard = leaderboard.filter(x => x.u !== name);
    for (const [t, user] of [...tokens.entries()]) if (user === name) tokens.delete(t);
    removed++;
  }
  if (removed){ saveUsers(); saveScores(); console.log('  🧹 清掉测试账号 ' + removed + ' 个（没有进黑名单）'); }
}

//  管理员（密码解锁，可注销账号）
// ============================================================
// 管理员密码只从环境变量读；没配就彻底禁掉后台登录（原来默认 '0326' 等于没设密码）
const ADMIN_PASS = String(process.env.ADMIN_PASS || '');
if (!ADMIN_PASS) console.warn('[安全] 没有配置 ADMIN_PASS，后台登录接口已禁用');
const ADMIN_SESSION_TTL = 2 * 3600 * 1000;
function makeAdminToken(now){
  const issued = String(now || Date.now());
  const nonce = crypto.randomBytes(8).toString('hex');
  const sig = crypto.createHmac('sha256', ADMIN_PASS).update(issued + '.' + nonce).digest('hex');
  return issued + '.' + nonce + '.' + sig;
}
function isAdmin(req){
  if (!ADMIN_PASS) return false;
  const t = String(req.headers['x-admin-token'] || '').trim();
  if (!t) return false;
  const parts = t.split('.');
  if (parts.length !== 3) return false;
  const issued = parts[0], nonce = parts[1], sig = parts[2];
  if (!/^\d{13}$/.test(issued) || !/^[a-f0-9]{16}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const ts = Number(issued);
  if (!(ts > 0) || Date.now() - ts > ADMIN_SESSION_TTL || ts > Date.now() + 60000) return false;
  const expected = crypto.createHmac('sha256', ADMIN_PASS).update(issued + '.' + nonce).digest('hex');
  return safeEq(sig, expected);
}

// 全局限流：每个 IP 每分钟最多 240 次 API 请求，防脚本刷接口烧资源
const apiHits = new Map();      // IP -> {n, t}
const API_HIT_LIMIT = Number(process.env.API_HIT_LIMIT) || 240;

// ============================================================
//  分级防护（不依赖 Cloudflare）：按 IP / 连接 / 消息类型限流
// ============================================================
const AUTH_IP_LIMIT = Number(process.env.AUTH_IP_LIMIT) || 10;             // 次/分钟
const SCORE_SUBMIT_LIMIT = Number(process.env.SCORE_SUBMIT_LIMIT) || 20;   // 次/分钟
const CAPTCHA_WINDOW_MS = Number(process.env.CAPTCHA_WINDOW_MS) || 10000;  // 10 秒
const CAPTCHA_MAX_HITS = Number(process.env.CAPTCHA_MAX_HITS) || 20;       // 超过 20 次
const CAPTCHA_BLOCK_MS = Number(process.env.CAPTCHA_BLOCK_MS) || 10000;    // 封 10 秒
const CREATE_ROOM_LIMIT = Number(process.env.CREATE_ROOM_LIMIT) || 5;      // 次/分钟
const CHAT_LIMIT_SEC = Number(process.env.CHAT_LIMIT_SEC) || 1;            // 每秒最多 1 条
const CHAT_LIMIT_MIN = Number(process.env.CHAT_LIMIT_MIN) || 20;           // 每分钟最多 20 条
const DIR_LIMIT_SEC = Number(process.env.DIR_LIMIT_SEC) || 15;             // 每秒最多 15 条
const WS_CONN_LIMIT_MIN = Number(process.env.WS_CONN_LIMIT_MIN) || 5;      // 每 IP 每分钟 5 次
const WS_CONN_MAX_ACTIVE = Number(process.env.WS_CONN_MAX_ACTIVE) || 3;    // 每 IP 同时最多 3 个
const WS_MSG_LIMIT_SEC = Number(process.env.WS_MSG_LIMIT_SEC) || 50;       // 单连接兜底：每秒最多 50 条

const AUTH_LIMIT_PATHS = new Set([
  '/api/login', '/api/guest', '/api/official/code',
  '/api/register', '/api/login-code', '/api/login-code/send',
  '/api/send-code', '/api/totp/verify', '/api/reset_code', '/api/reset_pass',
  '/api/activate/resend'
]);
const CAPTCHA_LIMIT_PATHS = new Set(['/api/captcha']);

const authLimitHits = new Map();        // IP -> 滑动窗口记录
const scoreSubmitHits = new Map();      // IP -> 滑动窗口记录
const captchaLimitHits = new Map();     // IP -> 滑动窗口记录（超限后封 10 秒）
const wsConnectHits = new Map();        // IP -> 最近一分钟连接时间戳
const wsActiveByIp = new Map();         // IP -> 当前活跃连接数
const wsChatHits = new Map();           // IP|用户 -> {last, times}
const wsCreateRoomHits = new Map();     // IP -> 滑动窗口记录

// 滑动窗口计数：返回 {ok, retryAfter}；blockMs 表示达到上限后直接封禁一段时间
function hitSlidingWindow(map, key, max, windowMs, blockMs, now){
  now = now || Date.now();
  let rec = map.get(key);
  if (!rec){ rec = { hits: [], blockedUntil: 0 }; map.set(key, rec); }
  if (rec.blockedUntil){
    if (now < rec.blockedUntil) return { ok:false, retryAfter: rec.blockedUntil - now, blocked:true };
    rec.blockedUntil = 0;
    rec.hits = [];
  }
  while (rec.hits.length && now - rec.hits[0] >= windowMs) rec.hits.shift();
  if (rec.hits.length >= max){
    if (blockMs){
      rec.blockedUntil = now + blockMs;
      rec.hits = [];
      return { ok:false, retryAfter: blockMs, blocked:true };
    }
    return { ok:false, retryAfter: rec.hits[0] + windowMs - now, blocked:false };
  }
  rec.hits.push(now);
  return { ok:true, retryAfter:0 };
}

function pruneRateMaps(now){
  const pairs = [
    [authLimitHits, 120000], [scoreSubmitHits, 120000], [captchaLimitHits, 60000],
    [wsConnectHits, 120000], [wsChatHits, 120000], [wsCreateRoomHits, 120000]
  ];
  for (const [map, ttl] of pairs){
    if (map.size <= 2000) continue;
    for (const [key, rec] of map){
      let last = 0;
      if (Array.isArray(rec)) last = rec.length ? rec[rec.length - 1] : 0;
      else if (rec && Array.isArray(rec.hits)) last = rec.hits.length ? rec.hits[rec.hits.length - 1] : (rec.blockedUntil || 0);
      else if (rec) last = Math.max(rec.last || 0, rec.times && rec.times.length ? rec.times[rec.times.length - 1] : 0);
      if (!last || now - last > ttl) map.delete(key);
    }
  }
}

function sendRateLimited(res, retryAfterMs, msg){
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  return sendJSON(res, 429, {
    ok:false,
    msg: msg || ('请求太频繁，' + sec + ' 秒后再试'),
    key:'tooFast',
    args:{ n: sec },
    retryAfter: sec
  }, { 'Retry-After': String(sec) });
}

// HTTP 接口分级限流：返回 false 表示已经响应 429
function checkApiRateLimit(req, res, urlPath, ip, now){
  if (req.method === 'OPTIONS') return true;
  if (CAPTCHA_LIMIT_PATHS.has(urlPath)){
    const r = hitSlidingWindow(captchaLimitHits, ip, CAPTCHA_MAX_HITS, CAPTCHA_WINDOW_MS, CAPTCHA_BLOCK_MS, now);
    if (!r.ok){
      sendRateLimited(res, r.retryAfter, '验证码请求太频繁，' + Math.max(1, Math.ceil(r.retryAfter / 1000)) + ' 秒后再试');
      return false;
    }
  }
  if (AUTH_LIMIT_PATHS.has(urlPath)){
    const r = hitSlidingWindow(authLimitHits, ip, AUTH_IP_LIMIT, 60000, 0, now);
    if (!r.ok){
      sendRateLimited(res, r.retryAfter, '登录请求太频繁，' + Math.max(1, Math.ceil(r.retryAfter / 1000)) + ' 秒后再试');
      return false;
    }
  }
  if (req.method === 'POST' && (urlPath === '/api/scores' || urlPath === '/api/arcade/score')){
    const r = hitSlidingWindow(scoreSubmitHits, ip, Math.max(SCORE_SUBMIT_LIMIT, 60), 60000, 0, now);
    if (!r.ok){
      sendRateLimited(res, r.retryAfter, '提交成绩太频繁，' + Math.max(1, Math.ceil(r.retryAfter / 1000)) + ' 秒后再试');
      return false;
    }
  }
  return true;
}

// WebSocket 连接限流：每 IP 每分钟最多 5 次、同时最多 3 个连接
function allowWsUpgrade(ip, socket){
  const now = Date.now();
  let hits = wsConnectHits.get(ip);
  if (!hits){ hits = []; wsConnectHits.set(ip, hits); }
  while (hits.length && now - hits[0] >= 60000) hits.shift();
  const active = wsActiveByIp.get(ip) || 0;
  if (hits.length >= WS_CONN_LIMIT_MIN || active >= WS_CONN_MAX_ACTIVE){
    const retry = active >= WS_CONN_MAX_ACTIVE
      ? 30
      : Math.max(1, Math.ceil((hits[0] + 60000 - now) / 1000));
    try {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nRetry-After: ' + retry + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    } catch {}
    socket.destroy();
    return false;
  }
  hits.push(now);
  wsActiveByIp.set(ip, active + 1);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const n = (wsActiveByIp.get(ip) || 1) - 1;
    if (n > 0) wsActiveByIp.set(ip, n);
    else wsActiveByIp.delete(ip);
  };
  socket.once('close', release);
  socket.once('error', release);
  // upgrade 出来的 socket 可能半开：客户端直接断网/关页面时先收到 end，
  // 这里释放并发名额并销毁，避免连接数一直占着。
  socket.once('end', () => {
    release();
    try { socket.destroy(); } catch {}
  });
  return true;
}

function wsIpOf(ws){ return (ws && ws.ip) || ''; }
function wsChatKey(ws){ return (wsIpOf(ws) || 'noip') + '|' + (ws && ws.user || 'anon'); }
function wsCreateKey(ws){ return wsIpOf(ws) || ('u:' + (ws && ws.user || 'anon')); }

function wsMsgAllowed(ws){
  const now = Date.now();
  if (!ws._msgTimes) ws._msgTimes = [];
  const arr = ws._msgTimes;
  while (arr.length && now - arr[0] >= 1000) arr.shift();
  if (arr.length >= WS_MSG_LIMIT_SEC){
    ws._msgDrops = (ws._msgDrops || 0) + 1;
    if (ws._msgDrops > WS_MSG_LIMIT_SEC * 2){
      ws._msgDrops = 0;
      try { ws.close(); } catch {}
    }
    return false;
  }
  ws._msgDrops = 0;
  arr.push(now);
  return true;
}

function wsChatAllowed(ws){
  const now = Date.now();
  const key = wsChatKey(ws);
  let rec = wsChatHits.get(key);
  if (!rec){ rec = { last:0, times:[] }; wsChatHits.set(key, rec); }
  while (rec.times.length && now - rec.times[0] >= 60000) rec.times.shift();
  if (now - rec.last < CHAT_LIMIT_SEC * 1000 || rec.times.length >= CHAT_LIMIT_MIN) return false;
  rec.last = now;
  rec.times.push(now);
  return true;
}

function wsCreateRoomAllowed(ws){
  const r = hitSlidingWindow(wsCreateRoomHits, wsCreateKey(ws), CREATE_ROOM_LIMIT, 60000, 0, Date.now());
  return r.ok;
}

function wsDirAllowed(ws){
  const now = Date.now();
  if (!ws._dirTimes) ws._dirTimes = [];
  const arr = ws._dirTimes;
  while (arr.length && now - arr[0] >= 1000) arr.shift();
  if (arr.length >= DIR_LIMIT_SEC) return false;
  arr.push(now);
  return true;
}

function wsRateNotice(ws, msg){
  const now = Date.now();
  if (ws._rateNoticeAt && now - ws._rateNoticeAt < 2000) return;
  ws._rateNoticeAt = now;
  ws.sendText(JSON.stringify({ t:'sys', msg, key:'tooFast', args:{ n:1 } }));
}

async function handleApi(req, res, urlPath){
  if (req.method === 'OPTIONS'){
    // 前端是带 Cookie 请求的（credentials:'include'），这时浏览器要求
    // 预检的 Allow-Origin 必须回显具体来源，不能是 *，否则整条请求被判跨域失败
    // （页面显示「网络错误」）。file:// 打开的客户端 Origin 是字符串 "null"，也要回显。
    const allow = corsOrigin(req);
    if (!allow) { res.writeHead(403); return res.end(); }
    res.writeHead(204, {
      'Access-Control-Allow-Origin': allow,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Max-Age': '600',
      'Vary': 'Origin'
    });
    return res.end();
  }
  // 2027 新年页跨屏同步：独立于游戏维护状态
  if (urlPath.startsWith('/api/newyear/')) return newyearSync.handle(req, res, urlPath);
  // 服务器状态：/status 页面轮询这个接口，维护期间也能访问
  if (req.method === 'GET' && (urlPath === '/api/status' || urlPath === '/api/maintenance')){
    return sendJSON(res, 200, Object.assign({ ok: true }, maintenanceInfo()), {'Cache-Control':'no-store'});
  }
  // 真正维护：除状态/后台/对局必要接口外，其余接口统一 503，不再放行登录注册、房间、商店等操作
  if (maintenanceInfo().maintenance && !isMaintenanceApiAllowed(req, urlPath)){
    return sendMaintenanceJSON(res);
  }
  // AI 陪玩（历史 / 聊天 / 复盘）
  if (urlPath.startsWith('/api/ai/')) return aiCoach.handle(req, res, urlPath);
  // AI 自定义界面主题（GLM 解析 → 受限制的主题 JSON）
  if (urlPath.startsWith('/api/ui/')) return uiTheme.handle(req, res, urlPath);
  // 论坛
  if (urlPath.startsWith('/api/forum/')) return forum.handle(req, res, urlPath);
  // Bug 追踪站：上传先复用论坛的图片/视频上传接口
  if (urlPath === '/api/bugs/upload') return forum.handle(req, res, '/api/forum/upload');
  if (urlPath.startsWith('/api/bugs/')) return bugs.handle(req, res, urlPath);

  // 图片验证码：返回 {id, svg}，注册时把 id 和填的字一起提交
  if (req.method === 'GET' && urlPath === '/api/captcha'){
    const c = newCaptcha();
    return sendJSON(res, 200, { ok: true, id: c.id, svg: c.svg });
  }
  // 发送注册验证码：邮箱 → 6 位数字，10 分钟有效
  if (req.method === 'POST' && urlPath === '/api/send-code'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const email = normalizeEmail(body.email);
    const u = String(body.u||'').trim();
    if (!EMAIL_RE.test(email)) return sendJSON(res, 400, {ok:false,msg:'邮箱格式不对，要像 abc@example.com 这样', key:'emailBad'});
    if (u && accounts.has(u)) return sendJSON(res, 409, {ok:false,msg:'用户名已存在', key:'userExists'});
    for (const a of accounts.values()) if (a.email === email) return sendJSON(res, 409, {ok:false,msg:'这个邮箱已经注册过账号了', key:'emailTaken'});
    if (bannedHit(email, '')) return sendJSON(res, 403, {ok:false,msg:'这个邮箱以前有账号因违规被封，不能再注册了', key:'emailBanned'});
    if (!mailUsable()){
      return sendJSON(res, 503, {ok:false, msg: Date.now() < mailBrokenUntil
        ? '邮箱服务刚出故障，暂时发不了验证码；不填邮箱也能直接注册'
        : '现在注册不需要邮箱验证码，直接填用户名和密码就行'});
    }
    const last = codeCooldown.get(email) || 0;
    if (Date.now() - last < CODE_GAP){
      return sendJSON(res, 429, {ok:false,msg:'发太频繁了，' + Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) + ' 秒后再试', key:'tooFast', args:{ n: Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) }});
    }
    const code = String(crypto.randomInt(100000, 1000000));
    emailCodes.set(email, { code, exp: Date.now() + CODE_TTL });
    codeCooldown.set(email, Date.now());
    try {
      await mail.sendMail({
        to: email,
        subject: '联机贪吃蛇 · 注册验证码',
        code,
        purpose: '注册',
        text: '你的验证码是：' + code + '\n\n10 分钟内有效。\n如果不是你本人在注册，忽略这封邮件就好。'
      });
    } catch (e){
      emailCodes.delete(email);
      mailBrokenUntil = Date.now() + MAIL_BROKEN_MS;   // 10 分钟内不再强求验证码
      console.log('发验证码失败：' + e.message);
      return sendJSON(res, 500, {ok:false,msg:'邮件发送失败：' + e.message + '（这次直接用下面图片里的 4 个字符注册就行）'});
    }
    mailBrokenUntil = 0;
    return sendJSON(res, 200, {ok:true, msg:'验证码已发到邮箱，10 分钟内有效'});
  }
  // 发送登录验证码：邮箱 → 6 位数字，10 分钟有效（验证码登录）
  if (req.method === 'POST' && urlPath === '/api/login-code/send'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const email = normalizeEmail(body.email);
    if (!EMAIL_RE.test(email)) return sendJSON(res, 400, {ok:false,msg:'邮箱格式不对，要像 abc@example.com 这样', key:'emailBad'});
    let target = '';
    for (const [name, a] of accounts) if (a.email === email) { target = name; break; }
    if (!target) return sendJSON(res, 404, {ok:false,msg:'这个邮箱还没有注册账号', key:'emailNotRegistered'});
    if (bannedHit(email, clientIp(req))) return sendJSON(res, 403, {ok:false,msg:'这个账号已被封禁，不能登录', key:'bannedMsg'});
    if (!mailUsable()) return sendJSON(res, 503, {ok:false,msg:'邮箱服务暂时不可用，请用密码登录', key:'mailDown'});
    const key = 'login:' + email;
    const last = codeCooldown.get(key) || 0;
    if (Date.now() - last < CODE_GAP){
      return sendJSON(res, 429, {ok:false,msg:'发太频繁了，' + Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) + ' 秒后再试', key:'tooFast', args:{ n: Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) }});
    }
    const code = String(crypto.randomInt(100000, 1000000));
    loginCodes.set(email, { u: target, code, exp: Date.now() + CODE_TTL, tries: 0 });
    for (const [k, v] of loginCodes) if (v.exp < Date.now()) loginCodes.delete(k);
    codeCooldown.set(key, Date.now());
    try {
      await mail.sendMail({
        to: email,
        subject: '联机贪吃蛇 · 登录验证码',
        code,
        purpose: '登录',
        text: '你正在登录账号「' + target + '」，验证码是：' + code + '\n\n10 分钟内有效。\n如果不是你本人操作，请忽略这封邮件。'
      });
    } catch (e){
      loginCodes.delete(email);
      console.log('登录验证码发信失败：' + e.message);
      return sendJSON(res, 500, {ok:false,msg:'邮件发送失败：' + e.message});
    }
    const [name, domain] = email.split('@');
    return sendJSON(res, 200, {ok:true, msg:'验证码已发到 ' + name.slice(0, 2) + '***@' + domain + '，10 分钟内有效'});
  }
  // 验证码登录：邮箱 + 6 位验证码 → 令牌
  if (req.method === 'POST' && urlPath === '/api/login-code'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    if (!(await verifyHuman(body, clientIp(req))))
      return sendJSON(res, 400, {ok:false,msg:'人机验证没通过，请重新验证', key:'errHcaptcha'});
    const email = normalizeEmail(body.email);
    const code = String(body.code || '').trim();
    if (!EMAIL_RE.test(email)) return sendJSON(res, 400, {ok:false,msg:'邮箱格式不对，要像 abc@example.com 这样', key:'errEmailFormat'});
    if (!code) return sendJSON(res, 400, {ok:false,msg:'请输入邮箱收到的 6 位验证码', key:'errNeedCode'});
    const rec = loginCodes.get(email);
    if (!rec || rec.exp < Date.now()){
      loginCodes.delete(email);
      return sendJSON(res, 400, {ok:false,msg:'验证码不对或已过期，重新发一次', key:'errCodeWrong'});
    }
    if (rec.tries >= 5){
      loginCodes.delete(email);
      return sendJSON(res, 429, {ok:false,msg:'验证码错太多次了，请重新发送', key:'codeTooMany'});
    }
    const cb = Buffer.from(code), ob = Buffer.from(String(rec.code));
    const same = cb.length === ob.length && crypto.timingSafeEqual(cb, ob);
    if (!same){
      rec.tries++;
      return sendJSON(res, 400, {ok:false,msg:'验证码不对，还可以试 ' + (5 - rec.tries) + ' 次', key:'codeWrongLeft', args:{ n: 5 - rec.tries }});
    }
    loginCodes.delete(email);
    const u = rec.u;
    if (!accounts.has(u)) return sendJSON(res, 404, {ok:false,msg:'这个邮箱还没有注册账号', key:'emailNotRegistered'});
    const a = accounts.get(u);
    if (!accountActivated(a)) return sendJSON(res,403,{ok:false,msg:'账号还没有激活，请先点击激活邮件里的链接', key:'needActivate', user:u});
    if (a && a.totpEnabled){
      const ticket = crypto.randomBytes(18).toString('hex');
      totpTickets.set(ticket, { u, exp: Date.now() + TOTP_TICKET_TTL, tries: 0, force: u === OFFICIAL_NAME });
      for (const [k, v] of totpTickets) if (v.exp < Date.now()) totpTickets.delete(k);
      return sendJSON(res, 200, {ok:false, needTotp:true, ticket, msg:'请输入验证器 App 中的 6 位验证码', key:'needTotp'});
    }
    const token = newToken(u, req);
    if (!token) return sendJSON(res, 403, { ok:false, msg:'官方账号只能在授权设备上登录', key:'officialGuard' });
    return sendJSON(res, 200, {ok:true, token, user:u, muteLeft: muteLeftOf(u)}, {'Set-Cookie': authCookie(token, req)});
  }
  // 重新发送激活邮件：POST /api/activate/resend { u, p, lang }
  // IP 限流在请求入口的 checkApiRateLimit 里先做（见 AUTH_LIMIT_PATHS），
  // 不存在、已激活、无邮箱、密码错统一返回同一状态码/文案，且都执行一次 scrypt，
  // 避免被用来探测账号状态或暴力尝试未激活账号的密码。
  if (req.method === 'POST' && urlPath === '/api/activate/resend'){
    const body = await readBody(req, 4096);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const u = String(body.u || '').trim();
    const p = String(body.p || '');
    const a = accounts.get(u);
    const passRecord = (a && a.salt && a.hash) ? a : DUMMY_PASS;
    const passOk = verifyPass(p, passRecord.salt, passRecord.hash);
    if (!a || !passOk || accountActivated(a) || !a.email || !EMAIL_RE.test(a.email))
      return sendJSON(res, 401, {ok:false,msg:'用户名或密码不对', key:'errUserPass'});
    if (!mailSendable()) return sendJSON(res, 503, {ok:false,msg:'邮箱服务暂时不可用，请稍后再试', key:'mailDown'});
    const key = 'act:' + u;
    const last = codeCooldown.get(key) || 0;
    if (Date.now() - last < CODE_GAP){
      const left = Math.ceil((CODE_GAP - (Date.now() - last)) / 1000);
      return sendJSON(res, 429, {ok:false,msg:'发太频繁了，' + left + ' 秒后再试', key:'tooFast', args:{ n: left }});
    }
    const lang = pickActivationLang(body.lang || langFromReq(req, 'zh-CN'));
    const sent = await sendActivationEmail(u, a.email, lang);
    if (!sent) return sendJSON(res, 500, {ok:false,msg:'激活邮件发送失败，请稍后再试', key:'activateSendFail'});
    codeCooldown.set(key, Date.now());
    return sendJSON(res, 200, {ok:true, msg:'激活邮件已重新发送，请查收', key:'activateResent'});
  }
  // 激活邮件里的链接：GET /api/activate?token=xxx
  if (req.method === 'GET' && urlPath === '/api/activate'){
    const token = String(new URL(req.url, 'http://x').searchParams.get('token') || '').trim();
    if (!token || token.length > 120) return sendJSON(res, 400, {ok:false,msg:'激活链接无效', key:'activateBad'});
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    let hit = null;
    for (const [name, a] of accounts){
      if (a.activationHash && a.activationHash === hash){ hit = { name, a }; break; }
    }
    if (!hit) return sendJSON(res, 400, {ok:false,msg:'激活链接无效或已经使用过了', key:'activateBad'});
    if (!hit.a.activationExp || hit.a.activationExp < Date.now()){
      hit.a.activationHash = ''; hit.a.activationExp = 0; saveUsers();
      return sendJSON(res, 400, {ok:false,msg:'激活链接已过期，请回到登录页重新发送激活邮件', key:'activateExpired'});
    }
    hit.a.activatedAt = Date.now();
    hit.a.activationHash = '';
    hit.a.activationExp = 0;
    saveUsers();
    return sendJSON(res, 200, {ok:true, msg:'账号激活成功', user:hit.name}, {'Cache-Control':'no-store'});
  }
  if (req.method === 'POST' && urlPath === '/api/register'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    // 注册必须先勾选同意服务条款与隐私政策。
    // 已发布的老客户端请求里没有这个字段，所以只拦截显式拒绝（false），避免它们无法注册。
    if (body.agree === false) return sendJSON(res, 400, {ok:false,msg:'请先阅读并同意服务条款和隐私政策', key:'errAgree'});
    // 注册也要过人机验证（配置了 hCaptcha 才拦）
    if (!(await verifyHuman(body, clientIp(req))))
      return sendJSON(res, 400, {ok:false,msg:'人机验证没通过，请重新验证', key:'errHcaptcha'});
    const u = String(body.u||'').trim();
    const p = String(body.p||'');
    const email = normalizeEmail(body.email);
    const code = String(body.code||'').trim();
    if (!u || u.length>16 || /[^\w\u4e00-\u9fa5]/.test(u)) return sendJSON(res,400,{ok:false,msg:'用户名 1-16 字，只允许字母/数字/中文', key:'errUserFormat'});
    if (p.length<4 || p.length>32) return sendJSON(res,400,{ok:false,msg:'密码 4-32 位', key:'errPassLen'});
    // 邮箱必填：即使发不了验证码也要填，用来追溯封号
    const needEmail = mailUsable();
    if (!EMAIL_RE.test(email)) return sendJSON(res,400,{ok:false,msg:'邮箱格式不对，要像 abc@example.com 这样', key:'errEmailFormat'});
    if (hasBannedWord(u)) return sendJSON(res,400,{ok:false,msg:'用户名含有不允许的字词，换一个吧', key:'errBannedWord'});
    if (accounts.has(u)) return sendJSON(res,409,{ok:false,msg:'用户名已存在', key:'errUserExists'});
    if (guests.has(u)) return sendJSON(res,409,{ok:false,msg:'这个名字正被游客使用，换一个吧', key:'errGuestName'});
    for (const a of accounts.values()) if (a.email === email) return sendJSON(res,409,{ok:false,msg:'这个邮箱已经注册过账号了', key:'errEmailUsed'});
    const ip = clientIp(req);
    const hit = bannedHit(email, ip);
    if (hit) return sendJSON(res, 403, {ok:false, msg:hit, key:'bannedMsg'});
    if (needEmail){
      const rec = emailCodes.get(email);
      if (!rec || rec.exp < Date.now() || rec.code !== code) return sendJSON(res,400,{ok:false,msg:'验证码不对或已过期，重新发一次', key:'errCodeWrong'});
      emailCodes.delete(email);
    } else {
      // 没开邮箱验证时，用图片验证码兜底，防止机器人乱注册
      if (!checkCaptcha(String(body.cid||''), body.captcha)) return sendJSON(res,400,{ok:false,msg:'验证码不对，点「换一张」再试', key:'errBadCaptcha'});
    }
    const { hash, salt } = hashPass(p);
    const needActivate = mailSendable();
    accounts.set(u, { hash, salt, email, ip, activatedAt: needActivate ? 0 : 1 });
    saveUsers();
    let activationSent = false;
    if (needActivate) {
      const lang = pickActivationLang(body.lang || langFromReq(req, 'zh-CN'));
      activationSent = await sendActivationEmail(u, email, lang);
      return sendJSON(res, 200, {ok:true, needActivate:true, user:u, activationSent});
    }
    // 没配邮箱服务时的兜底：直接发 token，注册后不用再登一次
    const token = newToken(u, req);
    if (!token) return sendJSON(res, 403, { ok:false, msg:'官方账号只能在授权设备上登录', key:'officialGuard' });
    return sendJSON(res, 200, {ok:true, token, user:u, muteLeft:0, activationSent}, {'Set-Cookie': authCookie(token, req)});
  }
  if (req.method === 'POST' && urlPath === '/api/login'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    if (!(await verifyHuman(body, clientIp(req))))
      return sendJSON(res, 400, {ok:false,msg:'人机验证没通过，请重新验证', key:'errHcaptcha'});
    const u = String(body.u||'').trim();
    const p = String(body.p||'');
    const a = accounts.get(u);
    if (!a || !verifyPass(p, a.salt, a.hash)) return sendJSON(res,401,{ok:false,msg:'用户名或密码不对', key:'errUserPass'});
    if (!accountActivated(a)) return sendJSON(res,403,{ok:false,msg:'账号还没有激活，请先点击激活邮件里的链接', key:'needActivate', user:u});
    // 官方账号：密码对了也先不发令牌，先往官方邮箱发一封验证码，前端弹窗让人填
    if (u === OFFICIAL_NAME && !officialAllowed(req)){
      if (!mailSendable())
        return sendJSON(res, 503, { ok:false, msg:'邮箱服务暂时不可用，官方账号这会儿登不了', key:'officialNoMail' });
      const ticket = crypto.randomBytes(16).toString('hex');
      const code = String(crypto.randomInt(100000, 1000000));
      officialTickets.set(ticket, { user: u, code, exp: Date.now() + OFFICIAL_CODE_TTL, tries: 0 });
      // 顺手清掉过期的票据，别让 Map 一直长
      for (const [k, v] of officialTickets) if (v.exp < Date.now()) officialTickets.delete(k);
      try {
        await mail.sendMail({
          to: OFFICIAL_EMAIL,
          subject: '联机贪吃蛇 · 官方账号登录验证码',
          text: '你的官方账号登录验证码是：' + code + '\n\n10 分钟内有效，只能用来登录官方账号。\n'
              + '如果这不是你本人操作，请立刻改密码。'
        });
      } catch (e){
        officialTickets.delete(ticket);
        console.log('官方验证码发信失败：' + e.message);
        return sendJSON(res, 503, { ok:false, msg:'验证码没发出去，稍后再试一次', key:'officialMailFail' });
      }
      if (process.env.OFFICIAL_DEV_PRINT === '1') console.log('[official-dev] 验证码 ' + code + ' → ' + OFFICIAL_EMAIL);
      return sendJSON(res, 200, {
        ok:false, needOfficialCode:true, ticket, email: OFFICIAL_EMAIL,
        msg:'验证码已发到官方邮箱，10 分钟内有效', key:'needOfficialCode'
      });
    }
    if (a.totpEnabled){
      const ticket = crypto.randomBytes(18).toString('hex');
      totpTickets.set(ticket, { u, exp: Date.now() + TOTP_TICKET_TTL, tries: 0 });
      for (const [k, v] of totpTickets) if (v.exp < Date.now()) totpTickets.delete(k);
      return sendJSON(res, 200, {ok:false, needTotp:true, ticket, msg:'请输入验证器 App 中的 6 位验证码', key:'needTotp'});
    }
    const token = newToken(u, req);
    if (!token) return sendJSON(res, 403, { ok:false, msg:'官方账号只能在授权设备上登录', key:'officialGuard' });
    return sendJSON(res, 200, {ok:true, token, user:u, muteLeft: muteLeftOf(u)}, {'Set-Cookie': authCookie(token, req)});
  }
  // 官方账号第二步：一次性票据 + 邮箱验证码 → 换令牌
  if (req.method === 'POST' && urlPath === '/api/official/code'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const ticket = String(body.ticket || '').trim();
    const code = String(body.code || '').replace(/[^0-9]/g, '');
    const rec = officialTickets.get(ticket);
    if (!rec || rec.exp < Date.now()){
      officialTickets.delete(ticket);
      return sendJSON(res, 400, {ok:false,msg:'验证码已过期，请重新登录', key:'officialTicketExpired'});
    }
    // 定长比较，别用 === 泄露长度差异
    const cb = Buffer.from(code), ob = Buffer.from(String(rec.code || ''));
    const same = cb.length === ob.length && crypto.timingSafeEqual(cb, ob);
    if (!same){
      rec.tries = (rec.tries || 0) + 1;
      if (rec.tries >= 5){
        officialTickets.delete(ticket);
        return sendJSON(res, 429, {ok:false,msg:'验证码错太多次了，重新登录再来', key:'officialCodeLocked'});
      }
      return sendJSON(res, 403, {ok:false,msg:'验证码不对', key:'officialCodeWrong'});
    }
    officialTickets.delete(ticket);
    const offAcc = accounts.get(rec.user);
    if (offAcc && offAcc.totpEnabled){
      const tt = crypto.randomBytes(18).toString('hex');
      totpTickets.set(tt, { u: rec.user, exp: Date.now() + TOTP_TICKET_TTL, tries: 0, force: true });
      for (const [k, v] of totpTickets) if (v.exp < Date.now()) totpTickets.delete(k);
      return sendJSON(res, 200, {ok:false, needTotp:true, ticket:tt, msg:'请输入验证器 App 中的 6 位验证码', key:'needTotp'});
    }
    const token = newToken(rec.user, req, true);
    return sendJSON(res, 200, {ok:true, token, user:rec.user, muteLeft: muteLeftOf(rec.user)}, {'Set-Cookie': authCookie(token, req)});
  }

  // 游客试玩：不注册、不写文件，拿一个临时身份进大厅
  if (req.method === 'POST' && urlPath === '/api/guest'){
    const body = await readBody(req) || {};
    const u = newGuestName(body.lang || req.headers['accept-language'] || 'zh');
    guests.add(u);
    if (CLUSTER) { try { CLUSTER.rememberGuest(u); } catch {} }
    guestSeen.set(u, Date.now());
    const token = newToken(u, req);
    return sendJSON(res, 200, {ok:true, token, user:u, guest:true, muteLeft:0}, {'Set-Cookie': authCookie(token, req)});
  }

  // ===== CLI 浏览器授权登录（终端里画不了人机验证，改在网页里登录后授权给 CLI） =====
  if (req.method === 'POST' && urlPath === '/api/cli/start'){
    const now = Date.now();
    for (const [k, v] of cliLogins) if (v.exp < now) cliLogins.delete(k);
    if (cliLogins.size >= 200) return sendJSON(res, 429, {ok:false, msg:'登录请求太多了，稍后再试'});
    const id = crypto.randomBytes(12).toString('hex');
    const secret = crypto.randomBytes(16).toString('hex');
    cliLogins.set(id, { secret, exp: now + 5 * 60 * 1000, approved:false, token:null, user:null, guest:false });
    return sendJSON(res, 200, {ok:true, id, secret, url: OAUTH_BASE + '/play/login?cli=' + id, expiresIn: 300});
  }
  if (req.method === 'POST' && urlPath === '/api/cli/poll'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false, msg:'请求格式错误', key:'badRequest'});
    const id = String(body.id || '');
    const rec = cliLogins.get(id);
    if (!rec || rec.exp < Date.now()){
      if (rec) cliLogins.delete(id);
      return sendJSON(res, 200, {ok:false, expired:true, msg:'登录请求已过期，请重新开始'});
    }
    if (rec.secret !== String(body.secret || '')) return sendJSON(res, 403, {ok:false, msg:'登录请求无效'});
    if (!rec.approved) return sendJSON(res, 200, {ok:true, waiting:true});
    cliLogins.delete(id);
    return sendJSON(res, 200, {ok:true, waiting:false, token: rec.token, user: rec.user, guest: rec.guest});
  }
  if (req.method === 'POST' && urlPath === '/api/cli/approve'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false, msg:'请求格式错误', key:'badRequest'});
    const id = String(body.id || '');
    const rec = cliLogins.get(id);
    if (!rec || rec.exp < Date.now()){
      if (rec) cliLogins.delete(id);
      return sendJSON(res, 400, {ok:false, msg:'登录请求已过期，请回到终端重新开始'});
    }
    // 授权结果页既可能带 localStorage 里的 Bearer token，也可能只有登录 Cookie。
    // 优先用 Cookie（浏览器当前登录态），避免旧 localStorage token 串到别的账号。
    const cookieTok = parseCookies(req)[AUTH_COOKIE];
    const u = (cookieTok && tokenUser(cookieTok)) || authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false, msg:'请先在本页登录'});
    if (!rec.approved){
      // 官方账号在网页端已经通过邮箱验证码 / 可信设备门禁登录，授权 CLI 时不再重复限制 IP，
      // 否则官方账号在浏览器里登录成功后会被这里挡住。
      const tok = newToken(u, req, u === OFFICIAL_NAME);
      if (!tok) return sendJSON(res, 403, {ok:false, msg:'这个账号不能授权 CLI 登录'});
      rec.token = tok;
      rec.user = u;
      rec.guest = guests.has(u);
      rec.approved = true;
    }
    return sendJSON(res, 200, {ok:true, msg:'已授权 CLI 登录，可以回到终端或关闭此页面', user: rec.user});
  }
  // 论坛内容翻译：前端在帖子和回复下面自动调用，结果在服务端缓存
  if (req.method === 'POST' && urlPath === '/api/translate'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false});
    const text = String(body.text || '').slice(0, 2000).trim();
    const to = String(body.to || 'en').slice(0, 12);
    if (!text) return sendJSON(res, 200, {ok:true, text:''});
    if (!AI_KEY) return sendJSON(res, 200, {ok:false, msg:'no-ai'});
    if (!translateNeeded(text, to)) return sendJSON(res, 200, {ok:true, text:''});
    const ip = clientIp(req);
    const now = Date.now();
    const rec = TRANSLATE_HITS.get(ip) || { n:0, ts:now };
    if (now - rec.ts > 60000){ rec.n = 0; rec.ts = now; }
    if (++rec.n > TRANSLATE_LIMIT) return sendJSON(res, 429, {ok:false, msg:'too-many'});
    TRANSLATE_HITS.set(ip, rec);
    const out = await aiTranslate(text, to);
    return sendJSON(res, 200, out ? {ok:true, text: out} : {ok:false});
  }
  // i18n 兜底翻译：界面里漏翻的 key 一次性批量翻，翻译结果缓存在服务端和前端
  if (req.method === 'POST' && urlPath === '/api/translate/batch'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false});
    if (!AI_KEY) return sendJSON(res, 200, {ok:false, msg:'no-ai', items:{}});
    const to = String(body.to || 'en').slice(0, 12);
    const items = Array.isArray(body.items) ? body.items.slice(0, 80) : [];
    const ip = clientIp(req);
    const now = Date.now();
    const rec = TRANSLATE_HITS.get(ip) || { n:0, ts:now };
    if (now - rec.ts > 60000){ rec.n = 0; rec.ts = now; }
    if (++rec.n > TRANSLATE_LIMIT) return sendJSON(res, 429, {ok:false, msg:'too-many', items:{}});
    TRANSLATE_HITS.set(ip, rec);
    const out = {};
    const todo = [];
    for (const it of items){
      const k = String((it && it.k) || '').slice(0, 120);
      const text = String((it && it.text) || '').slice(0, 800);
      if (!k || !text) continue;
      const ck = to + '|' + text;
      const hit = TRANSLATE_CACHE.get(ck);
      if (hit){ out[k] = hit; continue; }
      if (!translateNeeded(text, to)) continue;
      todo.push({ k, text, ck });
    }
    if (todo.length){
      const arr = await aiTranslateBatch(todo.map(x => x.text), to);
      todo.forEach((x, i) => {
        const v = arr[i];
        const s = typeof v === 'string' ? v.trim() : '';
        if (!s) return;
        if (s === x.text && !/^en(-|$)/i.test(to)) return;   // 原文照抄不算翻译
        out[x.k] = s;
        if (TRANSLATE_CACHE.size >= 2000) TRANSLATE_CACHE.delete(TRANSLATE_CACHE.keys().next().value);
        TRANSLATE_CACHE.set(x.ck, s);
      });
    }
    return sendJSON(res, 200, {ok:true, items: out});
  }
  if (req.method === 'POST' && urlPath === '/api/logout'){
    // 清 Cookie 之外还要吊销当前 token：Cookie 是 HttpOnly，前端删不掉，
    // 不吊销的话刷新页面服务端又从 Cookie 里把你认回来（表现为「退出了还是登录状态」）
    const h = (req.headers.authorization || '').trim();
    const bearer = h.startsWith('Bearer ') ? h.slice(7) : '';
    const tok = bearer || parseCookies(req)[AUTH_COOKIE] || '';
    if (tok){
      tokens.delete(tok); tokenTs.delete(tok);
      if (CLUSTER) { try { CLUSTER.forgetToken(tok); } catch {} }
      saveTokens(); cloudBackup();
    }
    return sendJSON(res, 200, {ok:true}, {'Set-Cookie': authCookieClear(req)});
  }
  // 注销账号：需 token + 密码确认，删除账号/排行榜/所有登录态
  if (req.method === 'POST' && urlPath === '/api/delete-account'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (u === OFFICIAL_NAME) return sendJSON(res, 403, {ok:false,msg:'官方账号不允许注销', key:'officialNoDelete'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const p = String(body.p||'');
    const a = accounts.get(u);
    if (!a || !verifyPass(p, a.salt, a.hash)) return sendJSON(res,401,{ok:false,msg:'密码不对，注销失败', key:'badPasswordDelete'});
    accounts.delete(u);
    saveUsers();
    try { passkey.dropUser(u); } catch {}
    cleanupSocial(u);
    cleanupGroups(u);
    leaderboard = leaderboard.filter(x=>x.u!==u);
    saveScores();
    for (const [t, user] of [...tokens.entries()]) if (user===u){
      tokens.delete(t); tokenTs.delete(t);
      if (CLUSTER) { try { CLUSTER.forgetToken(t); } catch {} }
    }
    saveTokens(); cloudBackup();
    return sendJSON(res, 200, {ok:true}, {'Set-Cookie': authCookieClear(req)});
  }
  // 设置 / 清空头像（只收小图，前端已经缩到 128px）
  if (req.method === 'POST' && urlPath === '/api/avatar'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能设置头像，注册后就可以', key:'avatarGuest'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const av = String(body.av || '');
    if (av && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(av))
      return sendJSON(res, 400, {ok:false,msg:'这个文件不是图片', key:'avatarFail'});
    if (av.length > 70000) return sendJSON(res, 400, {ok:false,msg:'图片太大了，换一张小的', key:'avatarFail'});
    const a = accounts.get(u) || {};
    if (av){
      let chk = { ok: true, skipped: true };
      try { chk = await aiAvatarCheck(av); } catch (e) { chk = { ok: !NSFW_FAIL_CLOSED, skipped: true, err: String(e.message || e) }; }
      if (!chk.ok){   // 自动审核判定不合格：直接拒绝，不进人工队列（免得点「通过」把违规图放上去）
        console.log('[avatar] 拒绝', u, chk.reason || '', chk.score || '');
        return sendJSON(res, 400, {ok:false,msg:'头像没通过审核，换一张吧', key:'avatarBlocked'});
      }
      // 上传即放行（管理员很少看审核队列），同时进后台队列留档，复核不通过可下架
      a.av = av; delete a.avp; delete a.avpts;
      pushReview(u, av, chk.skipped ? (chk.offline ? 'ai-offline' : 'no-ai')
        : (chk.review ? 'ai-review' + (chk.reason ? ':' + chk.reason : '') : 'ai-ok:' + Number(chk.score || 0).toFixed(2)));
      accounts.set(u, a);
      saveUsers();
      return sendJSON(res, 200, {ok:true, av, pending:false});
    }
    // 清空头像不用审，直接生效（含撤销待审）
    delete a.av; delete a.avp; delete a.avpts;
    accounts.set(u, a);
    saveUsers();
    return sendJSON(res, 200, {ok:true, av:''});
  }
  // —— 头像框 ——
  if (req.method === 'GET' && urlPath === '/api/frames'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const a = accounts.get(u) || {};
    return sendJSON(res, 200, {ok:true, frames:FRAMES, owned:ownedFramesOf(u,a),
      frame:frameIdOf(u), coins:a.coins||0, guest:isGuest(u)});
  }
  if (req.method === 'POST' && urlPath === '/api/frame'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能换头像框，注册后就可以', key:'avatarGuest'});
    const body = await readBody(req);
    const id = String((body && body.id) || '');
    if (!frameById(id)) return sendJSON(res, 400, {ok:false,msg:'没有这个头像框', key:'frameUnknown'});
    const a = accounts.get(u) || {};
    if (!ownedFramesOf(u, a).includes(id))
      return sendJSON(res, 403, {ok:false,msg:'这个框还没解锁', key:'frameLocked'});
    a.fr = id; accounts.set(u, a); saveUsers();
    return sendJSON(res, 200, {ok:true, frame:id});
  }
  if (req.method === 'POST' && urlPath === '/api/frame/buy'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能买头像框，注册后就可以', key:'avatarGuest'});
    const body = await readBody(req);
    const id = String((body && body.id) || '');
    const f = frameById(id);
    if (!f) return sendJSON(res, 400, {ok:false,msg:'没有这个头像框', key:'frameUnknown'});
    const a = accounts.get(u) || {};
    const owned = ownedFramesOf(u, a);
    if (!owned.includes(id)){
      if ((a.coins || 0) < f.price)
        return sendJSON(res, 400, {ok:false,msg:'金币不够，还差 ' + (f.price - (a.coins||0)) + ' 个', key:'noEnoughCoins', coins:a.coins||0});
      a.coins = (a.coins || 0) - f.price;
      a.fo = (Array.isArray(a.fo) ? a.fo : []).concat(id);
    }
    a.fr = id; accounts.set(u, a); saveUsers();
    return sendJSON(res, 200, {ok:true, coins:a.coins||0, owned:ownedFramesOf(u,a), frame:id});
  }
  // —— TOTP 两步验证（绑定 / 开启 / 关闭 / 登录第二步）——
  if (req.method === 'POST' && urlPath === '/api/totp/setup'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能开启两步验证，先注册账号', key:'guestNoTotp'});
    const a = accounts.get(u);
    if (!a) return sendJSON(res, 404, {ok:false,msg:'账号不存在', key:'noAccount'});
    if (a.totpEnabled) return sendJSON(res, 400, {ok:false,msg:'两步验证已经开启', key:'totpAlreadyOn'});
    const secret = newTotpSecret();
    a.totpSecret = secret;
    a.totpEnabled = false;
    saveUsers();
    return sendJSON(res, 200, {ok:true, secret, uri: totpUri(u, secret)});
  }
  if (req.method === 'POST' && urlPath === '/api/totp/enable'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const a = accounts.get(u);
    if (!a || !a.totpSecret) return sendJSON(res, 400, {ok:false,msg:'请先生成两步验证密钥', key:'totpNoSetup'});
    if (a.totpEnabled) return sendJSON(res, 400, {ok:false,msg:'两步验证已经开启', key:'totpAlreadyOn'});
    if (!verifyTotp(a.totpSecret, body.code)) return sendJSON(res, 400, {ok:false,msg:'验证码不对，检查一下验证器 App 的时间', key:'totpWrong'});
    a.totpEnabled = true;
    saveUsers();
    return sendJSON(res, 200, {ok:true, totpEnabled:true});
  }
  if (req.method === 'POST' && urlPath === '/api/totp/disable'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const a = accounts.get(u);
    if (!a || !a.totpEnabled) return sendJSON(res, 400, {ok:false,msg:'两步验证还没开启', key:'totpNotOn'});
    if (!verifyTotp(a.totpSecret, body.code)) return sendJSON(res, 400, {ok:false,msg:'验证码不对', key:'totpWrong'});
    a.totpEnabled = false;
    a.totpSecret = '';
    saveUsers();
    return sendJSON(res, 200, {ok:true, totpEnabled:false});
  }
  if (req.method === 'POST' && urlPath === '/api/totp/verify'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const ticket = String(body.ticket || '').trim();
    const rec = totpTickets.get(ticket);
    if (!rec || rec.exp < Date.now()){
      totpTickets.delete(ticket);
      return sendJSON(res, 400, {ok:false,msg:'验证已过期，请重新登录', key:'totpExpired'});
    }
    if (rec.tries >= 5){
      totpTickets.delete(ticket);
      return sendJSON(res, 429, {ok:false,msg:'验证码错太多次了，请重新登录', key:'totpTooMany'});
    }
    const a = accounts.get(rec.u);
    if (!a || !a.totpEnabled || !verifyTotp(a.totpSecret, body.code)){
      rec.tries++;
      return sendJSON(res, 400, {ok:false,msg:'验证码不对，还可以试 ' + (5 - rec.tries) + ' 次', key:'codeWrongLeft', args:{ n: 5 - rec.tries }});
    }
    totpTickets.delete(ticket);
    const token = newToken(rec.u, req, !!rec.force);
    if (!token) return sendJSON(res, 403, { ok:false, msg:'官方账号只能在授权设备上登录', key:'officialGuard' });
    return sendJSON(res, 200, {ok:true, token, user:rec.u, muteLeft: muteLeftOf(rec.u)}, {'Set-Cookie': authCookie(token, req)});
  }
  // 离线单人模式（本地跑）结算：只计入年度报告，不进排行榜/不加经验
  if (req.method === 'POST' && urlPath === '/api/solo/round'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 200, {ok:true, guest:true, counted:false});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const acc = accounts.get(u);
    if (!acc) return sendJSON(res, 404, {ok:false,msg:'账号不存在', key:'userNotFound'});
    const score = Math.max(0, Math.min(1000000, Math.floor(Number(body.score) || 0)));
    const sec = Math.max(0, Math.min(86400, Math.floor(Number(body.sec) || 0)));
    if (!(score > 0 || sec >= 5)) return sendJSON(res, 200, {ok:true, counted:false}, {'Cache-Control':'no-store'});
    const okReason = ['deadWall','deadSelf','deadOther','headOn','quit'];
    const reason = okReason.includes(String(body.reason || '')) ? String(body.reason) : 'quit';
    const skin = SKIN_MAP.has(String(body.skin || '')) ? String(body.skin) : 'classic';
    const counted = recordAnnualRound(acc, score, sec, { reason, skin, mode: 'solo' }, Date.now());
    if (counted) saveUsers();
    return sendJSON(res, 200, {ok:true, counted}, {'Cache-Control':'no-store'});
  }
  if (req.method === 'GET' && urlPath === '/api/annual'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客没有年度报告，注册账号后再来看吧', key:'guestNoAnnual', guest:true});
    return sendJSON(res, 200, buildAnnualReport(u), {'Cache-Control':'no-store'});
  }
  if (req.method === 'GET' && urlPath === '/api/me'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const score = leaderboard.find(x=>x.u===u);
    const meAcc = accounts.get(u) || {};
    const lvi = isGuest(u) ? { lv:0, xp:0, base:0, next:0 } : levelOfUser(u);
    return sendJSON(res, 200, {ok:true, user:u, av: (meAcc.avp || avatarOf(u)), avPending: !!meAcc.avp, fr: frameIdOf(u), best: score ? score.s : 0, muteLeft: muteLeftOf(u), guest:isGuest(u), official: u === OFFICIAL_NAME, lv: lvi.lv, xp: lvi.xp, lvBase: lvi.base, lvNext: lvi.next, totpEnabled: !!meAcc.totpEnabled, uiTheme: meAcc.uiTheme || null});
  }
  // —— 皮肤商店 / 签到 / 金币 ——
  if (req.method === 'GET' && urlPath === '/api/shop'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 200, {ok:true, guest:true, coins:0, skin:'classic', owned:[], checkedToday:false, streak:0, skins:SKINS});
    const a = accounts.get(u);
    const today = dayKey();
    return sendJSON(res, 200, {
      ok:true, guest:false,
      coins: a.coins || 0,
      skin: a.skin || 'classic',
      owned: ownedSkinsOf(u, a),
      streak: a.lastCheckin ? (a.streak || 0) : 0,
      checkedToday: a.lastCheckin === today,
      skins: SKINS
    });
  }
  if (req.method === 'POST' && urlPath === '/api/shop/checkin'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能领金币，注册个账号再来', key:'guestNoCoin'});
    const a = accounts.get(u);
    const today = dayKey();
    if (a.lastCheckin === today) return sendJSON(res, 400, {ok:false,msg:'今天已经签到过了，明天再来', key:'checkedToday', coins:a.coins||0});
    const streak = a.lastCheckin === prevDayKey(today) ? (a.streak || 0) + 1 : 1;
    const reward = checkinReward(streak);
    a.streak = streak;
    a.lastCheckin = today;
    a.coins = (a.coins || 0) + reward;
    // 每天签到额外 +5 经验（官方账号等级固定，不加也行，加了也不影响）
    const xpGain = 5;
    a.xp = (a.xp || 0) + xpGain;
    saveUsers();
    return sendJSON(res, 200, {ok:true, reward, coins:a.coins, streak, checkedToday:true, xpGain});
  }
  if (req.method === 'POST' && urlPath === '/api/shop/buy'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能买皮肤，注册个账号再来', key:'guestNoSkin'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const sk = skinById(body.id);
    if (!sk) return sendJSON(res, 404, {ok:false,msg:'没有这个皮肤', key:'skinMissing'});
    const a = accounts.get(u);
    a.owned = a.owned || [];
    if (isOfficial(u))
      return sendJSON(res, 400, {ok:false,msg:'官方账号皮肤全部解锁，直接换就行', key:'officialAllSkins'});
    if (a.owned.includes(sk.id) || sk.id === 'classic')
      return sendJSON(res, 400, {ok:false,msg:'这个皮肤你已经有了', key:'alreadyOwned'});
    if ((a.coins || 0) < sk.price)
      return sendJSON(res, 400, {ok:false,msg:'金币不够，还差 ' + (sk.price - (a.coins||0)) + ' 个', key:'noEnoughCoins'});
    a.coins = (a.coins || 0) - sk.price;
    a.owned.push(sk.id);
    a.skin = sk.id;             // 买完直接穿上
    saveUsers();
    return sendJSON(res, 200, {ok:true, coins:a.coins, skin:a.skin, owned:a.owned});
  }
  if (req.method === 'POST' && urlPath === '/api/shop/equip'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const sk = skinById(body.id);
    if (!sk) return sendJSON(res, 404, {ok:false,msg:'没有这个皮肤', key:'skinMissing'});
    const a = accounts.get(u) || {};
    if (!ownedSkinsOf(u, a).includes(sk.id))
      return sendJSON(res, 403, {ok:false,msg:'还没买这个皮肤', key:'notOwned'});
    a.skin = sk.id;
    if (!isGuest(u)) { accounts.set(u, a); saveUsers(); }
    return sendJSON(res, 200, {ok:true, skin:sk.id});
  }
  // —— 道具：背包 / 兑换卡密 / 局内使用 ——
  if (req.method === 'GET' && urlPath === '/api/inventory'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    return sendJSON(res, 200, {ok:true, items: invGet(u), skus: ITEM_SKUS, names: ITEM_NAMES, prices: ITEM_PRICES, total: invTotal(u)});
  }
  if (req.method === 'POST' && urlPath === '/api/redeem'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (isGuest(u)) return sendJSON(res, 403, {ok:false,msg:'游客不能用卡密，注册个账号再来', key:'guestNoItem'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const r = redeemCode(body.code, u);
    if (!r.ok) return sendJSON(res, 400, r);
    return sendJSON(res, 200, r);
  }
  if (req.method === 'POST' && urlPath === '/api/use-item'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const r = useItemFor(u, String(body.sku || ''));
    if (!r.ok) return sendJSON(res, 400, r);
    return sendJSON(res, 200, r);
  }
  // 用 Cookie 换一个能用的 token：页面读不到 httpOnly Cookie 时靠它恢复 WebSocket 身份
  if (req.method === 'GET' && urlPath === '/api/platform'){
    return sendJSON(res, 200, {ok:true, platform:detectPlatform(req.headers['user-agent']), ua:String(req.headers['user-agent'] || '').slice(0, 240)}, {'Cache-Control':'no-store'});
  }
  if (req.method === 'POST' && urlPath === '/api/token'){
    const u = authFromReq(req);
    if (!u) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const token = newToken(u, req);
    if (!token) return sendJSON(res, 403, {ok:false,msg:'官方账号只能在授权设备上登录', key:'officialGuard'});
    return sendJSON(res, 200, {ok:true, token, user:u, muteLeft:muteLeftOf(u), guest:isGuest(u)}, {'Set-Cookie': authCookie(token, req)});
  }
  if (req.method === 'GET' && urlPath === '/api/stats'){
    return sendJSON(res, 200, { ok:true, accounts: accounts.size, leaderboard: leaderboard.length, guests: guests.size });
  }
  if (req.method === 'GET' && urlPath === '/api/scores'){
    const me = authFromReq(req) || '';
    return sendJSON(res, 200, {ok:true, items: leaderboard.slice(0,20).map(x => ({ ...x, lv: lvOf(x.u), av: avatarFor(me, x.u), fr: frameIdOf(x.u), off: isOfficial(x.u) }))});
  }
  // 头像审核自检：从服务器这一侧探一下审核服务通不通（不看玩家本地网络）
  if (req.method === 'GET' && urlPath === '/api/ai-status'){
    const tgt = aiTarget();
    if (!tgt) return sendJSON(res, 200, { ok:true, ai:false, msg:'未配置审核服务，头像上传后先进待审', reachable:false, code:0, ms:0, err:'' });
    const t0 = Date.now();
    const zhipuMode = tgt.kind === 'vl' && AI_PROVIDER === 'zhipu';
    let reachable = false, code = 0, err = '', level = '';
    try {
      const base = tgt.base.replace(/\/+$/, '');
      const r = zhipuMode
        ? await fetch(base + '/moderations', {
            method: 'POST', signal: AbortSignal.timeout(6000),
            headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_KEY },
            body: JSON.stringify({ model: 'moderation', input: '你好' })
          })
        : await fetch(base + (tgt.kind === 'url' ? '' : '/chat/completions'), {
            method: tgt.kind === 'url' ? 'GET' : 'POST', signal: AbortSignal.timeout(6000),
            headers: { 'content-type': 'application/json', ...(tgt.kind === 'url' ? (MODERATION_KEY ? { authorization: 'Bearer ' + MODERATION_KEY } : {}) : { authorization: 'Bearer ' + AI_KEY }) },
            ...(tgt.kind === 'url' ? {} : { body: JSON.stringify({ model: tgt.model, messages: [], max_tokens: 1 }) })
          });
      code = r.status; reachable = true;
      if (zhipuMode){
        const j = await r.json().catch(() => null);
        level = (j && Array.isArray(j.result_list) && j.result_list[0] && j.result_list[0].risk_level) || '';
        if (!level) err = JSON.stringify((j && j.error) || j).slice(0, 160);
      }
    } catch (e) { err = String(e.message || e); }
    return sendJSON(res, 200, { ok:true, ai:true, provider: tgt.kind === 'vl' ? AI_PROVIDER : 'custom',
      model: zhipuMode ? 'moderation' : tgt.model, fallback: tgt.fallback || [],
      failClosed: NSFW_FAIL_CLOSED, reachable, code, ms: Date.now() - t0, sample: level, err });
  }
  // 邮箱发信自检：只报「有没有」不报值，方便排查线上配置
  if (req.method === 'GET' && urlPath === '/api/mail-status'){
    return sendJSON(res, 200, {
      ok: true,
      configured: mailUsable(),
      accounts: mail.accounts().length,
      env: {
        api: !!process.env.MAIL_API,
        apiKey: !!process.env.MAIL_API_KEY,
        provider: !!process.env.MAIL_PROVIDER,
        user: !!process.env.MAIL_USER,
        pass: !!process.env.MAIL_PASS,
        from: !!process.env.MAIL_FROM
      },
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString()
    });
  }

  // 前端从这里取 hCaptcha 的 Site Key；没配置就返回空串，页面不显示组件
  if (req.method === 'GET' && urlPath === '/api/config'){
    return sendJSON(res, 200, {
      ok: true,
      siteKey: HCAPTCHA_SITE_KEY,
      geetestId: CAPTCHA_PROVIDER === 'geetest' ? GEETEST_ID : '',
      captchaProvider: CAPTCHA_PROVIDER,
      captchaRequired: CAPTCHA_PROVIDER !== 'none',
      officialCodeReady: mailSendable(),
      oauthBase: OAUTH_BASE,
      oauth: {
        microsoft: oauthReady('microsoft'),
        google: oauthReady('google'),
        github: oauthReady('github'),
        qq: oauthReady('qq')
      },
      sms: false
    });
  }

  // —— 第三方快捷登录（start / callback / exchange）——
  if (urlPath.startsWith('/api/oauth/')) return handleOauth(req, res, urlPath);
  if (urlPath.startsWith('/api/passkey/')) {
    const handled = await passkey.handle(req, res, urlPath);
    if (handled !== false) return handled;
  }

  // —— 好友 API ——
  // 所有玩家（带在线状态和我和他的关系）
  if (req.method === 'GET' && urlPath === '/api/players'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const items = [...accounts.keys()].map(u => ({
      u, lv: lvOf(u), av: avatarFor(me, u), fr: frameIdOf(u), best: bestOf(u), online: isOnline(u), relation: u === me ? 'self' : relationOf(me, u), off: isOfficial(u),
      likes: Number((social.likes || {})[u] || 0), liked: ((social.likedBy || {})[u] || []).includes(me)
    })).sort((a,b) => ((b.u===me) - (a.u===me)) || (b.online - a.online) || a.u.localeCompare(b.u, 'zh'));
    return sendJSON(res, 200, {ok:true, items});
  }
  // 给其他玩家点个赞（每人每个玩家只能赞一次）
  if (req.method === 'POST' && urlPath === '/api/player/like'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const to = String(body.u || '').trim();
    if (to === me) return sendJSON(res, 400, {ok:false,msg:'不能给自己点赞', key:'cannotSelf'});
    if (!accounts.has(to)) return sendJSON(res, 404, {ok:false,msg:'没有这个玩家', key:'noSuchPlayer'});
    if (!social.likes) social.likes = {};
    if (!social.likedBy) social.likedBy = {};
    const arr = social.likedBy[to] || (social.likedBy[to] = []);
    if (!arr.includes(me)){
      arr.push(me);
      social.likes[to] = Number(social.likes[to] || 0) + 1;
      saveSocial();
    }
    return sendJSON(res, 200, {ok:true, likes: Number(social.likes[to] || 0), liked: true, already: arr.includes(me) && arr.length > 0});
  }
  // 我的好友 + 待处理的好友申请
  if (req.method === 'GET' && urlPath === '/api/friends'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    // 游客没有好友：不加官方、不读写 friends.json
    if (isGuest(me)) return sendJSON(res, 200, {ok:true, friends:[], requests:[]});
    const friends = friendListOf(me).map(u => ({ u, lv: lvOf(u), av:avatarOf(u), fr:frameIdOf(u), online:isOnline(u), best:bestOf(u), off:isOfficial(u),
      likes: Number((social.likes || {})[u] || 0), liked: ((social.likedBy || {})[u] || []).includes(me) }));
    const requests = (social.reqs[me] || []).map(r => ({ from:r.from, ts:r.ts }));
    return sendJSON(res, 200, {ok:true, friends, requests});
  }
  // 游客不能加好友 / 私聊：这些记录会写进 friends.json，游客要求不留痕
  if (/^\/api\/friend\//.test(urlPath) && isGuest(authFromReq(req) || '')){
    return sendJSON(res, 403, {ok:false,msg:'游客不能用好友功能，注册账号后就可以啦', key:'guestNoFriend'});
  }
  // 发好友申请（如果对方已经申请过我，就直接成为好友）
  if (req.method === 'POST' && urlPath === '/api/friend/request'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const to = String(body.to||'').trim();
    if (to === me) return sendJSON(res, 400, {ok:false,msg:'不能加自己', key:'cannotSelf'});
    if (!accounts.has(to)) return sendJSON(res, 404, {ok:false,msg:'没有这个玩家', key:'noSuchPlayer'});
    if (areFriends(me, to)) return sendJSON(res, 200, {ok:true, msg:'你们已经是好友了', key:'alreadyFriends'});
    if ((social.reqs[me] || []).some(r => r.from === to)){
      social.reqs[me] = social.reqs[me].filter(r => r.from !== to);
      if (!social.reqs[me].length) delete social.reqs[me];
      addFriendPair(me, to);
      saveSocial();
      pushToUser(to, { t:'friend_accept', by: me });
      pushToUser(me, { t:'friend_accept', by: to });
      return sendJSON(res, 200, {ok:true, msg:'你们已经是好友了', key:'alreadyFriends'});
    }
    if ((social.reqs[to] || []).some(r => r.from === me)) return sendJSON(res, 200, {ok:true, msg:'已经申请过了，等对方同意'});
    social.reqs[to] = social.reqs[to] || [];
    social.reqs[to].push({ from: me, ts: Date.now() });
    saveSocial();
    pushToUser(to, { t:'friend_request', from: me, ts: Date.now() });
    return sendJSON(res, 200, {ok:true, msg:'申请已发送'});
  }
  // 同意好友申请
  if (req.method === 'POST' && urlPath === '/api/friend/accept'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const from = String(body.from||'').trim();
    if (!(social.reqs[me] || []).some(r => r.from === from)) return sendJSON(res, 404, {ok:false,msg:'没有这条申请', key:'groupNoReq'});
    social.reqs[me] = social.reqs[me].filter(r => r.from !== from);
    if (!social.reqs[me].length) delete social.reqs[me];
    if (!accounts.has(from)){ saveSocial(); return sendJSON(res, 404, {ok:false,msg:'对方账号已经不在了', key:'playerGone'}); }
    addFriendPair(me, from);
    saveSocial();
    pushToUser(from, { t:'friend_accept', by: me });
    pushToUser(me, { t:'friend_accept', by: from });
    return sendJSON(res, 200, {ok:true, msg:'已加为好友'});
  }
  // 拒绝好友申请
  if (req.method === 'POST' && urlPath === '/api/friend/reject'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const from = String(body.from||'').trim();
    social.reqs[me] = (social.reqs[me] || []).filter(r => r.from !== from);
    if (!social.reqs[me].length) delete social.reqs[me];
    saveSocial();
    return sendJSON(res, 200, {ok:true, msg:'已拒绝'});
  }
  // 删除好友
  if (req.method === 'POST' && urlPath === '/api/friend/remove'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const u = String(body.u||'').trim();
    if (u === OFFICIAL_NAME) return sendJSON(res, 403, {ok:false,msg:'官方好友不能删除', key:'officialNoUnfriend'});
    social.friends[me] = (social.friends[me] || []).filter(x => x !== u);
    if (!social.friends[me].length) delete social.friends[me];
    social.friends[u] = (social.friends[u] || []).filter(x => x !== me);
    if (!social.friends[u].length) delete social.friends[u];
    delete social.msgs[pairKey(me, u)];
    saveSocial();
    return sendJSON(res, 200, {ok:true, msg:'已删除好友'});
  }
  // 好友私聊记录（最近 100 条）
  if (req.method === 'POST' && urlPath === '/api/friend/history'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const withWho = String(body.with||'').trim();
    if (withWho === me) return sendJSON(res, 400, {ok:false,msg:'不能和自己私聊', key:'selfDmTip'});
    if (!areFriends(me, withWho)) return sendJSON(res, 403, {ok:false,msg:'你们还不是好友', key:'notFriends'});
    const k = pairKey(me, withWho);
    let items = social.msgs[k] || [];
    // 打开和官方的私聊就先把欢迎语放进去，不用等对方先说话
    if (withWho === OFFICIAL_NAME && !items.length){
      const greeting = { id: nextMid(), from: OFFICIAL_NAME, text: OFFICIAL_AUTO_REPLY, key: 'officialHello', ts: Date.now() };
      items = [greeting];
      social.msgs[k] = items;
      saveSocial();
    } else if (ensureMsgIds(items)){
      saveSocial();   // 老记录补上 id，撤回才有对象
    }
    return sendJSON(res, 200, {ok:true, items: items.slice(-100)});
  }
  // 发私聊消息
  if (req.method === 'POST' && urlPath === '/api/friend/chat'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const to = String(body.to||'').trim();
    const text = String(body.text||'').trim().slice(0, 200);
    if (!text) return sendJSON(res, 400, {ok:false,msg:'不能发空消息', key:'emptyMsg'});
    if (to === me) return sendJSON(res, 400, {ok:false,msg:'不能和自己私聊', key:'selfDmTip'});
    if (!areFriends(me, to)) return sendJSON(res, 403, {ok:false,msg:'你们还不是好友', key:'notFriends'});
    const left = muteLeftOf(me);
    if (left > 0) return sendJSON(res, 403, {ok:false,msg:'你正在禁言中，还需等待 ' + fmtLeft(left), key:'mutedLeft', args:{ t: fmtLeft(left) }});
    if (hasBannedWord(text)){
      const m = punishBannedWord(me);
      if (m) pushToUser(me, {t:'sys', msg:m});
      return sendJSON(res, 400, {ok:false,msg: m || '消息含有不允许的字词'});
    }
    const k = pairKey(me, to);
    const arr = social.msgs[k] = social.msgs[k] || [];
    const item = { id: nextMid(), from: me, text, ts: Date.now() };
    arr.push(item);
    if (arr.length > 100) arr.splice(0, arr.length - 100);
    saveSocial();
    pushToUser(to, { t:'friend_msg', id:item.id, from: me, text, ts: item.ts });
    if (to === OFFICIAL_NAME) maybeOfficialReply(me);   // 给官方发消息会自动收到一条说明
    return sendJSON(res, 200, {ok:true, item});
  }
  // 撤回私聊消息：只有发送者本人、5 分钟内有效
  if (req.method === 'POST' && urlPath === '/api/friend/recall'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const to = String(body.to||'').trim();
    const mid = String(body.mid||'').trim();
    if (!to || !mid) return sendJSON(res, 400, {ok:false,msg:'参数不完整', key:'paramMissing'});
    const arr = social.msgs[pairKey(me, to)];
    if (!arr) return sendJSON(res, 404, {ok:false,msg:'找不到这条消息', key:'recallMissing'});
    const idx = arr.findIndex(m => m && m.id === mid);
    if (idx < 0) return sendJSON(res, 404, {ok:false,msg:'找不到这条消息', key:'recallMissing'});
    const item = arr[idx];
    if (item.recalled) return sendJSON(res, 400, {ok:false,msg:'这条消息已经撤回过了', key:'recallDone'});
    if (item.from !== me) return sendJSON(res, 403, {ok:false,msg:'只能撤回自己发的消息', key:'recallSelfOnly'});
    if (Date.now() - item.ts > RECALL_TTL)
      return sendJSON(res, 400, {ok:false,msg:'超过 5 分钟，撤不回来了', key:'recallTooLate'});
    item.recalled = true;   // 留个占位，历史里还能看到"已撤回"
    item.text = '';
    saveSocial();
    pushToUser(to, { t:'friend_recall', with: me, mid, ts: Date.now() });
    return sendJSON(res, 200, {ok:true});
  }
  // —— 通过邮箱验证码重置密码 ——
  // 验证码只发到账号已绑定的邮箱，前端传不了别的地址
  if (req.method === 'POST' && urlPath === '/api/reset_code'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'请先登录', key:'pleaseLogin'});
    if (isGuest(me)) return sendJSON(res, 403, {ok:false,msg:'游客没有绑定邮箱，不能重置密码', key:'guestNoEmail'});
    const acc = accounts.get(me);
    const email = acc && acc.email;
    if (!email) return sendJSON(res, 400, {ok:false,msg:'这个账号没有绑定邮箱，无法重置密码', key:'noEmailBound'});
    if (!mailUsable()) return sendJSON(res, 503, {ok:false,msg:'邮箱服务暂时不可用，请稍后再试', key:'mailDown'});
    const key = 'reset:' + me;
    const last = codeCooldown.get(key) || 0;
    if (Date.now() - last < CODE_GAP){
      return sendJSON(res, 429, {ok:false,msg:'发太频繁了，' + Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) + ' 秒后再试', key:'tooFast', args:{ n: Math.ceil((CODE_GAP - (Date.now() - last)) / 1000) }});
    }
    const code = String(crypto.randomInt(100000, 1000000));
    resetCodes.set(me, { code, exp: Date.now() + CODE_TTL, tries: 0 });
    codeCooldown.set(key, Date.now());
    try {
      await mail.sendMail({
        to: email,
        subject: '联机贪吃蛇 · 重置密码验证码',
        code,
        purpose: '重置密码',
        text: '你正在重置账号「' + me + '」的密码，验证码是：' + code + '\n\n10 分钟内有效。\n如果不是你本人操作，请忽略这封邮件，并尽快修改密码。'
      });
    } catch (e){
      resetCodes.delete(me);
      console.log('重置密码发信失败：' + e.message);
      return sendJSON(res, 500, {ok:false,msg:'邮件发送失败：' + e.message});
    }
    const [name, domain] = email.split('@');
    return sendJSON(res, 200, {ok:true, msg:'验证码已发到 ' + name.slice(0, 2) + '***@' + domain + '，10 分钟内有效'});
  }

  if (req.method === 'POST' && urlPath === '/api/reset_pass'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'请先登录', key:'pleaseLogin'});
    if (isGuest(me)) return sendJSON(res, 403, {ok:false,msg:'游客不能重置密码', key:'guestNoReset'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const rec = resetCodes.get(me);
    if (!rec || rec.exp < Date.now()){
      resetCodes.delete(me);
      return sendJSON(res, 400, {ok:false,msg:'验证码已过期，请重新发送', key:'codeExpired'});
    }
    if (rec.tries >= 5){
      resetCodes.delete(me);
      return sendJSON(res, 429, {ok:false,msg:'错误次数太多，请重新发送验证码', key:'codeTooMany'});
    }
    if (String(body.code || '').trim() !== rec.code){
      rec.tries++;
      return sendJSON(res, 400, {ok:false,msg:'验证码不对，还可以试 ' + (5 - rec.tries) + ' 次', key:'codeWrongLeft', args:{ n: 5 - rec.tries }});
    }
    const np = String(body.pass || '');
    if (np.length < 4 || np.length > 32) return sendJSON(res, 400, {ok:false,msg:'新密码要 4-32 位', key:'pwdLen'});
    const acc = accounts.get(me);
    const p = hashPass(np);
    acc.hash = p.hash;
    acc.salt = p.salt;
    saveUsers();
    resetCodes.delete(me);
    // 其他设备上的登录态一并失效，当前这台保留
    const cur = (req.headers.authorization || '').trim().slice(7);
    for (const [t, u2] of [...tokens.entries()]) if (u2 === me && t !== cur) tokens.delete(t);
    return sendJSON(res, 200, {ok:true, msg:'密码已重置'});
  }

  // —— 改名：账号名整体迁移（账号、排行榜、登录态、好友、私聊）——
  if (req.method === 'POST' && urlPath === '/api/rename'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'请先登录', key:'pleaseLogin'});
    if (isGuest(me)) return sendJSON(res, 403, {ok:false,msg:'游客不能改名，注册账号后才可以', key:'guestNoRename'});
    if (me === OFFICIAL_NAME) return sendJSON(res, 403, {ok:false,msg:'官方账号不能改名', key:'officialNoRename'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const nu = String(body.name||'').trim();
    if (!nu || nu.length>16 || /[^\w\u4e00-\u9fa5]/.test(nu))
      return sendJSON(res, 400, {ok:false,msg:'用户名 1-16 字，只允许字母/数字/中文', key:'userBad'});
    if (nu === me) return sendJSON(res, 400, {ok:false,msg:'和现在的名字一样', key:'sameName'});
    if (accounts.has(nu)) return sendJSON(res, 409, {ok:false,msg:'用户名已存在', key:'userExists'});
    if (guests.has(nu)) return sendJSON(res, 409, {ok:false,msg:'这个名字正被游客使用，换一个吧', key:'nameGuestTaken'});
    if (hasBannedWord(nu)) return sendJSON(res, 400, {ok:false,msg:'用户名含有不允许的字词，换一个吧', key:'userBlocked'});

    // 1) 账号本体（密码、邮箱、处罚记录原样带走）
    const acc = accounts.get(me);
    accounts.delete(me);
    accounts.set(nu, acc);
    try { passkey.renameUser(me, nu); } catch {}
    // 2) 排行榜
    for (const e of leaderboard) if (e.u === me) e.u = nu;
    // 3) 登录态：token 不变，只把指向改掉，前端不用重新登录
    for (const [t, u2] of [...tokens.entries()]) if (u2 === me) tokens.set(t, nu);
    // 4) 好友关系与待处理申请
    if (social.friends[me]){ social.friends[nu] = social.friends[me]; delete social.friends[me]; }
    for (const k in social.friends) social.friends[k] = social.friends[k].map(x => x === me ? nu : x);
    if (social.reqs[me]){ social.reqs[nu] = social.reqs[me]; delete social.reqs[me]; }
    for (const k in social.reqs) for (const r of social.reqs[k]) if (r.from === me) r.from = nu;
    if (social.likes && social.likes[me] != null){ social.likes[nu] = social.likes[me]; delete social.likes[me]; }
    if (social.likedBy){
      if (social.likedBy[me]){ social.likedBy[nu] = social.likedBy[me]; delete social.likedBy[me]; }
      for (const k in social.likedBy) social.likedBy[k] = (social.likedBy[k] || []).map(x => x === me ? nu : x);
    }
    // 5) 私聊：会话键由两个名字排序拼接，改名后要重建
    const nmsgs = {};
    for (const k in social.msgs){
      const nk = k.split('|').map(x => x === me ? nu : x).sort().join('|');
      const list = social.msgs[k];
      for (const m of list) if (m.from === me) m.from = nu;
      nmsgs[nk] = (nmsgs[nk] || []).concat(list);
    }
    social.msgs = nmsgs;
    // 6) 在线连接与房间内显示名
    const sockSet = socketsByUser.get(me);
    if (sockSet){
      socketsByUser.delete(me);
      socketsByUser.set(nu, sockSet);
      for (const ws of sockSet) ws.user = nu;
    }
    for (const rm of rooms.values())
      for (const p of rm.players.values()) if (p.name === me) p.name = nu;

    saveUsers(); saveScores(); saveSocial();
    return sendJSON(res, 200, {ok:true, user:nu, msg:'改名成功'});
  }
  // —— 小游戏乐园：最高分与排行榜 ——
  if (req.method === 'GET' && urlPath === '/api/arcade/bests'){
    const q = new URL(req.url, 'http://x').searchParams;
    const id = arcadeIdentity(req, q.get('visitorId'));
    if (!id) return sendJSON(res, 200, {ok:true, bests:{}, viewer:null}, {'Cache-Control':'no-store'});
    const bests = {};
    for (const game of Object.keys(ARCADE_GAMES)){
      const rec = arcadeScores.games[game] && arcadeScores.games[game][id.key];
      if (rec && typeof rec.s === 'number' && Number.isFinite(rec.s)) bests[game] = rec.s;
    }
    return sendJSON(res, 200, {ok:true, bests, viewer:{ name:id.name, guest:id.guest }}, {'Cache-Control':'no-store'});
  }
  if (req.method === 'GET' && urlPath === '/api/arcade/leaderboard'){
    const q = new URL(req.url, 'http://x').searchParams;
    const game = String(q.get('game') || '').trim();
    if (!ARCADE_GAMES[game]) return sendJSON(res, 400, {ok:false, msg:'未知游戏'});
    const id = arcadeIdentity(req, q.get('visitorId'));
    const viewer = id ? { name:id.name, guest:id.guest } : null;
    if (ARCADE_NO_RANK.has(game)){
      return sendJSON(res, 200, {ok:true, game, ranked:false, lowerBetter:false, top:[], total:0, me:null, viewer}, {'Cache-Control':'no-store'});
    }
    const view = arcadeBoardView(game, id && id.key);
    return sendJSON(res, 200, Object.assign({
      ok:true, game, ranked:true, lowerBetter:!!ARCADE_GAMES[game].lower, viewer
    }, view), {'Cache-Control':'no-store'});
  }
  if (req.method === 'POST' && urlPath === '/api/arcade/score'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false, msg:'请求格式错误'});
    const game = String(body.game || '').trim();
    if (!ARCADE_GAMES[game]) return sendJSON(res, 400, {ok:false, msg:'未知游戏'});
    const id = arcadeIdentity(req, body.visitorId);
    if (!id) return sendJSON(res, 400, {ok:false, msg:'身份标识不对'});
    if (ARCADE_NO_RANK.has(game)){
      return sendJSON(res, 200, {ok:true, ranked:false, msg:'休闲对战不计入排行榜', viewer:{ name:id.name, guest:id.guest }});
    }
    const raw = Number(body.score);
    if (!Number.isFinite(raw) || raw < 0) return sendJSON(res, 400, {ok:false, msg:'成绩格式不对'});
    const score = Math.round(Math.min(1e9, raw) * 10) / 10;
    if (score <= 0){
      return sendJSON(res, 200, {ok:true, ranked:false, msg:'0 分不计入排行榜', viewer:{ name:id.name, guest:id.guest }});
    }
    const lower = !!ARCADE_GAMES[game].lower;
    const bag = arcadeScores.games[game] || (arcadeScores.games[game] = {});
    const prev = bag[id.key];
    const isRecord = !prev || (lower ? score < prev.s : score > prev.s);
    if (isRecord){
      bag[id.key] = { n: id.name, s: score, t: Date.now() };
      // 每款游戏最多保留前 200 名，避免游客记录无限增长
      const all = Object.entries(bag)
        .filter(([, r]) => r && typeof r.s === 'number')
        .map(([key, r]) => ({ key, score: r.s, ts: r.t || 0 }));
      arcadeSort(game, all).slice(200).forEach(x => { delete bag[x.key]; });
      saveArcadeScores();
    }
    const view = arcadeBoardView(game, id.key);
    return sendJSON(res, 200, Object.assign({
      ok:true, ranked:true, isRecord,
      best: bag[id.key] ? bag[id.key].s : score,
      prevBest: prev ? prev.s : null,
      viewer:{ name:id.name, guest:id.guest }
    }, view), {'Cache-Control':'no-store'});
  }

  // —— 在线客服：玩家端轮询 / 发消息 ——
  if (req.method === 'GET' && urlPath === '/api/support/poll'){
    const visitorId = String(new URL(req.url, 'http://x').searchParams.get('visitorId') || '').trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(visitorId)) return sendJSON(res, 400, {ok:false, msg:'访客标识不对'});
    const c = findSupportByVisitor(visitorId);
    if (!c) return sendJSON(res, 200, {ok:true, chat:null, messages:[]}, {'Cache-Control':'no-store'});
    if (c.unreadUser){ c.unreadUser = 0; saveSupportChats(); }
    return sendJSON(res, 200, {ok:true, chat:supportChatView(c, false)}, {'Cache-Control':'no-store'});
  }
  if (req.method === 'POST' && urlPath === '/api/support/send'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false, msg:'请求格式错误'});
    const visitorId = String(body.visitorId || '').trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(visitorId)) return sendJSON(res, 400, {ok:false, msg:'访客标识不对'});
    const text = String(body.text || '').trim().slice(0, 1000);
    if (!text) return sendJSON(res, 400, {ok:false, msg:'消息不能为空'});
    if (!supportRateOk(visitorId)) return sendJSON(res, 429, {ok:false, msg:'发得太快了，请稍等一下'});
    let c = findSupportByVisitor(visitorId);
    if (!c){
      if (Object.keys(supportChats.chats).length >= 1000){
        const old = Object.values(supportChats.chats).sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0))[0];
        if (old) delete supportChats.chats[old.id];
      }
      const now = Date.now();
      c = { id: newSupportChatId(), visitorId, name: String(body.name || '访客').trim().slice(0, 24) || '访客',
            page: String(body.page || '').trim().slice(0, 160), createdAt: now, updatedAt: now,
            unreadAdmin: 0, unreadUser: 0, messages: [] };
      supportChats.chats[c.id] = c;
    }
    if (body.name) c.name = String(body.name).trim().slice(0, 24) || c.name;
    const now = Date.now();
    const lang = String(body.lang || '').slice(0, 12);
    c.messages.push({ id: crypto.randomBytes(6).toString('hex'), from: 'user', text, ts: now, lang });
    if (c.messages.length > 200) c.messages.splice(0, c.messages.length - 200);
    c.updatedAt = now;
    c.unreadAdmin = (c.unreadAdmin || 0) + 1;
    saveSupportChats();
    return sendJSON(res, 200, {ok:true, chat:supportChatView(c, false)});
  }
  // —— 管理员接口 ——
  if (req.method === 'GET' && urlPath === '/api/admin/support/chats'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const items = Object.values(supportChats.chats).map(c => {
      const last = (c.messages || [])[(c.messages || []).length - 1];
      return { id:c.id, name:c.name || '访客', page:c.page || '', updatedAt:c.updatedAt || 0,
               createdAt:c.createdAt || 0, unread:c.unreadAdmin || 0,
               count:(c.messages || []).length, last: last ? { from:last.from, text:last.text, ts:last.ts } : null };
    }).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return sendJSON(res, 200, {ok:true, items, unread:items.reduce((s, x) => s + x.unread, 0)});
  }
  if (req.method === 'GET' && urlPath === '/api/admin/support/chat'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '').trim();
    const c = supportChats.chats[id];
    if (!c) return sendJSON(res, 404, {ok:false, msg:'会话不存在'});
    if (c.unreadAdmin){ c.unreadAdmin = 0; saveSupportChats(); }
    return sendJSON(res, 200, {ok:true, chat:supportChatView(c, true)});
  }
  if (req.method === 'POST' && urlPath === '/api/admin/support/reply'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误'});
    const c = supportChats.chats[String(body.id || '').trim()];
    if (!c) return sendJSON(res, 404, {ok:false, msg:'会话不存在'});
    const text = String(body.text || '').trim().slice(0, 1000);
    if (!text) return sendJSON(res, 400, {ok:false, msg:'回复不能为空'});
    const now = Date.now();
    const lang = String(body.lang || '').slice(0, 12);
    c.messages.push({ id: crypto.randomBytes(6).toString('hex'), from: 'admin', text, ts: now, lang });
    if (c.messages.length > 200) c.messages.splice(0, c.messages.length - 200);
    c.updatedAt = now;
    c.unreadUser = (c.unreadUser || 0) + 1;
    c.unreadAdmin = 0;
    saveSupportChats();
    return sendJSON(res, 200, {ok:true, chat:supportChatView(c, true)});
  }
  if (req.method === 'POST' && urlPath === '/api/admin/login'){
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    if (!ADMIN_PASS || !safeEq(body.p, ADMIN_PASS)) return sendJSON(res,401,{ok:false,msg:'密码不对', key:'badPassword'});
    const t = makeAdminToken();
    return sendJSON(res, 200, {ok:true, token:t});
  }
  // —— 后台：手动开启一次维护（默认 10 分钟） ——
  if (req.method === 'POST' && urlPath === '/api/admin/maintenance'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    const minutes = Math.max(1, Math.min(60, Math.round(Number(body && body.minutes) || 10)));
    const now = Date.now();
    manualMaint = { startedAt: now, endsAt: now + minutes * 60000 };
    notifyLobbyMaintenance();
    console.log('  🔧 管理员开启维护：' + minutes + ' 分钟');
    return sendJSON(res, 200, Object.assign({ok:true, msg:'已开启 ' + minutes + ' 分钟维护'}, maintenanceInfo(now)));
  }
  if (req.method === 'POST' && urlPath === '/api/admin/maintenance/stop'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const now = Date.now();
    manualMaint = null;
    // 如果正好处在定期维护时段，也一并跳过这一轮，保证后台随时都能停掉维护
    if (MAINT.enabled){
      const cycle = Math.floor((now + MAINT.offsetMs) / MAINT.everyMs);
      const start = cycle * MAINT.everyMs - MAINT.offsetMs;
      const end = start + MAINT.lastMs;
      if (now >= start && now < end) skipMaintUntil = end;
    }
    console.log('  🔧 管理员停止维护');
    return sendJSON(res, 200, Object.assign({ok:true, msg:'已停止维护'}, maintenanceInfo(now)));
  }
  // —— 后台：头像审核队列 ——
  if (req.method === 'GET' && urlPath === '/api/admin/avatars'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    return sendJSON(res, 200, {ok:true, ai: !!aiTarget(), model: (aiTarget() || {}).model || '',
      items: AV_REVIEW.map(x => ({ id:x.id, u:x.u, ts:x.ts, why:x.why, av:x.av }))});
  }
  if (req.method === 'POST' && urlPath === '/api/admin/avatar/review'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    const id = String((body && body.id) || '');
    const action = String((body && body.action) || 'ok');   // ok / clear
    const idx = AV_REVIEW.findIndex(x => x.id === id);
    if (idx < 0) return sendJSON(res, 404, {ok:false,msg:'这条已经处理过了', key:'gone'});
    const it = AV_REVIEW[idx];
    if (action === 'clear'){
      const a = accounts.get(it.u);
      if (a){ delete a.av; delete a.avp; delete a.avpts; accounts.set(it.u, a); saveUsers(); }
    } else {
      // 通过：只有「这条就是该用户最新的待审图」才真正上架，避免旧图盖掉新图
      const a = accounts.get(it.u) || {};
      if (!a.avp || a.avp === it.av){
        a.av = it.av; delete a.avp; delete a.avpts;
        accounts.set(it.u, a); saveUsers();
      }
    }
    AV_REVIEW.splice(idx, 1);
    saveReview();
    return sendJSON(res, 200, {ok:true});
  }
  // —— 后台：官方邮箱收件箱（Resend Receiving）——
  if (req.method === 'GET' && urlPath === '/api/admin/mail/list'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const key = process.env.MAIL_RECEIVE_KEY || '';
    if (!key) return sendJSON(res, 200, {ok:false, msg:'没配置 MAIL_RECEIVE_KEY，暂时读不了收件箱'});
    try {
      const r = await fetch('https://api.resend.com/emails/receiving?limit=40', { headers:{ authorization:'Bearer ' + key }, signal: AbortSignal.timeout(10000) });
      const j = await r.json().catch(() => null);
      if (!j || !Array.isArray(j.data)) return sendJSON(res, 200, {ok:false, msg:'读取收件箱失败：' + ((j && j.message) || ('HTTP ' + r.status))});
      return sendJSON(res, 200, {ok:true, items: j.data.map(x => ({ id:x.id, from:x.from, to:x.to, subject:x.subject, created_at:x.created_at }))});
    } catch (e){
      return sendJSON(res, 200, {ok:false, msg:'读取收件箱失败：' + e.message});
    }
  }
  if (req.method === 'GET' && urlPath === '/api/admin/mail/get'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const key = process.env.MAIL_RECEIVE_KEY || '';
    if (!key) return sendJSON(res, 200, {ok:false, msg:'没配置 MAIL_RECEIVE_KEY，暂时读不了收件箱'});
    const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '').trim();
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return sendJSON(res, 400, {ok:false, msg:'邮件 ID 不对'});
    try {
      const r = await fetch('https://api.resend.com/emails/receiving/' + encodeURIComponent(id), { headers:{ authorization:'Bearer ' + key }, signal: AbortSignal.timeout(10000) });
      const j = await r.json().catch(() => null);
      if (!j || !j.id) return sendJSON(res, 200, {ok:false, msg:'读取邮件失败：' + ((j && j.message) || ('HTTP ' + r.status))});
      return sendJSON(res, 200, {ok:true, mail:{ id:j.id, from:j.from, to:j.to, subject:j.subject, created_at:j.created_at, html:j.html || '', text:j.text || '', message_id:j.message_id || '', reply_to:j.reply_to || [] }});
    } catch (e){
      return sendJSON(res, 200, {ok:false, msg:'读取邮件失败：' + e.message});
    }
  }
  if (req.method === 'POST' && urlPath === '/api/admin/mail/forward'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const result = await forwardIncomingMail();
    return sendJSON(res, result.ok ? 200 : 500, result);
  }
  if (req.method === 'GET' && urlPath === '/api/admin/mail/forward'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const st = loadMailForward();
    return sendJSON(res, 200, {ok:true, to:MAIL_FORWARD_TO, forwarded:Object.keys(st.forwarded).length});
  }
  // —— 后台：用官方邮箱发信（支持回复 / 线程头）——
  if (req.method === 'POST' && urlPath === '/api/admin/send-mail'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    const to = String((body && body.to) || '').trim();
    const subject = String((body && body.subject) || '').trim().slice(0, 120);
    const text = String((body && body.text) || '').trim().slice(0, 20000);
    const inReplyTo = String((body && body.inReplyTo) || '').trim().slice(0, 300);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return sendJSON(res, 400, {ok:false,msg:'收件人邮箱格式不对'});
    if (!text) return sendJSON(res, 400, {ok:false,msg:'正文不能为空'});
    const extra = {};
    if (inReplyTo){ extra['In-Reply-To'] = inReplyTo; extra['References'] = inReplyTo; }
    try {
      await mail.sendMail({ to, subject: subject || '来自联机贪吃蛇官方的消息', text, headers: extra });
      return sendJSON(res, 200, {ok:true});
    } catch (e){
      return sendJSON(res, 500, {ok:false, msg:'发送失败：' + e.message});
    }
  }
  if (req.method === 'GET' && urlPath === '/api/admin/accounts'){    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const items = [...accounts.entries()].map(([u, a]) => {
      const s = leaderboard.find(x=>x.u===u);
      return { u, best: s ? s.s : 0, email: a.email || '', ip: a.ip || '', strikes: a.strikes || 0 };
    }).sort((a,b)=>a.u.localeCompare(b.u,'zh'));
    return sendJSON(res, 200, {ok:true, items, total:items.length});
  }
  if (req.method === 'POST' && urlPath === '/api/admin/delete'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const u = String(body.u||'').trim();
    if (!accounts.has(u)) return sendJSON(res, 404, {ok:false,msg:'账号不存在', key:'accountGone'});
    if (isOfficial(u)) return sendJSON(res, 403, {ok:false,msg:'官方账号不允许注销', key:'officialNoDelete'});
    banAccount(accounts.get(u));   // 管理员删号也进黑名单
    accounts.delete(u);
    try { passkey.dropUser(u); } catch {}
    saveUsers();
    cleanupSocial(u);
    cleanupGroups(u);
    leaderboard = leaderboard.filter(x=>x.u!==u);
    saveScores();
    for (const [t, user] of [...tokens.entries()]) if (user===u) tokens.delete(t);
    return sendJSON(res, 200, {ok:true});
  }
  // —— 管理员：卡密 ——
  if (urlPath === '/api/admin/codes' && req.method === 'GET'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const items = [...codes.entries()].map(([code, c]) => ({
      code, sku: c.sku, name: ITEM_NAMES[c.sku] || c.sku, qty: c.qty || 1,
      price: Number(c.price || 0), note: c.note || '',
      by: c.by || '', at: c.at || 0, ct: c.ct || 0
    })).sort((a, b) => (b.ct || 0) - (a.ct || 0) || a.code.localeCompare(b.code));
    const used = items.filter(x => x.by);
    const stats = {
      total: items.length, used: used.length, unused: items.length - used.length,
      unsoldValue: items.filter(x => !x.by).reduce((s, x) => s + x.price, 0),
      soldValue: used.reduce((s, x) => s + x.price, 0)
    };
    return sendJSON(res, 200, { ok: true, items, stats });
  }
  if (urlPath === '/api/admin/codes' && req.method === 'POST'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    if (!ITEM_SKUS.includes(String(body.sku || ''))) return sendJSON(res, 400, {ok:false,msg:'道具不存在', key:'codeInvalid'});
    const made = makeCodesBatch(String(body.sku), body.qty, body.count, { price: body.price, note: body.note });
    if (!made.length) return sendJSON(res, 400, {ok:false,msg:'生成失败，重试一次', key:'badRequest'});
    console.log('  🎟️ 管理员发了 ' + made.length + ' 张 ' + (ITEM_NAMES[body.sku] || body.sku));
    return sendJSON(res, 200, { ok: true, codes: made, count: made.length });
  }
  if (urlPath === '/api/admin/code/void' && req.method === 'POST'){
    if (!isAdmin(req)) return sendJSON(res, 401, {ok:false,msg:'未授权', key:'unauthorized'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const c = String(body.code || '').trim().toUpperCase();
    const rec = codes.get(c);
    if (!rec) return sendJSON(res, 404, {ok:false,msg:'卡密不存在', key:'codeInvalid'});
    if (rec.by) return sendJSON(res, 400, {ok:false,msg:'这张已经被用掉了，删不掉', key:'codeUsed'});
    codes.delete(c);
    saveCodes();
    return sendJSON(res, 200, { ok: true });
  }
  // ========== 群组 ==========
  if (req.method === 'GET' && urlPath === '/api/groups'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const items = Object.values(groups).filter(g => (g.members||[]).includes(me)).map(g => groupBrief(g, me));
    return sendJSON(res, 200, {ok:true, items, max:GROUP_MAX_OWNED, owned: groupsOwnedBy(me).length});
  }
  if (req.method === 'POST' && urlPath === '/api/group/create'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    if (guests.has(me)) return sendJSON(res, 403, {ok:false,msg:'游客不能建群，先注册吧', key:'groupGuest'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const name = String(body.name||'').trim().slice(0,16);
    if (!name) return sendJSON(res, 400, {ok:false,msg:'群名不能为空', key:'groupNameBad'});
    if (hasBannedWord(name)) return sendJSON(res, 400, {ok:false,msg:'群名含有不允许的字词', key:'groupNameBad'});
    if (groupsOwnedBy(me).length >= GROUP_MAX_OWNED)
      return sendJSON(res, 400, {ok:false,msg:'每人最多创建 5 个群，请先删除几个群', key:'groupMax'});
    const id = newGroupId();
    groups[id] = { id, name, owner: me, members:[me], reqs:[], msgs:[], ts: Date.now() };
    saveGroups();
    return sendJSON(res, 200, {ok:true, group: groupBrief(groups[id], me)});
  }
  if (req.method === 'POST' && urlPath === '/api/group/find'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const q = String(body.q||'').trim().toLowerCase();
    if (!q) return sendJSON(res, 200, {ok:true, items:[]});
    const items = Object.values(groups)
      .filter(g => g.name.toLowerCase().includes(q) || g.id === q)
      .slice(0, 20)
      .map(g => ({ id:g.id, name:g.name, count:(g.members||[]).length,
        joined:(g.members||[]).includes(me), applied:(g.reqs||[]).some(r => r.from === me) }));
    return sendJSON(res, 200, {ok:true, items});
  }
  if (req.method === 'POST' && urlPath === '/api/group/apply'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if ((g.members||[]).includes(me)) return sendJSON(res, 200, {ok:true, already:true, msg:'你已经在这个群里了'});
    if ((g.reqs||[]).some(r => r.from === me)) return sendJSON(res, 200, {ok:true, applied:true, msg:'已经申请过了，等群主同意'});
    g.reqs = g.reqs || [];
    g.reqs.push({ from: me, ts: Date.now() });
    saveGroups();
    pushToUser(g.owner, { t:'group_req', id:g.id, name:g.name, from:me });
    return sendJSON(res, 200, {ok:true});
  }
  if (req.method === 'POST' && urlPath === '/api/group/detail'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (!(g.members||[]).includes(me)) return sendJSON(res, 403, {ok:false,msg:'你还不是这个群的成员', key:'groupNotMember'});
    if (ensureMsgIds(g.msgs || [])) saveGroups();   // 老消息补 id，撤回才有对象
    return sendJSON(res, 200, {ok:true, group:{
      id:g.id, name:g.name, owner:g.owner, members:g.members.slice(),
      reqs: g.owner === me ? (g.reqs||[]) : [],
      msgs: (g.msgs||[]).slice(-100)
    }});
  }
  if (req.method === 'POST' && urlPath === '/api/group/accept'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (g.owner !== me) return sendJSON(res, 403, {ok:false,msg:'只有群主能同意申请', key:'groupNotOwner'});
    const from = String(body.user||'').trim();
    if (!(g.reqs||[]).some(r => r.from === from)) return sendJSON(res, 404, {ok:false,msg:'没有这条申请', key:'groupNoReq'});
    g.reqs = g.reqs.filter(r => r.from !== from);
    if (!(g.members||[]).includes(from)) g.members.push(from);
    saveGroups();
    pushToUser(from, { t:'group_join', id:g.id, name:g.name });
    pushGroupMembers(g, { t:'group_member', id:g.id, name:g.name, from }, from);
    return sendJSON(res, 200, {ok:true});
  }
  if (req.method === 'POST' && urlPath === '/api/group/reject'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (g.owner !== me) return sendJSON(res, 403, {ok:false,msg:'只有群主能拒绝申请', key:'groupNotOwner'});
    const from = String(body.user||'').trim();
    g.reqs = (g.reqs||[]).filter(r => r.from !== from);
    saveGroups();
    return sendJSON(res, 200, {ok:true});
  }
  if (req.method === 'POST' && (urlPath === '/api/group/kick' || urlPath === '/api/group/leave')){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (!(g.members||[]).includes(me)) return sendJSON(res, 403, {ok:false,msg:'你还不是这个群的成员', key:'groupNotMember'});
    const isKick = urlPath === '/api/group/kick';
    const target = isKick ? String(body.user||'').trim() : me;
    if (isKick && g.owner !== me) return sendJSON(res, 403, {ok:false,msg:'只有群主能踢人', key:'groupNotOwner'});
    if (target === g.owner) return sendJSON(res, 400, {ok:false,msg:'群主不能退出，请直接解散群', key:'groupOwnerLeave'});
    g.members = g.members.filter(x => x !== target);
    saveGroups();
    if (isKick) pushToUser(target, { t:'group_kick', id:g.id, name:g.name });
    pushGroupMembers(g, { t:'group_member', id:g.id, name:g.name, from:target }, target);
    return sendJSON(res, 200, {ok:true});
  }
  if (req.method === 'POST' && urlPath === '/api/group/delete'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (g.owner !== me) return sendJSON(res, 403, {ok:false,msg:'只有群主能解散群', key:'groupNotOwner'});
    delete groups[g.id];
    saveGroups();
    pushGroupMembers(g, { t:'group_delete', id:g.id, name:g.name });
    return sendJSON(res, 200, {ok:true});
  }
  if (req.method === 'POST' && urlPath === '/api/group/chat'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (!(g.members||[]).includes(me)) return sendJSON(res, 403, {ok:false,msg:'你还不是这个群的成员', key:'groupNotMember'});
    const text = String(body.text||'').trim().slice(0, 1000);
    if (!text) return sendJSON(res, 400, {ok:false,msg:'不能发空消息', key:'emptyMsg'});
    const item = { id: nextMid(), from: me, text, ts: Date.now() };
    g.msgs = g.msgs || [];
    g.msgs.push(item);
    if (g.msgs.length > GROUP_MSG_KEEP) g.msgs.splice(0, g.msgs.length - GROUP_MSG_KEEP);
    saveGroups();
    pushGroupMembers(g, { t:'group_msg', id:g.id, mid:item.id, from:me, text, ts:item.ts }, me);
    return sendJSON(res, 200, {ok:true, item});
  }
  // 撤回群消息：只有发送者本人、5 分钟内有效
  if (req.method === 'POST' && urlPath === '/api/group/recall'){
    const me = authFromReq(req);
    if (!me) return sendJSON(res, 401, {ok:false,msg:'未登录', key:'notLoggedIn'});
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, {ok:false,msg:'请求格式错误', key:'badRequest'});
    const g = groups[String(body.id||'')];
    if (!g) return sendJSON(res, 404, {ok:false,msg:'群不存在', key:'groupNotFound'});
    if (!(g.members||[]).includes(me)) return sendJSON(res, 403, {ok:false,msg:'你还不是这个群的成员', key:'groupNotMember'});
    const mid = String(body.mid||'').trim();
    if (!mid) return sendJSON(res, 400, {ok:false,msg:'参数不完整', key:'paramMissing'});
    g.msgs = g.msgs || [];
    const idx = g.msgs.findIndex(m => m && m.id === mid);
    if (idx < 0) return sendJSON(res, 404, {ok:false,msg:'找不到这条消息', key:'recallMissing'});
    const item = g.msgs[idx];
    if (item.recalled) return sendJSON(res, 400, {ok:false,msg:'这条消息已经撤回过了', key:'recallDone'});
    if (item.from !== me) return sendJSON(res, 403, {ok:false,msg:'只能撤回自己发的消息', key:'recallSelfOnly'});
    if (Date.now() - item.ts > RECALL_TTL)
      return sendJSON(res, 400, {ok:false,msg:'超过 5 分钟，撤不回来了', key:'recallTooLate'});
    item.recalled = true;   // 留个占位，历史里还能看到"已撤回"
    item.text = '';
    saveGroups();
    pushGroupMembers(g, { t:'group_recall', id:g.id, mid, from:me, ts:Date.now() }, me);
    return sendJSON(res, 200, {ok:true});
  }
  sendJSON(res, 404, {ok:false,msg:'未找到'});
}

// ============================================================
//  WebSocket （RFC 6455 手写子集）
// ============================================================
function encodeFrame(str, opcode=0x1){
  const payload = Buffer.from(str,'utf8'); const len = payload.length;
  let header;
  if (len < 126) header = Buffer.from([0x80|opcode, len]);
  else if (len < 65536){ header = Buffer.alloc(4); header[0]=0x80|opcode; header[1]=126; header.writeUInt16BE(len,2); }
  else { header = Buffer.alloc(10); header[0]=0x80|opcode; header[1]=127; header.writeBigInt64BE(BigInt(len),2); }
  return Buffer.concat([header, payload]);
}

// 连接断开后的统一清理：真实 socket 和 Leader 上的远端代理 socket 共用
function cleanupSocket(ws){
  if (ws && ws._cleaned) return;
  if (ws) ws._cleaned = true;
  if (ws && ws.user) loggedInSockets.delete(ws);
  if (ws && ws.user) removeSocket(ws);
  if (ws && ws.room && ws.playerId !== undefined){
    const player = ws.room.players.get(ws.playerId);
    if (player) ws.room.removePlayer(player);
  }
  // 房间没人就销毁（永久公共大房间例外，常驻）
  for (const [id, r] of rooms.entries()){
    if (r.count === 0 && !r.isPermanent){ r.destroy(); rooms.delete(id); }
  }
  broadcastRooms();
}

class WSSocket {
  constructor(raw){
    this.raw = raw; this.buf = Buffer.alloc(0); this.closed = false;
    this.lastSeen = Date.now(); this.user = null; this.playerId = null; this.room = null;
    raw.on('data', d => { this.lastSeen = Date.now(); this._onData(d); });
    raw.on('error', () => this.close());
    raw.on('close', () => this.close());
  }
  sendText(str){
    if (!this.closed && this.raw.writable){
      try { this.raw.write(encodeFrame(str, 0x1)); } catch { this.close(); }
    }
  }
  ping(){ if (!this.closed && this.raw.writable){ try { this.raw.write(encodeFrame('',0x9)); } catch {} } }
  close(){
    if (this.closed) return; this.closed = true;
    try { this.raw.end(); } catch {}
    cleanupSocket(this);
    if (this.onClose) this.onClose();
  }
  _onData(chunk){
    if (this.buf.length + chunk.length > 1024 * 1024){ this.close(); return; }   // 缓冲超过 1 MB 直接断开
    this.buf = Buffer.concat([this.buf, chunk]);
    while (true){
      if (this.buf.length < 2) return;
      const b0=this.buf[0], b1=this.buf[1];
      const opcode = b0&0x0f, masked=(b1&0x80)!==0, l7=b1&0x7f;
      let off=2, plen=l7;
      if (l7===126){ if (this.buf.length<4) return; plen=this.buf.readUInt16BE(2); off=4; }
      else if (l7===127){ if (this.buf.length<10) return; plen=Number(this.buf.readBigUInt64BE(2)); off=10; }
      if (plen > 64 * 1024){ this.close(); return; }   // 单帧超过 64 KB 视为异常
      let mask=null;
      if (masked){ if (this.buf.length<off+4) return; mask=this.buf.slice(off,off+4); off+=4; }
      if (this.buf.length < off+plen) return;
      const payload = this.buf.slice(off, off+plen);
      if (masked) for (let i=0;i<plen;i++) payload[i] ^= mask[i&3];
      this.buf = this.buf.slice(off+plen);

      if (opcode===0x8){ this.close(); return; }
      else if (opcode===0x9){ if (!this.closed) this.raw.write(encodeFrame(payload.toString('utf8'),0xA)); }
      else if (opcode===0x1 && this.onMessage){ this.onMessage(payload.toString('utf8')); }
    }
  }
}

// ============================================================
//  消息处理（auth → 房间 → 游戏）
// ============================================================
// —— 局内使用道具：HTTP /api/use-item 和 WebSocket 都走这里 ——
const ITEM_MAX_ROOM = 5; // 房间超过这么多人就不许用道具，人多了乱用不公平
function socketOfPlayer(username){
  const set = socketsByUser.get(username);
  if (!set) return null;
  for (const ws of set) if (ws.room && ws.playerId) return ws;
  return null;
}
function useItemFor(username, sku){
  if (!ITEM_SKUS.includes(sku)) return { ok:false, key:'noSuchItem', msg:'没有这个道具' };
  const ws = socketOfPlayer(username);
  if (!ws) return { ok:false, key:'notInRoom', msg:'要先进房间才能用道具' };
  const room = ws.room, p = room.players.get(ws.playerId);
  if (!p) return { ok:false, key:'notInRoom', msg:'要先进房间才能用道具' };
  if (room.players.size > ITEM_MAX_ROOM)
    return { ok:false, key:'roomTooBig', msg:'房间超过 ' + ITEM_MAX_ROOM + ' 人时不能用道具' };
  if (!p.usedItems) p.usedItems = new Set();
  if (p.usedItems.has(sku))
    return { ok:false, key:'itemUsedThisLife', msg:'这一条命里' + ITEM_NAMES[sku] + '已经用过一次了' };
  if ((invGet(username)[sku] || 0) < 1)
    return { ok:false, key:'noItem', msg:'你的' + ITEM_NAMES[sku] + '用完了，去商店再买一张' };
  if (sku === 'revive' && p.alive)
    return { ok:false, key:'stillAlive', msg:'还活着，死了才能用复活卡' };
  if (!invTake(username, sku, 1)) return { ok:false, key:'noItem', msg:'你的' + ITEM_NAMES[sku] + '用完了' };
  if (sku === 'revive'){
    room.resetPlayer(p);
    p.body = p.body.slice(0, 3); // 复活身体只有 3 节，别想靠复活卡变强
  } else if (sku === 'speed'){
    p.burst = 1;
  } else {
    p.ghost = 1;
  }
  if (!p.usedItems) p.usedItems = new Set();
  p.usedItems.add(sku);
  const tail = sku === 'revive' ? '，原地复活了（身体 3 节）' : sku === 'speed' ? '，下一回合多爬一格' : '，下一回合能穿一格身体';
  room.broadcast(JSON.stringify({ t:'sys', msg: username + ' 用了一张' + ITEM_NAMES[sku] + tail, key:'itemUsed', args:{ name:username, sku, item:ITEM_NAMES[sku] } }));
  try { p.ws.sendText(JSON.stringify({ t:'inventory', items: invGet(username), left: invGet(username)[sku] || 0 })); } catch {}
  return { ok:true, sku, name: ITEM_NAMES[sku], left: invGet(username)[sku] || 0, items: invGet(username) };
}

function handleWsMessage(ws, text){
  let msg;
  try { msg = JSON.parse(text); } catch { return; }
  if (!msg || typeof msg.t !== 'string') return;

  // —— 未登录：只允许 auth ——
  if (!ws.user){
    if (msg.t === 'auth'){
      const user = tokenUser(msg.token) || (ws.cookieToken ? tokenUser(ws.cookieToken) : null);
      if (user){
        ws.user = user;
        touchGuest(user);
        loggedInSockets.add(ws);
        addSocket(ws);           // 好友在线状态 / 实时消息靠它找到人
        ws.sendText(JSON.stringify({t:'auth_ok', user}));
        if (maintenanceInfo().maintenance){
          // 维护期间大厅暂停进入；已在房间里的对局连接不受影响
          ws.sendText(JSON.stringify(maintWsPayload()));
        } else {
          // 刚进大厅：把最近的大厅聊天补发给它，接着再给房间列表
          for (const h of lobbyHistory) ws.sendText(JSON.stringify({t:'chat', from:h.from, text:h.text, history:true}));
          sendRooms(ws);
        }
      } else {
        ws.sendText(JSON.stringify({t:'auth_fail', msg:'登录已过期，请重新登录', key:'authExpired'}));
      }
      return;
    }
    ws.sendText(JSON.stringify({t:'need_auth', msg:'请先登录', key:'pleaseLogin'}));
    return;
  }

  // —— 大厅（未加入房间）：房间管理 + 聊天到全局大厅 ——
  if (!ws.room){
    if (maintenanceInfo().maintenance){
      if (msg.t === 'ping'){ ws.sendText(JSON.stringify({t:'pong', ts:msg.ts})); return; }
      ws.sendText(JSON.stringify(maintWsPayload()));
      return;
    }
    if (msg.t === 'list_rooms'){
      sendRooms(ws);
      return;
    }
    if (msg.t === 'create_room'){
      if (!wsCreateRoomAllowed(ws)) return wsRateNotice(ws, '创建房间太频繁了，请稍后再试');
      if (isGuest(ws.user)) return ws.sendText(JSON.stringify({t:'sys',msg:'游客不能开房间，挑一个房间加入吧', key:'guestNoCreate'}));
      const name = String(msg.name||'').trim().slice(0, 20);
      if (!name) return ws.sendText(JSON.stringify({t:'sys',msg:'房间名不能为空', key:'needRoomName'}));
      if (hasBannedWord(name)) return ws.sendText(JSON.stringify({t:'sys',msg:'房间名含有不允许的字词', key:'badRoomName'}));
      if ([...rooms.values()].filter(r => !r.isSolo && !r.isPermanent).length >= 50) return ws.sendText(JSON.stringify({t:'sys',msg:'房间数已达上限', key:'roomLimit'}));
      const id = roomId();
      const pass = msg.pass ? String(msg.pass).slice(0,32) : null;
      const r = new Room(id, name, ws.user, pass);
      rooms.set(id, r);
      ws.sendText(JSON.stringify({t:'room_created', id, name, owner:ws.user}));
      // 自动加入自己刚创建的房间
      r.addPlayer(ws, ws.user);
      broadcastRooms();
      return;
    }
    // 单人模式：开一间私密房，塞一个派派进去陪打
    if (msg.t === 'solo'){
      if (!wsCreateRoomAllowed(ws)) return wsRateNotice(ws, '创建房间太频繁了，请稍后再试');
      if (isGuest(ws.user)) return ws.sendText(JSON.stringify({t:'sys',msg:'游客不能开房间，进别人的房间就能玩', key:'guestNoCreate2'}));
      if ([...rooms.values()].filter(r => !r.isSolo && !r.isPermanent).length >= 50) return ws.sendText(JSON.stringify({t:'sys',msg:'房间数已达上限', key:'roomLimit'}));
      const id = roomId();
      const name = (ws.user + ' 的单人房').slice(0, 20);
      const r = new Room(id, name, ws.user, null);
      r.isSolo = true;
      r.tickMs = 150;
      clearInterval(r.timer);
      r.timer = setInterval(() => r.step(), r.tickMs);
      rooms.set(id, r);
      ws.sendText(JSON.stringify({t:'room_created', id, name, owner:ws.user}));
      r.addPlayer(ws, ws.user);
      // 四档难度全部由派派出场，只改参数，不再有第二个 AI
      const DIFFS = ['easy', 'normal', 'hard', 'nightmare'];
      const rawDiff = String(msg.diff || '').toLowerCase();
      const diff = DIFFS.includes(rawDiff) ? rawDiff : 'normal';
      r.addBot('派派', 'pai', diff);
      broadcastRooms();
      return;
    }
    if (msg.t === 'join_room'){
      const id = String(msg.id||'').trim();
      const r = rooms.get(id);
      if (!r) return ws.sendText(JSON.stringify({t:'sys',msg:'房间不存在', key:'noSuchRoom'}));
      if (r.isSolo) return ws.sendText(JSON.stringify({t:'sys',msg:'这是别人的单人房', key:'soloOther'}));
      if (r.hasPassword() && !safeEq(msg.pass, r.pass)) return ws.sendText(JSON.stringify({t:'sys',msg:'密码不对', key:'badPass'}));
      if (r.count >= r.maxPlayers) return ws.sendText(JSON.stringify({t:'sys',msg:'房间已满', key:'roomFull'}));
      r.addPlayer(ws, ws.user);
      broadcastRooms();
      return;
    }
    if (msg.t === 'chat'){
      const text = String(msg.text||'').trim().slice(0, 200);
      if (!text) return;
      if (!wsChatAllowed(ws)) return wsRateNotice(ws, '聊天太频繁了，请稍后再试');
      // 游客不能在大厅发言（房间里可以聊）
      if (isGuest(ws.user)) return ws.sendText(JSON.stringify({t:'sys',msg:'游客不能在大厅发言，进房间后就能聊', key:'guestNoLobbyChat'}));
      if (blockChatIfNeeded(ws, text)) return;
      const m = JSON.stringify({t:'chat', from:ws.user, text});
      for (const s of loggedInSockets) if (!s.room) s.sendText(m);
      // 存起来，之后进大厅的人能看到
      lobbyHistory.push({ from:ws.user, text });
      if (lobbyHistory.length > LOBBY_HISTORY_MAX) lobbyHistory.shift();
      return;
    }
    ws.sendText(JSON.stringify({t:'need_room', msg:'请先创建或加入房间', key:'needRoomFirst'}));
    return;
  }

  // —— 已加入房间：游戏协议 ——
  const room = ws.room;
  const player = room.players.get(ws.playerId);

  if (msg.t === 'leave_room'){
    if (player) room.removePlayer(player);
    ws.room = null; ws.playerId = null;
    broadcastRooms();
    // 房间没人就销毁（永久公共大房间常驻）
    if (room.count === 0 && !room.isPermanent){ room.destroy(); rooms.delete(room.id); broadcastRooms(); }
    ws.sendText(JSON.stringify({t:'left_room'}));
    if (maintenanceInfo().maintenance){
      ws.sendText(JSON.stringify(maintWsPayload()));
      return;
    }
    sendRooms(ws);
    return;
  }
  if (msg.t === 'chat'){
    const text = String(msg.text||'').trim().slice(0, 200);
    if (!text) return;
    if (!wsChatAllowed(ws)) return wsRateNotice(ws, '聊天太频繁了，请稍后再试');
    if (blockChatIfNeeded(ws, text)) return;
    room.broadcast(JSON.stringify({t:'chat', from:ws.user, text}));
    return;
  }
  if (msg.t === 'rtc'){
    // 语音：房间内点对点转发 SDP / ICE，服务器只做中转不碰媒体流
    if (!player) return;
    const kind = msg.kind;
    if (kind !== 'offer' && kind !== 'answer' && kind !== 'ice') return;
    const target = room.players.get(Number(msg.to));
    if (!target || target.isBot || !target.ws || target.ws === ws) return;
    target.ws.sendText(JSON.stringify({ t:'rtc', kind, from:player.id, sdp:msg.sdp, candidate:msg.candidate }));
    return;
  }
  if (msg.t === 'mic'){
    if (!player) return;
    player.mic = !!msg.on;
    room.broadcast(JSON.stringify({ t:'mic', id:player.id, name:player.name, on:player.mic }));
    return;
  }
  if (msg.t === 'dir'){
    if (!player || !player.alive) return;
    if (!wsDirAllowed(ws)) return;
    if (typeof msg.seq === 'number') player.lastSeq = msg.seq;
    if (DIRS[msg.dir] && player.queue.length < INPUT_BUFFER){
      const last = player.queue.length ? player.queue[player.queue.length-1] : player.dir;
      if (msg.dir !== last && msg.dir !== OPPOSITE[last]) player.queue.push(msg.dir);
    }
    return;
  }
  if (msg.t === 'respawn'){
    if (player && !player.alive) room.resetPlayer(player);
    return;
  }
  if (msg.t === 'use_item'){
    const r = useItemFor(ws.user, String(msg.sku || ''));
    if (!r.ok) ws.sendText(JSON.stringify({ t:'sys', msg:r.msg, key:r.key }));
    return;
  }
  if (msg.t === 'inventory'){
    ws.sendText(JSON.stringify({ t:'inventory', items: invGet(ws.user) }));
    return;
  }
  if (msg.t === 'ping'){
    ws.sendText(JSON.stringify({t:'pong', ts:msg.ts}));
    return;
  }
  if (msg.t === 'speed'){
    const r = room.setSpeed(msg.ms, ws.user);
    if (r.ok){
      room.broadcast(JSON.stringify({t:'sys', msg: ws.user+' 把速度调成了 '+room.tickMs+'ms/步', key:'sysSpeed', args:{name:ws.user, ms:room.tickMs}}));
    } else {
      ws.sendText(JSON.stringify({t:'sys', msg: r.msg, key:r.key}));
    }
    return;
  }
}

function onConnection(ws){
  // 单条消息解析出的异常不能把整个进程带走
  ws.onMessage = text => {
    if (!wsMsgAllowed(ws)) return;
    try { handleWsMessage(ws, text); }
    catch (e){ console.log('WebSocket 消息处理异常：' + (e && e.message)); }
  };
  ws.onClose = () => {}; // close() 里已经做了全部清理
}

// ============================================================
//  HTTP server（静态 + API）
// ============================================================
const MIME = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png',
  '.txt':'text/plain; charset=utf-8', '.xml':'application/xml; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8',
  '.ico':'image/x-icon', '.sb3':'application/octet-stream',
  '.apk':'application/vnd.android.package-archive', '.ipa':'application/octet-stream',
  '.dmg':'application/x-apple-diskimage', '.zip':'application/zip',
  '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf',
  '.map':'application/json', '.mp4':'video/mp4', '.webm':'video/webm',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.mp3':'audio/mpeg'
};

// ============================================================
//  上游代理：设了 UPSTREAM 就把接口和实时连接转给主服务，
//  两个域名共用同一套账号数据（本机静态页照旧自己提供）
// ============================================================
const UPSTREAM = process.env.UPSTREAM || '';
let upMod = null, UP = null;
if (UPSTREAM){
  UP = new URL(UPSTREAM);
  upMod = UP.protocol === 'https:' ? require('https') : http;
}
function upPort(){ return UP.port || (UP.protocol === 'https:' ? 443 : 80); }
function proxyHttp(req, res, urlPath){
  const preq = upMod.request({
    hostname: UP.hostname, port: upPort(), path: urlPath + (/[?]/.test(req.url) ? req.url.slice(req.url.indexOf('?')) : ''),
    method: req.method, headers: Object.assign({}, req.headers, { host: UP.host })
  }, pres => {
    res.writeHead(pres.statusCode || 502, pres.headers);
    pres.pipe(res);
  });
  preq.on('error', () => {
    try { res.writeHead(502, { 'Content-Type':'application/json; charset=utf-8' }); res.end(JSON.stringify({ ok:false, msg:'主服务连接失败，请稍后重试' })); } catch {}
  });
  req.pipe(preq);
}
function proxyUpgrade(req, socket){
  const preq = upMod.request({
    hostname: UP.hostname, port: upPort(), path: req.url, method: 'GET',
    headers: Object.assign({}, req.headers, { host: UP.host })
  });
  preq.on('upgrade', (pres, psock, phead) => {
    let head = 'HTTP/1.1 101 Switching Protocols\r\n';
    for (const k in pres.headers) head += k + ': ' + pres.headers[k] + '\r\n';
    socket.write(head + '\r\n');
    if (phead && phead.length) socket.write(phead);
    psock.pipe(socket); socket.pipe(psock);
    socket.on('error', () => psock.destroy());
    psock.on('error', () => socket.destroy());
  });
  preq.on('error', () => socket.destroy());
  preq.end();
}

// 可压缩的文本类扩展名 + 压缩结果缓存
const COMPRESSIBLE = new Set(['.html','.js','.css','.svg','.json','.txt','.xml','.map','.webmanifest']);
// 安装包：换包后必须立刻拿到新版，不给浏览器留旧缓存
const RELEASE_EXT = new Set(['.dmg','.zip','.apk','.ipa','.deb','.hap','.exe','.sb3','.tar','.gz']);
const gzipCache = new Map();

// 安装包默认由本站从 dist/ 直接发，不再 302 到 GitHub —— 国内很多人打不开 GitHub。
// 想省流量可以设置环境变量 RELEASES_URL（比如指向自己的对象存储），设了才走 302。
const RELEASES_BASE = (process.env.RELEASES_URL || '').replace(/\/+$/, '');
// 现在的标准名是 SnakeOnline.*；老链接（中文名、旧 snake-online.* 名）都 301 过去，
// 以前发出去的地址不能断。
const RELEASE_ASSET = {
  'SnakeOnline.dmg': 'SnakeOnline.dmg',
  'SnakeOnline-unsigned.ipa': 'SnakeOnline-unsigned.ipa',
  'SnakeOnline-win64.zip': 'SnakeOnline-Setup.exe',
  'SnakeOnline-Setup.exe': 'SnakeOnline-Setup.exe',
  'SnakeOnline.apk': 'SnakeOnline.apk',
  'SnakeOnline.deb': 'SnakeOnline.deb',
  'SnakeOnline.sb3': 'SnakeOnline.sb3',
  // —— 旧名（兼容）——
  '贪吃蛇.dmg': 'SnakeOnline.dmg',
  '贪吃蛇-unsigned.ipa': 'SnakeOnline-unsigned.ipa',
  '贪吃蛇-win64.zip': 'SnakeOnline-Setup.exe',
  '贪吃蛇-Setup.exe': 'SnakeOnline-Setup.exe',
  '贪吃蛇.apk': 'SnakeOnline.apk',
  '贪吃蛇.deb': 'SnakeOnline.deb',
  '联机贪吃蛇.sb3': 'SnakeOnline.sb3',
  'snake-online.dmg': 'SnakeOnline.dmg',
  'snake-online-unsigned.ipa': 'SnakeOnline-unsigned.ipa',
  'snake-online-win64.zip': 'SnakeOnline-Setup.exe',
  'snake-online-setup.exe': 'SnakeOnline-Setup.exe',
  'snake-online.apk': 'SnakeOnline.apk',
  'snake-online.deb': 'SnakeOnline.deb',
  'snake-online.sb3': 'SnakeOnline.sb3'
};
const LEGACY_RELEASE = new Set(['SnakeOnline-win64.zip','贪吃蛇.dmg','贪吃蛇-unsigned.ipa','贪吃蛇-win64.zip','贪吃蛇.apk','贪吃蛇.deb','联机贪吃蛇.sb3','snake-online.dmg','snake-online-unsigned.ipa','snake-online-win64.zip','snake-online.apk','snake-online.deb','snake-online.sb3']);

const BUGS_PUBLIC_ORIGIN = (process.env.BUGS_PUBLIC_ORIGIN || 'https://bugs.snake-online.pc.ci').replace(/\/+$/, '');
function isBugsHost(req){
  const host = String((req && req.headers && req.headers.host) || '').split(':')[0].toLowerCase();
  return host === 'bugs' || host.indexOf('bugs.') === 0;
}

const server = http.createServer(async (req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400); return res.end('Bad Request'); }

  // 多实例模式：Follower 只发静态文件，接口和上传内容转给 Leader
  if (CLUSTER && !CLUSTER.isLeader() && (urlPath.startsWith('/api/') || urlPath.startsWith('/u/'))) return CLUSTER.proxyHttp(req, res);

  // 代理模式：接口交给主服务，账号数据自然就是同一份
  if (UPSTREAM && urlPath.startsWith('/api/')) return proxyHttp(req, res, urlPath);

  // API 走异步处理器（先过全局限流）
  if (urlPath.startsWith('/api/')){
    const ip = clientIp(req), now = Date.now();
    if (!checkApiRateLimit(req, res, urlPath, ip, now)) return;
    pruneRateMaps(now);
    const rec = apiHits.get(ip) || { n: 0, t: now };
    if (now - rec.t > 60000){ rec.n = 0; rec.t = now; }
    rec.n++;
    if (rec.n > API_HIT_LIMIT) return sendJSON(res, 429, { ok:false, msg:'请求太频繁，请稍后再试', key:'tooFast' });
    apiHits.set(ip, rec);
    if (apiHits.size > 2000) for (const [k, v] of apiHits) if (now - v.t > 300000) apiHits.delete(k);
  }
  if (urlPath.startsWith('/api/')) return handleApi(req, res, urlPath).catch(e => {
    // 异步接口里（发信 / 转发 / 备份）抛错不能变成未捕获的 Promise 拒绝把进程打挂
    console.log('API 处理异常 ' + urlPath + '：' + (e && e.message));
    try {
      if (!res.headersSent) sendJSON(res, 500, { ok:false, msg:'服务器内部错误，请稍后再试' });
      else res.end();
    } catch {}
  });

  // 论坛上传的图片 / 视频（存在 data/forum-uploads）
  if (urlPath.startsWith('/u/')) return forum.serveUpload(req, res, urlPath);

  // 语言前缀：/zh-CN/play/home → 先剥掉语言段，再按普通路径处理
  if (LANG_SEG_RE.test(urlPath)){
    const mm = urlPath.match(LANG_SEG_RE);
    const rest = urlPath.slice(mm[0].length);
    urlPath = rest ? ('/' + rest.replace(/^\/+/, '')) : '/';
  }

  // bugs.snake-online.pc.ci 子域名：/、/browse/SN-1 都交给 Bug 追踪站页面
  if (isBugsHost(req)){
    if (urlPath === '/' || urlPath === '/new' || urlPath === '/browse' || urlPath.indexOf('/browse/') === 0 || /^\/SN-\d+\/?$/i.test(urlPath)) urlPath = '/bugs.html';
  } else if (urlPath === '/bugs' || urlPath === '/bugs/' || urlPath.indexOf('/bugs/') === 0){
    const rest = urlPath === '/bugs' || urlPath === '/bugs/' ? '/' : urlPath.slice('/bugs'.length);
    res.writeHead(302, { Location: BUGS_PUBLIC_ORIGIN + rest, 'Cache-Control': 'no-cache' });
    return res.end();
  }
  if (urlPath === '/' || urlPath === '/download' || urlPath === '/download/') urlPath = '/index.html';
  // 维护期间所有新打开的页面（含旧入口和后续路径式路由）直接返回维护页；状态页/后台页面除外
  const mInfo = maintenanceInfo();
  const blockPageForMaintenance = () => mInfo.maintenance &&
    (req.method === 'GET' || req.method === 'HEAD') &&
    /\.html?$/i.test(urlPath) && !MAINT_EXEMPT_PAGES.has(urlPath);
  if (blockPageForMaintenance()) return serveMaintenancePage(req, res);
  // 旧的单页入口已废弃：/play.html、/mobile.html 一律跳到路径式地址
  // 注意要放在下面的 rewrite 之前，否则 /play/login → /play.html 会被自己 301 成死循环
  if (urlPath === '/play.html' || urlPath === '/mobile.html'){
    res.writeHead(301, { Location: urlPath === '/play.html' ? '/play/login' : '/mobile/login', 'Cache-Control': 'no-cache' });
    return res.end();
  }
  // 路径式路由：/play/login、/play/room/房间名 都交给同一个单页应用
  // 手机版同理，/mobile/home、/mobile/room/房间名 → mobile.html
  // 只认真正的页面路由，拼错的（比如 /play/logi）不重写，留给下面的 404 兜底
  const isPageRoute = (base) => {
    if (urlPath === '/' + base) return true;
    if (urlPath.indexOf('/' + base + '/') !== 0) return false;
    const sub = urlPath.slice(base.length + 2).replace(/\/+$/, '');
    return sub === '' || sub === 'home' || sub === 'login' || sub === 'signin' || sub === 'signup' || sub === 'register' || sub.indexOf('room/') === 0;
  };
  if (urlPath === '/activate' || urlPath === '/activate/') urlPath = '/activate.html';
  if (urlPath === '/annual' || urlPath === '/annual/' || urlPath === '/report' || urlPath === '/report/') urlPath = '/annual.html';
  if (urlPath === '/newyear' || urlPath === '/newyear/' || urlPath === '/countdown' || urlPath === '/countdown/') urlPath = '/newyear.html';
  if (urlPath === '/arcade' || urlPath === '/arcade/' || urlPath === '/minigames' || urlPath === '/minigames/' || urlPath === '/games' || urlPath === '/games/') urlPath = '/arcade.html';
  if (urlPath === '/ext' || urlPath === '/ext.html') urlPath = '/ext.html';
  else if (urlPath === '/cli-auth' || urlPath === '/cli-auth/') urlPath = '/cli-auth.html';
  else if (isPageRoute('play')) urlPath = '/play.html';
  else if (isPageRoute('mobile')) urlPath = '/mobile.html';
  else if (urlPath === '/forum' || urlPath.indexOf('/forum/') === 0) urlPath = '/forum.html';
  else if (urlPath === '/status' || urlPath === '/verify-status' || urlPath === '/maintenance') urlPath = '/status.html';
  // 路径式路由（/play/login、/annual、/forum 等）改写完成后统一按维护页返回
  if (blockPageForMaintenance()) return serveMaintenancePage(req, res);
  // 只有显式配置了 RELEASES_URL 才把安装包甩给外部，否则按普通静态文件从 dist/ 发
  const reqName = path.basename(urlPath);
  const asset = RELEASE_ASSET[reqName];
  if (asset && RELEASES_BASE){
    res.writeHead(302, { Location: RELEASES_BASE + '/' + asset, 'Cache-Control': 'no-cache' });
    return res.end();
  }
  // 老名字：跳到新地址（浏览器重新请求一次，缓存也不会串）
  if (asset && asset !== reqName && LEGACY_RELEASE.has(reqName)){
    res.writeHead(301, { Location: '/' + encodeURIComponent(asset), 'Cache-Control': 'no-cache' });
    return res.end();
  }
  if (asset && asset !== reqName) urlPath = path.join(path.dirname(urlPath), asset);
  const filePath = path.join(PUBLIC_DIR, urlPath);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)){ res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err){
      // 浏览器打开不存在的页面时给个像样的 404 页；缺的是脚本/图片这类资源仍回纯文本，
      // 免得浏览器把 HTML 当 JS 解析出一堆莫名其妙的语法错误
      // 只看常见静态资源扩展名；像 /0.01、/v1.2 这类带点号的页面路径也要显示完整 404 页
      const looksLikeAsset = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|svg|ico|bmp|avif|woff2?|ttf|otf|eot|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|zip|gz|apk|ipa|dmg|deb|wasm|xml|txt|webmanifest)$/i.test(urlPath);
      const plain = () => { res.writeHead(404, {'Content-Type':'text/plain; charset=utf-8'}); res.end('404'); };
      if (looksLikeAsset || req.method !== 'GET' && req.method !== 'HEAD') return plain();
      return fs.readFile(path.join(PUBLIC_DIR, '404.html'), (e2, page) => {
        if (e2) return plain();
        res.writeHead(404, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});
        res.end(req.method === 'HEAD' ? undefined : page);
      });
    }
    const ext = path.extname(filePath);
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Vary': 'Accept-Encoding' };
    // Gandi 扩展编辑器用 fetch 跨域拉取扩展脚本，缺 CORS 头会直接 Failed to fetch
    if (urlPath === '/snake-ext.js') headers['Access-Control-Allow-Origin'] = '*';
    // 页面每次校验（改了立刻生效）；脚本/样式带 ?v= 版本号，可以放心长缓存一天
    // 页面里的 ?v= 改成静态资源时间戳，脚本一改、地址就变，浏览器必须重新取
    if (ext === '.html') data = Buffer.from(data.toString('utf8').replace(/(\?v=)[0-9A-Za-z._-]+/g, '$1' + ASSET_STAMP));
    if (RELEASE_EXT.has(ext)) headers['Cache-Control'] = 'no-cache, must-revalidate';
    else if (ext === '.html' || urlPath === '/robots.txt' || urlPath === '/sitemap.xml') headers['Cache-Control'] = 'no-cache, must-revalidate';
    else headers['Cache-Control'] = 'public, max-age=86400';

    // gzip：文本类资源压一遍后缓存起来，反复访问不再重复压缩
    const gzipOk = /gzip/i.test(req.headers['accept-encoding'] || '') && COMPRESSIBLE.has(ext) && data.length > 1024;
    if (gzipOk){
      const hit = gzipCache.get(filePath);
      let gz;
      if (hit && hit.len === data.length) gz = hit.buf;
      else { gz = zlib.gzipSync(data); gzipCache.set(filePath, { len: data.length, buf: gz }); }
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = gz.length;
      res.writeHead(200, headers);
      return res.end(gz);
    }
    headers['Accept-Ranges'] = 'bytes';
    // 视频分段请求：让浏览器边下边播，也方便拖动进度
    const rangeHeader = req.headers.range;
    if (rangeHeader){
      const rm = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
      if (rm){
        let rStart = rm[1] ? Number(rm[1]) : 0;
        let rEnd = rm[2] ? Number(rm[2]) : data.length - 1;
        if (!rm[1] && rm[2]){ rStart = Math.max(0, data.length - Number(rm[2])); rEnd = data.length - 1; }
        rStart = Math.max(0, rStart); rEnd = Math.min(data.length - 1, rEnd);
        if (!Number.isFinite(rStart) || !Number.isFinite(rEnd) || rStart > rEnd || rStart >= data.length){
          res.writeHead(416, { 'Content-Range': `bytes */${data.length}` });
          return res.end();
        }
        headers['Content-Range'] = `bytes ${rStart}-${rEnd}/${data.length}`;
        headers['Content-Length'] = rEnd - rStart + 1;
        res.writeHead(206, headers);
        return res.end(req.method === 'HEAD' ? undefined : data.subarray(rStart, rEnd + 1));
      }
    }
    headers['Content-Length'] = data.length;
    res.writeHead(200, headers);
    res.end(data);
  });
});

server.on('upgrade', (req, socket) => {
  const headers = req.headers;
  if ((headers.upgrade||'').toLowerCase() !== 'websocket' || !headers['sec-websocket-key']){ socket.destroy(); return; }
  // 跨站 WebSocket 会带上 Cookie，来源不在白名单就拒绝（离线客户端没有 Origin，放行）
  {
    const wo = String(headers.origin || '');
    if (wo && wo !== 'null' && CORS_ALLOW.indexOf(wo) < 0 && !sameOriginAsHost(req, wo) && !isLocalDevOrigin(wo)){
      try { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); } catch (e) {}
      socket.destroy();
      return;
    }
  }
  // 维护期间拒绝新 WebSocket；已经建立的房间内连接不受影响，对局继续
  {
    const mi = maintenanceInfo();
    if (mi.maintenance){
      const body = JSON.stringify(Object.assign({ok:false, msg:'服务器正在维护，请稍后再试', key:'maintenance', maintenance:true}, mi));
      try {
        socket.write('HTTP/1.1 503 Service Unavailable\r\nRetry-After: ' + maintenanceRetryAfter(mi) +
          '\r\nConnection: close\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ' +
          Buffer.byteLength(body) + '\r\n\r\n' + body);
      } catch (e) {}
      socket.destroy();
      return;
    }
  }
  // WebSocket 连接限流：每 IP 每分钟 5 次、同时最多 3 个（在代理转发前先挡住）
  const wsIp = clientIp(req);
  if (!allowWsUpgrade(wsIp, socket)) return;
  // 多实例模式：Follower 把 WebSocket 转给 Leader，保证所有玩家在同一批房间里
  if (CLUSTER && !CLUSTER.isLeader()) return CLUSTER.proxyUpgrade(req, socket);
  // 代理模式：实时连接也转给主服务，两个域名进的是同一批房间
  if (UPSTREAM) return proxyUpgrade(req, socket);
  const accept = crypto.createHash('sha1').update(headers['sec-websocket-key'] + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  const ws = new WSSocket(socket);
  ws.ip = wsIp;
  // 浏览器同源连接会自动带上 Cookie；离线包仍传 token
  ws.cookieToken = parseCookies(req)[AUTH_COOKIE] || '';
  onConnection(ws);
});

// ============================================================
//  启动
// ============================================================
function lanIPs(){
  const result = [];
  for (const name of Object.keys(os.networkInterfaces())){
    for (const net of os.networkInterfaces()[name]) if (net.family==='IPv4' && !net.internal) result.push(net.address);
  }
  return result;
}

// 多实例模式：从 Redis 快照重载所有内存数据
function reloadAllData(){
  try { loadUsers(); } catch {}
  try { loadScores(); } catch {}
  try { loadItems(); } catch {}
  try { loadCodes(); } catch {}
  try { loadSocial(); } catch {}
  try { loadGroups(); } catch {}
  try { loadBanned(); } catch {}
  try { passkey.setAccounts(accounts); } catch {}
  try {
    const f = path.join(DATA_DIR, 'forum.json');
    if (fs.existsSync(f)) forum.load(JSON.parse(fs.readFileSync(f, 'utf8')), true);
  } catch {}
  try {
    const f = path.join(DATA_DIR, 'bugs.json');
    if (fs.existsSync(f)) bugs.load(JSON.parse(fs.readFileSync(f, 'utf8')), true);
  } catch {}
}
function restoreSession(tokMap, guestList){
  try {
    tokens.clear(); tokenTs.clear();
    for (const [t, v] of tokMap || []){
      if (v && v.u){ tokens.set(t, v.u); tokenTs.set(t, v.ts || Date.now()); }
    }
    guests.clear();
    const now = Date.now();
    for (const g of guestList || []){ if (g){ guests.add(g); guestSeen.set(g, now); } }
    saveTokens();
  } catch {}
}
function initCluster(){
  const { createCluster } = require('./cluster.js');
  return createCluster({
    redisUrl: process.env.REDIS_URL || '',
    dataDir: DATA_DIR, port: PORT,
    wsGuid: WS_GUID,
    createLocalWS(socket, cookieToken){
      const ws = new WSSocket(socket);
      ws.cookieToken = cookieToken || '';
      return ws;
    },
    cookieTokenOf(req){ return parseCookies(req)[AUTH_COOKIE] || ''; },
    onConnection, cleanupSocket,
    onReload: reloadAllData,
    onRestoreSession: restoreSession
  });
}

// 先从本地 / 云备份恢复账号与登录态，空库再从私有仓库自举，最后开始监听
try { loadTokens(); } catch {}
cloudRestore().then(seedFromRepo).then(syncJsonSnapshot).then(function(){
  setInterval(syncJsonSnapshot, JSON_SYNC_GAP).unref();
}).finally(async () => {
  migrateForumBugThreads(); // 论坛旧「Bug 反馈」帖子一次性迁到 Bug 追踪站
  ensureOfficialScore();   // 官方号不参与排行榜
  applyCleanupList();      // 一次性清掉早期测试账号（不拉黑）
  if (process.env.REDIS_URL){
    try {
      CLUSTER = initCluster();
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Redis 连接超时')), 8000));
      await Promise.race([CLUSTER.start(), timeout]);
      console.log('  Redis 多实例模式：' + (CLUSTER.isLeader() ? 'Leader' : 'Follower') + '（' + CLUSTER.nodeId + '）');
    } catch (e) {
      console.log('  [ha] Redis 不可用，退回单实例模式：' + (e && e.message));
      CLUSTER = null;
    }
  }
  ensurePublicRoom();     // 永久公共大房间：启动即存在
  startMailForwardLoop();
  server.listen(PORT, () => {
    console.log('');
    console.log('  🐍 多人联机贪吃蛇（完整版：账号+房间+排行榜+聊天）');
    console.log('  本机：  http://localhost:'+PORT);
    for (const ip of lanIPs()) console.log('  同 Wi-Fi：http://'+ip+':'+PORT);
    console.log('  Ctrl+C 停止');
    console.log('');
  });
});
