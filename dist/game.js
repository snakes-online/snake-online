'use strict';
/*
 * 多人联机贪吃蛇 —— 完整版客户端
 * 三状态机：auth → lobby → game
 * 协议增量见 server.js 顶部注释
 */

// ============================================================
//  页面切换
// ============================================================
const $ = id => document.getElementById(id);
const panels = { auth: $('panel-auth'), lobby: $('panel-lobby'), game: $('panel-game') };
let currentPanel = null;
let maintSeen = false;
function goMaintenancePage(){
  try { location.replace('/status'); } catch(_) { location.href = '/status'; }
}
function onMaintNotice(){
  maintSeen = true;
  if (currentPanel === 'game' || localSolo) return;   // 正在进行的对局不受影响
  goMaintenancePage();
}
function showPanel(name){
  if (name === 'lobby' && maintSeen){ goMaintenancePage(); return; }
  if (currentPanel === name) return;
  currentPanel = name;
  panels.auth.classList.toggle('hidden', name !== 'auth');
  panels.lobby.classList.toggle('hidden', name !== 'lobby');
  panels.game.classList.toggle('hidden', name !== 'game');
  if (name === 'game' && window.Game3D) Game3D.syncDisplay();
  if (name === 'lobby') refreshMySkin();
}

// ============================================================
//  当前皮肤预览（大厅右栏）
// ============================================================
const SKIN_COLORS = {
  classic:{ c:['#22c55e'] },
  neon:{    c:['#a855f7'] },
  ice: {    c:['#38bdf8'] },
  lime:{    c:['#a3e635'] },
  gold:{    c:['#facc15'], glow:1 },
  rose:{    c:['#fb7185'], glow:1 },
  rainbow:{ c:['#f472b6','#facc15','#22d3ee','#a3e635','#a855f7'] },
  shadow:{  c:['#f8fafc'], glow:1 }
};
let mySkinId = 'classic';
function renderMySkin(id){
  mySkinId = id || 'classic';
  const box = $('mySkinDots'); const nameEl = $('mySkinName');
  if (!box) return;
  const sk = SKIN_COLORS[mySkinId] || SKIN_COLORS.classic;
  box.innerHTML = '';
  for (let i = 0; i < 6; i++){
    const d = document.createElement('i');
    const c = sk.c.length > 1 ? sk.c[i % sk.c.length] : sk.c[0];
    d.style.background = c;
    if (sk.glow) d.style.boxShadow = '0 0 8px ' + c;
    box.appendChild(d);
  }
  if (nameEl){
    const n = (typeof t === 'function') ? t('skin_' + mySkinId) : mySkinId;
    nameEl.textContent = (n && n.indexOf('skin_') !== 0) ? n : mySkinId;
  }
}
async function refreshMySkin(){
  let id = null;
  const cached = window.SNAKE_SHOP && window.SNAKE_SHOP.current();
  if (cached && cached.skin) id = cached.skin;
  if (!id){
    try { const d = await api('/api/shop'); if (d && d.ok) id = d.skin; } catch (e){}
  }
  renderMySkin(id || 'classic');
}
window.addEventListener('skinchanged', e => renderMySkin((e.detail && e.detail.skin) || 'classic'));
window.addEventListener('snakelangchange', () => renderMySkin(mySkinId));

// ============================================================
//  HTTP API（注册/登录/排行榜）
// ============================================================
// API 地址推导：与 WebSocket 同源逻辑
// - 同源（Mac 直接访问 / 局域网）：用 location.origin
// - 本机 server：file:// 或非 https 页面探测 localhost:8180
// - 其他（如 Cloudflare Pages）：用 Funnel 公网地址
const FALLBACK_WS = 'wss://snake-online.pc.ci';
const FALLBACK_HTTP = 'https://snake-online.pc.ci';
let API_BASE = FALLBACK_HTTP;  // 默认 Funnel，最稳
let WS_BASE_OVERRIDE = null;   // 探测到本机/同源服务器后覆盖

// 探测：同源是不是游戏服务器？本机有没有 server？都没有就保持 Funnel
// 手动指定后端：config.js 里的 window.SNAKE_BACKEND，或地址栏 ?api=http://host:端口
// 用于「前端放 GitHub Pages / 静态托管，后端在别处」这种拆开部署
function configuredBackend(){
  var q = new URLSearchParams(location.search).get('api');
  var b = q || (window.SNAKE_BACKEND || '');
  return String(b || '').replace(/\/+$/, '');
}
function wsFromBackend(base){
  return base.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
}

async function detectLocalServer(){
  var forced = configuredBackend();
  if (forced){
    API_BASE = forced;
    WS_BASE_OVERRIDE = wsFromBackend(forced);
    // 页面是 https、后端是 http 时浏览器会按混合内容拦掉，先明确提示，别让人以为卡住了
    if (location.protocol === 'https:' && forced.indexOf('http:') === 0){
      console.warn('[snake] 页面是 https，后端是 http，浏览器会拦截请求：' + forced);
      setTimeout(function(){ if (typeof hcNotice === 'function') hcNotice(t('mixedContent')); }, 1200);
    }
    return;
  }
  // 1. 同源探测（http/https 页面）
  if (/^https?:$/.test(location.protocol)) {
    try {
      const r = await fetch(location.origin + '/api/scores', { signal: AbortSignal.timeout(1500) });
      // 必须真的是游戏服务器回的 JSON 才算数：静态托管对未知路径可能回 200 + 首页 HTML
      if (r.ok && (r.headers.get('content-type') || '').includes('json')){
        const d = await r.json();
        if (d && d.ok === true){ API_BASE = location.origin; return; }
      }
    } catch {}
  }
  // 2. 本机 server：只在 http 页面（本地开发调试）才探测
  //    打包成客户端后是 file:// 页面，一律连线上，避免本机库和线上库两套账号打架
  if (location.protocol === 'http:') {
    try {
      const r = await fetch('http://localhost:8180/api/scores', { signal: AbortSignal.timeout(800) });
      if (r.ok){
        API_BASE = 'http://localhost:8180';
        WS_BASE_OVERRIDE = 'ws://localhost:8180';
        console.log('[snake] 检测到本机 server，切换到 localhost（低延迟模式）');
        return;
      }
    } catch {}
  }
  // 3. 默认 Funnel
}
let authToken = localStorage.getItem('snakeToken') || null;

// —— 浮窗里的登录态接力 ——
// 在扩展的小浮窗里，页面是第三方 iframe，浏览器不会带上本站 Cookie，所以 /api/me 一定 401。
// 扩展有 cookies 权限，会把 snakeToken 用 postMessage 递进来，这里接住直接当已登录。
window.addEventListener('message', async function(ev){
  const d = ev.data;
  if (!d || d.type !== 'snakeToken' || !d.token) return;
  const from = String(ev.origin || '');
  // 只认扩展自己，或者同源页面；别让随便哪个网页塞个令牌进来
  if (!/^chrome-extension:\/\//.test(from) && from !== location.origin) return;
  if (authToken === d.token && ws && ws.readyState < 2) return;
  authToken = d.token;
  try { localStorage.setItem('snakeToken', d.token); } catch (_) {}
  try {
    const me = await api('/api/me');
    if (me && me.ok && me.user){
      authUser = me.user;
      if (me.av) avCache.set(me.user, me.av); else avCache.delete(me.user);
      paintAvPreview();
      isGuestUser = !!me.guest;
      enterLobby();
    }
  } catch (_) {}
});
let authUser = localStorage.getItem('snakeUser') || null;

async function api(path, opts={}){
  const h = {'Content-Type':'application/json'};
  if (authToken) h.Authorization = 'Bearer ' + authToken;
  const r = await fetch(API_BASE + path, { headers:h, credentials:'include', ...opts });
  return r.json();
}
// 皮肤商店（shop.js）复用同一套登录态与服务器地址
window.SNAKE = { api, token: () => authToken, user: () => authUser, isGuest: () => isGuestUser };

// —— 登录/注册标签切换 ——
let authTab = 'login';
function setAuthTab(tab){
  authTab = tab === 'register' ? 'register' : (tab === 'code' ? 'code' : 'login');
  document.querySelectorAll('.auth-tabs .tab').forEach(x => x.classList.toggle('active', x.dataset.tab === authTab));
  if ($('authBtn')) $('authBtn').textContent = authTab === 'login' ? t('login') : (authTab === 'code' ? tt('codeLogin', '验证码登录') : t('register'));
  if ($('authErr')) $('authErr').textContent = '';
  if ($('resendActivateBtn')) $('resendActivateBtn').classList.add('hidden');
  applyRegExtra();
  if ($('authPass')) $('authPass').autocomplete = authTab === 'login' ? 'current-password' : 'new-password';
  if (authTab === 'register') refreshMailReady();
}
$('authBtn').addEventListener('click', doAuthAction);
$('authPass').addEventListener('keydown', e => { if (e.key==='Enter') doAuthAction(); });
$('authUser').addEventListener('keydown', e => { if (e.key==='Enter') doAuthAction(); });
if ($('resendActivateBtn')) $('resendActivateBtn').addEventListener('click', async () => {
  const u = String(($('authUser') && $('authUser').value) || '').trim();
  const p = String(($('authPass') && $('authPass').value) || '');
  if (!u || !p) { $('authErr').textContent = t('resendNeedInfo'); return; }
  const btn = $('resendActivateBtn');
  btn.disabled = true;
  try {
    const r = await api('/api/activate/resend', { method:'POST', body: JSON.stringify({ u, p, lang: (typeof getLang === 'function' ? getLang() : 'zh-CN') }) });
    if (r && r.ok) {
      showToast(t('resendSent'));
      $('authErr').textContent = '';
      btn.classList.add('hidden');
    } else {
      $('authErr').textContent = (r && r.key === 'tooFast') ? errMsg(r, t('resendFail')) : errMsg(r, t('resendFail'));
    }
  } catch (e) { $('authErr').textContent = t('networkError'); }
  btn.disabled = false;
});
document.querySelectorAll('.auth-tabs .tab').forEach(b => {
  b.addEventListener('click', () => {
    setAuthTab(b.dataset.tab);
    // 切换标签也换地址，刷新后还停在同一个标签
    try { Router.to(authTab === 'register' ? '/signup' : '/login'); } catch (_) {}
  });
});

// 邮箱发信是否可用：不可用时注册就改成图片验证码
let mailReady = null;
// 邮箱格式：和服务器一致，用户名@域名.后缀，比如 abc@example.com
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
let captchaId = '';
function applyRegExtra(){
  const reg = authTab === 'register';
  const codeMode = authTab === 'code';
  const loginMode = authTab === 'login';
  // 邮箱一直是必填（用于封号追溯）；验证码行只在邮件服务真的可用时才出现
  $('authUser').classList.toggle('hidden', codeMode);
  const pwEl = $('authPass');
  const pwHide = codeMode;
  if (pwEl) { pwEl.classList.toggle('hidden', pwHide); if (pwEl.closest('.pwd-wrap')) pwEl.closest('.pwd-wrap').classList.toggle('hidden', pwHide); }
  $('authEmail').classList.toggle('hidden', loginMode);
  if ($('authEmail')) {
    $('authEmail').placeholder = codeMode ? tt('loginEmailPh', '注册时绑定的邮箱') : tt('regEmailPh', '邮箱（注册必填，用于账号追溯）');
    $('authEmail').autocomplete = codeMode ? 'email' : 'email';
  }
  $('codeLoginBox').classList.toggle('hidden', !codeMode);
  if ($('genPassBtn')){
    $('genPassBtn').classList.toggle('hidden', !reg);
    if ($('genPassBtn').dataset.genDone !== '1') $('genPassBtn').textContent = tt('genPass', '🎲 随机推荐密码');
  }
  $('regExtra').classList.toggle('hidden', !reg);
  $('mailCodeBox').classList.toggle('hidden', !(reg && mailReady === true));
  $('captchaBox').classList.toggle('hidden', !(reg && mailReady === false));
  $('noMailTip').classList.toggle('hidden', !(reg && mailReady === false));
  $('agreeRow').classList.toggle('hidden', !reg);
}
async function refreshMailReady(){
  try {
    const r = await api('/api/mail-status');
    mailReady = !!(r && r.ok && r.configured);
  } catch (e) { mailReady = null; }
  applyRegExtra();
  if (mailReady === false) refreshCaptcha();
}
async function refreshCaptcha(){
  try {
    const r = await api('/api/captcha');
    if (!r || !r.ok) return;
    captchaId = r.id;
    $('captchaImg').src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg);
    $('captchaInput').value = '';
  } catch (e) {}
}
$('captchaRefresh').addEventListener('click', refreshCaptcha);
$('captchaImg').addEventListener('click', refreshCaptcha);

// —— 注册：发送邮箱验证码（60 秒内不能重发）——
let codeLeft = 0, codeTimer = null;
$('sendCodeBtn').addEventListener('click', async () => {
  if (codeLeft > 0) return;
  const email = $('authEmail').value.trim();
  const u = $('authUser').value.trim();
  const btn = $('sendCodeBtn');
  if (!email) { $('authErr').textContent = t('errEmail'); return; }
  if (!EMAIL_RE.test(email)) { $('authErr').textContent = t('errEmailFormat'); return; }
  $('authErr').textContent = '';
  $('codeTip').textContent = '';
  btn.disabled = true; btn.textContent = t('sending');
  try {
    const r = await api('/api/send-code', { method:'POST', body: JSON.stringify({ email, u }) });
    if (!r.ok){
      $('authErr').textContent = errMsg(r, t('sendFailed'));
      btn.disabled = false; btn.textContent = t('sendCode');
      refreshMailReady();   // 发不出去就切到「免验证码注册」
      return;
    }
    $('codeTip').textContent = t('codeSent', { email });
    codeLeft = 60;
    btn.textContent = t('seconds', { n: codeLeft });
    clearInterval(codeTimer);
    codeTimer = setInterval(() => {
      codeLeft--;
      if (codeLeft <= 0){
        clearInterval(codeTimer);
        btn.disabled = false; btn.textContent = t('resend');
      } else btn.textContent = t('seconds', { n: codeLeft });
    }, 1000);
  } catch (e){
    $('authErr').textContent = t('errCodeNet');
    btn.disabled = false; btn.textContent = t('sendCode');
  }
});

// —— 验证码登录：发送邮箱验证码（60 秒冷却）——
let loginCodeLeft = 0, loginCodeTimer = null;
if ($('loginSendBtn')) $('loginSendBtn').addEventListener('click', async () => {
  if (loginCodeLeft > 0) return;
  const email = $('authEmail').value.trim();
  const btn = $('loginSendBtn');
  if (!email) { $('authErr').textContent = t('errEmail'); return; }
  if (!EMAIL_RE.test(email)) { $('authErr').textContent = t('errEmailFormat'); return; }
  $('authErr').textContent = '';
  $('loginCodeTip').textContent = '';
  btn.disabled = true; btn.textContent = t('sending');
  try {
    const r = await api('/api/login-code/send', { method:'POST', body: JSON.stringify({ email }) });
    if (!r.ok){
      $('authErr').textContent = errMsg(r, t('sendFailed'));
      btn.disabled = false; btn.textContent = t('sendCode');
      return;
    }
    $('loginCodeTip').textContent = r.msg || t('codeSent', { email });
    loginCodeLeft = 60;
    btn.textContent = t('seconds', { n: loginCodeLeft });
    clearInterval(loginCodeTimer);
    loginCodeTimer = setInterval(() => {
      loginCodeLeft--;
      if (loginCodeLeft <= 0){
        clearInterval(loginCodeTimer);
        btn.disabled = false; btn.textContent = t('resend');
      } else btn.textContent = t('seconds', { n: loginCodeLeft });
    }, 1000);
  } catch (e){
    $('authErr').textContent = t('errCodeNet');
    btn.disabled = false; btn.textContent = t('sendCode');
  }
});

// —— 人机验证：优先极验 GeeTest v4，没配就退回 hCaptcha ——
// 用哪种由服务端 /api/config 决定：captchaProvider = 'geetest' | 'hcaptcha' | 'none'
// 三个值、两个厂商的服务端密钥都在后台配，前端只认服务端下发的配置，一个都没有就不显示也不拦。
let capProvider = 'none';
let hcEnabled = false;          // 已经渲染出验证码，提交前必须先验过
let capSolvedAt = 0;            // 解出票据的时刻（票据有寿命，太老的不能用）
let capPayload = null;          // 极验：{ lot_number, captcha_output, pass_token, gen_time }
let hcWidget = null, hcSiteKey = '', hcTokenCache = '';
let gtId = '', gtCaptcha = null;
const CAP_TTL = 240000;         // 解出后 4 分钟内提交才算数（极验 token 默认 5 分钟）

// 译文没配时会原样返回键名，这种情况改用一句能看懂的兜底文案
function tt(key, fallback){
  const s = t(key);
  return (s && s !== key) ? s : fallback;
}

// hCaptcha 不跟随页面语言，要把站内语言码转成它认识的写法
function hcLangCode(){
  const l = (window.getLang && window.getLang()) || 'en';
  const map = { 'zh-CN':'zh', 'zh-TW':'zh-tw', 'pt-PT':'pt', 'pt-BR':'pt' };
  return map[l] || String(l).split('-')[0];
}
// 极验 v4 自己也有一套语言码
function gtLangCode(){
  const l = String((window.getLang && window.getLang()) || 'zh-CN').toLowerCase();
  if (l.indexOf('zh-tw') === 0 || l.indexOf('zh-hk') === 0 || l.indexOf('zh-hant') === 0) return 'zht';
  if (l.indexOf('zh') === 0) return 'zho';
  const map = { ja:'jpn', ko:'kor', es:'spa', fr:'fra', ru:'rus', de:'deu', pt:'pt', ar:'ara' };
  return map[l.split('-')[0]] || 'eng';
}

function capBox(){ return $('hcaptchaBox'); }

// 验证码加载/渲染失败时，在原本要放验证码的位置显示一句能看懂的提示；点一下重试
function hcNotice(text, onClick){
  const box = capBox();
  if (!box) return;
  box.innerHTML = '<div style="padding:10px 12px;border:1px dashed #f0a35e;border-radius:8px;color:#f0a35e;font-size:13px;line-height:1.6;cursor:' + (onClick ? 'pointer' : 'default') + '"></div>';
  const d = box.firstChild;
  d.textContent = text;
  if (onClick) d.addEventListener('click', onClick);
}
function capFail(onClick){
  // 在浮窗里（iframe 中）极验经常拉不起来，别让人对着空白发呆，直接给条能走的路
  const inFrame = window.top !== window.self;
  if (inFrame){
    hcNotice(tt('hcInFrame', '浮窗里人机验证加载不出来：点「游客试玩」直接玩，或点右上角 ⧉ 在新标签页登录'), null);
    return;
  }
  hcNotice(tt('hcLoadFail', '人机验证没加载出来，点这里重试'), onClick || function(){ setupHcaptcha(); });
}

