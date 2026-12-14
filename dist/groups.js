/* 群组面板：桌面端和手机端共用，自带样式与文案，不依赖页面既有结构 */
(function(){
  'use strict';

  var DICT = {
    'zh-CN': {
      group:'群组', create:'创建群', createPh:'输入群名（1-16 字）',
      search:'搜索', searchPh:'群名或群号', myGroups:'我的群',
      noGroups:'还没有加入任何群', owner:'群主', people:'人', enter:'进入', back:'返回',
      send:'发送', sendPh:'说点什么…', manage:'成员管理', requests:'入群申请',
      agree:'同意', reject:'拒绝', kick:'踢出', addFriend:'加好友',
      leave:'退出群', dissolve:'解散群', me:'我', joined:'已加入', applied:'已申请',
      apply:'申请加入', created:'群创建好了', reqSent:'申请已发送，等群主同意',
      kicked:'你被移出群聊', dissolved:'群已解散', reqArrived:'{name} 申请加入「{group}」',
      emptyChat:'还没有人说话，打个招呼吧', notFound:'没搜到群', confirmDissolve:'确定解散「{name}」？解散后记录都会消失',
      confirmLeave:'确定退出「{name}」？', maxTip:'每人最多创建 5 个群，请先删除几个群', youAreOwner:'你是群主',
      recall:'撤回', recalled:'撤回了一条消息', recallFail:'撤回失败',
      imgOnly:'只能贴图片', imgBig:'图片超过 4 MB', imgUp:'图片上传中…', imgFail:'图片上传失败'
    },
    'zh-TW': {
      group:'群組', create:'建立群組', createPh:'輸入群組名稱（1-16 字）',
      search:'搜尋', searchPh:'群組名稱或群組號', myGroups:'我的群組',
      noGroups:'還沒有加入任何群組', owner:'群主', people:'人', enter:'進入', back:'返回',
      send:'傳送', sendPh:'說點什麼…', manage:'成員管理', requests:'入群申請',
      agree:'同意', reject:'拒絕', kick:'踢出', addFriend:'加好友',
      leave:'退出群組', dissolve:'解散群組', me:'我', joined:'已加入', applied:'已申請',
      apply:'申請加入', created:'群組建立好了', reqSent:'申請已送出，等群主同意',
      kicked:'你被移出群組', dissolved:'群組已解散', reqArrived:'{name} 申請加入「{group}」',
      emptyChat:'還沒有人說話，打個招呼吧', notFound:'沒搜到群組', confirmDissolve:'確定解散「{name}」？解散後記錄都會消失',
      confirmLeave:'確定退出「{name}」？', maxTip:'每人最多建立 5 個群組，請先刪除幾個群組', youAreOwner:'你是群主',
      recall:'收回', recalled:'收回了一則訊息', recallFail:'收回失敗',
      imgOnly:'只能貼圖片', imgBig:'圖片超過 4 MB', imgUp:'圖片上傳中…', imgFail:'圖片上傳失敗'
    },
    'en': {
      group:'Groups', create:'Create', createPh:'Group name (1-16 chars)',
      search:'Search', searchPh:'Group name or ID', myGroups:'My groups',
      noGroups:'You have not joined any group yet', owner:'Owner', people:'members', enter:'Open', back:'Back',
      send:'Send', sendPh:'Say something…', manage:'Members', requests:'Join requests',
      agree:'Accept', reject:'Reject', kick:'Remove', addFriend:'Add friend',
      leave:'Leave', dissolve:'Delete group', me:'Me', joined:'Joined', applied:'Requested',
      apply:'Request to join', created:'Group created', reqSent:'Request sent, waiting for the owner',
      kicked:'You were removed from the group', dissolved:'The group was deleted',
      reqArrived:'{name} wants to join "{group}"', emptyChat:'No messages yet, say hi!',
      notFound:'No group found', confirmDissolve:'Delete "{name}"? All messages will be lost',
      confirmLeave:'Leave "{name}"?', maxTip:'You can own at most 5 groups, please delete some first', youAreOwner:'You are the owner',
      recall:'Recall', recalled:'recalled a message', recallFail:'Recall failed',
      imgOnly:'Only images can be pasted', imgBig:'Image is larger than 4 MB', imgUp:'Uploading image…', imgFail:'Image upload failed'
    }
  };

  function langKey(){
    var l = (typeof window.getLang === 'function') ? window.getLang() : '';
    l = String(l || '');
    if (l.indexOf('zh-tw') === 0 || l.indexOf('zh-hk') === 0) return 'zh-TW';
    if (l.indexOf('zh') === 0) return 'zh-CN';
    return l ? 'en' : 'zh-CN';
  }
  function T(k, vars){
    // 优先用主站 i18n（lang-late.js 里补了 grp_ 前缀的 8 种语言），没有就回落到本模块自带的三语
    if (typeof window.t === 'function'){
      var s2 = window.t('grp_' + k, vars);
      if (s2 && s2 !== 'grp_' + k) return s2;
    }
    var d = DICT[langKey()] || DICT['zh-CN'];
    var s = d[k] !== undefined ? d[k] : DICT['zh-CN'][k];
    if (vars) for (var key in vars) s = s.split('{' + key + '}').join(vars[key]);
    return s === undefined ? k : s;
  }
  function toast(msg){
    if (typeof window.showToast === 'function') window.showToast(msg);
  }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function token(){ return localStorage.getItem('snakeToken') || ''; }
  function meName(){ return localStorage.getItem('snakeUser') || ''; }

  async function api(path, body){
    var tk = token();
    var opt = { method: body === undefined ? 'GET' : 'POST', credentials:'include', headers:{} };
    if (tk) opt.headers['Authorization'] = 'Bearer ' + tk;
    if (body !== undefined) opt.headers['Content-Type'] = 'application/json', opt.body = JSON.stringify(body);
    try {
      var r = await fetch(path, opt);
      return await r.json();
    } catch (e){ return { ok:false, msg:(typeof window.t === 'function' ? window.t('networkError') : '网络错误') }; }
  }
  var RAW_MSG = { '未登录':'loginNeeded', '群不存在':'grp_notFound', '你不是群成员':'loginNeeded' };
  function errText(r, fallback){
    if (typeof window.t === 'function'){
      if (r && r.key){
        var s = window.t(r.key);
        if (s && s !== r.key) return s;
      }
      if (r && r.msg && RAW_MSG[r.msg]){
        var s2 = window.t(RAW_MSG[r.msg]);
        if (s2 && s2.indexOf('loginNeeded') !== 0) return s2;
      }
    }
    return (r && r.msg) || fallback || '';
  }

  var CSS = ''
    + '.grp-mask{position:fixed;inset:0;background:rgba(6,10,20,.55);display:flex;align-items:center;justify-content:center;z-index:9000;}'
    + '.grp-box{width:min(560px,94vw);max-height:84vh;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:#141a26;color:#e8ecf6;border:1px solid #2a3550;box-shadow:0 24px 60px rgba(0,0,0,.45);font-size:14px;}'
    + 'html[data-theme="light"] .grp-box{background:#fff;color:#1b2437;border-color:#dbe6f7;box-shadow:0 24px 60px rgba(40,60,110,.18);}'
    + '.grp-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #2a3550;font-weight:600;}'
    + 'html[data-theme="light"] .grp-head{border-color:#e5ecf8;}'
    + '.grp-head .grow{flex:1;}'
    + '.grp-x{border:0;background:transparent;color:inherit;font-size:20px;cursor:pointer;line-height:1;}'
    + '.grp-body{padding:12px 14px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:10px;}'
    + '.grp-row{display:flex;gap:8px;}'
    + '.grp-row input{flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid #2a3550;background:#0f1520;color:inherit;font-size:14px;}'
    + 'html[data-theme="light"] .grp-row input{background:#f7f9ff;border-color:#dbe6f7;}'
    + '.grp-btn{padding:8px 12px;border-radius:8px;border:1px solid #35507a;background:#1d2a44;color:#dce6fb;cursor:pointer;font-size:13px;white-space:nowrap;}'
    + 'html[data-theme="light"] .grp-btn{background:#eef4ff;border-color:#cfe0f8;color:#1d4ed8;}'
    + '.grp-btn.primary{background:#2f6df6;border-color:#2f6df6;color:#fff;}'
    + '.grp-btn.danger{background:#3a1b22;border-color:#7b2d3a;color:#ffb4c0;}'
    + '.grp-btn:disabled{opacity:.5;cursor:default;}'
    + '.grp-title{font-size:12px;opacity:.7;margin-top:4px;}'
    + '.grp-item{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;border:1px solid #2a3550;background:#111828;}'
    + 'html[data-theme="light"] .grp-item{background:#f7f9ff;border-color:#e2ebf9;}'
    + '.grp-item .name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.grp-msgs{flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:4px 2px;min-height:180px;max-height:44vh;}'
    + '.grp-msg{max-width:82%;padding:7px 10px;border-radius:10px;background:#1b2740;word-break:break-word;}'
    + 'html[data-theme="light"] .grp-msg{background:#eef3fb;}'
    + '.grp-msg.mine{align-self:flex-end;background:#2f6df6;color:#fff;}'
    + '.grp-msg .who{font-size:11px;opacity:.65;margin-bottom:2px;}'
    + '.grp-msg.mine .who{opacity:.85;}'
    + '.grp-recall{margin-left:8px;border:0;background:transparent;color:inherit;opacity:.5;font-size:11px;cursor:pointer;padding:0;text-decoration:underline;}'
    + '.grp-recall:hover{opacity:.9;}'
    + '.grp-msg.recalled{opacity:.6;font-style:italic;background:transparent;border:1px dashed #3a4a6b;}'
    + '.grp-img{display:block;max-width:100%;max-height:320px;border-radius:8px;margin:2px 0;cursor:zoom-in;}'
    + 'html[data-theme="light"] .grp-msg.recalled{background:transparent;border-color:#c9d7ee;}'
    + '.grp-msg .rt .katex-display{overflow-x:auto;overflow-y:hidden;margin:4px 0;}'
    + '.grp-msg .rt pre.rt-code{margin:4px 0;padding:6px 8px;border-radius:6px;background:rgba(0,0,0,.28);overflow-x:auto;font-size:12px;}'
    + 'html[data-theme="light"] .grp-msg .rt pre.rt-code{background:rgba(15,25,50,.06);}'
    + '.grp-msg .rt a{color:#8fc0ff;}'
    + 'html[data-theme="light"] .grp-msg .rt a{color:#1d4ed8;}'
    + '.grp-msg.mine .rt a{color:#dce8ff;}'
    + '.grp-msg .rt .rt-inline{padding:1px 4px;border-radius:4px;background:rgba(0,0,0,.22);font-size:12px;}'
    + 'html[data-theme="light"] .grp-msg .rt .rt-inline{background:rgba(15,25,50,.08);}'
    + '.grp-msg .rt .rt-strike{text-decoration:line-through;opacity:.8;}'
    + '.grp-msg .rt .rt-quote{display:inline-block;padding-left:6px;border-left:2px solid currentColor;opacity:.85;}'
    + '.grp-empty{opacity:.6;text-align:center;padding:24px 0;}'
    + '.grp-send{display:flex;gap:8px;padding-top:6px;}'
    + '.grp-send input{flex:1;min-width:0;padding:9px 10px;border-radius:8px;border:1px solid #2a3550;background:#0f1520;color:inherit;}'
    + 'html[data-theme="light"] .grp-send input{background:#f7f9ff;border-color:#dbe6f7;}'
    + '.grp-enter{margin-left:8px;font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid #35507a;background:#1d2a44;color:#dce6fb;cursor:pointer;}'
    + 'html[data-theme="light"] .grp-enter{background:#eef4ff;border-color:#cfe0f8;color:#1d4ed8;}'
    + '@media (max-width:520px){.grp-box{width:100vw;height:100%;max-height:100%;border-radius:0;} .grp-msgs{max-height:none;}}';

  function injectCss(){
    if (document.getElementById('grpStyle')) return;
    var st = document.createElement('style');
    st.id = 'grpStyle';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  var mask = null, root = null, curGroup = null, chatTimer = null, pendingReq = 0;

  function close(){
    if (mask && window.Router) Router.groupClosed();
    if (mask) mask.remove();
    mask = null; root = null; curGroup = null;
    if (chatTimer){ clearInterval(chatTimer); chatTimer = null; }
    pendingReq = 0;
  }

  function shell(){
    var m = document.createElement('div');
    m.className = 'grp-mask';
    m.innerHTML = '<div class="grp-box"><div class="grp-head"><span class="grow" data-role="title"></span>'
      + '<button class="grp-x" data-role="close">×</button></div><div class="grp-body" data-role="body"></div></div>';
    m.addEventListener('click', function(e){ if (e.target === m) close(); });
    m.querySelector('[data-role="close"]').onclick = close;
    document.body.appendChild(m);
    mask = m;
    root = m.querySelector('.grp-box');
    return m;
  }

  function head(title){
    root.querySelector('[data-role="title"]').textContent = title;
  }

  async function renderList(){
    var body = root.querySelector('[data-role="body"]');
    head(T('group'));
    body.innerHTML = '<div class="grp-row"><input data-role="newName" maxlength="16" placeholder="' + esc(T('createPh')) + '">'
      + '<button class="grp-btn primary" data-role="create">' + esc(T('create')) + '</button></div>'
      + '<div class="grp-row"><input data-role="q" placeholder="' + esc(T('searchPh')) + '">'
      + '<button class="grp-btn" data-role="find">' + esc(T('search')) + '</button></div>'
      + '<div class="grp-title">' + esc(T('myGroups')) + '</div><div data-role="list" class="grp-list"><div class="grp-empty">…</div></div>'
      + '<div data-role="found"></div>';

    body.querySelector('[data-role="create"]').onclick = async function(){
      var input = body.querySelector('[data-role="newName"]');
      var name = (input.value || '').trim();
      if (!name) return toast(T('createPh'));
      var r = await api('/api/group/create', { name: name });
      if (!r.ok) return toast(errText(r, T('maxTip')));
      input.value = '';
      toast(T('created'));
      renderList();
    };
    body.querySelector('[data-role="find"]').onclick = async function(){
      var q = (body.querySelector('[data-role="q"]').value || '').trim();
      var box = body.querySelector('[data-role="found"]');
      if (!q){ box.innerHTML = ''; return; }
      var r = await api('/api/group/find', { q: q });
      var items = (r && r.items) || [];
      if (!items.length){ box.innerHTML = '<div class="grp-empty">' + esc(T('notFound')) + '</div>'; return; }
      box.innerHTML = '<div class="grp-title">' + esc(T('search')) + '</div>';
      items.forEach(function(g){
        var row = document.createElement('div');
        row.className = 'grp-item';
        var label = g.joined ? T('joined') : (g.applied ? T('applied') : T('apply'));
        row.innerHTML = '<span class="name">' + esc(g.name) + ' · ' + g.count + ' ' + esc(T('people')) + '</span>';
        var b = document.createElement('button');
        b.className = 'grp-btn';
        b.textContent = label;
        b.disabled = g.joined || g.applied;
        b.onclick = async function(){
          var rr = await api('/api/group/apply', { id: g.id });
          if (!rr.ok) return toast(errText(rr));
          toast(rr.already ? T('joined') : (rr.applied ? T('applied') : T('reqSent')));
          b.disabled = true; b.textContent = T('applied');
        };
        row.appendChild(b);
        box.appendChild(row);
      });
    };

    var listBox = body.querySelector('[data-role="list"]');
    var r = await api('/api/groups');
    if (!r.ok){ listBox.innerHTML = '<div class="grp-empty">' + esc(errText(r)) + '</div>'; return; }
    var groups = r.items || [];
    if (!groups.length){ listBox.innerHTML = '<div class="grp-empty">' + esc(T('noGroups')) + '</div>'; return; }
    listBox.innerHTML = '';
    groups.forEach(function(g){
      var row = document.createElement('div');
      row.className = 'grp-item';
      row.innerHTML = '<span class="name">' + esc(g.name) + ' · ' + g.count + ' ' + esc(T('people'))
        + (g.isOwner ? ' · ' + esc(T('owner')) : '') + '</span>';
      if (g.reqs){ var badge = document.createElement('span'); badge.className = 'grp-title'; badge.textContent = T('requests') + ' ' + g.reqs; row.appendChild(badge); }
      var b = document.createElement('button');
      b.className = 'grp-btn'; b.textContent = T('enter');
      b.onclick = function(){ openGroup(g.id); };
      row.appendChild(b);
      listBox.appendChild(row);
    });
  }

  // ---------- 聊天里的图片 ----------
  var IMG_TOKEN = /!\[[^\]]*\]\((\/u\/[A-Za-z0-9]+\.[A-Za-z0-9]{2,5})\)/g;

  function mountText(el, t){
    if (window.RichText) window.RichText.mount(el, t);
    else el.textContent = t;
  }

  function renderBody(body, raw){
    raw = String(raw == null ? '' : raw);
    if (raw.indexOf('(/u/') < 0){ mountText(body, raw); return; }
    var re = new RegExp(IMG_TOKEN.source, 'g'), m, last = 0, hit = false;
    while ((m = re.exec(raw))){
      hit = true;
      var pre = raw.slice(last, m.index);
      if (pre.trim()){
        var p = document.createElement('div');
        p.className = 'tb';
        body.appendChild(p);
        mountText(p, pre);
      }
      var img = document.createElement('img');
      img.className = 'grp-img';
      img.loading = 'lazy';
      img.alt = '';
      img.src = m[1];
      img.onclick = function(){ window.open(this.src, '_blank'); };
      body.appendChild(img);
      last = m.index + m[0].length;
    }
    if (!hit){ mountText(body, raw); return; }
    var rest = raw.slice(last);
    if (rest.trim()){
      var r2 = document.createElement('div');
      r2.className = 'tb';
      body.appendChild(r2);
      mountText(r2, rest);
    }
  }

  function readDataURL(f){
    return new Promise(function(rs, rj){
      var r = new FileReader();
      r.onload = function(){ rs(String(r.result)); };
      r.onerror = function(){ rj(new Error('read')); };
      r.readAsDataURL(f);
    });
  }

  async function shrinkPic(f){
    if (!/^image\/(png|jpeg)$/i.test(String(f.type || '')) || f.size <= 300 * 1024) return f;
    var img;
    try {
      img = await new Promise(function(rs, rj){
        var i = new Image(), u = URL.createObjectURL(f);
        i.onload = function(){ URL.revokeObjectURL(u); rs(i); };
        i.onerror = function(){ URL.revokeObjectURL(u); rj(new Error('img')); };
        i.src = u;
      });
    } catch (e){ return f; }
    var w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return f;
    if (w > 1280){ h = Math.max(1, Math.round(h * 1280 / w)); w = 1280; }
    var q = 0.85, out = null;
    for (var i = 0; i < 4; i++){
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      out = await new Promise(function(rs){ try { cv.toBlob(rs, 'image/jpeg', q); } catch (e){ rs(null); } });
      if (!out) return f;
      if (out.size <= 400 * 1024) break;
      if (q > 0.6) q -= 0.12;
      else { w = Math.max(160, Math.round(w * 0.8)); h = Math.max(90, Math.round(h * 0.8)); }
    }
    if (!out || out.size >= f.size) return f;
    return new File([out], 'pic.jpg', { type: 'image/jpeg' });
  }

  async function upPic(file, input){
    var t = String(file.type || '');
    if (!/^image\/(png|jpeg|gif|webp)$/i.test(t)) return toast(T('imgOnly'));
    try { file = await shrinkPic(file); } catch (e){}
    if (file.size > 4 * 1024 * 1024) return toast(T('imgBig'));
    toast(T('imgUp'));
    var d = null;
    try { d = await api('/api/forum/upload', { type: String(file.type || t), data: await readDataURL(file) }); } catch (e){}
    if (!d || !d.url) return toast(T('imgFail'));
    var tk = '![](' + d.url + ')';
    var v = input.value || '';
    input.value = (v && !/\s$/.test(v) ? v + ' ' : v) + tk + ' ';
    input.focus();
  }

  function bindPaste(input){
    if (!input) return;
    input.addEventListener('paste', function(e){
      var files = Array.prototype.slice.call((e.clipboardData && e.clipboardData.files) || []);
      if (files.length){
        e.preventDefault();
        upPic(files[0], input);
        return;
      }
      var txt = String((e.clipboardData && e.clipboardData.getData('text/plain')) || '').trim();
      var m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(txt);
      if (!m) return;
      e.preventDefault();
      try {
        var bin = atob(m[2].replace(/\s/g, ''));
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        var blob = new Blob([arr], { type: m[1].toLowerCase() });
        upPic(new File([blob], 'paste.' + (m[1].split('/')[1] || 'png'), { type: m[1].toLowerCase() }), input);
      } catch (err){ toast(T('imgFail')); }
    });
    input.addEventListener('dragover', function(e){ e.preventDefault(); });
    input.addEventListener('drop', function(e){
      var files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      e.preventDefault();
      upPic(files[0], input);
    });
  }

  function renderMsg(m){
    var mine = m.from === meName();
    var div = document.createElement('div');
    div.className = 'grp-msg' + (mine ? ' mine' : '');
    if (m.id) div.setAttribute('data-mid', m.id);
    if (m.recalled){
      div.classList.add('recalled');
      div.textContent = (mine ? '' : m.from + ' ') + T('recalled');
      return div;
    }
    if (!mine){
      var who = document.createElement('div');
      who.className = 'who';
      who.textContent = m.from;
      div.appendChild(who);
    }
    var body = document.createElement('div');
    body.className = 'tb';
    div.appendChild(body);
    renderBody(body, m.text);
    if (mine && m.id){
      var rc = document.createElement('button');
      rc.type = 'button';
      rc.className = 'grp-recall';
      rc.textContent = T('recall');
      rc.onclick = function(){ recallMsg(m, div); };
      div.appendChild(rc);
    }
    return div;
  }

  // 撤回：服务端只允许本人 + 5 分钟内，失败原因直接用服务端文案
  function recallMsg(m, node){
    var g = curGroup;
    if (!g || !m || !m.id) return;
    api('/api/group/recall', { id: g.id, mid: m.id }).then(function(r){
      if (!r.ok) return toast(errText(r, T('recallFail')));
      m.recalled = true;
      if (node && node.parentNode) node.parentNode.replaceChild(renderMsg(m), node);
    });
  }

  // 收到别人撤回：把列表里那条换成占位，并把 DOM 一起换掉
  function markRecalled(mid, from){
    if (!curGroup || !curGroup.msgs) return;
    for (var i = 0; i < curGroup.msgs.length; i++){
      var m = curGroup.msgs[i];
      if (m && m.id === mid){
        m.recalled = true;
        m.text = '';
        var box = root && root.querySelector('[data-role="msgs"]');
        if (!box) return;
        var node = box.querySelector('[data-mid="' + mid + '"]');
        if (node) node.parentNode.replaceChild(renderMsg(m), node);
        else return;
      }
    }
  }

  async function openGroup(id){
    var r = await api('/api/group/detail', { id: id });
    if (!r.ok){ toast(errText(r)); return; }
    curGroup = r.group;
    if (window.Router && curGroup && curGroup.name) Router.group(curGroup.name);
    renderChat();
    if (chatTimer) clearInterval(chatTimer);
    chatTimer = setInterval(async function(){
      if (!curGroup) return;
      var rr = await api('/api/group/detail', { id: curGroup.id });
      if (!rr.ok) return;
      var changed = JSON.stringify(rr.group.msgs) !== JSON.stringify(curGroup.msgs)
        || JSON.stringify(rr.group.members) !== JSON.stringify(curGroup.members)
        || JSON.stringify(rr.group.reqs) !== JSON.stringify(curGroup.reqs);
      curGroup = rr.group;
      if (changed) renderChat(true);
    }, 5000);
  }

  function renderChat(keepScroll){
    var body = root.querySelector('[data-role="body"]');
    head(curGroup.name);
    var isOwner = curGroup.owner === meName();
    body.innerHTML = '<div class="grp-row" style="align-items:center;">'
        + '<button class="grp-btn" data-role="back">← ' + esc(T('back')) + '</button>'
        + '<span style="flex:1;opacity:.75">' + curGroup.members.length + ' ' + esc(T('people'))
        + (isOwner ? ' · ' + esc(T('youAreOwner')) : '') + '</span>'
        + '<button class="grp-btn" data-role="manage">' + esc(T('manage')) + '</button></div>'
      + '<div class="grp-msgs" data-role="msgs"></div>'
      + '<div class="grp-send"><input data-role="text" maxlength="1000" placeholder="' + esc(T('sendPh')) + '">'
      + '<button class="grp-btn primary" data-role="send">' + esc(T('send')) + '</button></div>';

    var msgs = body.querySelector('[data-role="msgs"]');
    if (!curGroup.msgs.length) msgs.innerHTML = '<div class="grp-empty">' + esc(T('emptyChat')) + '</div>';
    else curGroup.msgs.forEach(function(m){ msgs.appendChild(renderMsg(m)); });
    msgs.scrollTop = msgs.scrollHeight;

    body.querySelector('[data-role="back"]').onclick = function(){
      if (chatTimer){ clearInterval(chatTimer); chatTimer = null; }
      curGroup = null; renderList();
    };
    body.querySelector('[data-role="manage"]').onclick = renderManage;
    var input = body.querySelector('[data-role="text"]');
    async function send(){
      var text = (input.value || '').trim();
      if (!text) return;
      input.value = '';
      var rr = await api('/api/group/chat', { id: curGroup.id, text: text });
      if (!rr.ok) return toast(errText(rr));
      curGroup.msgs.push(rr.item);
      var box = body.querySelector('[data-role="msgs"]');
      if (box.querySelector('.grp-empty')) box.innerHTML = '';
      box.appendChild(renderMsg(rr.item));
      box.scrollTop = box.scrollHeight;
    }
    body.querySelector('[data-role="send"]').onclick = send;
    input.addEventListener('keydown', function(e){ if (e.key === 'Enter') send(); });
    bindPaste(input);
    if (!keepScroll) setTimeout(function(){ input.focus(); }, 50);
  }

  async function renderManage(){
    var g = curGroup;
    var isOwner = g.owner === meName();
    var body = root.querySelector('[data-role="body"]');
    head(g.name + ' · ' + T('manage'));
    body.innerHTML = '<div class="grp-title">' + esc(T('manage')) + '</div><div data-role="members"></div>'
      + '<div data-role="reqs"></div><div data-role="foot" class="grp-row" style="margin-top:8px;"></div>';

    var list = body.querySelector('[data-role="members"]');
    g.members.forEach(function(u){
      var row = document.createElement('div');
      row.className = 'grp-item';
      row.innerHTML = '<span class="name">' + esc(u) + (u === g.owner ? ' · ' + esc(T('owner')) : '')
        + (u === meName() ? ' · ' + esc(T('me')) : '') + '</span>';
      if (u !== meName()){
        var add = document.createElement('button');
        add.className = 'grp-btn'; add.textContent = T('addFriend');
        add.onclick = async function(){
          var rr = await api('/api/friend/request', { to: u });
          toast(rr.ok ? (rr.msg || T('reqSent')) : errText(rr));
        };
        row.appendChild(add);
      }
      if (isOwner && u !== g.owner){
        var kick = document.createElement('button');
        kick.className = 'grp-btn danger'; kick.textContent = T('kick');
        kick.onclick = async function(){
          var rr = await api('/api/group/kick', { id: g.id, user: u });
          if (!rr.ok) return toast(errText(rr));
          await openGroup(g.id);
          renderManage();
        };
        row.appendChild(kick);
      }
      list.appendChild(row);
    });

    if (isOwner && g.reqs.length){
      var reqBox = body.querySelector('[data-role="reqs"]');
      reqBox.innerHTML = '<div class="grp-title">' + esc(T('requests')) + '</div>';
      g.reqs.forEach(function(q){
        var row = document.createElement('div');
        row.className = 'grp-item';
        row.innerHTML = '<span class="name">' + esc(q.from) + '</span>';
        var ok = document.createElement('button');
        ok.className = 'grp-btn primary'; ok.textContent = T('agree');
        ok.onclick = async function(){
          var rr = await api('/api/group/accept', { id: g.id, user: q.from });
          if (!rr.ok) return toast(errText(rr));
          await openGroup(g.id); renderManage();
        };
        var no = document.createElement('button');
        no.className = 'grp-btn'; no.textContent = T('reject');
        no.onclick = async function(){
          var rr = await api('/api/group/reject', { id: g.id, user: q.from });
          if (!rr.ok) return toast(errText(rr));
          await openGroup(g.id); renderManage();
        };
        row.appendChild(ok); row.appendChild(no);
        reqBox.appendChild(row);
      });
    }

    var foot = body.querySelector('[data-role="foot"]');
    var back = document.createElement('button');
    back.className = 'grp-btn'; back.textContent = '← ' + T('back');
    back.onclick = function(){ openGroup(g.id); };
    foot.appendChild(back);
    if (isOwner){
      var del = document.createElement('button');
      del.className = 'grp-btn danger'; del.textContent = T('dissolve');
      del.onclick = async function(){
        if (!confirm(T('confirmDissolve', { name: g.name }))) return;
        var rr = await api('/api/group/delete', { id: g.id });
        if (!rr.ok) return toast(errText(rr));
        toast(T('dissolved')); close();
      };
      foot.appendChild(del);
    } else {
      var leave = document.createElement('button');
      leave.className = 'grp-btn danger'; leave.textContent = T('leave');
      leave.onclick = async function(){
        if (!confirm(T('confirmLeave', { name: g.name }))) return;
        var rr = await api('/api/group/leave', { id: g.id });
        if (!rr.ok) return toast(errText(rr));
        close();
      };
      foot.appendChild(leave);
    }
  }

  function open(){
    injectCss();
    if (mask) return;
    shell();
    renderList();
  }

  // 按群名打开：#group+群名。找不到就停在列表页
  async function openByName(name){
    injectCss();
    if (!mask){ shell(); renderList(); }
    if (!name) return;
    try {
      var r = await api('/api/groups');
      var items = (r && r.items) || [];
      for (var i = 0; i < items.length; i++){
        if (String(items[i].name).toLowerCase() === String(name).toLowerCase()) return openGroup(items[i].id);
      }
    } catch (e) {}
    if (typeof window.showToast === 'function') window.showToast(T('notFound'));
  }

  function isOpen(){ return !!mask; }

  function onEvent(m){
    if (!m || !m.t) return;
    if (m.t === 'group_req'){
      toast(T('reqArrived', { name: m.from, group: m.name }));
      if (mask && !curGroup) renderList();
      return;
    }
    if (m.t === 'group_join'){ toast(T('joined') + ' ' + (m.name || '')); return; }
    if (m.t === 'group_kick'){ toast(T('kicked')); if (mask) close(); return; }
    if (m.t === 'group_delete'){ toast(T('dissolved')); if (mask) close(); return; }
    if (m.t === 'group_recall'){
      if (mask && curGroup && curGroup.id === m.id) markRecalled(m.mid, m.from);
      return;
    }
    if (m.t === 'group_msg'){
      if (mask && curGroup && curGroup.id === m.id){
        curGroup.msgs.push({ id: m.mid, from: m.from, text: m.text, ts: m.ts });
        var body = root.querySelector('[data-role="body"]');
        var box = body && body.querySelector('[data-role="msgs"]');
        if (box){
          if (box.querySelector('.grp-empty')) box.innerHTML = '';
          box.appendChild(renderMsg({ from: m.from, text: m.text, ts: m.ts }));
          box.scrollTop = box.scrollHeight;
        }
      }
      return;
    }
    if (m.t === 'group_member' && mask && curGroup && curGroup.id === m.id) openGroup(m.id);
  }

  function addEntry(){
    if (document.getElementById('groupBtn')) return;
    var heads = document.querySelectorAll('[data-i18n="friends"]');
    for (var i = 0; i < heads.length; i++){
      var h = heads[i];
      if (!h.parentNode) continue;
      if ((h.textContent || '').indexOf('👥') < 0) continue;
      var b = document.createElement('button');
      b.id = 'groupBtn';
      b.className = 'grp-enter';
      b.type = 'button';
      b.textContent = T('group');
      b.onclick = open;
      h.parentNode.insertBefore(b, h.nextSibling);
      return;
    }
  }

  // 样式在脚本加载时就注入：入口按钮 #groupBtn 一出现就有样式，不必等点开面板
  injectCss();

  // 换语言：入口按钮文案跟着换；面板开着就按当前是列表还是详情重画一遍
  window.addEventListener('snakelangchange', function(){
    var b = document.getElementById('groupBtn');
    if (b) b.textContent = T('group');
    if (!isOpen()) return;
    if (curGroup) openGroup(curGroup.id);
    else open();
  });

  window.Groups = { open: open, openByName: openByName, isOpen: isOpen, close: close, onEvent: onEvent };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addEntry);
  else addEntry();
})();
