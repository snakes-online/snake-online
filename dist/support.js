'use strict';
(function(){
  if (window.__snakeSupportLoaded) return;
  window.__snakeSupportLoaded = true;

  var VISITOR_KEY = 'snakeSupportVisitor_v1';
  var SEEN_KEY = 'snakeSupportSeen_v1';

  function storeGet(k){ try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function storeSet(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }

  function visitorId(){
    var v = storeGet(VISITOR_KEY);
    if (/^[A-Za-z0-9_-]{8,64}$/.test(v)) return v;
    var rnd = '';
    try {
      var arr = new Uint8Array(8);
      crypto.getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) rnd += ('0' + arr[i].toString(16)).slice(-2);
    } catch (e) {
      rnd = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    v = 'v' + Date.now().toString(36) + rnd;
    storeSet(VISITOR_KEY, v);
    return v;
  }
  var VID = visitorId();

  function langCode(){
    var l = '';
    try { l = (window.getLang && window.getLang()) || document.documentElement.lang || navigator.language || 'zh-CN'; } catch (e) { l = 'zh-CN'; }
    return String(l || 'zh-CN');
  }
  function texts(){
    var l = langCode().toLowerCase();
    var zh = l.indexOf('zh') === 0;
    var tw = l === 'zh-tw';
    if (zh){
      return tw ? {
        title:'線上客服', sub:'管理員會儘快回覆', ph:'輸入你的問題…', send:'傳送',
        welcome:'你好！請直接描述你遇到的問題，管理員會在這裡回覆你。', err:'傳送失敗，請稍後再試', empty:'訊息不能為空'
      } : {
        title:'在线客服', sub:'管理员会尽快回复', ph:'输入你的问题…', send:'发送',
        welcome:'你好！请直接描述你遇到的问题，管理员会在这里回复你。', err:'发送失败，请稍后再试', empty:'消息不能为空'
      };
    }
    return {
      title:'Customer support', sub:'We usually reply quickly', ph:'Type your message…', send:'Send',
      welcome:'Hi! Describe your issue and an admin will reply here.', err:'Could not send. Please try again.', empty:'Message cannot be empty'
    };
  }

  var T = texts();
  var fab, panel, msgsBox, input, sendBtn, dot, titleEl, subEl, errEl;
  var open = false;
  var chats = [];
  var lastTop = -1;

  function el(tag, cls, text){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function currentName(){
    try { return localStorage.getItem('snakeUser') || ''; } catch (e) { return ''; }
  }
  function fmtTime(ts){
    try {
      var d = new Date(ts);
      return d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    } catch (e) { return ''; }
  }

  function applyTexts(){
    T = texts();
    if (titleEl) titleEl.textContent = T.title;
    if (subEl) subEl.textContent = T.sub;
    if (input) input.placeholder = T.ph;
    if (sendBtn) sendBtn.textContent = T.send;
    if (fab) fab.setAttribute('aria-label', T.title);
    renderMessages();
  }

  function nearBottom(){
    return msgsBox.scrollHeight - msgsBox.scrollTop - msgsBox.clientHeight < 80;
  }
  function scrollBottom(){
    msgsBox.scrollTop = msgsBox.scrollHeight;
  }

  function renderMessages(){
    if (!msgsBox) return;
    var stick = nearBottom();
    msgsBox.innerHTML = '';
    if (!chats.length){
      var w = el('div', 'sc-msg system', T.welcome);
      msgsBox.appendChild(w);
      return;
    }
    chats.forEach(function(m){
      if (!m || !m.text) return;
      var row = el('div', 'sc-msg ' + (m.from === 'admin' ? 'admin' : 'user'));
      row.appendChild(document.createTextNode(m.text));
      var t = el('span', 'sc-msg-time', fmtTime(m.ts));
      row.appendChild(t);
      msgsBox.appendChild(row);
    });
    if (stick || open) scrollBottom();
  }

  function markSeen(){
    if (chats.length){
      var last = chats[chats.length - 1];
      if (last && last.id) storeSet(SEEN_KEY, last.id);
    }
    if (dot) dot.classList.add('hidden');
  }

  function updateDot(){
    if (!chats.length || open){ markSeen(); return; }
    var last = chats[chats.length - 1];
    if (last && last.from === 'admin' && last.id && last.id !== storeGet(SEEN_KEY)){
      if (dot) dot.classList.remove('hidden');
    }
  }

  function poll(){
    fetch('/api/support/poll?visitorId=' + encodeURIComponent(VID), { cache:'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (!d || !d.ok || !d.chat) { if (!chats.length) renderMessages(); return; }
        var list = d.chat.messages || [];
        var lastId = list.length ? list[list.length - 1].id : '';
        var prevLastId = chats.length ? chats[chats.length - 1].id : '';
        chats = list;
        if (lastId !== prevLastId) renderMessages();
        updateDot();
      })
      .catch(function(){});
  }

  function send(){
    if (!input || !sendBtn) return;
    var text = input.value.trim();
    if (!text){ if (errEl) errEl.textContent = T.empty; return; }
    if (errEl) errEl.textContent = '';
    sendBtn.disabled = true;
    fetch('/api/support/send', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ visitorId: VID, name: currentName(), text: text, page: location.pathname + location.hash })
    }).then(function(r){ return r.json(); }).then(function(d){
      if (!d || !d.ok){ throw new Error((d && d.msg) || T.err); }
      chats = (d.chat && d.chat.messages) || chats;
      input.value = '';
      renderMessages();
      scrollBottom();
      markSeen();
      input.style.height = '42px';
    }).catch(function(e){
      if (errEl) errEl.textContent = (e && e.message) || T.err;
    }).finally(function(){
      sendBtn.disabled = false;
      input.focus();
    });
  }

  function setOpen(v){
    open = !!v;
    if (panel) panel.classList.toggle('hidden', !open);
    if (fab) fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open){
      if (errEl) errEl.textContent = '';
      markSeen();
      poll();
      setTimeout(function(){ if (input) input.focus(); scrollBottom(); }, 30);
    }
  }

  function build(){
    if (document.getElementById('scFab')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/support.css?v=20270102a';
    document.head.appendChild(link);

    fab = el('button', 'sc-fab');
    fab.id = 'scFab';
    fab.type = 'button';
    fab.setAttribute('aria-label', T.title);
    fab.setAttribute('aria-expanded', 'false');
    fab.appendChild(document.createTextNode('💬'));
    dot = el('span', 'sc-dot hidden');
    fab.appendChild(dot);

    panel = el('div', 'sc-panel hidden');
    panel.id = 'scPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', T.title);

    var head = el('div', 'sc-head');
    head.appendChild(el('div', 'sc-avatar', '🎧'));
    var ht = el('div', 'sc-head-txt');
    titleEl = el('b', null, T.title);
    subEl = el('small', null, T.sub);
    ht.appendChild(titleEl);
    ht.appendChild(subEl);
    head.appendChild(ht);
    var closeBtn = el('button', 'sc-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.onclick = function(){ setOpen(false); };
    head.appendChild(closeBtn);
    panel.appendChild(head);

    msgsBox = el('div', 'sc-msgs');
    panel.appendChild(msgsBox);

    errEl = el('div', 'sc-err');
    panel.appendChild(errEl);

    var form = el('form', 'sc-form');
    input = el('textarea');
    input.maxLength = 1000;
    input.rows = 1;
    input.placeholder = T.ph;
    input.setAttribute('aria-label', T.ph);
    input.addEventListener('input', function(){
      input.style.height = '42px';
      input.style.height = Math.min(100, input.scrollHeight) + 'px';
    });
    input.addEventListener('keydown', function(e){
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){
        e.preventDefault();
        send();
      }
    });
    sendBtn = el('button', 'sc-send', T.send);
    sendBtn.type = 'submit';
    form.appendChild(input);
    form.appendChild(sendBtn);
    form.addEventListener('submit', function(e){ e.preventDefault(); send(); });
    panel.appendChild(form);

    fab.onclick = function(){ setOpen(!open); };
    document.body.appendChild(fab);
    document.body.appendChild(panel);

    applyTexts();
    poll();
    setInterval(poll, 5000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  window.addEventListener('snakelangchange', function(){
    T = texts();
    if (titleEl) applyTexts();
  });
})();