function loadScript(src){
  return new Promise(function(resolve, reject){
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}

// 按当前厂商重新渲染；切语言时会重来一遍，因为验证码是独立 iframe，不跟着页面语言变
function capRender(force){
  if (capProvider === 'geetest') return gtRender(force);
  if (capProvider === 'hcaptcha') return hcRender();
}

function hcRender(){
  const box = capBox();
  if (!box || !hcSiteKey || !window.hcaptcha) return;
  const light = document.documentElement.getAttribute('data-theme') === 'light';
  try { if (hcWidget !== null && window.hcaptcha.reset) window.hcaptcha.reset(hcWidget); } catch (_) {}
  capSolvedAt = 0;
  box.innerHTML = '';
  hcWidget = window.hcaptcha.render(box, {
    sitekey: hcSiteKey,
    theme: light ? 'light' : 'dark',
    hl: hcLangCode(),
    // hCaptcha 票据 2 分钟就作废，记下解出的时刻，太老的不发
    'callback': function(token){ hcTokenCache = token || ''; capSolvedAt = Date.now(); },
    'expired-callback': function(){ capSolvedAt = 0; },
    // 域名没加白、网络被挡时会让验证码报错：标为不可用并留坑位，点提示可以重试
    'error-callback': function(){ hcEnabled = false; hcWidget = null; capFail(); }
  });
}

let gtThemeObs = null;
function fixGeetestLightTheme(){
  if (document.documentElement.getAttribute('data-theme') !== 'light') return;
  document.querySelectorAll('.geetest_dark').forEach(el => el.classList.remove('geetest_dark'));
}
function watchGeetestLightTheme(){
  fixGeetestLightTheme();
  if (gtThemeObs) return;
  gtThemeObs = new MutationObserver(fixGeetestLightTheme);
  gtThemeObs.observe(document.documentElement, { childList:true, subtree:true, attributes:true, attributeFilter:['class'] });
}

async function gtRender(force){
  const box = capBox();
  if (!box || !gtId || !window.initGeetest4) return;
  // 已经有一尊画好的验证码就别重建了：重建会把用户刚通过的那次清掉，
  // 界面看起来就是"验证完了又被取消"，然后跟着提示"请先完成验证"。
  if (!force && gtCaptcha && box.querySelector('.geetest_captcha')) { watchGeetestLightTheme(); return; }
  capPayload = null;
  capSolvedAt = 0;
  box.innerHTML = '';
  await new Promise(function(resolve){
    let done = false;
    const finish = function(){ if (!done){ done = true; resolve(); } };
    // 12 秒还没回调（脚本被挡、id 写错）就当成失败，别让人对着空盒子等
    setTimeout(function(){ if (!done){ done = true; resolve(); } }, 12000);
    window.initGeetest4({
      captchaId: gtId,
      // 用 float 而不是 bind：bind 是"隐藏按钮式"，appendTo 不生效，得自己再放个按钮去调 showCaptcha；
      // float 会直接把"点击按钮开始验证"那一条塞进 box，位置跟原来的 hCaptcha 一样。
      product: 'float',
      language: gtLangCode(),
      nativeButton: { width: '100%', height: '44px' },
      hideBar: ['close']
    }, function(captcha){
      gtCaptcha = captcha;
      try { captcha.appendTo(box); } catch (_) {}
      watchGeetestLightTheme();
      captcha.onSuccess(function(){
        try { capPayload = captcha.getValidate(); capSolvedAt = Date.now(); } catch (_) {}
      });
      captcha.onError(function(){ hcEnabled = false; capFail(); });
      finish();
      // captcha_id 写错、域名没加白时，极验会一声不响地什么都不画。
      // 4 秒后盒子里还是空的就当成加载失败，给一句能点的提示，别让人对着空白发呆。
      setTimeout(function(){
        if (!box.isConnected) return;
        if (box.offsetHeight > 20 && box.children.length) return;
        capFail();
      }, 6000);
    });
  });
}

// 极验的验证结果：优先用 onSuccess 存下的，没存就直接问实例要（onSuccess 有时比点击晚一拍）
function gtPayload(){
  if (capPayload) return capPayload;
  try {
    const v = gtCaptcha && gtCaptcha.getValidate ? gtCaptcha.getValidate() : null;
    if (v && v.lot_number && v.captcha_output && v.pass_token && v.gen_time){
      capPayload = v;
      if (!capSolvedAt) capSolvedAt = Date.now();
      return v;
    }
  } catch (_) {}
  return null;
}

// 拿这次提交要带的字段。没解出来 / 解出来太久，都返回 null，让调用方拦下来。
function capFields(){
  if (!hcEnabled) return {};
  if (capProvider === 'geetest'){
    const v = gtPayload();
    if (!v) return null;
    if (capSolvedAt && Date.now() - capSolvedAt > CAP_TTL){ capReset(); return null; }
    return { geetest: v };
  }
  if (capProvider === 'hcaptcha'){
    let v = hcTokenCache;
    if (!v){
      try { v = (hcWidget !== null && window.hcaptcha) ? (window.hcaptcha.getResponse(hcWidget) || '') : ''; } catch (_) { v = ''; }
      if (v) hcTokenCache = v;
    }
    if (!v) return null;
    if (capSolvedAt && Date.now() - capSolvedAt > 110000){ capReset(); return null; }
    return { hcaptcha: v };
  }
  return {};
}

// 票据是一次性的：登录成功或失败后都要重置，留着下次用必然被拒
function capReset(){
  capSolvedAt = 0;
  capPayload = null;
  hcTokenCache = '';
  try { if (hcWidget !== null && window.hcaptcha && window.hcaptcha.reset) window.hcaptcha.reset(hcWidget); } catch (_) {}
  try { if (gtCaptcha && gtCaptcha.reset) gtCaptcha.reset(); } catch (_) {}
}
function hcReset(){ capReset(); }

// 退出登录/注销后回到登录面板时，把验证码重新画一遍。
// 面板被藏起来的那段时间里，极验/hCaptcha 的控件会被清空或失效，
// 结果是回到登录页看到空盒子、登录又被服务端拦——以前只能删 token 刷新才恢复。
let capBound = false;
async function ensureCaptcha(){
  const box = capBox();
  if (!box) return;
  if (capProvider === 'geetest' && window.initGeetest4 && gtId){
    hcEnabled = true;
    await gtRender(true);
    return;
  }
  if (capProvider === 'hcaptcha' && window.hcaptcha && hcSiteKey){
    hcEnabled = true;
    hcRender();
    return;
  }
  await setupHcaptcha();
}

async function setupHcaptcha(){
  try {
    const cfg = await api('/api/config');
    if (!cfg) return;
    if (cfg.captchaProvider === 'geetest' && cfg.geetestId){
      capProvider = 'geetest';
      gtId = cfg.geetestId;
      if (!window.initGeetest4) await loadScript('https://static.geetest.com/v4/gt4.js');
      if (!window.initGeetest4){ capFail(); return; }
      await gtRender();
      hcEnabled = true;
    } else if (cfg.siteKey){
      capProvider = 'hcaptcha';
      hcSiteKey = cfg.siteKey;
      if (!window.hcaptcha) await loadScript('https://js.hcaptcha.com/1/api.js?render=explicit');
      if (!window.hcaptcha){ capFail(); return; }
      hcRender();
      hcEnabled = true;
    } else {
      return;
    }
    if (!capBound){ capBound = true; window.addEventListener('snakelangchange', function(){ capRender(true); }); }
  } catch (_) { capFail(); }
}

// 服务端错误提示：先用返回的 key 取译文；没有译文时，中文原文只在中文界面显示，
// 其它语言一律给本地化的通用提示，避免英文界面里冒出中文。
function errMsg(r, fallback){
  if (r && r.key){
    // 带占位符的译文（比如「N 秒后再试」）要用服务端给的 args 填进去
    const s = t(r.key, r.args || null);
    if (s && s !== r.key) return s;
  }
  const fb = fallback || (typeof t === 'function' ? t('opFailed') : '') || '';
  if (r && r.msg){
    const lg = String((typeof getLang === 'function' ? getLang() : 'zh-CN') || '').toLowerCase();
    if (lg.indexOf('zh') === 0) return r.msg;
    return fb;
  }
  return fb;
}

// 官方账号第二步：弹出验证码输入框。确定返回字符串，取消返回 null。
function askOfficialCode(message, email, opts){
  return new Promise(function(resolve){
    var tx = function(k, fb){ var s = (typeof t === 'function') ? t(k) : k; return (s && s !== k) ? s : fb; };
    opts = opts || {};
    var L = { title: opts.title || tx('officialCodeTitle','Email code'),
              tip: opts.tip || tx('needOfficialCode','A 6-digit code was sent to the official mailbox.'),
              cancel: tx('cancel','Cancel'), ok: tx('ok','Confirm') };
    // 这个弹窗以前用了没定义的 en，官方登录一弹就抛 ReferenceError，
    // 被外层 catch 当成「网络错误」。语言判断统一在这里做。
    var isEn = (typeof getLang === 'function') && getLang() === 'en';
    var mask = document.createElement('div');
    mask.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;';
    var card = document.createElement('div');
    card.style.cssText = 'box-sizing:border-box;width:100%;max-width:380px;background:#fff;border-radius:14px;padding:20px;box-shadow:0 18px 50px rgba(0,0,0,.22);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;';
    var title = document.createElement('div');
    title.style.cssText = 'font-size:15px;font-weight:600;margin-bottom:6px;';
    title.textContent = L.title;
    var tip = document.createElement('div');
    tip.style.cssText = 'font-size:13px;color:#6e6e73;margin-bottom:14px;';
    // 服务器返回的提示是中文写死的，当前语言有译文时优先用译文，别让中文漏进英文界面
    var hasTip = (typeof t === 'function') && t('needOfficialCode') && t('needOfficialCode') !== 'needOfficialCode';
    tip.textContent = hasTip ? L.tip : (message || L.tip);
    if (email){
      var to = document.createElement('div');
      to.style.cssText = 'font-size:12px;color:#86868b;margin:-8px 0 12px;';
      to.textContent = t('sentTo') + email;
      card.appendChild(title); card.appendChild(tip); card.appendChild(to);
    } else {
      card.appendChild(title); card.appendChild(tip);
    }
    var input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = 6;
    input.autocomplete = 'one-time-code';
    input.spellcheck = false;
    input.placeholder = t('code6');
    input.style.cssText = 'box-sizing:border-box;width:100%;height:46px;padding:0 12px;border:1px solid #d2d2d7;border-radius:10px;font-size:22px;letter-spacing:6px;text-align:center;outline:none;';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:16px;';
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = L.cancel;
    cancel.style.cssText = 'height:38px;padding:0 16px;border:1px solid #d2d2d7;background:#fff;color:#1d1d1f;border-radius:10px;font-size:14px;cursor:pointer;';
    var ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = L.ok;
    ok.style.cssText = 'height:38px;padding:0 18px;border:0;background:#0071e3;color:#fff;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;';
    row.appendChild(cancel); row.appendChild(ok);
    card.appendChild(input); card.appendChild(row);
    mask.appendChild(card);
    document.body.appendChild(mask);
    input.focus();
    function done(v){
      document.removeEventListener('keydown', onKey, true);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
      resolve(v);
    }
    function onKey(e){
      if (e.key === 'Enter'){ e.preventDefault(); done(input.value.replace(/[^0-9]/g, '')); }
      else if (e.key === 'Escape'){ e.preventDefault(); done(null); }
    }
    document.addEventListener('keydown', onKey, true);
    cancel.addEventListener('click', function(){ done(null); });
    ok.addEventListener('click', function(){ done(input.value.replace(/[^0-9]/g, '')); });
  });
}

async function doAuthAction(){
  const u = $('authUser').value.trim();
  const p = $('authPass').value;
  const email = $('authEmail') ? $('authEmail').value.trim() : '';
  const code = $('authCode') ? $('authCode').value.trim() : '';
  const lcode = $('loginCode') ? $('loginCode').value.trim() : '';
  const captcha = $('captchaInput').value.trim();
  const cap = capFields();
  $('authErr').textContent = '';
  // 服务端策略是「没票据就拒绝」，所以本地先确认真的验过了，
  // 免得白发一次注定失败的请求（还会把票据白白消耗掉）。
  if (hcEnabled && !cap){
    // 这里绝对不重建验证码：重建会把刚通过的那次抹掉，用户看到的就是"验证被取消"
    const box = capBox();
    const empty = !box || !(box.innerText || '').trim();
    const inFrame = window.top !== window.self;
    $('authErr').textContent = empty
      ? (inFrame
          ? tt('hcInFrame', '浮窗里人机验证加载不出来：点「游客试玩」直接玩，或点右上角 ⧉ 在新标签页登录')
          : tt('hcLoading', '人机验证还在加载，等它出来点一下再登录'))
      : tt('hcNeed', '请先完成上方的人机验证');
    return;
  }
  if (authTab === 'code'){
    if (!email) { $('authErr').textContent = t('errEmailRequired'); return; }
    if (!EMAIL_RE.test(email)) { $('authErr').textContent = t('errEmailFormat'); return; }
    if (!lcode) { $('authErr').textContent = t('errNeedCode'); return; }
  }
  if (authTab === 'register'){
    if (!email) { $('authErr').textContent = t('errEmailRequired'); return; }
    if (!EMAIL_RE.test(email)) { $('authErr').textContent = t('errEmailFormat'); return; }
    if (mailReady === true && !code) { $('authErr').textContent = t('errNeedCode'); return; }
    if (mailReady === false && !captcha){ $('authErr').textContent = t('errNeedCaptcha'); return; }
    if (!$('agreeBox').checked){ $('authErr').textContent = t('errAgree'); return; }
  }
  try {
    const r = await api(authTab === 'login' ? '/api/login' : (authTab === 'code' ? '/api/login-code' : '/api/register'), {
      method:'POST', body: JSON.stringify(authTab === 'login' ? {u, p, ...cap} : (authTab === 'code' ? {email, code: lcode, ...cap} : {u, p, email, code, cid: captchaId, captcha, ...cap, agree: true, lang: (typeof getLang === 'function' ? getLang() : 'zh-CN')}))
    });
    // 官方账号：密码对了，服务端已往官方邮箱发验证码，这里弹窗让人填
    if (r && r.needOfficialCode){
      const c = await askOfficialCode('', r.email || '');
      if (c === null){ $('authErr').textContent = ''; return; }
      if (!c){ $('authErr').textContent = t('errNeedCode'); return; }
      const ru = await api('/api/official/code', { method:'POST', body: JSON.stringify({ ticket: r.ticket, code: c }) });
      if (ru && ru.needTotp){
        const tc = await askOfficialCode('', '', { title: tt('totpTitle','两步验证'), tip: tt('needTotp','请输入验证器 App 中的 6 位验证码') });
        if (tc === null){ $('authErr').textContent = ''; return; }
        if (!tc){ $('authErr').textContent = t('errNeedCode'); return; }
        const rt = await api('/api/totp/verify', { method:'POST', body: JSON.stringify({ ticket: ru.ticket, code: tc }) });
        if (!rt.ok){ $('authErr').textContent = errMsg(rt, tt('totpWrong','验证码不对')); return; }
        authToken = rt.token; authUser = rt.user;
        localStorage.setItem('snakeToken', authToken);
        localStorage.setItem('snakeUser', authUser);
        enterLobby();
        return;
      }
      if (!ru.ok){ $('authErr').textContent = errMsg(ru, t('officialCodeWrong')); return; }
      authToken = ru.token; authUser = ru.user;
      localStorage.setItem('snakeToken', authToken);
      localStorage.setItem('snakeUser', authUser);
      enterLobby();
      return;
    }
    // TOTP 两步验证：密码/邮箱验证码通过后再填验证器 App 的 6 位动态码
    if (r && r.needTotp){
      const tc = await askOfficialCode('', '', { title: tt('totpTitle','两步验证'), tip: tt('needTotp','请输入验证器 App 中的 6 位验证码') });
      if (tc === null){ $('authErr').textContent = ''; return; }
      if (!tc){ $('authErr').textContent = t('errNeedCode'); return; }
      const rt = await api('/api/totp/verify', { method:'POST', body: JSON.stringify({ ticket: r.ticket, code: tc }) });
      if (!rt.ok){ $('authErr').textContent = errMsg(rt, tt('totpWrong','验证码不对')); return; }
      authToken = rt.token; authUser = rt.user;
      localStorage.setItem('snakeToken', authToken);
      localStorage.setItem('snakeUser', authUser);
      enterLobby();
      return;
    }
    if (!r.ok){
      $('authErr').textContent = errMsg(r, t('opFailed'));
      if (r.key === 'needActivate' && $('resendActivateBtn')) $('resendActivateBtn').classList.remove('hidden');
      hcReset();
      if (r.key === 'errHcaptcha') ensureCaptcha();   // 票据被拒：立刻补画一张，别让人对着空盒子反复试
      if (authTab === 'register' && mailReady === false) refreshCaptcha();
      return;
    }
    if (authTab === 'login' || authTab === 'code') {
      authToken = r.token; authUser = r.user;
      localStorage.setItem('snakeToken', authToken);
      localStorage.setItem('snakeUser', authUser);
      enterLobby();
    } else if (r.token) {
      // 注册接口直接带 token，省掉一次登录（hCaptcha 票据一次性）
      authToken = r.token; authUser = r.user;
      localStorage.setItem('snakeToken', authToken);
      localStorage.setItem('snakeUser', authUser);
      enterLobby();
    } else if (r.needActivate) {
      setAuthTab('login');
      if ($('authUser') && r.user) $('authUser').value = r.user;
      $('authErr').textContent = r.activationSent ? t('needActivateReg') : t('activateSendFail');
      if (r.activationSent) showToast(t('activationSent'));
      if ($('resendActivateBtn')) $('resendActivateBtn').classList.remove('hidden');
    } else {
      // 服务端没回 token：这张票据已经被注册用掉了，不能再自动登录一次
      $('authErr').textContent = t('regNeedLogin');
    }
  } catch (e) { $('authErr').textContent = t('networkError'); }
}

// —— 游客试玩：不注册、不保存，直接进大厅 ——
let isGuestUser = false;
$('guestBtn').addEventListener('click', async () => {
  $('authErr').textContent = '';
  try {
    const r = await api('/api/guest', { method:'POST', body: JSON.stringify({ lang: (typeof getLang === 'function') ? getLang() : 'zh-CN' }) });
    if (!r.ok){ $('authErr').textContent = errMsg(r, t('opFailed')); return; }
    isGuestUser = true;
    authToken = r.token; authUser = r.user;
    localStorage.setItem('snakeToken', authToken);
    localStorage.setItem('snakeUser', authUser);
    enterLobby();
  } catch (e) { $('authErr').textContent = t('networkError'); }
});

// 游客界面：隐藏开房区、禁用大厅发言、显示限制说明
function applyGuestUI(){
  document.body.classList.toggle('is-guest', isGuestUser);
  const box = $('createRoomBox'); if (box) box.classList.toggle('hidden', isGuestUser);
  const tip = $('guestTip'); if (tip) tip.classList.toggle('hidden', !isGuestUser);
  const inp = $('lobbyChatInput'), btn = $('lobbyChatSend');
  if (inp) inp.disabled = isGuestUser;
  if (btn) btn.disabled = isGuestUser;
}

// ================= 通行密钥（Passkey / WebAuthn） =================
function b64u(buf){ let bin=''; const u=new Uint8Array(buf); for(let i=0;i<u.length;i++) bin+=String.fromCharCode(u[i]); return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function unb64u(str){ let s=String(str).replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; const bin=atob(s); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
function pkSupported(){ return !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials); }

function pkTip(t2){ document.querySelectorAll('.pk-tip').forEach(p => { p.textContent = t2; }); }

async function passkeyRegister(){
  const say = pkTip;
  if (!pkSupported()) return say(t('pkNotSecure'));
  if (!authUser) return say(t('pkLoginFirst'));
  say(t('pkStarting'));
  try {
    const begin = await api('/api/passkey/register/begin', { method:'POST', body:'{}' });
    if (!begin.ok) return say(errMsg(begin, t('pkStartFail')));
    const pk = begin.publicKey;
    pk.challenge = unb64u(pk.challenge);
    pk.user.id = unb64u(pk.user.id);
    pk.excludeCredentials = (pk.excludeCredentials||[]).map(c => ({ ...c, id: unb64u(c.id) }));
    const cred = await navigator.credentials.create({ publicKey: pk });
    const att = cred.response;
    const fin = await api('/api/passkey/register/finish', {
      method:'POST',
      body: JSON.stringify({
        flowId: begin.flowId,
        clientDataJSON: b64u(att.clientDataJSON),
        attestationObject: b64u(att.attestationObject),
        transports: att.getTransports ? att.getTransports() : [],
        name: t('pkDefault') + ' · ' + new Date().toLocaleDateString(window.uiLocale ? window.uiLocale() : undefined)
      })
    });
    say(fin.ok ? t('pkAdded') : (t('pkFail') + errMsg(fin, '')));
  } catch (e) {
    console.warn('[passkey register]', e);
    const nm = (e && e.name) || '';
    if (nm === 'NotAllowedError') say(t('pkNotAllowed'));
    else if (nm === 'InvalidStateError') say(t('pkAlready'));
    else if (nm === 'SecurityError') say(t('pkDomainFail') + (e.message || ''));
    else if (nm === 'NotSupportedError') say(t('pkNotSupported'));
    else say(t('pkFail') + nm + (e.message ? ' · ' + String(e.message).slice(0, 60) : ''));
  }
}

async function passkeyLogin(){
  const u = $('authUser').value.trim();
  $('authErr').textContent = '';
  if (!u) { $('authErr').textContent = t('pkNoUser'); return; }
  if (!pkSupported()) { $('authErr').textContent = t('pkNotSecure'); return; }
  try {
    const begin = await api('/api/passkey/login/begin', { method:'POST', body: JSON.stringify({ u }) });
    if (!begin.ok) { $('authErr').textContent = errMsg(begin, t('pkStartFail')); return; }
    const pk = begin.publicKey;
    pk.challenge = unb64u(pk.challenge);
    pk.allowCredentials = (pk.allowCredentials||[]).map(c => ({ ...c, id: unb64u(c.id) }));
    const cred = await navigator.credentials.get({ publicKey: pk });
    const r = cred.response;
    const fin = await api('/api/passkey/login/finish', {
      method:'POST',
      body: JSON.stringify({
        u, flowId: begin.flowId, rawId: b64u(cred.rawId),
        clientDataJSON: b64u(r.clientDataJSON),
        authenticatorData: b64u(r.authenticatorData),
        signature: b64u(r.signature),
        userHandle: r.userHandle ? b64u(r.userHandle) : null
      })
    });
    if (!fin.ok) {
      // 服务端把真正的原因写在 msg 里（域名不对/签名不过/计数器异常…），别用泛泛的"登录失败"盖掉
      const detail = (fin.key === 'passkeyLoginFail' && fin.msg) ? fin.msg : errMsg(fin, t('pkLoginFail'));
      $('authErr').textContent = detail;
      return;
    }
    authToken = fin.token; authUser = fin.user;
    localStorage.setItem('snakeToken', authToken);
    localStorage.setItem('snakeUser', authUser);
    enterLobby();
  } catch (e) {
    console.warn('[passkey login]', e);
    const nm = (e && e.name) || '';
    if (nm === 'NotAllowedError') $('authErr').textContent = t('pkNotAllowed');
    else if (nm === 'SecurityError') $('authErr').textContent = t('pkDomainFail') + (e.message || '');
    else $('authErr').textContent = t('pkFail') + nm + (e.message ? ' · ' + String(e.message).slice(0, 60) : '');
  }
}

async function loadPasskeyList(){
  const box = document.getElementById('passkeyList');
  if (!box) return;
  if (!authUser){ box.innerHTML = '<p class="set-tip">' + escHtml(t('pkNeedLogin')) + '</p>'; return; }
  try {
    const r = await api('/api/passkey/list');
    if (!r.ok){ box.innerHTML = '<p class="set-tip">' + escHtml(errMsg(r, t('pkReadFail'))) + '</p>'; return; }
    if (!r.items.length){ box.innerHTML = '<p class="set-tip">' + escHtml(t('pkNone')) + '</p>'; return; }
    box.innerHTML = r.items.map(it => {
      const d = it.created ? new Date(it.created).toLocaleDateString(window.uiLocale ? window.uiLocale() : undefined) : '';
      return '<div class="pk-row"><span>' + escHtml(it.name || t('pkDefault')) + '<em>' + d + '</em></span>' +
        '<button type="button" class="pk-del" data-id="' + it.id + '">' + escHtml(t('pkDelete')) + '</button></div>';
    }).join('');
    box.querySelectorAll('.pk-del').forEach(b => b.addEventListener('click', async () => {
      const rr = await api('/api/passkey/remove', { method:'POST', body: JSON.stringify({ id: b.dataset.id }) });
      pkTip(rr.ok ? t('pkDeleted') : errMsg(rr, t('pkReadFail')));
      loadPasskeyList();
    }));
  } catch { box.innerHTML = '<p class="set-tip">' + escHtml(t('pkReadFail')) + '</p>'; }
}

(function(){
  const addBtn = document.getElementById('passkeyAddBtn');
  const addBtn2 = document.getElementById('passkeyAddBtn2');
  const loginBtn = document.getElementById('passkeyLoginBtn');
  if (addBtn) addBtn.addEventListener('click', passkeyRegister);
  if (addBtn2) addBtn2.addEventListener('click', passkeyRegister);
  if (loginBtn) loginBtn.addEventListener('click', passkeyLogin);
  if (!pkSupported()){
    [addBtn, addBtn2, loginBtn].forEach(b => { if (b) b.style.display = 'none'; });
  }
})();
// =================================================================

// ================= TOTP 两步验证 =================
function totpSetTip(msg, isErr){
  const tip = $('totpTip');
  if (!tip) return;
  tip.textContent = msg || '';
  tip.classList.toggle('err', !!isErr);
}
function paintTotpQr(text){
  const cv = $('totpQr');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  try {
    if (typeof qrcode !== 'function') throw new Error('qr lib missing');
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const pad = 10;
    const cell = Math.max(2, Math.floor((cv.width - pad * 2) / n));
    const off = Math.floor((cv.width - cell * n) / 2);
    ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++){
      for (let c = 0; c < n; c++){
        if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
      }
    }
  } catch (e) {
    totpSetTip(tt('totpQrFail','二维码生成失败，请手动输入下方密钥'), true);
  }
}
async function loadTotpStatus(){
  const status = $('totpStatus');
  if (!status) return;
  const setupBox = $('totpSetupBox'), disBox = $('totpDisableBox');
  const setupBtn = $('totpSetupBtn'), group = $('totpGroup');
  totpSetTip('');
  if (!authUser || isGuestUser){
    if (group) group.classList.add('hidden');
    return;
  }
  if (group) group.classList.remove('hidden');
  try {
    const me = await api('/api/me');
    if (!me || !me.ok) return;
    if (me.totpEnabled){
      status.textContent = tt('totpOn','已开启');
      setupBox.classList.add('hidden');
      disBox.classList.remove('hidden');
      setupBtn.classList.add('hidden');
    } else {
      status.textContent = tt('totpOff','未开启');
      disBox.classList.add('hidden');
      setupBox.classList.add('hidden');
      setupBtn.classList.remove('hidden');
    }
  } catch (e) {}
}
(function(){
  const setupBtn = $('totpSetupBtn');
  const enableBtn = $('totpEnableBtn');
  const disableBtn = $('totpDisableBtn');
  if (setupBtn) setupBtn.addEventListener('click', async () => {
    totpSetTip('');
    setupBtn.disabled = true;
    try {
      const r = await api('/api/totp/setup', { method:'POST', body: '{}' });
      if (!r.ok){ totpSetTip(errMsg(r, tt('totpSetupFail','生成密钥失败')), true); return; }
      $('totpSecret').textContent = r.secret || '';
      paintTotpQr(r.uri || '');
      $('totpSetupBox').classList.remove('hidden');
      $('totpCodeInput').value = '';
      $('totpCodeInput').focus();
    } catch (e) { totpSetTip(t('networkError'), true); }
    finally { setupBtn.disabled = false; }
  });
  if (enableBtn) enableBtn.addEventListener('click', async () => {
    const code = $('totpCodeInput').value.replace(/[^0-9]/g, '');
    if (code.length !== 6){ totpSetTip(tt('totpNeedCode','请输入 6 位验证码'), true); return; }
    enableBtn.disabled = true;
    try {
      const r = await api('/api/totp/enable', { method:'POST', body: JSON.stringify({ code }) });
      if (!r.ok){ totpSetTip(errMsg(r, tt('totpWrong','验证码不对')), true); return; }
      await loadTotpStatus();
      totpSetTip(tt('totpEnabledOk','两步验证已开启'), false);
    } catch (e) { totpSetTip(t('networkError'), true); }
    finally { enableBtn.disabled = false; }
  });
  if (disableBtn) disableBtn.addEventListener('click', async () => {
    const code = $('totpDisableCode').value.replace(/[^0-9]/g, '');
    if (code.length !== 6){ totpSetTip(tt('totpNeedCode','请输入 6 位验证码'), true); return; }
    disableBtn.disabled = true;
    try {
      const r = await api('/api/totp/disable', { method:'POST', body: JSON.stringify({ code }) });
      if (!r.ok){ totpSetTip(errMsg(r, tt('totpWrong','验证码不对')), true); return; }
      $('totpDisableCode').value = '';
      await loadTotpStatus();
      totpSetTip(tt('totpDisabledOk','两步验证已关闭'), false);
    } catch (e) { totpSetTip(t('networkError'), true); }
    finally { disableBtn.disabled = false; }
  });
  // 切换界面语言时，TOTP 状态和提示是 JS 动态写入的，需要跟着刷新
  window.addEventListener('snakelangchange', () => {
    totpSetTip('');
    loadTotpStatus().catch(() => {});
  });
})();
// =================================================================

// ================= 道具背包 =================
const BAG_META = {
  revive:  { icon:'💖', name:'复活卡' },
  speed:   { icon:'⚡', name:'加速卡' },
  through: { icon:'🌀', name:'穿墙卡' }
};
let bagData = null;

function bagTip(t2){
  document.querySelectorAll('.bag-tip').forEach(p => { p.textContent = t2; });
}

async function loadBag(attempt){
  const boxes = document.querySelectorAll('[data-bag]');
  if (!boxes.length) return;
  if (!authUser){
    boxes.forEach(b => { b.innerHTML = '<p class="muted" style="font-size:12px">' + escHtml(t('bagLoginTip')) + '</p>'; });
    return;
  }
  const n = typeof attempt === 'number' ? attempt : 0;
  const retryLater = () => setTimeout(() => loadBag(n + 1), 600 + n * 500);
  try {
    const r = await api('/api/inventory');
    if (!r.ok){
      if (bagData) return;              // 已有数据就别拿错误覆盖界面
      if (n < 6){ retryLater(); return; }  // 登录态刚建立/网络抖动，多试几次，别一直停在「登录后显示」
      bagTip(errMsg(r, t('bagReadFail')));
      return;
    }
    bagData = r;
    renderBag();
  } catch {
    if (bagData) return;
    if (n < 6){ retryLater(); return; }
    bagTip(t('bagReadFail'));
  }
}

function renderBag(){
  if (!bagData) return;
  const items = bagData.items || {};
  const html = Object.keys(BAG_META).map(sku => {
    const m = BAG_META[sku], n = items[sku] || 0;
    return '<button class="bag-item' + (n ? '' : ' empty') + '" data-sku="' + sku + '"' + (n ? '' : ' disabled') + '>' +
      '<span class="bag-ic">' + m.icon + '</span>' +
      '<span class="bag-nm">' + escHtml(t('item_' + sku) || m.name) + '</span>' +
      '<span class="bag-num">' + n + '</span></button>';
  }).join('');
  document.querySelectorAll('[data-bag]').forEach(box => {
    box.innerHTML = html;
    box.querySelectorAll('.bag-item').forEach(b => b.addEventListener('click', () => useBagItem(b.dataset.sku)));
  });
  if ((bagData.total || 0) === 0) bagTip(t('bagEmpty'));
  else bagTip(t('bagUseTip'));
}

function useBagItem(sku){
  if (!authUser) return bagTip(t('bagNeedLogin'));
  if (!ws || ws.readyState !== 1) return bagTip(t('bagNeedRoom'));
  sendWS({ t:'use_item', sku });
  bagTip(t('bagSent', { name: t('item_' + sku) || ((BAG_META[sku] || {}).name || sku) }));
  setTimeout(loadBag, 500);
}

async function redeemCodeUI(inp, btn){
  const code = (inp && inp.value || '').trim().toUpperCase();
  if (!code) return bagTip(t('bagNeedCode'));
  if (btn) btn.disabled = true;
  try {
    const r = await api('/api/redeem', { method:'POST', body: JSON.stringify({ code }) });
    if (r.ok){
      if (inp) inp.value = '';
      await loadBag();
      bagTip(t('bagOk'));
    } else bagTip(r.msg || !r.ok ? ('❌ ' + errMsg(r, t('bagFail'))) : t('bagFail'));
  } catch { bagTip(t('bagNet')); }
  if (btn) btn.disabled = false;
}

(function(){
  document.querySelectorAll('.bag-btn').forEach(btn => {
    const inp = btn.parentElement.querySelector('.bag-code');
    btn.addEventListener('click', () => redeemCodeUI(inp, btn));
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') redeemCodeUI(inp, btn); });
  });
  loadBag();
})();
// =============================================

$('logoutBtn').addEventListener('click', async () => {
  // 先让服务端清 HttpOnly Cookie 并吊销 token，否则刷新后又被 Cookie 认回来
  try {
    await fetch('/api/logout', { method:'POST', credentials:'include' });
  } catch (e) {}
  localStorage.removeItem('snakeToken');
  localStorage.removeItem('snakeUser');
  authToken = null; authUser = null;
  isGuestUser = false; applyGuestUI();
  ws && ws.close(); ws = null;
  showPanel('auth');
  if (window.Router) Router.logout();
  setTimeout(ensureCaptcha, 50);
});

// 注销账号：密码确认后永久删除
$('deleteAcctBtn').addEventListener('click', async () => {
  if (!confirm(t('confirmDelete'))) return;
  const p = prompt(t('promptPwd'));
  if (p === null) return;
  try {
    const r = await api('/api/delete-account', { method:'POST', body: JSON.stringify({ p }) });
    if (r.ok){
      alert(t('deleted'));
      localStorage.removeItem('snakeToken'); localStorage.removeItem('snakeUser');
      authToken = null; authUser = null;
      ws && ws.close(); ws = null;
      showPanel('auth');
      if (window.Router) Router.logout();
      setTimeout(ensureCaptcha, 50);
    } else {
      alert(errMsg(r, t('deleteFailed')));
    }
  } catch (e) { alert(t('deleteNet')); }
});

// —— 第三方快捷登录：Microsoft / Google / GitHub ——
// 哪些可用由服务端 /api/config 决定，没配 key 的按钮直接不显示
let oauthBase = '';
async function setupOauth(){
  try {
    const cfg = await api('/api/config');
    oauthBase = cfg.oauthBase || '';
    const row = $('oauthRow');
    if (!row) return;
    let any = false;
    row.querySelectorAll('[data-p]').forEach(btn => {
      const on = !!(cfg.oauth && cfg.oauth[btn.dataset.p]);
      btn.classList.toggle('hidden', !on);
      if (!on) return;
      any = true;
      btn.onclick = () => {
        // 保留 ?cli= 等参数，否则从 CLI 网页登录点 GitHub 回来后不知道要授权哪次登录
        const q = new URLSearchParams(location.search);
        q.delete('oauthCode');
        q.delete('oauth');
        const extra = q.toString();
        const ret = location.origin + location.pathname + (extra ? '?' + extra : '');
        location.href = oauthBase + '/api/oauth/' + btn.dataset.p + '/start?return=' + encodeURIComponent(ret);
      };
    });
    if (any) row.classList.remove('hidden');
  } catch (_) {}
}
// 第三方登录回来会带 ?oauthCode=xxx，用它换真正的登录态
async function handleOauthReturn(){
  const q = new URLSearchParams(location.search);
  const code = q.get('oauthCode');
  const err = q.get('oauth');
  if (!code && !err) return false;
  const restQ = new URLSearchParams(location.search);
  restQ.delete('oauthCode');
  restQ.delete('oauth');
  const rest = restQ.toString();
  history.replaceState(null, '', location.pathname + (rest ? '?' + rest : ''));
  if (code){
    try {
      const r = await api('/api/oauth/exchange', { method:'POST', body: JSON.stringify({ code }) });
      if (r && r.needTotp){
        const tc = await askOfficialCode('', '', { title: tt('totpTitle','两步验证'), tip: tt('needTotp','请输入验证器 App 中的 6 位验证码') });
        if (!tc){ showPanel('auth'); return false; }
        const rt = await api('/api/totp/verify', { method:'POST', body: JSON.stringify({ ticket: r.ticket, code: tc }) });
        if (rt && rt.ok && rt.token){
          authToken = rt.token; authUser = rt.user; isGuestUser = false;
          localStorage.setItem('snakeToken', authToken);
          localStorage.setItem('snakeUser', authUser);
          enterLobby();
          return true;
        }
        showPanel('auth');
        const e2 = $('authErr'); if (e2) e2.textContent = errMsg(rt, tt('totpWrong','验证码不对'));
        return false;
      }
      if (r && r.ok && r.token){
        authToken = r.token; authUser = r.user; isGuestUser = false;
        localStorage.setItem('snakeToken', authToken);
        localStorage.setItem('snakeUser', authUser);
        enterLobby();
        return true;
      }
      if (r && r.key === 'needActivate'){
        showPanel('auth');
        const e3 = $('authErr'); if (e3) e3.textContent = t('needActivate');
        return false;
      }
    } catch (_) {}
    showPanel('auth');
    const e = $('authErr'); if (e) e.textContent = t('oauthFail');
  } else {
    showPanel('auth');
    const e = $('authErr');
    if (e) e.textContent = (err === 'banned') ? t('bannedMsg') : (err === 'needActivate' ? t('needActivateReg') : t('oauthFail'));
  }
  return false;
}



// —— 启动时自动恢复登录态 ——
(async function init(){
  await detectLocalServer();  // file:// 时先探测本机 server
  if (await handleOauthReturn()) return;
  refreshMailReady();
  if (authToken) {
    const r = await api('/api/me');
    if (r.ok && r.user === authUser){ isGuestUser = !!r.guest; enterLobby(); }
    else {
      localStorage.removeItem('snakeToken'); localStorage.removeItem('snakeUser');
      authToken = null; authUser = null;
    }
  }
  // 浏览器里登录态存在 httpOnly Cookie 里，页面读不到，只能问一次服务器
  if (!authToken) {
    const c = await api('/api/me');
    if (c.ok && c.user){
      // 只有 Cookie 没有 token：先换一个 token，WebSocket 和商店都要用它
      const t = await api('/api/token', { method:'POST', body:'{}' });
      if (t && t.ok && t.token){
        authToken = t.token; authUser = t.user || c.user;
        localStorage.setItem('snakeToken', authToken);
        localStorage.setItem('snakeUser', authUser);
      } else {
        console.warn('Cookie 换 token 失败：' + ((t && t.msg) || '未知原因'));
      }
      isGuestUser = !!c.guest;
      enterLobby();
      return;
    }
  }
  if (!authToken) {
    // 先显示登录面板再渲染 hCaptcha，避免在隐藏容器里渲染尺寸异常
    showPanel('auth');
    setupHcaptcha();
    setupOauth();
    if (window.Router) Router.ready(false);
  }
})();

// —— Cookie 提示条：只问一次，选择记在本地 ——
(function(){
  function setupCookieBar(){
    const bar = document.getElementById('cookieBar');
    if (!bar) return;
    if (localStorage.getItem('snakeCookieNotice') === '1'){ bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const setT = (sel, key) => {
      const el = sel.charAt(0) === '#' ? document.getElementById(sel.slice(1)) : document.querySelector(sel);
      if (el && typeof t === 'function') el.textContent = t(key);
    };
    setT('#cookieBar .cookie-text', 'cookie_notice');
    setT('#cookieBar .cookie-more', 'cookie_more');
    setT('#cookieAccept', 'cookie_accept');
    const btn = document.getElementById('cookieAccept');
    if (btn) btn.addEventListener('click', () => {
      localStorage.setItem('snakeCookieNotice', '1');
      bar.classList.add('hidden');
    });
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', setupCookieBar);
  else setupCookieBar();
})();

// ============================================================
//  WebSocket
// ============================================================
function defaultWsUrl(){
  if (WS_BASE_OVERRIDE) return WS_BASE_OVERRIDE;
  if (API_BASE === location.origin) {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return proto + '://' + location.host;
  }
  return FALLBACK_WS;  // Pages / file:// 走 Funnel
}
let ws = null;
let myRoom = null; // 当前加入的房间

function connectWs(){
  if (ws && ws.readyState < 2) return;
  ws = new WebSocket(defaultWsUrl());
  ws.onopen = () => { ws.send(JSON.stringify({t:'auth', token:authToken})); };
  ws.onclose = () => {
    // 断线 → 如果还在大厅/游戏面板，弹提示并重连
    if (currentPanel === 'lobby' || currentPanel === 'game'){
      showToast(t('reconnecting'));
      setTimeout(connectWs, 1500);
    }
  };
  ws.onmessage = ev => handleWs(JSON.parse(ev.data));
}

function handleWs(msg){
  switch (msg.t){
    case 'auth_ok': onAuthOk(msg.user); break;
    case 'auth_fail': onAuthFail(msg.msg); break;
    case 'maintenance': onMaintNotice(); break;
    case 'need_auth': // WS 要求重认证
      localStorage.removeItem('snakeToken'); localStorage.removeItem('snakeUser');
      authToken = null; authUser = null; showPanel('auth'); break;
    case 'rooms': renderRooms(msg.items); break;
    case 'room_created': onRoomCreated(msg); break;
    case 'joined_room': onJoinedRoom(msg); break;
    case 'room_full': showToast(t('roomFull')); break;
    case 'left_room': showPanel('lobby'); break;
    case 'chat': onChat(msg); break;
    case 'sys': showToast(msg.key ? t(msg.key, msg.args) : msg.msg); break;
    case 'mic': onMicState(msg); break;
    case 'rtc': onRtc(msg); break;
    // —— 好友实时事件 ——
    case 'friend_request': showToast(t('friendWants', { name: msg.from })); refreshFriends(); refreshPlayers(); break;
    case 'friend_accept': showToast(t('nowFriends', { name: msg.by })); refreshFriends(); refreshPlayers(); break;
    case 'friend_msg':
      if (dmWith === msg.from && !$('dmBox').classList.contains('hidden')) appendDm(msg);
      else showToast(t('friendMsg', { name: msg.from, text: msg.text }));
      break;
    case 'friend_recall': markDmRecall(msg.mid); break;
    case 'presence': onPresence(msg.user, msg.online); break;
    // —— 游戏协议（加入房间后才处理）——
    case 'state': onState(msg); break;
    case 'pong': onPong(msg); break;
    case 'need_room': break;  // server 提示，忽略
    default:
      // 群组事件交给 groups.js 处理
      if (window.Groups && String(msg.t||'').indexOf('group_') === 0) Groups.onEvent(msg);
      else console.log('未知消息类型', msg.t);
  }
}

function renderLobbyUserName(){
  if (!authUser) return;
  const el = $('lobbyUserName');
  if (!el) return;
  el.removeAttribute('data-i18n');
  el.textContent = isGuestUser ? authUser + ' · ' + t('guestTag') : authUser;
}
window.addEventListener('snakelangchange', renderLobbyUserName);

function onAuthOk(user){
  authUser = user;
  renderLobbyUserName();
  applyGuestUI();
  $('lobbyChat').innerHTML = '';   // 每次进入大厅先清空，避免补发历史时重复
  refreshMe(); refreshScores();
  refreshFriends(); refreshPlayers();
  startSocialPoll();
  showPanel('lobby');
  loadBag();   // WS 鉴权通过后再刷一次背包，避免登录瞬间那次请求失败后一直显示「登录后显示」
  refreshRooms();
  if (window.Router) Router.ready(true);
  // 深链：#settings 直接打开设置面板
  const wantSettings = location.hash === '#settings';
  // 新手教程：首次进入（含刚注册）自动打开一次；老账号没看过的也弹一次
  if (!isGuestUser && !wantSettings) setTimeout(maybeTutorial, 500);
  if (wantSettings) setTimeout(() => { try { openSettings(); } catch(_){} }, 300);
}

// —— 新手教程 ——
let tutStep = 0;
function tutSteps(){
  return [
    { icon:'🎮', title: t('tutS1T'), text: t('tutS1X'), target:'#roomList' },
    { icon:'🍎', title: t('tutS2T'), text: t('tutS2X'), target:'#shopBtn' },
    { icon:'🎒', title: t('tutS3T'), text: t('tutS3X'), target:'.bag-block' },
    { icon:'👥', title: t('tutS4T'), text: t('tutS4X'), target:'#playerList' }
  ];
}
// 虚线框高亮指引：把目标元素框出来，其余区域压暗
function tutUpdateSpot(sel){
  const spot = $('tutSpot');
  if (!spot) return;
  const el = sel ? document.querySelector(sel) : null;
  if (!el || !el.getClientRects().length){ spot.classList.add('hidden'); return; }
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2){ spot.classList.add('hidden'); return; }
  const pad = 6;
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
  let w = Math.min(vw - x - 4, r.width + pad * 2);
  let h = Math.min(vh - y - 4, r.height + pad * 2);
  spot.style.left = x + 'px';
  spot.style.top = y + 'px';
  spot.style.width = w + 'px';
  spot.style.height = h + 'px';
  spot.classList.remove('hidden');
}
function tutSeenKey(){ return 'snakeTutSeen:' + (authUser || 'guest'); }
function renderTutorial(){
  const steps = tutSteps();
  if (tutStep < 0) tutStep = 0;
  if (tutStep > steps.length - 1) tutStep = steps.length - 1;
  const st = steps[tutStep];
  $('tutBody').innerHTML = '<div class="tut-emoji">' + st.icon + '</div>' +
    '<h3 class="tut-step-title">' + escHtml(st.title) + '</h3>' +
    '<p class="tut-step-text">' + escHtml(st.text).replace(/\n/g, '<br>') + '</p>';
  $('tutDots').innerHTML = steps.map((_, i) => '<i class="' + (i === tutStep ? 'on' : '') + '"></i>').join('');
  $('tutPrev').style.visibility = tutStep === 0 ? 'hidden' : 'visible';
  $('tutNext').textContent = tutStep === steps.length - 1 ? t('tutStart') : t('tutNext');
  const target = st.target;
  setTimeout(() => {
    try { const el = target && document.querySelector(target); if (el && el.scrollIntoView) el.scrollIntoView({ block:'center', behavior:'smooth' }); } catch (_) {}
    requestAnimationFrame(() => tutUpdateSpot(target));
  }, 60);
}
function openTutorial(){
  if (!$('tutModal')) return;
  tutStep = 0;
  $('tutModal').classList.remove('hidden');
  renderTutorial();
}
function closeTutorial(){
  try { localStorage.setItem(tutSeenKey(), '1'); } catch (_) {}
  $('tutModal').classList.add('hidden');
  if ($('tutSpot')) $('tutSpot').classList.add('hidden');
}
function maybeTutorial(){
  let seen = false;
  try { seen = localStorage.getItem(tutSeenKey()) === '1'; } catch (_) {}
  if (!seen) openTutorial();
}
window.addEventListener('resize', () => { const m = $('tutModal'); if (m && !m.classList.contains('hidden')) tutUpdateSpot(tutSteps()[tutStep].target); });
window.addEventListener('scroll', () => { const m = $('tutModal'); if (m && !m.classList.contains('hidden')) tutUpdateSpot(tutSteps()[tutStep].target); }, true);
if ($('tutBtn')) $('tutBtn').addEventListener('click', openTutorial);
if ($('tutSkip')) $('tutSkip').addEventListener('click', closeTutorial);
if ($('tutPrev')) $('tutPrev').addEventListener('click', () => { tutStep--; renderTutorial(); });
if ($('tutNext')) $('tutNext').addEventListener('click', () => {
  const steps = tutSteps();
  if (tutStep >= steps.length - 1) closeTutorial();
  else { tutStep++; renderTutorial(); }
});

// 好友/玩家面板定时刷新：WS 推送可能因为断线或页面在后台而错过，靠轮询兜底
let socialTimer = null;
function startSocialPoll(){
  if (socialTimer) return;
  socialTimer = setInterval(() => {
    if (currentPanel !== 'lobby') return;   // 只在看大厅时刷新，不打扰游戏
    refreshFriends(); refreshPlayers();
  }, 8000);
}
function onAuthFail(msg){
  showToast(msg);
  localStorage.removeItem('snakeToken'); localStorage.removeItem('snakeUser');
  authToken = null; authUser = null; showPanel('auth');
}

async function refreshMe(){
  const r = await api('/api/me');
  if (r.ok){
    if (authUser){ if (r.av) avCache.set(authUser, r.av); else avCache.delete(authUser); if (r.fr) frCache.set(authUser, r.fr); if (r.lv) lvCache.set(authUser, r.lv); }
    paintAvPreview();
    myBest = r.best || 0; $('lobbyBest').textContent = t('best', { n: fmtNum(myBest) });
    renderLevelCard(r);
    // 官方账号不可注销，直接把按钮藏掉
    if (r.official){ const b = $('deleteAcctBtn'); if (b) b.style.display = 'none'; }
  }
}
// 等级：顶栏小徽章 + 大厅个人等级卡（进度条）
function renderLevelCard(r){
  const lv = r.lv || 0, xp = r.xp || 0, base = r.lvBase || 0, next = r.lvNext || 0;
  const chip = $('lobbyLv');
  if (chip){ if (lv > 0){ chip.textContent = 'Lv.' + lv; chip.style.display = ''; } else chip.style.display = 'none'; }
  const card = $('lvCard');
  if (!card) return;
  if (lv <= 0){ card.style.display = 'none'; return; }   // 游客不显示等级
  card.style.display = '';
  const cur = Math.max(0, xp - base), need = Math.max(1, next - base);
  const pct = Math.min(100, Math.round(cur / need * 100));
  const fill = $('lvFill'); if (fill) fill.style.width = pct + '%';
  const num = $('lvNum'); if (num) num.textContent = 'Lv.' + lv;
  const bar = $('lvBar'); if (bar) bar.title = 'Lv.' + lv + ' · ' + cur + '/' + need;
  const sub = $('lvSub'); if (sub) sub.textContent = t('lvSub', { a: fmtNum(xp), b: fmtNum(next) });
}
async function refreshScores(){
  const r = await api('/api/scores');
  if (r.ok){ rememberAv(r.items); renderLeaderboard(r.items); }
}

// ============================================================
//  好友：申请 / 列表 / 私聊
// ============================================================
let friendCache = { friends: [], requests: [] };
let playerCache = [];
let dmWith = null;

function escHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// 名字 + 官方徽章（off 由服务器标记）；名字单独包一层，超长时只省略名字，徽章不被裁掉
function nameHtml(u, off){
  const lv = lvCache.get(u) || 0;
  return (lv > 0 ? '<span class="lv-badge">Lv.' + lv + '</span>' : '') + '<span class="nm-t">' + escHtml(dispName(u)) + '</span>' + (off ? '<span class="off-badge">' + escHtml(t('offBadge')) + '</span>' : '');
}
// —— 玩家点赞 ——
function likeBtn(u, count, liked){
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-btn like-btn' + (liked ? ' liked' : '');
  btn.textContent = '👍 ' + (Number(count) || 0);
  btn.title = liked ? t('likedPlayer') : t('likePlayer');
  if (liked) btn.disabled = true;
  btn.onclick = async (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const r = await api('/api/player/like', { method:'POST', body: JSON.stringify({ u }) });
      if (r && r.ok){
        btn.classList.add('liked');
        btn.textContent = '👍 ' + (Number(r.likes) || 0);
        btn.title = t('likedPlayer');
        for (const p of playerCache) if (p.u === u){ p.likes = r.likes; p.liked = true; }
        for (const f of friendCache.friends) if (f.u === u){ f.likes = r.likes; f.liked = true; }
      } else {
        btn.disabled = false;
        showToast(errMsg(r, t('likeFail')));
      }
    } catch (err) {
      btn.disabled = false;
      showToast(t('likeFail'));
    }
  };
  return btn;
}


// —— 玩家名片 ——
let playerCardEl = null;
function ensurePlayerCard(){
  if (playerCardEl) return playerCardEl;
  const mask = document.createElement('div');
  mask.id = 'playerCardModal';
  mask.className = 'modal-mask hidden';
  mask.innerHTML = '<div class="modal-card pcard">'
    + '<div class="modal-head"><span class="pcard-title"></span><button type="button" class="ghost-btn pcard-close">✕</button></div>'
    + '<div class="pcard-hero"><div class="pcard-av"></div><div class="pcard-id"><div class="pcard-name"></div><div class="pcard-sub"></div></div></div>'
    + '<div class="pcard-stats"></div>'
    + '<div class="pcard-actions"></div>'
    + '</div>';
  document.body.appendChild(mask);
  mask.addEventListener('click', (e) => { if (e.target === mask) mask.classList.add('hidden'); });
  mask.querySelector('.pcard-close').addEventListener('click', () => mask.classList.add('hidden'));
  playerCardEl = mask;
  return mask;
}
function openPlayerCard(u){
  if (!u) return;
  const p = playerCache.find(x => x.u === u) || friendCache.friends.find(x => x.u === u) || { u };
  const isFriend = friendCache.friends.some(x => x.u === u);
  const rel = p.relation || (isFriend ? 'friend' : 'none');
  const isSelf = rel === 'self' || (authUser && String(u) === String(authUser));
  const mask = ensurePlayerCard();
  mask.querySelector('.pcard-title').textContent = '🪪 ' + t('playerCard');
  mask.querySelector('.pcard-av').innerHTML = avHtml(p.u, 'av-lg');
  mask.querySelector('.pcard-name').innerHTML = nameHtml(p.u, p.off);
  mask.querySelector('.pcard-sub').textContent = p.online ? '🟢 ' + t('pcOnline') : '⚪ ' + t('pcOffline');
  const lv = lvCache.get(p.u) || p.lv || 0;
  const likes = Number(p.likes) || 0;
  const stats = mask.querySelector('.pcard-stats');
  stats.innerHTML = '<div class="pcard-stat"><b>' + lv + '</b><span>' + escHtml(t('pcLevel')) + '</span></div>'
    + '<div class="pcard-stat"><b>' + fmtNum(p.best || 0) + '</b><span>' + escHtml(t('pcBest')) + '</span></div>'
    + '<div class="pcard-stat"><b>' + fmtNum(likes) + '</b><span>' + escHtml(t('pcLikes')) + '</span></div>';
  const acts = mask.querySelector('.pcard-actions');
  acts.innerHTML = '';
  if (isSelf){
    const tip = document.createElement('span');
    tip.className = 'pcard-self'; tip.textContent = t('pcSelf');
    acts.appendChild(tip);
  } else {
    const like = document.createElement('button');
    like.type = 'button';
    like.className = 'mini-btn like-btn pcard-btn' + (p.liked ? ' liked' : '');
    like.textContent = '👍 ' + (p.liked ? t('likedPlayer') : t('likePlayer'));
    like.title = p.liked ? t('likedPlayer') : t('likePlayer');
    if (p.liked) like.disabled = true;
    like.onclick = async () => {
      if (like.disabled) return;
      like.disabled = true;
      try {
        const r = await api('/api/player/like', { method:'POST', body: JSON.stringify({ u: p.u }) });
        if (r && r.ok){
          p.likes = r.likes; p.liked = true;
          like.classList.add('liked');
          like.textContent = '👍 ' + t('likedPlayer');
          like.title = t('likedPlayer');
          const nums = stats.querySelectorAll('.pcard-stat b');
          if (nums[2]) nums[2].textContent = fmtNum(r.likes);
          for (const x of playerCache) if (x.u === p.u){ x.likes = r.likes; x.liked = true; }
          for (const x of friendCache.friends) if (x.u === p.u){ x.likes = r.likes; x.liked = true; }
        } else {
          like.disabled = false;
          showToast(errMsg(r, t('likeFail')));
        }
      } catch (err) {
        like.disabled = false;
        showToast(t('likeFail'));
      }
    };
    acts.appendChild(like);
    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'mini-btn pcard-btn';
    if (rel === 'friend'){
      act.textContent = t('chat');
      act.onclick = () => { mask.classList.add('hidden'); openDm(p.u); };
    } else if (rel === 'incoming'){
      act.textContent = t('accept');
      act.onclick = async () => {
        act.disabled = true;
        const r = await api('/api/friend/accept', { method:'POST', body: JSON.stringify({ from: p.u }) });
        if (r && r.ok){ mask.classList.add('hidden'); refreshFriends(); refreshPlayers(); }
        else { act.disabled = false; showToast(errMsg(r, t('reqFail'))); }
      };
    } else if (rel === 'outgoing'){
      act.textContent = t('requested'); act.disabled = true;
    } else {
      act.textContent = t('addFriend');
      act.onclick = async () => {
        act.disabled = true;
        const r = await api('/api/friend/request', { method:'POST', body: JSON.stringify({ to: p.u }) });
        showToast(errMsg(r, r.ok ? t('reqSent') : t('reqFail')));
        if (r && r.ok){ act.textContent = t('requested'); refreshPlayers(); refreshFriends(); }
        else act.disabled = false;
      };
    }
    acts.appendChild(act);
  }
  mask.classList.remove('hidden');
}

// —— 头像 ——
// 服务器只给「设过头像的人」发 av（小尺寸 data URL）；没设就用名字生成一个彩色首字母
const avCache = new Map();
const frCache = new Map();
const lvCache = new Map();
function avHue(u){ let h=0; for (const ch of String(u||'')) h=(h*31+ch.codePointAt(0))%360; return h; }
function avInner(u, cls){
  const c = 'av' + (cls ? ' ' + cls : '');
  const av = avCache.get(u);
  if (av) return '<span class="' + c + '" style="background-image:url(' + "'" + av + "'" + ')"></span>';
  const ch = (String(dispName(u))[0] || '?').toUpperCase();
  return '<span class="' + c + ' def" style="--h:' + avHue(u) + '">' + escHtml(ch) + '</span>';
}
function avWrap(inner, fr, cls){
  if (!fr || fr === 'none') return inner;
  const size = cls === 'av-lg' ? ' avf-lg' : (cls === 'av-sm' ? ' avf-sm' : '');
  return '<span class="avf f-' + fr + size + '">' + inner + '</span>';
}
function avHtml(u, cls){
  return avWrap(avInner(u, cls), frCache.get(u) || 'none', cls);
}
function rememberAv(items){
  if (!items) return;
  for (const it of items){
    if (!it || !it.u) continue;
    if (it.av) avCache.set(it.u, it.av);
    else if (it.av === '') avCache.delete(it.u);
    if (it.fr) frCache.set(it.u, it.fr);
    if (it.lv) lvCache.set(it.u, it.lv);
  }
}

// 大数字加千分位：10000000000 → 10,000,000,000
function fmtNum(n){ return Number(n || 0).toLocaleString('en-US', { useGrouping: true }); }

async function refreshFriends(){
  const r = await api('/api/friends');
  if (!r.ok) return;
  friendCache = { friends: r.friends || [], requests: r.requests || [] };
  rememberAv(friendCache.friends);
  renderFriends();
}
async function refreshPlayers(){
  const r = await api('/api/players');
  if (!r.ok) return;
  playerCache = r.items || [];
  rememberAv(playerCache);
  renderPlayers();
}

function renderFriends(){
  // 待处理的好友申请
  const reqBox = $('friendReqBox');
  reqBox.innerHTML = '';
  for (const q of friendCache.requests){
    const row = document.createElement('div');
    row.className = 'req-row';
    row.innerHTML = `<span>${t('friendWants', { name: '<b>' + escHtml(dispName(q.from)) + '</b>' })}</span>`;
    const okBtn = document.createElement('button');
    okBtn.className = 'mini-btn'; okBtn.textContent = t('accept');
    okBtn.onclick = async () => {
      await api('/api/friend/accept', { method:'POST', body: JSON.stringify({ from:q.from }) });
      refreshFriends(); refreshPlayers();
    };
    const noBtn = document.createElement('button');
    noBtn.className = 'mini-btn ghost'; noBtn.textContent = t('reject');
    noBtn.onclick = async () => {
      await api('/api/friend/reject', { method:'POST', body: JSON.stringify({ from:q.from }) });
      refreshFriends();
    };
    row.appendChild(okBtn); row.appendChild(noBtn);
    reqBox.appendChild(row);
  }
  // 我的好友
  const list = $('friendList');
  list.innerHTML = '';
  if (!friendCache.friends.length){
    list.innerHTML = '<div class="empty-tip">' + escHtml(t('noFriends')) + '</div>';
    return;
  }
  for (const f of friendCache.friends){
    const row = document.createElement('div');
    row.className = 'people-row';
    row.innerHTML = `${avHtml(f.u)}<span class="dot${f.online ? ' on' : ''}"></span><span class="pn">${nameHtml(f.u, f.off)}</span><span class="pb">${t('best', { n: fmtNum(f.best) })}</span>`;
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => { if (!e.target.closest('button')) openPlayerCard(f.u); });
    row.appendChild(likeBtn(f.u, f.likes, f.liked));
    const chatBtn = document.createElement('button');
    chatBtn.className = 'mini-btn'; chatBtn.textContent = t('chat');
    chatBtn.onclick = () => openDm(f.u);
    row.appendChild(chatBtn);
    list.appendChild(row);
  }
}

function renderPlayers(){
  const q = ($('playerSearch').value || '').trim().toLowerCase();
  const list = $('playerList');
  list.innerHTML = '';
  const items = playerCache.filter(p => !q || p.u.toLowerCase().includes(q));
  if (!items.length){
    list.innerHTML = '<div class="empty-tip">' + escHtml(playerCache.length ? t('noSearch') : t('noPlayers')) + '</div>';
    return;
  }
  for (const p of items.slice(0, 100)){
    const row = document.createElement('div');
    row.className = 'people-row';
    row.innerHTML = `${avHtml(p.u)}<span class="dot${p.online ? ' on' : ''}"></span><span class="pn">${nameHtml(p.u, p.off)}</span><span class="pb">${t('best', { n: fmtNum(p.best) })}</span>`;
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => { if (!e.target.closest('button')) openPlayerCard(p.u); });
    if (p.relation === 'self'){
      const tag = document.createElement('span');
      tag.className = 'mini-btn ghost'; tag.style.cursor = 'default';
      tag.textContent = t('selfTag');
      row.appendChild(tag); list.appendChild(row); continue;
    }
    row.appendChild(likeBtn(p.u, p.likes, p.liked));
    const btn = document.createElement('button');
    btn.className = 'mini-btn';
    if (p.relation === 'friend'){
      btn.textContent = t('chat'); btn.onclick = () => openDm(p.u);
    } else if (p.relation === 'outgoing'){
      btn.textContent = t('requested'); btn.disabled = true;
    } else if (p.relation === 'incoming'){
      btn.textContent = t('accept');
      btn.onclick = async () => {
        await api('/api/friend/accept', { method:'POST', body: JSON.stringify({ from:p.u }) });
        refreshFriends(); refreshPlayers();
      };
    } else {
      btn.textContent = t('addFriend');
      btn.onclick = async () => {
        const r = await api('/api/friend/request', { method:'POST', body: JSON.stringify({ to:p.u }) });
        showToast(errMsg(r, r.ok ? t('reqSent') : t('reqFail')));
        refreshPlayers(); refreshFriends();
      };
    }
    row.appendChild(btn);
    list.appendChild(row);
  }
}

