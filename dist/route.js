'use strict';
/*
 * 路径式路由（play.html / mobile.html 共用）
 *   /play/login            登录
 *   /play/signup           注册
 *   /play/home             大厅
 *   /play/room/<房间名>     直接进房间
 *   /play/room/onlyme      单人房（固定地址，不进房间列表）
 *   /play/room/campaign    闯关模式（固定地址，直接开闯关）
 *   /play/#<用户名>         私聊窗口
 *   /play/#group+<群名>     群聊窗口
 * 手机版把 play 换成 mobile，其余完全一样。
 * 只负责「地址 → 界面」和「界面 → 地址」两个方向，不改任何业务逻辑。
 */
(function(global){
  var m = location.pathname.match(/\/(play|mobile)(?=\/|$)/);
  // 直接用 play.html / mobile.html 打开时也要能判断归属
  var kind = m ? m[1] : (/mobile\.html?$/.test(location.pathname) ? 'mobile' : 'play');

  // 语言前缀：/zh-CN/play/home 里的 zh-CN，没写就没有
  function langOf(pathname){
    var hit = String(pathname || '').match(/\/(play|mobile)(?=\/|$)/);
    if (!hit) return '';
    var before = String(pathname).slice(0, hit.index).replace(/^\/+|\/+$/g, '');
    if (!before) return '';
    var first = before.split('/')[0];
    return /^[A-Za-z]{2}(-[A-Za-z]{2,4})?$/.test(first) ? first : '';
  }

  function makeBase(lang){ return (lang ? '/' + lang : '') + '/' + kind; }

  var base = makeBase(langOf(location.pathname));

  // 地址里没写语言就按当前语言补一段，保证地址栏一直是 /zh-CN/play/home 这种
  if (!langOf(location.pathname) && !global.SNAKE_STATIC && typeof global.getLang === 'function'){
    var curLang = global.getLang();
    var at = location.pathname.search(/\/(play|mobile)(?=\/|$)/);
    if (curLang && at >= 0){
      base = makeBase(curLang);
      try {
        history.replaceState(history.state, '', location.pathname.slice(0, at) + '/' + curLang + location.pathname.slice(at) + location.search + location.hash);
      } catch (e) {}
    }
  }

  var authed = false;      // 登录态是否已知且已登录
  var started = false;     // ready() 是否已经调用过
  var pending = null;      // 登录前记下的目标（房间/私聊/群聊）
  var roomCache = null;    // 最近一次收到的房间列表
  var wantRoom = null;     // 等待房间列表出现后再进的房间名

  function pathOf(p){
    if (p == null || p === '') return base;
    return base + (p.charAt(0) === '/' ? p : '/' + p);
  }

  function go(p, replace){
    // 静态托管（GitHub Pages）没有服务器重写，/play/xxx 这种地址刷新会 404，
    // 这种模式下只切界面、不改地址栏
    if (global.SNAKE_STATIC) return;
    var url = pathOf(p) + location.search;
    try {
      if (replace) history.replaceState({ snake: 1 }, '', url);
      else history.pushState({ snake: 1 }, '', url);
    } catch (e) {}
  }

  function goHash(h, replace){
    if (global.SNAKE_STATIC){
      try { history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : '')); } catch (e) {}
      return;
    }
    var url = location.pathname + location.search + (h ? '#' + h : '');
    try {
      if (replace) history.replaceState({ snake: 1 }, '', url);
      else history.pushState({ snake: 1 }, '', url);
    } catch (e) {}
  }

  // 解析当前地址。view 为 auth 视图名或 home / room
  function parse(){
    var p = location.pathname, rest = '';
    if (p.indexOf(base) === 0) rest = p.slice(base.length);
    rest = rest.replace(/^\/+/, '').replace(/\/+$/, '');
    var view = 'home', room = null, dm = null, group = null;
    if (rest === 'login' || rest === 'signin') view = 'login';
    else if (rest === 'signup' || rest === 'register') view = 'signup';
    else if (rest.indexOf('room/') === 0){
      view = 'room';
      try { room = decodeURIComponent(rest.slice(5)); } catch (e) { room = rest.slice(5); }
    }
    var h = String(location.hash || '').replace(/^#/, '');
    if (h){
      try { h = decodeURIComponent(h); } catch (e) {}
      if (h.indexOf('group+') === 0) group = h.slice(6);
      // 与面板锚点重名的用户名（如 settings）私聊时用 dm+<用户名>，避免和 #settings 冲突
      else if (h.indexOf('dm+') === 0) dm = h.slice(3) || null;
      // 这些 hash 是面板自己的锚点，不是用户名，别当成私聊目标
      else if (h !== 'solo' && h !== 'store' && h !== 'shop' && h !== 'settings') dm = h;
    }
    return { view: view, room: room, dm: dm, group: group };
  }

  function setAuthTab(tab){
    if (typeof global.setAuthTab === 'function') global.setAuthTab(tab === 'register' ? 'register' : 'login');
  }

  // 私聊地址里的用户名片段；和面板锚点重名时加 dm+ 前缀
  function dmHash(user){
    var enc = encodeURIComponent(user);
    if (user === 'solo' || user === 'store' || user === 'shop' || user === 'settings') return 'dm+' + enc;
    return enc;
  }

  // 单人房 / 闯关模式的固定地址尾巴：/play/room/onlyme、/play/room/campaign
  var SOLO_SLUG = 'onlyme';
  var CAMPAIGN_SLUG = 'campaign';

  // 房间列表里有同名房间就直接进；没有就等下一次列表
  function tryJoin(name){
    if (!name) return false;
    // 单人房和闯关模式不是真房间，不在列表里，直接开局
    var slug = String(name).toLowerCase();
    if (slug === SOLO_SLUG){
      if (typeof global.startSolo !== 'function') return false;
      try { global.startSolo(); return true; } catch (e) { return false; }
    }
    if (slug === CAMPAIGN_SLUG){
      if (typeof global.startCampaign !== 'function') return false;
      try { global.startCampaign(); return true; } catch (e) { return false; }
    }
    if (!roomCache) return false;
    var want = String(name).toLowerCase();
    for (var i = 0; i < roomCache.length; i++){
      var r = roomCache[i];
      if (r && String(r.name).toLowerCase() === want){
        try { joinRoom(r); } catch (e) { return false; }
        return true;
      }
    }
    return false;
  }

  // 地址只写到 /play（或 /play/），没带具体页面
  function isBareBase(){
    var p = location.pathname;
    if (p.indexOf(base) !== 0) return false;
    return p.slice(base.length).replace(/^\/+|\/+$/g, '') === '';
  }

  // 地址 → 界面
  function enter(fromPop){
    if (!started) return;
    var r = parse();

    if (!authed){
      setAuthTab(r.view === 'signup' ? 'register' : 'login');
      if (typeof showPanel === 'function' && currentPanel !== 'auth') showPanel('auth');
      pending = (r.room || r.dm || r.group) ? r : null;
      // 光写 /zh-CN/play 的补成 /zh-CN/play/login，地址栏和看到的页面对得上
      if (r.view === 'home' && !r.room && !r.dm && !r.group && isBareBase()) go('/login', true);
      return;
    }

    // 已经登录还停在登录/注册页：直接进大厅
    if (r.view === 'login' || r.view === 'signup'){
      go('/home', true);
      if (currentPanel !== 'game') showPanel('lobby');
      return;
    }

    // 登录状态下光写 /zh-CN/play 的补成 /zh-CN/play/home
    if (r.view === 'home' && !r.room && !r.dm && !r.group && isBareBase()) go('/home', true);

    // 回车/回退键从房间退回：当作离开房间
    if (currentPanel === 'game' && !r.room && fromPop){
      if (typeof sendWS === 'function') sendWS({ t: 'leave_room' });
      if (typeof myRoom !== 'undefined') myRoom = null;
      showPanel('lobby');
    }

    if (r.room){
      if (currentPanel !== 'game'){
        wantRoom = null;
        if (!tryJoin(r.room)){ wantRoom = r.room; if (currentPanel !== 'lobby') showPanel('lobby'); }
      }
      return;
    }
    wantRoom = null;

    if (r.dm && currentPanel !== 'game'){
      if (typeof openDm === 'function' && (typeof dmWith === 'undefined' || dmWith !== r.dm)) openDm(r.dm);
      return;
    }
    if (r.group && currentPanel !== 'game'){
      if (global.Groups && global.Groups.openByName) global.Groups.openByName(r.group);
    }
  }

  // 界面 → 地址
  var Router = {
    base: base,

    // 登录态确定后调用（true=已登录）
    ready: function(ok){
      authed = !!ok;
      started = true;
      var r = parse();
      // 登录前记住的目标优先，但只认当前地址仍是登录页的情况
      if (authed && pending && (r.view === 'login' || r.view === 'home') && (pending.room || pending.dm || pending.group)){
        var p = pending; pending = null;
        if (p.room) go('/room/' + encodeURIComponent(p.room), true);
        else if (p.dm){ go('/home', true); goHash(dmHash(p.dm), true); }
        else if (p.group){ go('/home', true); goHash('group+' + encodeURIComponent(p.group), true); }
      }
      enter(false);
    },

    // renderRooms() 拿到列表后调用
    rooms: function(items){
      roomCache = items || [];
      if (wantRoom && authed){
        var name = wantRoom;
        if (tryJoin(name)) wantRoom = null;
      }
    },

    joined: function(name){
      if (!name) return;
      go('/room/' + encodeURIComponent(name), true);
    },

    left: function(){ go('/home', true); },

    dm: function(user){
      if (!user) return;
      goHash(dmHash(user), true);
    },

    dmClosed: function(){ goHash('', true); },

    group: function(name){
      if (!name) return;
      goHash('group+' + encodeURIComponent(name), true);
    },

    groupClosed: function(){ goHash('', true); },

    to: function(p, replace){ go(p, replace); },

    hash: function(h){ goHash(h, true); },

    // 切语言时把前缀换掉，地址栏跟着变（/zh-CN/play/home）
    setLang: function(code){
      var r = parse();
      var next = makeBase(code);
      if (next === base){ return; }
      base = next;
      Router.base = next;
      if (global.SNAKE_STATIC) return;
      var target = '/home';
      if (r.view === 'login') target = '/login';
      else if (r.view === 'signup') target = '/signup';
      else if (r.view === 'room' && r.room) target = '/room/' + encodeURIComponent(r.room);
      go(target, true);
      if (r.dm) goHash(encodeURIComponent(r.dm), true);
      else if (r.group) goHash('group+' + encodeURIComponent(r.group), true);
    },

    // 登录 / 注销 / 掉线时同步地址
    login: function(){ authed = true; started = true; enter(false); },
    logout: function(){
      authed = false;
      pending = null; roomCache = null; wantRoom = null;
      go('/login', true);
    }
  };

  global.Router = Router;

  global.addEventListener('popstate', function(){ enter(true); });
  global.addEventListener('hashchange', function(){
    // 群聊面板自己会改 hash，只在面板没开时才当导航处理
    if (global.Groups && global.Groups.isOpen && global.Groups.isOpen()) return;
    enter(false);
  });
})(window);