// 在线状态变了：只改内存里的标记，然后重画
function onPresence(user, online){
  let changed = false;
  for (const f of friendCache.friends) if (f.u === user){ f.online = online; changed = true; }
  for (const p of playerCache) if (p.u === user){ p.online = online; changed = true; }
  if (changed){ renderFriends(); renderPlayers(); }
}

// —— 私聊小窗口 ——
function openDm(user){
  if (authUser && String(user) === String(authUser)){
    dmWith = null;
    if ($('dmBox')) $('dmBox').classList.add('hidden');
    if (window.Router && Router.dmClosed) Router.dmClosed();
    showToast(t('selfDmTip'));
    return;
  }
  dmWith = user;
  if (window.Router) Router.dm(user);
  $('dmTitle').innerHTML = '💬 ' + avHtml(user, 'av-sm') + escHtml(dispName(user));
  $('dmMsgs').innerHTML = '<div class="empty-tip">' + escHtml(t('loading')) + '</div>';
  $('dmBox').classList.remove('hidden');
  $('dmInput').value = '';
  setTimeout(() => $('dmInput').focus(), 50);
  api('/api/friend/history', { method:'POST', body: JSON.stringify({ with:user }) }).then(r => {
    if (dmWith !== user) return;
    $('dmMsgs').innerHTML = '';
    if (!r.ok){ $('dmMsgs').innerHTML = '<div class="empty-tip">' + escHtml(errMsg(r, t('loadFail'))) + '</div>'; return; }
    if (!r.items.length) $('dmMsgs').innerHTML = '<div class="empty-tip">' + escHtml(t('noHistory')) + '</div>';
    else for (const m of r.items) appendDm(m);
  });
}
function appendDm(m){
  const box = $('dmMsgs');
  if (box.querySelector('.empty-tip')) box.innerHTML = '';
  box.appendChild(dmNode(m));
  box.scrollTop = box.scrollHeight;
}
function richT(k, fallback){ return window.RichText ? RichText.T(k) : fallback; }
const dmTrCache = new Map();
function dmAutoTranslate(node, text){
  const to = (typeof getLang === 'function') ? getLang() : 'zh-CN';
  const ck = to + '|' + text;
  const show = (tr) => {
    if (!tr || !node.isConnected) return;
    if (node.querySelector('.dm-tr')) return;
    const el = document.createElement('div');
    el.className = 'dm-tr';
    el.textContent = '🌐 ' + tr;
    node.appendChild(el);
  };
  if (dmTrCache.has(ck)){ show(dmTrCache.get(ck)); return; }
  api('/api/translate', { method:'POST', body: JSON.stringify({ text: text.slice(0, 500), to }) }).then(r => {
    if (!r || !r.ok || !r.text) return;
    if (dmTrCache.size > 500) dmTrCache.delete(dmTrCache.keys().next().value);
    dmTrCache.set(ck, r.text);
    show(r.text);
  }).catch(() => {});
}
function dmNode(m){
  const mine = m.from === authUser;
  const div = document.createElement('div');
  div.className = 'msg dm' + (mine ? ' mine' : '');
  if (m.id) div.setAttribute('data-mid', m.id);
  if (m.recalled){
    div.classList.add('recalled');
    div.textContent = (mine ? '' : dispName(m.from) + ' ') + richT('recalled', '撤回了一条消息');
    return div;
  }
  div.insertAdjacentHTML('afterbegin', avHtml(m.from, 'av-sm'));
  const from = document.createElement('span');
  from.className = 'from';
  from.textContent = (mine ? t('me') : dispName(m.from)) + ':';
  div.appendChild(from);
  const body = document.createElement('span');
  body.className = 'txt';
  div.appendChild(body);
  const dmText = m.key ? t(m.key, m.args) : m.text;
  if (window.RichText) RichText.mount(body, dmText);
  else body.textContent = dmText;
  // 自动翻译（仅显示，不改原消息）：别人的外语消息在我这里显示译文；我的消息在对方那边按对方语言显示译文
  if (!m.key && !m.recalled && dmText) dmAutoTranslate(div, dmText);
  if (mine && m.id){
    const rc = document.createElement('button');
    rc.type = 'button';
    rc.className = 'dm-recall';
    rc.textContent = richT('recall', '撤回');
    rc.onclick = () => recallDm(m, div);
    div.appendChild(rc);
  }
  return div;
}
async function recallDm(m, node){
  if (!dmWith || !m || !m.id) return;
  const r = await api('/api/friend/recall', { method:'POST', body: JSON.stringify({ to: dmWith, mid: m.id }) });
  if (!r.ok) return showToast(errMsg(r, t('opFailed')));
  m.recalled = true; m.text = '';
  if (node && node.parentNode) node.parentNode.replaceChild(dmNode(m), node);
}
function markDmRecall(mid){
  const box = $('dmMsgs'); if (!box || !mid) return;
  const node = box.querySelector('[data-mid="' + mid + '"]');
  if (!node) return;
  node.classList.add('recalled');
  node.textContent = richT('recalled', '撤回了一条消息');
}
async function sendDm(){
  const input = $('dmInput');
  const text = input.value.trim();
  if (!text || !dmWith) return;
  input.value = '';
  const r = await api('/api/friend/chat', { method:'POST', body: JSON.stringify({ to: dmWith, text }) });
  if (!r.ok){ showToast(errMsg(r, t('sendFailed'))); input.value = text; return; }
  appendDm(r.item || { from: authUser, text });
}
$('dmSend').addEventListener('click', sendDm);
$('dmInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendDm(); });
$('dmClose').addEventListener('click', () => { $('dmBox').classList.add('hidden'); dmWith = null; if (window.Router) Router.dmClosed(); });
$('playerSearch').addEventListener('input', renderPlayers);

let cliApproveBusy = false, cliApproveDone = false;
function showCliNotice(msg, ok) {
  let el = document.getElementById('cliAuthNotice');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cliAuthNotice';
    el.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:999999;padding:10px 16px;border-radius:12px;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:90vw;text-align:center;';
    document.body.appendChild(el);
  }
  el.style.background = ok ? 'var(--accent,#4f7cff)' : 'var(--danger,#dc2626)';
  el.style.color = ok ? 'var(--on-accent,#fff)' : '#fff';
  el.textContent = msg;
}
async function approveCliLogin() {
  if (cliApproveBusy || cliApproveDone || !authToken) return;
  let id = '';
  try { id = new URLSearchParams(location.search).get('cli') || ''; } catch (_) {}
  if (!id) return;
  cliApproveBusy = true;
  try {
    const r = await api('/api/cli/approve', { method:'POST', body: JSON.stringify({ id }) });
    if (r && r.ok) {
      cliApproveDone = true;
      showCliNotice(tt('cliApproved', '已授权 CLI 登录，可以回到终端或关闭此页面'), true);
    } else {
      showCliNotice((r && r.msg) || tt('cliApproveFail', 'CLI 登录授权失败，请回到终端重新开始'), false);
    }
  } catch (_) {
    showCliNotice(tt('cliApproveFail', 'CLI 登录授权失败，请回到终端重新开始'), false);
  } finally {
    cliApproveBusy = false;
  }
}
function redirectToCliAuthIfNeeded(){
  let cli = '';
  try { cli = new URLSearchParams(location.search).get('cli') || ''; } catch (_) {}
  if (!cli) return false;
  let prefix = '';
  try {
    const m = location.pathname.match(/^\/([^/]+)\/play(?:\/|$)/);
    if (m && /^[a-z]{2}(?:-[A-Za-z]{2})?$/i.test(m[1])) prefix = '/' + m[1];
  } catch (_) {}
  location.replace(prefix + '/cli-auth?cli=' + encodeURIComponent(cli));
  return true;
}
// 允许登录后跳回的站外地址：只认 bugs.* 子域名（Bug 追踪站），防止被拿去做开放重定向
function safeNextUrl(){
  let raw = '';
  try { raw = new URLSearchParams(location.search).get('next') || ''; } catch (_) {}
  if (!raw) return '';
  try {
    const u = new URL(raw, location.href);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const h = u.hostname.toLowerCase();
    const bugsHost = h.indexOf('bugs.') === 0 || h === 'bugs.localhost';
    if (!bugsHost && u.origin !== location.origin) return '';
    if (!bugsHost && u.pathname.indexOf('/play') === 0) return '';
    return u.href;
  } catch (_) { return ''; }
}
function redirectToNextIfNeeded(){
  const next = safeNextUrl();
  if (!next) return false;
  // 先刷新一次令牌，让主站种下 .snake-online.pc.ci 的跨子域登录 Cookie 再跳过去
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = 'Bearer ' + authToken;
    fetch(API_BASE + '/api/token', { method: 'POST', headers, credentials: 'include', body: '{}' })
      .catch(() => {})
      .finally(() => { location.replace(next); });
  } catch (_) { location.replace(next); }
  return true;
}
function enterLobby(){
  if (redirectToCliAuthIfNeeded()) return;
  if (redirectToNextIfNeeded()) return;
  if (window.UiTheme && window.UiTheme.syncFromServer) window.UiTheme.syncFromServer();
  hcReset(); connectWs(); loadBag(); updateSoloBest(); }

function sendWS(obj){ if (ws && ws.readyState===1) ws.send(JSON.stringify(obj)); }

// ============================================================
//  大厅：房间列表 / 创建 / 加入
// ============================================================
const PUBLIC_ROOM_ID = 'public';   // 服务端常驻的百人公共大房间
$('refreshRooms').addEventListener('click', refreshRooms);
function refreshRooms(){ sendWS({t:'list_rooms'}); }
const publicRoomBtnEl = $('publicRoomBtn');
if (publicRoomBtnEl) publicRoomBtnEl.addEventListener('click', () => {
  if (localSolo) leaveLocalSolo();
  if (!ws || ws.readyState !== 1){ showToast(t('reconnecting')); return; }
  sendWS({t:'join_room', id:PUBLIC_ROOM_ID});
});

function renderRooms(items){
  if (window.Router) Router.rooms(items);
  lastRooms = items; roomsLoaded = true;
  const el = $('roomList');
  if (!items.length){ el.innerHTML = '<div style="color:var(--muted);font-size:13px;padding:12px;text-align:center">' + escHtml(t('noRooms')) + '</div>'; return; }
  el.innerHTML = '';
  for (const r of items){
    const row = document.createElement('div');
    const isPublic = !!r.public;
    row.className = 'room-row' + (r.hasPwd ? ' locked' : '') + (isPublic ? ' public-room-row' : '');
    if (isPublic){
      row.innerHTML = `<div class="room-name">${escHtml(t('publicRoomName'))}<span class="public-room-mini">${escHtml(t('publicRoomBadge', { n: r.max }))}</span></div><div class="room-meta">${t('publicRoomMeta', { n: r.count, max: r.max })}</div>`;
    } else {
      row.innerHTML = `<div class="room-name">${escape(r.name)}${r.hasPwd ? '<span class="room-pass">' + escHtml(t('roomPwdTag')) + '</span>' : ''}</div><div class="room-meta">${t('roomMeta', { name: escape(dispName(r.owner)), n: r.count, max: r.max })}</div>`;
    }
    row.addEventListener('click', () => joinRoom(r));
    el.appendChild(row);
  }
}

function joinRoom(room){
  if (room.hasPwd){
    const p = prompt(t('roomPwdPrompt'));
    if (p === null) return;
    sendWS({t:'join_room', id:room.id, pass:p});
  } else {
    sendWS({t:'join_room', id:room.id});
  }
}

// 单人模式：本地跑（离线、0 延迟、游客也能玩）
// 以前是让服务器开一间私密房，游客开不了，而且每一拍都要等服务器回包。
// 现在规则在 solo-local.js 里，和服务器同一套（42×30、150ms、派派 AI），但不联网。
const soloBtnEl = $('soloBtn');
let localSolo = false;
function reportSoloRound(r){
  if (!r || !authToken || isGuestUser) return;
  try { api('/api/solo/round', { method:'POST', body: JSON.stringify(r), keepalive:true }).catch(() => {}); } catch (e) {}
}
function startSolo(diff){
  const sel = $('soloBot');
  const d = diff || (sel ? sel.value : 'normal');
  if (!window.Solo) { sendWS({ t:'solo', diff:d }); return; }   // 老页面兜底
  localSolo = true;
  document.body.classList.add('solo-local');
  if ($('roomChat')) $('roomChat').innerHTML = '';
  halfRtt = 0;
  Solo.start({
    diff: d,
    tickMs: 150,
    name: authUser || '我',
    skin: mySkinId || 'classic',
    onRound: reportSoloRound,
    onJoined: (msg) => { onJoinedRoom(msg); $('menu').classList.add('hidden'); updateHUD(); },
    onState: (msg) => onState(msg),
    onChat: (msg) => { if (currentPanel === 'game') appendChat('roomChat', msg); }
  });
  renderSoloItems(); updateSoloBest(); syncPauseUI();
}
function startCampaign(){
  if (!window.Solo){ showToast('闯关模式需要本地单人模块'); return; }
  clearTimeout(campFx.bannerTimer);
  localSolo = true;
  campaignActive = true;
  if (window.Game3D && Game3D.supported && Game3D.supported() && Game3D.mode() !== '3d') {
    try { Game3D.setMode('3d'); } catch (e) {}
  }
  campaignLast = null;
  campFx.introAt = 0;
  campFx.flashAt = 0;
  campMapCache.key = ''; campMapCache.cv = null;
  document.body.classList.add('solo-local', 'campaign-mode');
  document.body.dataset.solo = 'campaign';
  if ($('roomChat')) $('roomChat').innerHTML = '';
  halfRtt = 0;
  deadShown = false;
  $('dead').classList.add('hidden');
  $('campaignComplete').classList.add('hidden');
  $('campaignHud').classList.remove('hidden');
  $('campaignBanner').classList.add('hidden');
  $('campaignBanner').classList.remove('show');
  Solo.start({
    mode: 'campaign',
    tickMs: 120,
    name: authUser || '我',
    onJoined: (msg) => { onJoinedRoom(msg); $('menu').classList.add('hidden'); $('campaignComplete').classList.add('hidden'); updateHUD(); },
    onState: (msg) => onState(msg),
    onChat: (msg) => { if (currentPanel === 'game') appendChat('roomChat', msg); }
  });
  updateSoloBest(); syncPauseUI();
}
function leaveLocalSolo(){
  if (window.Solo) Solo.stop();
  localSolo = false;
  campaignActive = false;
  campaignLast = null;
  clearTimeout(campFx.bannerTimer);
  document.body.classList.remove('solo-local', 'campaign-mode');
  document.body.dataset.solo = '';
  if ($('campaignHud')) $('campaignHud').classList.add('hidden');
  if ($('campaignBanner')) { $('campaignBanner').classList.remove('show'); $('campaignBanner').classList.add('hidden'); }
  if ($('campaignComplete')) $('campaignComplete').classList.add('hidden');
  campMapCache.key = ''; campMapCache.cv = null;
  COLS = 42; ROWS = 30;
  wsPlayerId = null;
  myRoom = null;
  players.clear();
  foods = [];
  deadShown = false;
  $('dead').classList.add('hidden');
  showPanel('lobby');
  // 地址栏也要跟着回大厅：之前调的是不存在的 Router.panel，本地单人局退出后一直停在 /play/room/onlyme
  if (window.Router){ if (Router.left) Router.left(); else if (Router.panel) Router.panel('lobby'); }
  updateSoloBest();
  syncPauseUI();
}

// —— 单人模式暂停 ——
function canPauseNow(){
  if (!localSolo || !window.Solo) return false;
  const ov = $('pauseOverlay');
  if (!ov) return false;
  const hidden = (id) => { const el = $(id); return !el || el.classList.contains('hidden'); };
  return hidden('menu') && hidden('dead') && hidden('campaignComplete');
}
function syncPauseUI(){
  const paused = !!(localSolo && window.Solo && Solo.isPaused && Solo.isPaused());
  const ov = $('pauseOverlay');
  if (ov) ov.classList.toggle('hidden', !paused);
  const btn = $('pauseBtn');
  if (btn) btn.textContent = paused ? t('resume') : t('pauseBtn');
  document.body.classList.toggle('solo-paused', paused);
}
function togglePause(){
  if (!localSolo || !window.Solo) return;
  if (Solo.isPaused()) {
    Solo.resume();
  } else {
    if (!canPauseNow()) return;
    Solo.pause();
  }
  syncPauseUI();
}
function resumeSolo(){
  if (localSolo && window.Solo && Solo.isPaused()) Solo.resume();
  syncPauseUI();
}
if ($('pauseBtn')) $('pauseBtn').addEventListener('click', togglePause);
if ($('resumeBtn')) $('resumeBtn').addEventListener('click', resumeSolo);
if ($('pauseLeaveBtn')) $('pauseLeaveBtn').addEventListener('click', () => { leaveLocalSolo(); });
window.startSolo = startSolo;
window.startCampaign = startCampaign;

// 外部入口（Scratch 扩展 / 链接分享）：/play/home?solo=hard 直接开单人局
(function soloFromQuery(){
  let want = '';
  try { want = new URLSearchParams(location.search).get('solo') || ''; } catch (e) { return; }
  if (!want) return;
  if (want === 'campaign') {
    let tries = 0, done = false;
    const goCamp = () => {
      if (done || !window.startCampaign) return false;
      done = true;
      try { window.startCampaign(); history.replaceState(null, '', location.pathname); } catch (e) {}
      setTimeout(() => {
        if (!document.body.classList.contains('solo-local')) {
          try { window.startCampaign(); history.replaceState(null, '', location.pathname); } catch (e) {}
        }
      }, 1200);
      return true;
    };
    const tickCamp = () => { if (goCamp()) return; if (++tries < 60) setTimeout(tickCamp, 300); };
    setTimeout(tickCamp, 300);
    return;
  }
  const diff = ['easy', 'normal', 'hard', 'nightmare'].indexOf(want) >= 0 ? want : 'normal';
  let tries = 0, done = false;
  const go = () => {
    if (done) return;
    const sel = $('soloBot');
    if (!window.startSolo || !sel) return false;
    done = true;
    try { sel.value = diff; window.startSolo(diff); history.replaceState(null, '', location.pathname); } catch (e) {}
    // 登录流程结束可能把大厅又推回前台，1.2s 后补一次
    setTimeout(() => {
      if (!document.body.classList.contains('solo-local')) {
        try { window.startSolo(diff); history.replaceState(null, '', location.pathname); } catch (e) {}
      }
    }, 1200);
    return true;
  };
  const tick = () => { if (go()) return; if (++tries < 60) setTimeout(tick, 300); };
  setTimeout(tick, 300);
})();

// —— 单人离线局：本地道具条 + 本地最高分（都在本机，不经过服务器） ——
function renderSoloItems(){
  const bar = $('soloItems'); if (!bar) return;
  const inv = (localSolo && window.Solo) ? Solo.inv() : null;
  bar.querySelectorAll('.solo-item').forEach(b => {
    const n = inv ? (inv[b.dataset.sku] || 0) : 0;
    const num = b.querySelector('b'); if (num) num.textContent = n;
    b.disabled = !n;
  });
}
function soloDiffName(d){ return t('soloDiff' + d.charAt(0).toUpperCase() + d.slice(1)); }
function updateSoloBest(){
  const el = $('soloBest'); if (!el) return;
  const sel = $('soloBot'); const d = sel ? sel.value : 'normal';
  el.textContent = t('soloBestLine', { d: soloDiffName(d), n: window.Solo ? Solo.best(d) : 0 });
}
document.querySelectorAll('#soloItems .solo-item').forEach(b => b.addEventListener('click', () => {
  if (!localSolo || !window.Solo) return;
  const r = Solo.useItem(b.dataset.sku);
  if (!r.ok) showToast(t(r.key === 'stillAlive' ? 'soloItemAlive' : r.key === 'itemUsedThisLife' ? 'soloItemUsed' : 'soloItemNo'));
  renderSoloItems();
  if (r.ok && localSolo) updateSoloBest();
}));
(function(){ const s = $('soloBot'); if (s) s.addEventListener('change', updateSoloBest); })();

if (soloBtnEl) soloBtnEl.addEventListener('click', () => {
  startSolo();
});
const campaignBtnEl = $('campaignBtn');
if (campaignBtnEl) campaignBtnEl.addEventListener('click', startCampaign);
if ($('ccRestart')) $('ccRestart').addEventListener('click', () => { $('campaignComplete').classList.add('hidden'); if (window.Solo && Solo.clearCampaignSave) Solo.clearCampaignSave(); startCampaign(); });
if ($('ccLobby')) $('ccLobby').addEventListener('click', leaveLocalSolo);
// 深链接 #campaign：自动开闯关模式（演示 / 截图用）
if (location.hash === '#campaign'){
  setTimeout(() => { try { startCampaign(); } catch(_){} }, 1200);
  let tries = 0;
  const t = setInterval(() => {
    const m = document.getElementById('menu');
    const b = document.getElementById('enterBtn');
    if (b && m && !m.classList.contains('hidden')) { b.click(); }
    if (++tries > 12) clearInterval(t);
  }, 500);
}
// 深链接 #solo：自动开一局单人模式并进入（演示 / 截图用）
if (location.hash === '#solo'){
  setTimeout(() => { try { soloBtnEl && soloBtnEl.click(); } catch(_){} }, 1200);
  let tries = 0;
  const t = setInterval(() => {
    const m = document.getElementById('menu');
    const b = document.getElementById('enterBtn');
    if (b && m && !m.classList.contains('hidden')) { b.click(); }
    if (++tries > 12) clearInterval(t);
  }, 500);
}

$('createRoomBtn').addEventListener('click', () => {
  const name = $('newRoomName').value.trim();
  const pass = $('newRoomPass').value.trim();
  if (!name) { showToast(t('needRoomName')); return; }
  sendWS({t:'create_room', name, pass: pass || undefined});
  $('newRoomName').value = ''; $('newRoomPass').value = '';
});

function onRoomCreated(msg){ /* server 会自动 addPlayer → joined_room 消息 */ }

function onJoinedRoom(msg){
  myRoom = msg;
  wsPlayerId = msg.id;  // 关键：记录自己的玩家 ID，否则键盘监听不生效
  if (msg.cols) COLS = msg.cols;
  if (msg.rows) ROWS = msg.rows;
  const roomLabel = msg.campaign ? (t('campaignRoomName') || '闯关模式') : (msg.solo ? t('soloRoomName', { name: msg.soloOf || authUser }) : (msg.permanent ? t('publicRoomName') : msg.roomName));
  const cr = $('curRoomName');
  if (cr) {
    cr.removeAttribute('data-i18n');
    cr.dataset.roomKind = msg.campaign ? 'campaign' : (msg.solo ? 'solo' : 'room');
    cr.dataset.roomName = msg.roomName || '';
    cr.dataset.soloOf = msg.soloOf || '';
    cr.textContent = roomLabel;
  }
  $('enterRoomName').textContent = roomLabel;
  $('menuError').textContent = '';
  $('menu').classList.remove('hidden');
  $('dead').classList.add('hidden');
  showPanel('game');
  if (window.Router) Router.joined(msg.campaign ? 'campaign' : (msg.solo ? 'onlyme' : msg.roomName));
}

$('enterBtn').addEventListener('click', () => {
  $('menu').classList.add('hidden');
  updateHUD();
});

$('leaveBtn').addEventListener('click', () => {
  if (localSolo) { leaveLocalSolo(); return; }
  sendWS({t:'leave_room'});
  myRoom = null;
  stopMic(true);
  showPanel('lobby');
  if (window.Router) Router.left();
  updateSoloBest();
});

// ============================================================
//  排行榜
// ============================================================
function renderLeaderboard(items){
  lastRank = items || [];
  const el = $('rankList'); if (!el) return;
  el.innerHTML = '';
  items.forEach((p,i) => {
    const li = document.createElement('li');
    const me = p.u === authUser ? ' me' : '';
    li.className = me + ' top' + (i+1);
    li.innerHTML = `<span class="rk">${i+1}</span>${avHtml(p.u, 'av-sm')}<span class="nm">${nameHtml(p.u, p.off)}</span><span class="sc">${fmtNum(p.s)}</span>`;
    el.appendChild(li);
  });
}

function escape(s){ return escHtml(s); }

// ============================================================
//  聊天（大厅 + 房间共用 renderChat）
// ============================================================
function chatLangArgs(args){
  if (!args || typeof args !== 'object') return args;
  const out = Object.assign({}, args);
  if (out.nameEn && out.nameZh) {
    let lang = '';
    try { lang = window.getLang ? getLang() : (document.documentElement.lang || 'zh'); } catch (e) {}
    out.name = /^zh/i.test(lang || 'zh') ? out.nameZh : out.nameEn;
  }
  return out;
}
function relocalizeChat(boxId){
  const box = $(boxId); if (!box) return;
  box.querySelectorAll('.msg[data-chat-key]').forEach((div) => {
    let args = null;
    try { args = div.dataset.chatArgs ? JSON.parse(div.dataset.chatArgs) : null; } catch (e) {}
    const fromEl = div.querySelector('.from');
    if (fromEl && fromEl.classList.contains('sys')) fromEl.textContent = t('sysLabel') + ':';
    const bodyEl = div.querySelector('.txt');
    if (bodyEl) bodyEl.textContent = t(div.dataset.chatKey, chatLangArgs(args));
  });
}
function appendChat(boxId, msg){
  const box = $(boxId); if (!box) return;
  const div = document.createElement('div');
  div.className = 'msg';
  let cls = 'from';
  // 系统消息：服务端只发 key + 参数，这里按当前语言翻译
  const isSys = !!msg.sys || msg.from === '系统';
  const name = isSys ? t('sysLabel') : dispName(msg.from);
  if (msg.key) {
    div.dataset.chatKey = msg.key;
    if (msg.args) { try { div.dataset.chatArgs = JSON.stringify(msg.args); } catch (e) {} }
  }
  const body = msg.key ? t(msg.key, chatLangArgs(msg.args)) : msg.text;
  if (isSys) cls += ' sys';
  else if (msg.from === authUser) cls += ' me';
  if (!isSys) div.insertAdjacentHTML('afterbegin', avHtml(msg.from, 'av-sm'));
  const nameEl = document.createElement('span');
  nameEl.className = cls;
  nameEl.textContent = name + ':';
  div.appendChild(nameEl);
  const bodyEl = document.createElement('span');
  bodyEl.className = 'txt';
  div.appendChild(bodyEl);
  // 系统文案和纯文本模式直接写文本；开了 Markdown/LaTeX 才走渲染
  if (isSys || !window.RichText) bodyEl.textContent = body;
  else RichText.mount(bodyEl, body);
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}
function onChat(msg){
  // 在哪个面板就发哪个聊天框
  if (currentPanel === 'lobby') appendChat('lobbyChat', msg);
  else if (currentPanel === 'game') appendChat('roomChat', msg);
}

$('lobbyChatSend').addEventListener('click', () => {
  const input = $('lobbyChatInput');
  const text = input.value.trim(); if (!text) return;
  sendWS({t:'chat', text}); input.value = '';
});
$('lobbyChatInput').addEventListener('keydown', e => { if (e.key==='Enter') $('lobbyChatSend').click(); });
$('roomChatInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const text = $('roomChatInput').value.trim(); if (!text) return;
    if (localSolo) { if (window.Solo) Solo.chat(text); }
    else sendWS({t:'chat', text});
    $('roomChatInput').value = '';
  }
});

// ============================================================
//  游戏状态（加入房间后）
// ============================================================
const CELL = 20;
let COLS=42, ROWS=30, TICK_MS=200;
let wsPlayerId = null;
let players = new Map(); // id → 玩家对象
let foods = [];
let curAt = 0;
let stateGap = 0;   // state 帧间隔滑动平均：帧抖时不再让蛇抽搐
let pingMs = 0, halfRtt = 0;
let inputSeq = 0, pendingTurns = [];
let deadShown = false;
// —— 闯关模式（离线迷宫）——
let campaignActive = false;
let campaignLast = null;
let campFx = { introAt: 0, flashAt: 0, bannerTimer: null, ac: null };
let campMapCache = { key: '', cv: null };
// —— 设置：默认速度 / 主题 / 改名（存在本机，换设备不跟着走）——
function loadSettings(){
  try { return JSON.parse(localStorage.getItem('snakeSettings') || '{}') || {}; } catch { return {}; }
}
function saveSettings(patch){
  const s = Object.assign(loadSettings(), patch);
  localStorage.setItem('snakeSettings', JSON.stringify(s));
  return s;
}
const userSettings = loadSettings();
if (!window.UiTheme && userSettings.theme === 'light') document.documentElement.setAttribute('data-theme','light');

let chosenMs = Number(userSettings.speed) || 200;
// 按保存的默认速度点亮对应的按钮
document.querySelectorAll('#speedRow .speed-btn, #speedRow2 .speed-btn').forEach(x =>
  x.classList.toggle('active', Number(x.dataset.ms) === chosenMs)
);

// —— 速度选择（登录菜单 + 游戏侧栏共享 chosenMs）——
document.querySelectorAll('#speedRow .speed-btn, #speedRow2 .speed-btn').forEach(b => {
  b.addEventListener('click', () => {
    const ms = Number(b.dataset.ms) || 200;
    chosenMs = ms;
    document.querySelectorAll('#speedRow .speed-btn, #speedRow2 .speed-btn').forEach(x =>
      x.classList.toggle('active', Number(x.dataset.ms)===ms)
    );
    if (localSolo) { if (window.Solo) Solo.setSpeed(ms); }
    else if (currentPanel === 'game' && wsPlayerId) sendWS({t:'speed', ms});
  });
});

// —— 设置面板：默认速度 / 界面主题 / 账号改名 ——
const setModal = $('settingsModal');
let settingsPrevHash = null;
function openSettings(){
  const s = loadSettings();
  const cur = Number(s.speed) || chosenMs;
  document.querySelectorAll('#setSpeeds .speed-btn').forEach(b =>
    b.classList.toggle('active', Number(b.dataset.ms) === cur));
  if (window.UiTheme) UiTheme.onSettingsShow();
  $('setNameInput').value = authUser || '';
  // 聊天增强：标签按当前语言显示，按钮状态跟本地保存的一致
  if (window.RichText){
    const rl = $('richLabel'); if (rl) rl.textContent = RichText.T('rich');
    const rh = $('richHint'); if (rh) rh.textContent = RichText.T('richHint');
  }
  syncRichBtns();
  const tip = $('setNameTip');
  tip.className = 'set-tip';
  tip.textContent = t('nameTip');
  // 游客没有邮箱，整块重置密码都不显示
  const pg = $('passGroup');
  if (pg) pg.classList.toggle('hidden', isGuestUser);
  const pkg = $('passkeyGroup');
  if (pkg) pkg.classList.toggle('hidden', isGuestUser);
  const rt = $('resetTip');
  if (rt){ rt.className = 'set-tip'; rt.textContent = ''; }
  pkTip('');
  loadPasskeyList();
  loadTotpStatus();
  const ag = $('setAvGroup');
  if (ag) ag.classList.toggle('hidden', !!isGuestUser);
  const fg = $('setFrameGroup');
  if (fg) fg.classList.toggle('hidden', !!isGuestUser);
  paintAvPreview();
  loadFrames();
  setModal.classList.remove('hidden');
  if (location.hash !== '#settings'){
    settingsPrevHash = location.hash || '';
    try { history.replaceState(history.state, '', location.pathname + location.search + '#settings'); } catch(_){}
  }
}
function closeSettings(){
  if (window.UiTheme) UiTheme.onSettingsHide();
  setModal.classList.add('hidden');
  if (location.hash === '#settings'){
    const back = settingsPrevHash || '';
    settingsPrevHash = null;
    try { history.replaceState(history.state, '', location.pathname + location.search + back); } catch(_){}
  }
}
$('settingsBtn').addEventListener('click', openSettings);
$('settingsClose').addEventListener('click', closeSettings);
setModal.addEventListener('click', e => { if (e.target === setModal) closeSettings(); });
window.addEventListener('hashchange', () => {
  if (location.hash === '#settings' && authUser && setModal.classList.contains('hidden')){
    settingsPrevHash = null;
    setTimeout(() => { try { openSettings(); } catch(_){} }, 50);
  } else if (location.hash !== '#settings' && !setModal.classList.contains('hidden')){
    if (window.UiTheme) UiTheme.onSettingsHide();
    setModal.classList.add('hidden');
  }
});

document.querySelectorAll('#setSpeeds .speed-btn').forEach(b => {
  b.addEventListener('click', () => {
    const ms = Number(b.dataset.ms) || 200;
    saveSettings({ speed: ms });
    document.querySelectorAll('#setSpeeds .speed-btn').forEach(x =>
      x.classList.toggle('active', Number(x.dataset.ms) === ms));
    // 立刻同步到游戏内速度选择，不用等下次进房间
    chosenMs = ms;
    document.querySelectorAll('#speedRow .speed-btn, #speedRow2 .speed-btn').forEach(x =>
      x.classList.toggle('active', Number(x.dataset.ms) === ms));
    if (currentPanel === 'game' && wsPlayerId) sendWS({ t:'speed', ms });
  });
});

// —— 聊天增强开关：Markdown / LaTeX，两种互不影响，都存本机 ——
function syncRichBtns(){
  const st = window.RichText ? RichText.get() : { md:false, tex:false };
  document.querySelectorAll('#setRich .rich-btn').forEach(b => {
    b.classList.toggle('active', !!st[b.dataset.rich]);
  });
  paintRichPreview();
}
// 提示文案只写描述，示例单独一行真渲染（否则 $x^2$ 以源码出现，像没生效）
function paintRichPreview(){
  if (!window.RichText) return;
  const hint = $('richHint'), prev = $('richPreview');
  if (hint) hint.textContent = RichText.T('richHint');
  if (!prev) return;
  const on = RichText.on();
  prev.style.display = on ? '' : 'none';
  if (on) RichText.mount(prev, RichText.T('richPreview'));
  else prev.textContent = '';
}
document.querySelectorAll('#setRich .rich-btn').forEach(b => {
  b.addEventListener('click', () => {
    if (!window.RichText) return;
    const k = b.dataset.rich;
    const cur = RichText.get();
    RichText.set(k, !cur[k]);
    syncRichBtns();
    if (k === 'tex' && RichText.get().tex) showToast(t('loading'));
  });
});
syncRichBtns();

// 换语言后：聊天增强的标签、界面上动态生成的列表都要跟着换
window.addEventListener('snakelangchange', () => {
  if (window.RichText){
    const rl = $('richLabel'); if (rl) rl.textContent = RichText.T('rich');
    const rh = $('richHint'); if (rh) rh.textContent = RichText.T('richHint');
  }
  syncRichBtns();
  try {
    if (currentPanel === 'lobby'){ refreshRooms(); refreshFriends(); refreshPlayers(); refreshScores(); }
    else if (currentPanel === 'game'){ refreshFriends && refreshFriends(); }
  } catch (e){}
  // 背包是动态生成的：换语言要重画，否则道具名和提示还是旧语言
  try {
    if (bagData) renderBag();
    else if (typeof loadBag === 'function') loadBag(true);
  } catch (e){}
  // 末句提示（bag-tip）单独存着，重画后按当前状态再写一次
  try {
    if (bagData){
      if ((bagData.total || 0) === 0) bagTip(t('bagEmpty'));
      else bagTip(t('bagUseTip'));
    }
  } catch (e){}
});

const mySkinChange = $('mySkinChange');
if (mySkinChange) mySkinChange.addEventListener('click', ev => {
  ev.preventDefault();
  if (window.SNAKE_SHOP) window.SNAKE_SHOP.open();
  else { const b = $('shopBtn'); if (b) b.click(); }
});

$('setNameBtn').addEventListener('click', async () => {
  const nu = $('setNameInput').value.trim();
  const tip = $('setNameTip');
  tip.className = 'set-tip';
  if (!nu){ tip.textContent = t('nameEmpty'); tip.classList.add('err'); return; }
  if (nu === authUser){ tip.textContent = t('nameSame'); tip.classList.add('err'); return; }
  tip.textContent = t('saving');
  try {
    const r = await fetch('/api/rename', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':'Bearer ' + authToken },
      body: JSON.stringify({ name: nu })
    }).then(x => x.json());
    if (!r.ok){ tip.textContent = errMsg(r, t('reqFail')); tip.classList.add('err'); return; }
    localStorage.setItem('snakeUser', r.user);
    tip.textContent = t('nameOk');
    tip.classList.add('ok');
    setTimeout(() => location.reload(), 700);
  } catch {
    tip.textContent = t('netErr');
    tip.classList.add('err');
  }
});

function doRespawn(){
  if (campaignActive) return;
  if (localSolo) { if (window.Solo) Solo.respawn(); $('dead').classList.add('hidden'); return; }
  sendWS({t:'respawn'}); $('dead').classList.add('hidden');
}
$('respawnBtn').addEventListener('click', doRespawn);

// —— 邮箱验证码重置密码 ——
let resetTimer = null;
$('resetSendBtn').addEventListener('click', async () => {
  const btn = $('resetSendBtn'), tip = $('resetTip');
  btn.disabled = true;
  tip.className = 'set-tip';
  tip.textContent = t('saving');
  try {
    const r = await fetch('/api/reset_code', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':'Bearer ' + authToken },
      body: '{}'
    }).then(x => x.json());
    if (!r.ok){ tip.className='set-tip err'; tip.textContent = errMsg(r, t('resetFail')); btn.disabled = false; return; }
    tip.className = 'set-tip ok';
    tip.textContent = errMsg(r, t('resetSent'));
    let left = 60;
    btn.textContent = left + 's';
    clearInterval(resetTimer);
    resetTimer = setInterval(() => {
      left--;
      if (left <= 0){
        clearInterval(resetTimer); resetTimer = null;
        btn.disabled = false; btn.textContent = t('resetSend');
      } else btn.textContent = left + 's';
    }, 1000);
  } catch {
    tip.className = 'set-tip err';
    tip.textContent = t('netErr');
    btn.disabled = false;
  }
});
$('resetPassBtn').addEventListener('click', async () => {
  const tip = $('resetTip');
  const code = $('resetCode').value.trim();
  const pass = $('resetPass').value;
  tip.className = 'set-tip';
  if (!code){ tip.className='set-tip err'; tip.textContent = t('errNeedCode'); return; }
  if (pass.length < 4 || pass.length > 32){ tip.className='set-tip err'; tip.textContent = t('errPassLen'); return; }
  try {
    const r = await fetch('/api/reset_pass', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':'Bearer ' + authToken },
      body: JSON.stringify({ code, pass })
    }).then(x => x.json());
    if (!r.ok){ tip.className='set-tip err'; tip.textContent = errMsg(r, t('resetFail')); return; }
    tip.className = 'set-tip ok';
    tip.textContent = errMsg(r, t('resetOk'));
    $('resetCode').value = '';
    $('resetPass').value = '';
  } catch {
    tip.className = 'set-tip err';
    tip.textContent = t('netErr');
  }
});

// —— 输入：键盘 + 触摸（保留 server 给的 seq 机制）——
const KEYMAP = { ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right',
  w:'up', s:'down', a:'left', d:'right', W:'up', S:'down', A:'left', D:'right' };
function sendDir(dir){
  if (localSolo && window.Solo && Solo.isPaused && Solo.isPaused()) return;
  // 愚人节：上→下、下→上、左→右、右→左（神圣的反转只作用于玩家输入）
  if (window.Festive && Festive.dir) dir = Festive.dir(dir);
  // 闯关模式：逐格移动，不走经典模式的转向队列和反向过滤
  if (campaignActive) {
    if (window.Game3D && Game3D.relativeDir) {
      var meCamp = players.get(wsPlayerId) || ((window.__lastState && window.__lastState.players) ? window.__lastState.players[0] : null);
      dir = Game3D.relativeDir(dir, meCamp && meCamp.dir ? meCamp.dir : 'right');
    }
    if (window.Solo) Solo.dir(dir);
    return;
  }
  const me = players.get(wsPlayerId);
  if (!me || !me.alive) return;
  const last = pendingTurns.length ? pendingTurns[pendingTurns.length-1].dir : me.dir;
  if (dir === last) return;
  if (dir === {up:'down',down:'up',left:'right',right:'left'}[last]) return;
  pendingTurns.push({ seq: ++inputSeq, dir });
  if (pendingTurns.length > 2) pendingTurns.shift();
  if (localSolo) { if (window.Solo) Solo.dir(dir); return; }
  sendWS({t:'dir', dir, seq:inputSeq});
}

window.addEventListener('keydown', e => {
  // 正在输入框里打字（用户名/密码/邮箱/聊天）时，不要抢方向键
  const el = e.target;
  const tag = (el && el.tagName) || '';
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (el && el.isContentEditable)) return;
  if (!wsPlayerId) return;
  if (localSolo && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); togglePause(); return; }
  if (e.key === ' ') {
    if (localSolo && window.Solo && Solo.isPaused && Solo.isPaused()) { e.preventDefault(); resumeSolo(); return; }
    if (!campaignActive) doRespawn(); e.preventDefault(); return;
  }
  if (e.key === 'Escape') {
    if (localSolo) { e.preventDefault(); if ((window.Solo && Solo.isPaused && Solo.isPaused()) || canPauseNow()) togglePause(); return; }
    $('leaveBtn').click(); return;
  }
  const d = KEYMAP[e.key]; if (d) { sendDir(d); e.preventDefault(); }
});

// 每 2s ping 一次
// 本地单人局不心跳：那一局根本不用服务器回任何东西
setInterval(() => { if (localSolo) return; if (ws && ws.readyState===1) ws.send(JSON.stringify({t:'ping', ts:Date.now()})); }, 2000);
function onPong(msg){ pingMs = Math.max(0, Date.now()-msg.ts); halfRtt = Math.min(250, pingMs/2); }

// ============================================================
//  渲染
// ============================================================
// ============================================================
//  闯关模式：HUD / 横幅 / 结算 / 音效
// ============================================================
function campNameOf(c){
  const lang = (window.getLang ? getLang() : (document.documentElement.lang || 'zh'));
  return /^zh/i.test(lang || 'zh') ? c.name : (c.nameEn || c.name);
}
function playCampSfx(kind){
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!campFx.ac) campFx.ac = new AC();
    const ac = campFx.ac;
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    const tone = (freq, dur, type, vol, at, slideTo) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, at);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.08, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(at); o.stop(at + dur + 0.03);
    };
    if (kind === 'apple') {
      tone(880, 0.09, 'sine', 0.055, t0);
      tone(1320, 0.13, 'triangle', 0.045, t0 + 0.06);
    } else if (kind === 'portal') {
      tone(180, 0.95, 'sawtooth', 0.032, t0, 1080);
      tone(360, 0.95, 'sine', 0.05, t0, 1620);
      tone(720, 0.9, 'triangle', 0.032, t0 + 0.12, 2160);
      tone(1200, 0.5, 'sine', 0.04, t0 + 0.62, 2600);
    } else if (kind === 'level') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.3, 'sine', 0.05, t0 + i * 0.085));
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, 0.46, 'triangle', 0.055, t0 + i * 0.11));
    } else if (kind === 'bump') {
      tone(170, 0.11, 'square', 0.028, t0, 75);
      tone(95, 0.17, 'triangle', 0.045, t0, 55);
    }
  } catch (e) {}
}
function showCampaignBanner(c){
  const b = $('campaignBanner'); if (!b) return;
  $('campaignBannerKicker').textContent = c.won ? t('campaignClearedShort') : t('campaignLevelHud', { n: c.level, total: c.total });
  $('campaignBannerTitle').textContent = c.won ? t('campaignWinTitle') : campNameOf(c);
  b.classList.remove('hidden', 'show');
  void b.offsetWidth;
  b.classList.add('show');
  clearTimeout(campFx.bannerTimer);
  campFx.bannerTimer = setTimeout(() => {
    b.classList.remove('show');
    setTimeout(() => b.classList.add('hidden'), 320);
  }, 1550);
}
function updateCampaignHud(c){
  const lv = $('campaignLevelNum'), nm = $('campaignName'), ap = $('campaignApples'), mv = $('campaignMoves');
  if (lv) lv.textContent = c.won ? t('campaignClearHud') : t('campaignLevelHud', { n: c.level, total: c.total });
  if (nm) nm.textContent = c.won ? '' : campNameOf(c);
  if (ap) ap.textContent = '🍎 ' + c.collected + ' / ' + c.totalApples;
  if (mv) mv.textContent = '👣 ' + (c.moves || 0);
}
function showCampaignComplete(c){
  const me = players.get(wsPlayerId);
  const sub = $('ccSub'), sc = $('ccScore'), ap = $('ccApples');
  if (sub) sub.textContent = t('campaignCompleteSub', { total: c.total, moves: c.moves || 0 });
  if (sc) sc.textContent = me ? me.score : 0;
  if (ap) ap.textContent = (c.allCollected || 0) + ' / ' + (c.allApples || 0);
  $('campaignComplete').classList.remove('hidden');
}
function handleCampaignState(c){
  const prev = campaignLast;
  const now = performance.now();
  if (!prev) {
    campFx.introAt = now;
    showCampaignBanner(c);
    playCampSfx('level');
  } else {
    if (c.collected > prev.collected) playCampSfx('apple');
    if (c.level !== prev.level || c.levelKey !== prev.levelKey) {
      campFx.introAt = now;
      campFx.flashAt = now;
      showCampaignBanner(c);
      if (!c.won) playCampSfx('level');
    }
    if (c.won && !prev.won) playCampSfx('win');
    if (c.warp && !prev.warp) playCampSfx('portal');
    if (c.bumpAt && c.bumpAt !== prev.bumpAt){ showToast(t('campaignBlocked')); playCampSfx('bump'); }
    if (c.deadEndAt && c.deadEndAt !== prev.deadEndAt){ showToast(t('campaignDeadEnd')); playCampSfx('bump'); }
  }
  campaignLast = c;
  updateCampaignHud(c);
  if (c.won) showCampaignComplete(c);
  else $('campaignComplete').classList.add('hidden');
}

const canvas = $('game'); const ctx = canvas.getContext('2d');
if (window.Game3D) Game3D.attach(canvas, $('game3d'));

function resizeCanvas(){
  const wrap = canvas.parentElement;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(wrap.clientWidth * dpr);
  canvas.height = Math.round(wrap.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (window.Game3D && Game3D.is3D()) {
    Game3D.syncDisplay();
    Game3D.resize();
  }
}
window.addEventListener('resize', () => { if (currentPanel==='game') resizeCanvas(); });
window.addEventListener('render3dmodechange', () => {
  if (currentPanel === 'game') { resizeCanvas(); render(); }
});

function onState(msg){
  window.__lastState = msg;   // AI 陪玩拿它算拍数/复盘
  // 闯关模式：独立状态与渲染分支
  const wasCampaign = campaignActive;
  campaignActive = !!(msg && msg.campaign);
  if (campaignActive) {
    document.body.classList.add('campaign-mode');
    handleCampaignState(msg.campaign);
  } else if (wasCampaign) {
    document.body.classList.remove('campaign-mode');
    if ($('campaignHud')) $('campaignHud').classList.add('hidden');
    if ($('campaignComplete')) $('campaignComplete').classList.add('hidden');
  }
  if (msg.tickMs) TICK_MS = msg.tickMs;
  if (msg.cols) COLS = msg.cols;
  if (msg.rows) ROWS = msg.rows;
  const _an = performance.now();
if (curAt) { const _dt = _an - curAt; if (_dt > 30 && _dt < 1200) stateGap = stateGap ? stateGap*0.82 + _dt*0.18 : _dt; }
curAt = _an;
  // 更新玩家
  players.clear();
  for (const p of msg.players){
    players.set(p.id, { ...p });
    if (p.lv) lvCache.set(p.name, p.lv);
    // 本地预测校正：清已确认的 seq
    if (p.id === wsPlayerId && p.seq !== undefined){
      pendingTurns = pendingTurns.filter(t => t.seq > p.seq);
      if (!p.alive) pendingTurns = [];
    }
  }
  foods = msg.foods;
  if (msg.tickMs) TICK_MS = msg.tickMs;
  render(); updateHUD(); updateMemberList();
  syncVoicePeers();
}

function updateHUD(){
  const me = players.get(wsPlayerId);
  if (me){
    $('myScore').textContent = t('score', { n: me.score });
    if (!me.alive){
      if (!deadShown){
        deadShown = true;
        $('deadReason').textContent = me.deathReason ? t(me.deathReason) : '';
        $('deadScore').textContent = me.score;
        $('dead').classList.remove('hidden');
        if (localSolo) updateSoloBest();
      }
    } else { deadShown = false; $('dead').classList.add('hidden'); }
  }
  if (campaignActive){
    $('online').textContent = t('campaignModeTag') || '🏁 闯关模式';
    $('ping').textContent = '';
  } else {
    $('online').textContent = t('online', { n: players.size });
    $('ping').textContent = t('ping', { n: Math.round(halfRtt*2) });
  }
}

function updateMemberList(){
  const el = $('memberList'); if (!el) return;
  el.innerHTML = '';
  for (const p of players.values()){
    const li = document.createElement('li');
    const me = p.id === wsPlayerId ? ' me' : '';
    li.className = me;
    const muteBtn = me ? '' : `<button class="mute-btn" data-pid="${p.id}" title="${mutedPeers.has(p.id) ? t('muteOff') : t('muteOn')}">${mutedPeers.has(p.id) ? '🔇' : '🔊'}</button>`;
    li.innerHTML = `<div class="left">${avHtml(p.name, 'av-sm')}<span class="dot" style="background:${p.color}"></span><span class="nm">${nameHtml(p.name)}${me ? escHtml(t('meSuffix')) : ''}</span>${p.mic ? '<span class="mic-tag">🎤</span>' : ''}</div><span class="right">${muteBtn}<span>${p.score}</span></span>`;
    el.appendChild(li);
  }
}

// —— 渲染循环（和 snake-ext.js / mobile.js 一致：外推渲染）——
const DIRS = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} };
let rafId = 0;
function render(){
  // onState 每帧也会直接调 render，这里先取消上一次挂起的 rAF，
  // 保证全局只有一条渲染循环（否则每来一条 state 就多一条循环，越玩越卡）
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (currentPanel !== 'game') return;
  resizeCanvas();
  if (window.Game3D && Game3D.is3D()) {
    const now3d = performance.now();
    const _T3d = stateGap || TICK_MS;
    const frac3d = Math.min(1.05, Math.max(0, (now3d - curAt - Math.min(40, _T3d * 0.25)) / _T3d));
    if (Game3D.render({
      cols: COLS, rows: ROWS, now: now3d, frac: frac3d,
      players: Array.from(players.values()),
      foods: foods,
      wsPlayerId: wsPlayerId,
      campaign: (campaignActive && window.__lastState && window.__lastState.campaign) ? window.__lastState.campaign : null
    })) {
      rafId = requestAnimationFrame(render);
      return;
    }
  }
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (campaignActive && window.__lastState && window.__lastState.campaign){
    drawCampaignScene(window.__lastState.campaign, W, H, performance.now());
    rafId = requestAnimationFrame(render);
    return;
  }
  const cw = W / COLS, ch = H / ROWS;
  ctx.fillStyle = '#0a0e1c'; ctx.fillRect(0,0,W,H);
  // 网格
  ctx.strokeStyle = 'rgba(255,255,255,0.03)'; ctx.lineWidth = 1;
  for (let x=0;x<=COLS;x++){ ctx.beginPath(); ctx.moveTo(x*cw,0); ctx.lineTo(x*cw,H); ctx.stroke(); }
  for (let y=0;y<=ROWS;y++){ ctx.beginPath(); ctx.moveTo(0,y*ch); ctx.lineTo(W,y*ch); ctx.stroke(); }
  // 食物（节日彩蛋把它换成礼物盒 / 红包 / 南瓜 / 气球 / 星星）
  const festT = performance.now();
  for (const [x,y] of foods){
    const fx = x*cw+cw/2, fy = y*ch+ch/2, fcell = Math.min(cw, ch);
    if (window.Festive && Festive.food){ Festive.food(ctx, fx, fy, fcell, festT); }
    else { ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(fx, fy, cw*0.35, 0, Math.PI*2); ctx.fill(); }
  }
  // 蛇（圆点风格：身体圆点 + 蛇头稍大 + 眼睛按朝向偏移）
  const now = performance.now();
  const _T = stateGap || TICK_MS;
const frac = Math.min(1.05, Math.max(0, (now - curAt - Math.min(40, _T*0.25)) / _T));
  for (const p of players.values()){
    const color = p.alive ? p.color : 'rgba(107,114,128,.45)';
    const skinId = p.skin || 'classic';
    const cells = p.body;
    if (!cells || !cells.length) continue;
    // 外推位置
    const lerpSeg = (i) => {
      if (i === 0){
        const d = DIRS[p.dir] || {x:0,y:0};   // 位置只认已确认的朝向，别用 bend，否则一按键蛇头就横跳
        return [cells[0][0] + d.x*frac, cells[0][1] + d.y*frac];
      }
      const prev = cells[i-1];
      return [cells[i][0] + (prev[0]-cells[i][0])*frac, cells[i][1] + (prev[1]-cells[i][1])*frac];
    };
    const cell = Math.min(cw, ch);
    // 光晕皮肤（黄金 / 玫瑰 / 墨影）
    if (p.alive && (skinId==='gold' || skinId==='rose' || skinId==='shadow')){
      ctx.shadowBlur = cell * 0.9;
      ctx.shadowColor = color;
    }
    // 蛇身圆点（从尾画到头，让头在上层）
    for (let i=cells.length-1; i>=0; i--){
      const g = lerpSeg(i);
      const x = g[0]*cw + cw/2, y = g[1]*ch + ch/2;
      ctx.fillStyle = (p.alive && skinId==='rainbow')
        ? 'hsl(' + ((i*22 + Math.floor(now/90)) % 360) + ',92%,64%)'
        : color;
      ctx.beginPath();
      ctx.arc(x, y, cell * (i===0 ? 0.46 : 0.4), 0, Math.PI*2);
      ctx.fill();
    }
    // 眼睛（按朝向偏移）
    ctx.shadowBlur = 0;
    if (p.alive){
      const h = lerpSeg(0);
      const hx = h[0]*cw + cw/2, hy = h[1]*ch + ch/2;
      const d = DIRS[p.dir] || {x:0,y:0};   // 眼睛跟着已确认朝向，否则头还没转眼睛先瞟，看着像头在摆
      const px = -d.y, py = d.x;             // 垂直于朝向
      const eo = cell*0.16, fo = cell*0.14;  // 左右间距 / 前向偏移
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(hx + d.x*fo + px*eo, hy + d.y*fo + py*eo, cell*0.09, 0, Math.PI*2);
      ctx.arc(hx + d.x*fo - px*eo, hy + d.y*fo - py*eo, cell*0.09, 0, Math.PI*2);
      ctx.fill();
      // 节日帽子
      if (window.Festive && Festive.hat) Festive.hat(ctx, hx, hy, cell, d);
    }
  }
  rafId = requestAnimationFrame(render);
}

// ============================================================
//  闯关模式：迷宫 + 传送门 + 过场动画
// ============================================================
function campRR(g, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
function getCampaignBg(c, W, H, cw, ch, dpr){
  const key = c.levelKey + '|' + Math.round(W) + 'x' + Math.round(H) + '|' + dpr;
  if (campMapCache.key === key && campMapCache.cv) return campMapCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(W * dpr));
  cv.height = Math.max(1, Math.round(H * dpr));
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050916'); bg.addColorStop(0.55, '#0a1226'); bg.addColorStop(1, '#070c1c');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  let rg = g.createRadialGradient(W * 0.2, H * 0.15, 0, W * 0.2, H * 0.15, W * 0.7);
  rg.addColorStop(0, 'rgba(56,189,248,.10)'); rg.addColorStop(1, 'rgba(56,189,248,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  rg = g.createRadialGradient(W * 0.85, H * 0.85, 0, W * 0.85, H * 0.85, W * 0.6);
  rg.addColorStop(0, 'rgba(168,85,247,.12)'); rg.addColorStop(1, 'rgba(168,85,247,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const rows = c.rows;
  for (let y = 0; y < c.h; y++){
    const row = rows[y] || '';
    for (let x = 0; x < c.w; x++){
      const chv = row[x] || '#';
      const X = x * cw, Y = y * ch;
      if (chv === '#'){
        const grad = g.createLinearGradient(X, Y, X, Y + ch);
        grad.addColorStop(0, '#35589c'); grad.addColorStop(0.45, '#213a70'); grad.addColorStop(1, '#101e40');
        campRR(g, X + cw * 0.035, Y + ch * 0.035, cw * 0.93, ch * 0.93, Math.min(6, cw * 0.18));
        g.fillStyle = grad; g.fill();
        g.strokeStyle = 'rgba(165,216,255,.30)'; g.lineWidth = 1; g.stroke();
        g.strokeStyle = 'rgba(224,242,254,.32)'; g.beginPath();
        g.moveTo(X + cw * 0.17, Y + ch * 0.12); g.lineTo(X + cw * 0.83, Y + ch * 0.12); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath();
        g.moveTo(X + cw * 0.17, Y + ch * 0.88); g.lineTo(X + cw * 0.83, Y + ch * 0.88); g.stroke();
        // 墙面小铆钉，增加块状质感
        g.fillStyle = 'rgba(186,230,253,.16)';
        g.beginPath(); g.arc(X + cw / 2, Y + ch / 2, Math.max(1.2, cw * 0.045), 0, Math.PI * 2); g.fill();
      } else {
        const alt = (x + y) % 2 === 0;
        campRR(g, X + cw * 0.105, Y + ch * 0.105, cw * 0.79, ch * 0.79, Math.min(5, cw * 0.15));
        g.fillStyle = alt ? 'rgba(4,9,20,.82)' : 'rgba(7,14,28,.76)'; g.fill();
        g.strokeStyle = 'rgba(103,232,249,.13)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(125,211,252,.20)';
        g.beginPath(); g.arc(X + cw / 2, Y + ch / 2, Math.max(1, cw * 0.028), 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.strokeStyle = 'rgba(103,232,249,.22)'; g.lineWidth = 1.5;
  g.strokeRect(1.5, 1.5, W - 3, H - 3);
  campMapCache = { key, cv };
  return cv;
}
function drawCampaignApple(g, cx, cy, cell, t, idx){
  const bob = Math.sin(t / 420 + idx * 1.7) * cell * 0.05;
  const pulse = 0.9 + Math.sin(t / 300 + idx) * 0.1;
  const r = cell * 0.27;
  g.save();
  g.translate(cx, cy + bob);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, cell * 0.58);
  halo.addColorStop(0, 'rgba(255,110,110,.34)'); halo.addColorStop(1, 'rgba(255,110,110,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(0, 0, cell * 0.58, 0, Math.PI * 2); g.fill();
  g.shadowColor = 'rgba(255,80,80,.75)'; g.shadowBlur = cell * 0.42;
  const grad = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ff9a9a'); grad.addColorStop(0.45, '#ff4757'); grad.addColorStop(1, '#b81d3a');
  g.fillStyle = grad;
  g.beginPath(); g.arc(0, 0, r * pulse, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = '#8b5a2b'; g.lineWidth = Math.max(1.5, cell * 0.05); g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -r * 0.8); g.quadraticCurveTo(cell * 0.03, -r * 1.12, cell * 0.06, -r * 1.24); g.stroke();
  g.fillStyle = '#4ade80';
  g.save(); g.translate(r * 0.24, -r * 0.98); g.rotate(-0.55);
  g.beginPath(); g.ellipse(0, 0, r * 0.44, r * 0.22, 0, 0, Math.PI * 2); g.fill(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.68)';
  g.beginPath(); g.ellipse(-r * 0.36, -r * 0.36, r * 0.2, r * 0.34, -0.55, 0, Math.PI * 2); g.fill();
  const tw = Math.sin(t / 230 + idx * 2) * 0.5 + 0.5;
  if (tw > 0.55){
    const a = (tw - 0.55) / 0.45;
    const sx = r * 0.72, sy = -r * 0.72, ss = cell * 0.11;
    g.strokeStyle = 'rgba(255,255,255,' + a + ')'; g.lineWidth = Math.max(1, cell * 0.025); g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx - ss, sy); g.lineTo(sx + ss, sy); g.moveTo(sx, sy - ss); g.lineTo(sx, sy + ss); g.stroke();
  }
  g.restore();
}
function drawCampaignPortal(g, cx, cy, cell, t){
  g.save();
  g.translate(cx, cy);
  const pulse = 0.5 + 0.5 * Math.sin(t / 380);
  const halo = g.createRadialGradient(0, 0, cell * 0.1, 0, 0, cell * (1.0 + 0.12 * pulse));
  halo.addColorStop(0, 'rgba(103,232,249,.42)');
  halo.addColorStop(0.4, 'rgba(168,85,247,.28)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(0, 0, cell * 1.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#030615'; g.beginPath(); g.arc(0, 0, cell * 0.42, 0, Math.PI * 2); g.fill();
  const ring = (r, color, lw, dash, spd, dir) => {
    g.save(); g.rotate(t / 1000 * spd * dir);
    g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
    g.setLineDash(dash); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.restore();
  };
  ring(cell * 0.40, 'rgba(103,232,249,.92)', cell * 0.065, [cell * 0.26, cell * 0.18], 1.8, 1);
  ring(cell * 0.30, 'rgba(192,132,252,.88)', cell * 0.045, [cell * 0.18, cell * 0.14], 2.4, -1);
  ring(cell * 0.19, 'rgba(255,255,255,.7)', cell * 0.026, [cell * 0.08, cell * 0.12], 3.2, 1);
  g.save(); g.rotate(t / 1000 * 1.15);
  for (let k = 0; k < 3; k++){
    g.rotate(Math.PI * 2 / 3);
    g.beginPath();
    for (let i = 0; i <= 18; i++){
      const u = i / 18, ang = u * 3.2, rad = cell * (0.38 * (1 - u) + 0.05 * u);
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokeStyle = 'rgba(165,243,252,.58)'; g.lineWidth = cell * 0.036; g.lineCap = 'round'; g.stroke();
  }
  g.restore();
  const core = g.createRadialGradient(0, 0, 0, 0, 0, cell * 0.28);
  core.addColorStop(0, 'rgba(255,255,255,.96)');
  core.addColorStop(0.35, 'rgba(103,232,249,.66)');
  core.addColorStop(1, 'rgba(103,232,249,0)');
  g.fillStyle = core;
  g.beginPath(); g.arc(0, 0, cell * 0.28 * (0.85 + 0.15 * Math.sin(t / 180)), 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 10; i++){
    const ang = t / 1000 * (1.2 + (i % 3) * 0.35) + i * 0.628;
    const rr = cell * (0.42 - 0.12 * ((i % 4) / 4)) + Math.sin(t / 260 + i) * cell * 0.025;
    g.fillStyle = i % 2 ? '#a5f3fc' : '#e9d5ff';
    g.shadowColor = i % 2 ? '#67e8f9' : '#c084fc'; g.shadowBlur = cell * 0.24;
    g.beginPath(); g.arc(Math.cos(ang) * rr, Math.sin(ang) * rr, cell * 0.036, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
function drawCampaignSnake(g, p, c, cw, ch, now, cell){
  const cells = p.body;
  if (!cells || !cells.length) return;
  const prev = c.prevBody || [];
  const dur = 118;
  let a = 1;
  if (c.stepAt) a = Math.max(0, Math.min(1, (now - c.stepAt) / dur));
  const ease = 1 - Math.pow(1 - a, 3);
  const pts = cells.map((pos, i) => {
    let sx = pos[0], sy = pos[1];
    if (a < 1){
      const pv = prev[i] || prev[prev.length - 1] || pos;
      sx = pv[0] + (pos[0] - pv[0]) * ease;
      sy = pv[1] + (pos[1] - pv[1]) * ease;
    }
    return [sx * cw + cw / 2, sy * ch + ch / 2];
  });
  g.save();
  const w = c.warp;
  if (w){
    const wp = Math.max(0, Math.min(1, (now - w.startedAt) / w.duration));
    const px = w.x * cw + cw / 2, py = w.y * ch + ch / 2;
    g.translate(px, py);
    g.rotate(wp * wp * 6.5);
    const sc = 1 - wp * 0.82;
    g.scale(sc, sc);
    g.globalAlpha = 1 - wp * 0.92;
    g.translate(-px, -py);
  }
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (pts.length > 1){
    const path = () => {
      g.beginPath();
      g.moveTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      for (let i = pts.length - 2; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1]);
    };
    g.shadowColor = 'rgba(34,197,94,.75)'; g.shadowBlur = cell * 0.55;
    g.strokeStyle = 'rgba(34,197,94,.28)'; g.lineWidth = cell * 0.78;
    path(); g.stroke();
    g.shadowBlur = 0;
    const grad = g.createLinearGradient(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]);
    grad.addColorStop(0, '#15803d'); grad.addColorStop(0.55, '#22c55e'); grad.addColorStop(1, '#86efac');
    g.strokeStyle = grad; g.lineWidth = cell * 0.56;
    path(); g.stroke();
    g.strokeStyle = 'rgba(220,252,231,.22)'; g.lineWidth = cell * 0.14;
    path(); g.stroke();
  }
  const head = pts[0];
  const dir = DIRS[p.dir] || { x: 1, y: 0 };
  const r = cell * 0.37;
  g.shadowColor = 'rgba(74,222,128,.9)'; g.shadowBlur = cell * 0.5;
  const hg = g.createRadialGradient(head[0] - r * 0.3, head[1] - r * 0.35, r * 0.1, head[0], head[1], r);
  hg.addColorStop(0, '#bbf7d0'); hg.addColorStop(0.55, '#34d399'); hg.addColorStop(1, '#15803d');
  g.fillStyle = hg;
  g.beginPath(); g.arc(head[0], head[1], r, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
  const px = -dir.y, py = dir.x;
  const eo = cell * 0.145, fo = cell * 0.13;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(head[0] + dir.x * fo + px * eo, head[1] + dir.y * fo + py * eo, cell * 0.095, 0, Math.PI * 2);
  g.arc(head[0] + dir.x * fo - px * eo, head[1] + dir.y * fo - py * eo, cell * 0.095, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#052e16';
  g.beginPath();
  g.arc(head[0] + dir.x * fo * 1.35 + px * eo, head[1] + dir.y * fo * 1.35 + py * eo, cell * 0.048, 0, Math.PI * 2);
  g.arc(head[0] + dir.x * fo * 1.35 - px * eo, head[1] + dir.y * fo * 1.35 - py * eo, cell * 0.048, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
function drawCampaignWarp(g, w, W, H, cw, ch, cell, now){
  const p = Math.max(0, Math.min(1, (now - w.startedAt) / w.duration));
  const px = w.x * cw + cw / 2, py = w.y * ch + ch / 2;
  const ease = p * p * (3 - 2 * p);
  const maxR = Math.hypot(Math.max(px, W - px), Math.max(py, H - py)) + 40;
  g.save();
  const openR = cell * (0.5 + ease * 1.5);
  const veil = g.createRadialGradient(px, py, openR * 0.2, px, py, maxR);
  veil.addColorStop(0, 'rgba(8,15,40,0)');
  veil.addColorStop(0.35, 'rgba(45,20,90,' + (0.28 * ease) + ')');
  veil.addColorStop(1, 'rgba(2,6,23,' + (0.72 * ease) + ')');
  g.fillStyle = veil; g.fillRect(0, 0, W, H);
  // 旋转射线
  g.lineCap = 'round';
  for (let i = 0; i < 54; i++){
    const seed = i * 2.399963;
    const ang = seed + Math.sin(i * 3.1) * 0.5 + ease * 2.4;
    const phase = (ease * 2.2 + (i % 7) * 0.13) % 1;
    const d1 = maxR * (1 - phase * 0.75);
    const d2 = d1 - maxR * (0.08 + 0.1 * ((i % 3) / 3));
    const a = Math.min(1, phase * 2) * Math.sin(phase * Math.PI) * 0.55;
    g.strokeStyle = i % 3 === 0 ? 'rgba(165,243,252,' + a + ')' : (i % 3 === 1 ? 'rgba(216,180,254,' + a + ')' : 'rgba(255,255,255,' + (a * 0.8) + ')');
    g.lineWidth = 1 + (i % 3) * 0.9;
    g.beginPath();
    g.moveTo(px + Math.cos(ang) * d1, py + Math.sin(ang) * d1);
    g.lineTo(px + Math.cos(ang) * d2, py + Math.sin(ang) * d2);
    g.stroke();
  }
  // 扩散光环
  for (let k = 0; k < 3; k++){
    const q = (ease + k * 0.24) % 1;
    const rr = cell * (0.45 + q * 3.4);
    g.strokeStyle = 'rgba(' + (k === 1 ? '192,132,252' : '103,232,249') + ',' + ((1 - q) * 0.55) + ')';
    g.lineWidth = cell * 0.09 * (1 - q * 0.6);
    g.beginPath(); g.arc(px, py, rr, 0, Math.PI * 2); g.stroke();
  }
  // 螺旋能量弧
  g.save(); g.translate(px, py); g.rotate(ease * ease * 9);
  for (let k = 0; k < 4; k++){
    g.rotate(Math.PI / 2);
    g.beginPath();
    for (let i = 0; i <= 40; i++){
      const u = i / 40, ang = u * 4.6, rad = cell * (0.35 + ease * 3.8) * (0.15 + u * 0.85);
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(165,243,252,' + (0.18 + 0.22 * ease) + ')';
    g.lineWidth = cell * 0.055 * (0.5 + ease);
    g.stroke();
  }
  g.restore();
  // 中心白闪 / 虹膜扩散
  if (p > 0.5){
    const q = (p - 0.5) / 0.5, qq = q * q;
    const rr = cell * (0.6 + qq * maxR * 1.15);
    const core = g.createRadialGradient(px, py, 0, px, py, rr);
    core.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, qq * 1.2) + ')');
    core.addColorStop(0.45, 'rgba(165,243,252,' + Math.min(0.95, qq * 0.9) + ')');
    core.addColorStop(0.8, 'rgba(139,92,246,' + Math.min(0.75, qq * 0.7) + ')');
    core.addColorStop(1, 'rgba(8,15,40,0)');
    g.fillStyle = core;
    g.beginPath(); g.arc(px, py, rr, 0, Math.PI * 2); g.fill();
  }
  // 吸入粒子
  for (let i = 0; i < 26; i++){
    const ang = i * 0.873 + ease * 5;
    const rad = cell * (0.2 + ease * 2.6) * (((i % 5) + 1) / 5);
    const a = Math.sin(Math.min(1, p * 2.5) * Math.PI) * 0.85;
    g.fillStyle = 'rgba(' + (i % 2 ? '224,242,254' : '233,213,255') + ',' + a + ')';
    g.beginPath();
    g.arc(px + Math.cos(ang) * rad, py + Math.sin(ang) * rad, Math.max(1, cell * 0.045 * (1 - ease * 0.5)), 0, Math.PI * 2);
    g.fill();
  }
  // 末尾全屏白闪
  if (p > 0.82){
    const q = (p - 0.82) / 0.18;
    g.fillStyle = 'rgba(240,249,255,' + (q * q * 0.92) + ')';
    g.fillRect(0, 0, W, H);
  }
  g.restore();
}
function drawCampaignScene(c, W, H, now){
  const cw = W / c.w, ch = H / c.h;
  const cell = Math.min(cw, ch);
  const g = ctx;
  const dpr = window.devicePixelRatio || 1;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const introDur = 680;
  let intro = 1;
  if (campFx.introAt){
    intro = Math.max(0, Math.min(1, (now - campFx.introAt) / introDur));
    intro = 1 - Math.pow(1 - intro, 3);
  }
  g.save();
  if (intro < 1){
    const s = 1.045 - 0.045 * intro;
    g.globalAlpha = 0.3 + 0.7 * intro;
    g.translate(W / 2, H / 2); g.scale(s, s); g.translate(-W / 2, -H / 2);
  }
  const bg = getCampaignBg(c, W, H, cw, ch, dpr);
  g.drawImage(bg, 0, 0, W, H);
  c.apples.forEach((pos, i) => drawCampaignApple(g, pos[0] * cw + cw / 2, pos[1] * ch + ch / 2, cell, now, i));
  drawCampaignPortal(g, c.portal[0] * cw + cw / 2, c.portal[1] * ch + ch / 2, cell, now);
  const p = players.get(wsPlayerId);
  if (p){
    const head = p.body[0];
    if (head && c.bumpAt){
      const bt = now - c.bumpAt;
      if (bt >= 0 && bt < 300){
        const bd = DIRS[c.bumpDir] || { x: 0, y: 0 };
        const bx = (head[0] + bd.x) * cw + cw / 2, by = (head[1] + bd.y) * ch + ch / 2;
        const k = 1 - bt / 300, rr = cell * (0.16 + 0.16 * k);
        g.save();
        g.globalAlpha = Math.min(1, k * 1.8);
        g.strokeStyle = '#ff5d73'; g.lineWidth = Math.max(2.5, cell * 0.11); g.lineCap = 'round';
        g.beginPath(); g.moveTo(bx - rr, by - rr); g.lineTo(bx + rr, by + rr);
        g.moveTo(bx + rr, by - rr); g.lineTo(bx - rr, by + rr); g.stroke();
        g.globalAlpha = k * 0.7;
        g.strokeStyle = '#ff9aa8'; g.lineWidth = Math.max(1.5, cell * 0.06);
        g.beginPath(); g.arc(bx, by, cell * (0.25 + 0.35 * (1 - k)), 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    let shx = 0, shy = 0;
    if (c.bumpAt){
      const bt = now - c.bumpAt;
      if (bt >= 0 && bt < 220){
        const amp = Math.sin(bt / 220 * Math.PI) * cell * 0.24;
        const d = DIRS[c.bumpDir] || { x: 0, y: 0 };
        shx = d.x * amp; shy = d.y * amp;
      }
    }
    g.save(); g.translate(shx, shy);
    drawCampaignSnake(g, p, c, cw, ch, now, cell);
    g.restore();
    if (c.deadEndKey && c.deadEndAt){
      const dt = now - c.deadEndAt;
      if (dt >= 0 && dt < 1500){
        const parts = c.deadEndKey.split(',');
        const dx = (+parts[0]) * cw + cw / 2, dy = (+parts[1]) * ch + ch / 2;
        const k = 1 - dt / 1500, pulse = 0.82 + 0.18 * Math.sin(now / 90);
        g.shadowColor = '#ffb020'; g.shadowBlur = cell * 0.55;
        g.save();
        g.globalAlpha = Math.min(1, k * 2.2) * pulse;
        g.strokeStyle = '#ffd166'; g.lineWidth = Math.max(2.5, cell * 0.10);
        g.beginPath(); g.arc(dx, dy, cell * (0.48 + 0.07 * (1 - k)), 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,170,40,0.16)'; g.beginPath(); g.arc(dx, dy, cell * 0.48, 0, Math.PI * 2); g.fill();
        g.shadowBlur = cell * 0.3; g.fillStyle = '#fff6d8'; g.font = '700 ' + Math.round(cell * 0.66) + 'px SnakeArcade,system-ui,sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', dx, dy + cell * 0.02);
        g.restore();
      }
    }
  }
  g.restore();
  if (campFx.flashAt){
    const ft = now - campFx.flashAt;
    if (ft >= 0 && ft < 430){
      const k = 1 - ft / 430;
      g.fillStyle = 'rgba(224,247,255,' + (k * k * 0.85) + ')';
      g.fillRect(0, 0, W, H);
    }
  }
  if (c.warp) drawCampaignWarp(g, c.warp, W, H, cw, ch, cell, now);
}

function roundRect(c,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath(); ctx.fill();
}

// —— toast ——
let toastTimer = null;
function showToast(msg){
  const el = $('toast');
  if (!el) { alert(msg); return; }
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

// ============================================================
//  多语言：静态标注由 applyI18n 处理，这里补动态文案
// ============================================================
let myBest = 0, lastRooms = [], lastRank = [], roomsLoaded = false;

function refreshI18nText(){
  if (window.applyI18n) applyI18n(document);
  const cap = $('captchaImg'); if (cap) cap.alt = t('captchaAlt');
  const authBtn = $('authBtn'); if (authBtn) authBtn.textContent = authTab === 'login' ? t('login') : (authTab === 'code' ? tt('codeLogin', '验证码登录') : t('register'));
  const codeBtn = $('sendCodeBtn');
  if (codeBtn && !codeBtn.disabled && codeLeft <= 0) codeBtn.textContent = t('sendCode');
  if ($('lobbyBest')) $('lobbyBest').textContent = t('best', { n: fmtNum(myBest) });
  if (dmWith) $('dmTitle').innerHTML = '💬 ' + avHtml(dmWith, 'av-sm') + escHtml(dispName(dmWith));
  if (roomsLoaded) renderRooms(lastRooms);
  if (!players.size){
    $('myScore').textContent = t('score', { n: 0 });
    $('online').textContent = t('online', { n: 0 });
    $('ping').textContent = t('pingDash');
  }
  if (lastRank.length) renderLeaderboard(lastRank);
  if (currentPanel === 'lobby'){ renderFriends(); renderPlayers(); }
  if (currentPanel === 'game' && wsPlayerId){ updateHUD(); updateMemberList(); }
  const cr = $('curRoomName');
  if (cr && cr.dataset.roomKind){
    const rl = cr.dataset.roomKind === 'campaign' ? t('campaignRoomName')
      : (cr.dataset.roomKind === 'solo' ? t('soloRoomName', { name: cr.dataset.soloOf || authUser }) : (cr.dataset.roomName || ''));
    cr.textContent = rl;
    if ($('enterRoomName')) $('enterRoomName').textContent = rl;
  }
  try {
    if (campaignActive && campaignLast){
      updateCampaignHud(campaignLast);
      if (campaignLast.won) showCampaignComplete(campaignLast);
    }
  } catch (e){}
  relocalizeChat('roomChat');
  relocalizeChat('lobbyChat');
  // 通行密钥那段是动态塞进去的，换语言也得重画
  try { if (typeof loadPasskeyList === 'function') loadPasskeyList(); } catch (e){}
}

window.addEventListener('snakelangchange', refreshI18nText);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshI18nText);
else refreshI18nText();

// ============================================================
//  语音开麦：WebRTC 点对点，服务器只转发 SDP / ICE
// ============================================================
let micOn = false;
let micStream = null;
// 静音：mutedPeers 记单个队友，masterMuted 一键全关（都只影响本机，不改服务器状态）
const mutedPeers = new Set();
try { JSON.parse(localStorage.getItem('snakeMutedPeers') || '[]').forEach(id => mutedPeers.add(Number(id))); } catch (e) {}
let masterMuted = localStorage.getItem('snakeMasterMuted') === '1';
function saveMuted(){
  try {
    localStorage.setItem('snakeMutedPeers', JSON.stringify([...mutedPeers]));
    localStorage.setItem('snakeMasterMuted', masterMuted ? '1' : '0');
  } catch (e) {}
}
function peerAudible(id){ return !masterMuted && !mutedPeers.has(Number(id)); }
function applyPeerAudio(id){
  const pe = voicePeers.get(Number(id));
  if (pe && pe.audio) pe.audio.muted = !peerAudible(id);
}
function applyAllAudio(){
  for (const [id, pe] of voicePeers) if (pe.audio) pe.audio.muted = !peerAudible(id);
}
function toggleMutePeer(id){
  id = Number(id);
  if (mutedPeers.has(id)) mutedPeers.delete(id); else mutedPeers.add(id);
  saveMuted(); applyPeerAudio(id); updateMemberList();
}
function toggleMasterMute(){
  masterMuted = !masterMuted;
  saveMuted(); applyAllAudio(); updateSilenceBtn();
}
function updateSilenceBtn(){
  const b = $('silenceBtn'); if (!b) return;
  b.textContent = masterMuted ? t('silenceOff') : t('silenceOn');
  b.style.background = masterMuted ? '#7d2f2f' : '';
  b.style.color = masterMuted ? '#fff' : '';
}
const voicePeers = new Map(); // playerId -> { pc, audio, added }
const RTC_CFG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

function micLabel(){
  const b = $('micBtn'); if (!b) return;
  b.textContent = micOn ? t('micOff') : t('micOn');
  b.style.background = micOn ? '#2f7d4f' : '';
  b.style.color = micOn ? '#fff' : '';
}

function micSupported(){
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.RTCPeerConnection);
}

const MAX_VOICE_ROOM = 12;   // 人数太多的公共大房间不开语音，避免对上百人同时建连
async function toggleMic(){
  if (micOn){ stopMic(true); return; }
  if (players.size > MAX_VOICE_ROOM){ showToast(t('micTooMany')); return; }
  if (!micSupported()){ showToast('这个浏览器不支持语音'); return; }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation:true, noiseSuppression:true, autoGainControl:true }
    });
  } catch (e){
    const name = e && e.name;
    const embedded = window.self !== window.top;
    showToast(name === 'NotAllowedError' ? (embedded ? t('micIframeDenied') : t('micDenied')) :
              name === 'NotFoundError' ? t('micNoDevice') :
              t('micFail') + '：' + ((e && e.message) || e));
    return;
  }
  micOn = true; micLabel();
  sendWS({ t:'mic', on:true });
  for (const id of players.keys()) if (id !== wsPlayerId) connectVoicePeer(id);
}

function stopMic(inform){
  micOn = false; micLabel();
  for (const [, pe] of voicePeers) closeVoicePeer(pe);
  voicePeers.clear();
  if (micStream){
    micStream.getTracks().forEach(tr => tr.stop());
    micStream = null;
  }
  if (inform) sendWS({ t:'mic', on:false });
}

function closeVoicePeer(pe){
  try { pe.pc.onicecandidate = null; pe.pc.ontrack = null; pe.pc.close(); } catch (e) {}
  if (pe.audio){ try { pe.audio.srcObject = null; } catch (e) {} pe.audio.remove(); }
}

function getVoicePeer(id){
  let pe = voicePeers.get(id);
  if (pe) return pe;
  pe = { pc: new RTCPeerConnection(RTC_CFG), audio: document.createElement('audio'), added: false };
  pe.audio.autoplay = true;
  pe.audio.style.display = 'none';
  document.body.appendChild(pe.audio);
  const pc = pe.pc;
  pc.onicecandidate = ev => {
    if (!ev.candidate) return;
    sendWS({ t:'rtc', kind:'ice', to:id, candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate });
  };
  pc.ontrack = ev => {
    pe.audio.srcObject = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
    pe.audio.muted = !peerAudible(id);   // 之前静音过就保持静音
    pe.audio.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') dropVoicePeer(id);
  };
  voicePeers.set(id, pe);
  return pe;
}

function dropVoicePeer(id){
  const pe = voicePeers.get(id); if (!pe) return;
  closeVoicePeer(pe); voicePeers.delete(id);
}

function attachMic(pe){
  if (pe.added || !micStream) return;
  micStream.getTracks().forEach(tr => pe.pc.addTrack(tr, micStream));
  pe.added = true;
}

function connectVoicePeer(id){
  if (!micOn || voicePeers.has(id)) return;
  const pe = getVoicePeer(id);
  attachMic(pe);
  pe.pc.createOffer()
    .then(o => pe.pc.setLocalDescription(o))
    .then(() => sendWS({ t:'rtc', kind:'offer', to:id, sdp:pe.pc.localDescription }))
    .catch(e => { console.warn('语音 offer 失败', e); dropVoicePeer(id); });
}

async function onRtc(msg){
  const from = Number(msg.from);
  if (!from || from === wsPlayerId) return;
  try {
    if (msg.kind === 'offer'){
      let pe = getVoicePeer(from);
      // 双方同时开麦会互相发 offer（glare）：id 大的一方直接重建连接再应答，
      // 避免 rollback 留下只发不收的残缺 transceiver
      if (pe.pc.signalingState === 'have-local-offer'){
        if (wsPlayerId > from){ dropVoicePeer(from); pe = getVoicePeer(from); }
        else return;
      }
      await pe.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      attachMic(pe);
      const ans = await pe.pc.createAnswer();
      await pe.pc.setLocalDescription(ans);
      sendWS({ t:'rtc', kind:'answer', to:from, sdp:pe.pc.localDescription });
    } else if (msg.kind === 'answer'){
      const pe = voicePeers.get(from); if (!pe) return;
      await pe.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
    } else if (msg.kind === 'ice'){
      const pe = voicePeers.get(from); if (!pe) return;
      await pe.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    }
  } catch (e){
    console.warn('语音信令处理失败', msg.kind, e);
  }
}

// 成员变化：开麦中给新人补连，走掉的人拆连
function syncVoicePeers(){
  if (players.size > MAX_VOICE_ROOM){
    if (micOn) stopMic(true);
    for (const id of voicePeers.keys()) dropVoicePeer(id);
    return;
  }
  for (const id of voicePeers.keys()) if (!players.has(id)) dropVoicePeer(id);
  if (!micOn) return;
  for (const id of players.keys()) if (id !== wsPlayerId && !voicePeers.has(id)) connectVoicePeer(id);
}

function onMicState(msg){
  const p = players.get(msg.id);
  if (p) p.mic = !!msg.on;
  updateMemberList();
}

if ($('micBtn')) $('micBtn').addEventListener('click', toggleMic);
if ($('silenceBtn')) $('silenceBtn').addEventListener('click', toggleMasterMute);
// 成员列表里的静音按钮（列表每帧重绘，用事件委托才稳）
if ($('memberList')) $('memberList').addEventListener('click', ev => {
  const btn = ev.target.closest && ev.target.closest('.mute-btn');
  if (btn) toggleMutePeer(btn.dataset.pid);
});
micLabel();
updateSilenceBtn();

// —— 背景音乐：默认开，浏览器不让自动出声时等第一次点按再起 ——
(function(){
  var bgm = document.getElementById('bgm');
  var btns = document.querySelectorAll('.bgm-btn');
  if (!bgm || !btns.length) return;
  bgm.volume = 0.25;
  var on = localStorage.getItem('snakeBgm') !== 'off';

  function txt(){
    return (typeof t === 'function') ? t(on ? 'bgmOn' : 'bgmOff') : (on ? '🎵 音乐：开' : '🔇 音乐：关');
  }
  function label(){
    var s = txt();
    for (var i = 0; i < btns.length; i++){
      btns[i].textContent = s;
      btns[i].title = s;
      btns[i].style.opacity = on ? '1' : '.6';
    }
  }
  function play(){
    if (!on) return;
    var p = bgm.play();
    if (p && p.catch) p.catch(function(){});
  }
  function apply(){ if (on) play(); else bgm.pause(); label(); }
  window.SnakeBgm = {
    enabled: function(){ return on; },
    set: function(v){
      on = !!v;
      try { localStorage.setItem('snakeBgm', on ? 'on' : 'off'); } catch (e) {}
      apply();
      return on;
    }
  };

  for (var i = 0; i < btns.length; i++){
    btns[i].addEventListener('click', function(){
      on = !on;
      localStorage.setItem('snakeBgm', on ? 'on' : 'off');
      apply();
    });
  }

  apply();
  // 自动播放被浏览器拦下时，第一次交互补一次
  ['pointerdown', 'keydown', 'touchstart'].forEach(function(ev){
    document.addEventListener(ev, function once(){
      if (on && bgm.paused) play();
      ['pointerdown', 'keydown', 'touchstart'].forEach(function(e){
        document.removeEventListener(e, once);
      });
    }, { passive: true });
  });
  // 切走页面就停，回来接着放
  document.addEventListener('visibilitychange', function(){
    if (document.hidden) bgm.pause(); else if (on) play();
  });
  window.addEventListener('snakelangchange', label);
})();

// 扩展浮窗关闭 / 收起 / 重新打开时打过来的控制消息
window.addEventListener('message', function (ev) {
  var t = ev.data && ev.data.type;
  if (!t || ev.source !== window.parent) return;   // 只认父框架（扩展浮窗）发来的
  if (t === 'snakeResumeAudio') return;
  if (t !== 'snakePauseAudio' && t !== 'snakeStopAudio') return;
  try {
    var b = document.getElementById('bgm');
    if (b) {
      b.pause();
      if (t === 'snakeStopAudio') b.currentTime = 0;
    }
  } catch (e) {}
  try { if (typeof micOn !== 'undefined' && micOn) stopMic(true); } catch (e) {}
});

// 重新打开浮窗接着放（用户自己关过音乐就保持关）
window.addEventListener('message', function (ev) {
  if (!ev.data || ev.data.type !== 'snakeResumeAudio') return;
  if (ev.source !== window.parent) return;
  try {
    if (localStorage.getItem('snakeBgm') === 'off') return;
    var b = document.getElementById('bgm');
    if (b && b.paused) { var p = b.play(); if (p && p.catch) p.catch(function () {}); }
  } catch (e) {}
});

// —— 头像设置 ——
async function shrinkToAvatar(file){
  const url = URL.createObjectURL(file);
  try{
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);   // jpeg 没有透明通道，先铺白底
    const k = Math.max(S / img.width, S / img.height);
    const w = img.width * k, h = img.height * k;
    g.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
    let q = 0.9, out = c.toDataURL('image/jpeg', q);
    while (out.length > 58000 && q > 0.4){ q -= 0.12; out = c.toDataURL('image/jpeg', q); }
    if (out.length > 68000) throw new Error('too big');
    return out;
  } finally { URL.revokeObjectURL(url); }
}
function paintAvPreview(){
  const box = $('avPreview'); if (!box) return;
  box.innerHTML = avHtml(authUser || '', 'av-lg');
}

// —— 头像框 ——
function frameName(f){
  const lang = (typeof getLang === 'function') ? getLang() : 'zh-CN';
  return (lang && lang.indexOf('zh') === 0) ? f.name : (f.nameEn || f.name);
}
let frameCatalog = [], frameOwned = new Set(), myFrame = 'none', myCoins = 0;
async function loadFrames(){
  const box = $('frameGrid'); if (!box) return;
  const r = await api('/api/frames');
  if (!r.ok) return;
  frameCatalog = r.frames || [];
  frameOwned = new Set(r.owned || []);
  myFrame = r.frame || 'none';
  myCoins = r.coins || 0;
  if (authUser) frCache.set(authUser, myFrame);
  const c = $('frameCoins'); if (c) c.textContent = fmtNum(myCoins);
  renderFrameGrid();
  paintAvPreview();
}
function renderFrameGrid(){
  const box = $('frameGrid'); if (!box) return;
  box.innerHTML = frameCatalog.map(f => {
    const has = frameOwned.has(f.id);
    const price = f.price > 0
      ? '<i>' + t('frameBuy', { n: f.price }) + '</i>'
      : '<i class="free">' + t('frameFree') + '</i>';
    return '<button type="button" class="frame-chip' + (f.id === myFrame ? ' on' : '') + '" data-id="' + f.id + '">' +
      avWrap(avInner(authUser || '', 'av-sm'), f.id, 'av-sm') +
      '<em>' + escHtml(frameName(f)) + '</em>' +
      (has ? '<i class="free">' + t('frameOwned') + '</i>' : price) +
      '</button>';
  }).join('');
  box.querySelectorAll('.frame-chip').forEach(b => {
    b.addEventListener('click', () => onFrameClick(b.dataset.id));
  });
}
async function onFrameClick(id){
  if (frameOwned.has(id)){
    const r = await api('/api/frame', { method:'POST', body: JSON.stringify({ id }) });
    if (!r.ok) return showToast(errMsg(r, t('frameLocked')));
    myFrame = id;
    if (authUser) frCache.set(authUser, id);
    renderFrameGrid(); paintAvPreview();
    showToast(t('frameEquipped'));
    refreshPlayers(); refreshFriends();
    return;
  }
  const f = frameCatalog.find(x => x.id === id);
  if (!f) return;
  if (!confirm(frameName(f) + ' · ' + t('frameBuy', { n: f.price }) + '？')) return;
  const r = await api('/api/frame/buy', { method:'POST', body: JSON.stringify({ id }) });
  if (!r.ok) return showToast(errMsg(r, t('noEnoughCoins')));
  myCoins = r.coins || 0;
  frameOwned = new Set(r.owned || []);
  myFrame = r.frame || id;
  if (authUser) frCache.set(authUser, myFrame);
  const c = $('frameCoins'); if (c) c.textContent = fmtNum(myCoins);
  renderFrameGrid(); paintAvPreview();
  showToast(t('frameBuyOk'));
}
async function saveAvatar(av){
  const r = await api('/api/avatar', { method: 'POST', body: JSON.stringify({ av }) });
  if (!r.ok){ showToast(errMsg(r, t('avatarFail'))); return false; }
  if (av) avCache.set(authUser, av); else avCache.delete(authUser);
  paintAvPreview();
  showToast(av && r.pending ? t('avatarPending') : t('avatarSaved'));
  refreshPlayers(); refreshFriends();
  if (typeof renderLeaderboard === 'function' && typeof lastRank !== 'undefined') renderLeaderboard(lastRank);
  return true;
}
if ($('avPickBtn')) $('avPickBtn').addEventListener('click', () => $('avFile').click());
if ($('avFile')) $('avFile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)){ showToast(t('avatarFail')); return; }
  try { await saveAvatar(await shrinkToAvatar(f)); }
  catch (_) { showToast(t('avatarFail')); }
});
if ($('avResetBtn')) $('avResetBtn').addEventListener('click', () => saveAvatar(''));
window.addEventListener('snakelangchange', () => { paintAvPreview(); renderFrameGrid(); });
paintAvPreview();


// 密码框显示/隐藏切换（眼睛图标）
(function(){
  var EYE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c7 0 11 7 11 7a21.8 21.8 0 0 1-3.16 4.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
  var PWD_L = {
    en: { show: 'Show password', hide: 'Hide password' },
    'zh-CN': { show: '显示密码', hide: '隐藏密码' },
    'zh-TW': { show: '顯示密碼', hide: '隱藏密碼' },
    ja: { show: 'パスワードを表示', hide: 'パスワードを隠す' },
    ko: { show: '비밀번호 표시', hide: '비밀번호 숨기기' }
  };
  function pwdLang(){
    var l = '';
    try { l = String((window.getLang && window.getLang()) || document.documentElement.lang || ''); } catch (e) {}
    if (!l) { try { l = String(navigator.language || ''); } catch (e) {} }
    if (l.indexOf('zh-TW') === 0 || l.indexOf('zh-HK') === 0) return 'zh-TW';
    if (l.indexOf('zh') === 0) return 'zh-CN';
    if (l.indexOf('ja') === 0) return 'ja';
    if (l.indexOf('ko') === 0) return 'ko';
    return 'en';
  }
  function pwdLabel(show){
    var d = PWD_L[pwdLang()] || PWD_L.en;
    return show ? d.hide : d.show;
  }
  function setEye(btn, show){
    btn.innerHTML = show ? EYE_OFF : EYE;
    btn.title = pwdLabel(show);
    btn.setAttribute('aria-label', btn.title);
    btn.classList.toggle('on', show);
  }
  function enhancePwd(inp){
    if (!inp || inp.dataset.pwdEye) return;
    inp.dataset.pwdEye = '1';
    var wrap = document.createElement('div');
    wrap.className = 'pwd-wrap' + (inp.classList.contains('hidden') ? ' hidden' : '');
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pwd-eye';
    wrap.appendChild(btn);
    setEye(btn, false);
    btn.addEventListener('click', function(e){
      e.preventDefault();
      var show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      setEye(btn, show);
    });
  }
  function refreshEyes(){
    Array.prototype.forEach.call(document.querySelectorAll('.pwd-eye'), function(btn){
      var inp = btn.parentNode && btn.parentNode.querySelector('input');
      if (inp) setEye(btn, inp.type !== 'password');
    });
  }
  function init(){
    Array.prototype.forEach.call(document.querySelectorAll('input[type="password"]'), enhancePwd);
  }
  window.addEventListener('snakelangchange', refreshEyes);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// 注册推荐密码：随机取 10 个 0-9 数字 → SHA-256 → 截取 32 位十六进制作为密码
(function(){
  if (!$('genPassBtn') || !$('authPass')) return;
  function randDigit(){
    var a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return String(a[0] % 10);
  }
  function toHex(buf){
    return Array.prototype.map.call(new Uint8Array(buf), function(b){ return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  $('genPassBtn').addEventListener('click', async function(){
    var btn = this;
    var digits = '';
    for (var i = 0; i < 10; i++) digits += randDigit();
    try {
      var hash = toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(digits)));
      var pwd = hash.split('').filter(function(ch, i){ return i % 2 === 0; }).join('');   // 隔一个字符取一个（第 1、3、5…位），共 32 位
      var inp = $('authPass');
      inp.value = pwd;
      inp.type = 'text';              // 直接明文显示，方便用户记下来
      var eye = inp.closest('.pwd-wrap') && inp.closest('.pwd-wrap').querySelector('.pwd-eye');
      if (eye) { eye.dispatchEvent(new Event('snakelangchange', { bubbles: true })); }
      btn.dataset.genDone = '1';
      btn.textContent = tt('genPassDone', '🎲 数字 {d} → SHA-256（已填入）').replace('{d}', digits);
      inp.focus();
    } catch (e) {
      inp.value = digits + digits + digits;   // 极端环境不支持 WebCrypto 时退化为 30 位数字
      inp.type = 'text';
    }
  });
})();
// asset rev 2026-12-23: refresh promo videos with public mega room
