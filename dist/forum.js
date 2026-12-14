'use strict';
/* 论坛前端：列表 / 帖子 / 回复 / 点赞，路由是路径式的
 *   /forum                 列表（?b=版块&sort=last|hot|new&page=2&q=关键词）
 *   /forum/t/12            某个帖子
 */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const T = (k, v) => (window.t ? window.t(k, v) : k);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let ME = { user: '', guest: true, muteLeft: 0 };
  // 接口连不上时也有版块可点（名字走 i18n，接口回来会覆盖）
  const FALLBACK_BOARDS = [
    { id: 'chat' }, { id: 'help' }, { id: 'score' }, { id: 'bug' }, { id: 'team' }
  ];
  let BOARDS = FALLBACK_BOARDS.slice();
  let LIST = { threads: [], page: 1, pages: 1, total: 0 };
  let CUR = null;          // 当前打开的帖子

  // ---------- 小工具 ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('#fToast'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  async function api(path, body, retry) {
    const opt = body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {};
    let r, data, bad = null;
    try { r = await fetch(path, Object.assign({ credentials: 'same-origin' }, opt)); }
    catch (e) { bad = { msg: T('forumNetFail') }; }
    if (!bad) {
      try { data = await r.json(); }
      catch (e) {
        // 部署重启的那一两分钟里，网关会回一页 HTML，不是 JSON
        bad = { msg: T('forumServerBusy'), gateway: true };
      }
    }
    if (bad) {
      if (retry !== false) { await sleep(1200); return api(path, body, false); }
      throw bad;
    }
    if (!r.ok || !data.ok) throw data;
    return data;
  }

  function ago(ts) {
    const d = Date.now() - Number(ts || 0);
    if (!ts) return '';
    if (d < 60000) return T('forumJustNow');
    if (d < 3600000) return T('forumMinAgo', { n: Math.floor(d / 60000) });
    if (d < 86400000) return T('forumHourAgo', { n: Math.floor(d / 3600000) });
    if (d < 7 * 86400000) return T('forumDayAgo', { n: Math.floor(d / 86400000) });
    const x = new Date(Number(ts));
    const p = (n) => String(n).padStart(2, '0');
    return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
  }

  const boardName = (id) => {
    const k = 'forumBoard' + id.charAt(0).toUpperCase() + id.slice(1);
    const v = T(k);
    if (v && v !== k) return v;
    const b = BOARDS.find((x) => x.id === id);
    return (b && b.name) || id;
  };

  function name(u) {
    try { return window.dispName ? window.dispName(u) : u; } catch (e) { return u; }
  }

  // 正文渲染：先整体转义，再只放行自己上传的 /u/ 地址，正文里塞不进别的标签
  const IMG_RE = /!\[[^\]]*\]\(\/u\/[a-f0-9]{18}\.(?:png|jpg|gif|webp)\)/gi;
  const VID_RE = /\[video\]\(\/u\/[a-f0-9]{18}\.(?:mp4|webm|mov)\)/gi;
  function rich(text) {
    return esc(text)
      .replace(IMG_RE, (m) => {
        const u = m.slice(m.indexOf('(/u/') + 1, -1);
        return '<img class="f-img" src="' + u + '" alt="" loading="lazy">';
      })
      .replace(VID_RE, (m) => {
        const u = m.slice(m.indexOf('(/u/') + 1, -1);
        return '<video class="f-vid" src="' + u + '" controls preload="metadata" playsinline></video>';
      });
  }

  // ---------- 传图 / 传视频 ----------
  const UP_OK_IMG = /^image\/(png|jpeg|gif|webp)$/i;
  const UP_OK_VID = /^video\/(mp4|webm|quicktime)$/i;
  let uploading = 0;

  function readAsDataURL(f) {
    return new Promise((rs, rj) => {
      const r = new FileReader();
      r.onload = () => rs(String(r.result));
      r.onerror = () => rj(new Error('read'));
      r.readAsDataURL(f);
    });
  }

  async function uploadOne(file) {
    const type = String(file.type || '');
    const isVid = type.indexOf('video/') === 0;
    if (!UP_OK_IMG.test(type) && !UP_OK_VID.test(type)) throw { msg: T('forumUpType') };
    const cap = isVid ? 12 * 1024 * 1024 : 4 * 1024 * 1024;
    if (file.size > cap) throw { msg: T('forumUpBig') };
    const data = await readAsDataURL(file);
    const d = await api('/api/forum/upload', { type, data });
    return isVid ? '[video](' + d.url + ')' : '![](' + d.url + ')';
  }

  function insertAt(ta, text) {
    const a = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    const b = ta.selectionEnd == null ? a : ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + text + ta.value.slice(b);
    const pos = a + text.length;
    try { ta.setSelectionRange(pos, pos); } catch (e) {}
    ta.dispatchEvent(new Event('input'));
  }

  async function intake(files, ta) {
    if (!files || !files.length) return;
    if (!ME.user || ME.guest) { toast(T('forumLoginTip')); return; }
    uploading += files.length;
    toast(T('forumUploading'));
    for (const f of files) {
      try {
        const token = await uploadOne(f);
        insertAt(ta, (ta.value && !/\n$/.test(ta.value) ? '\n' : '') + token + '\n');
      } catch (e) {
        toast((e && e.msg) || T('forumUpFail'));
      } finally {
        uploading--;
      }
    }
    if (!uploading) toast(T('forumUpDone'));
  }

  function bindDrop(ta) {
    if (!ta) return;
    ta.addEventListener('paste', (e) => {
      const items = (e.clipboardData && e.clipboardData.files) || [];
      const files = Array.prototype.slice.call(items);
      if (!files.length) return;
      e.preventDefault();
      intake(files, ta);
    });
    ta.addEventListener('dragover', (e) => { e.preventDefault(); });
    ta.addEventListener('drop', (e) => {
      const files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      e.preventDefault();
      intake(files, ta);
    });
  }

  // ---------- 路由 ----------
  function parseRoute() {
    const p = location.pathname.replace(/\/+$/, '');
    const m = p.match(/^\/forum\/t\/(\d+)$/);
    if (m) return { view: 'thread', id: Number(m[1]) };
    const qs = new URLSearchParams(location.search);
    return {
      view: 'list',
      board: qs.get('b') || '',
      sort: qs.get('sort') || 'last',
      page: Math.max(1, Number(qs.get('page')) || 1),
      q: qs.get('q') || ''
    };
  }

  function go(url, replace) {
    if (location.pathname + location.search === url) return;
    history[replace ? 'replaceState' : 'pushState']({}, '', url);
    route();
  }

  function listUrl(o) {
    const qs = new URLSearchParams();
    if (o.board) qs.set('b', o.board);
    if (o.sort && o.sort !== 'last') qs.set('sort', o.sort);
    if (o.page && o.page > 1) qs.set('page', String(o.page));
    if (o.q) qs.set('q', o.q);
    const s = qs.toString();
    return '/forum' + (s ? '?' + s : '');
  }

  async function route() {
    const r = parseRoute();
    if (r.view === 'thread') {
      $('#viewList').classList.add('hidden');
      $('#viewThread').classList.remove('hidden');
      await openThread(r.id);
    } else {
      $('#viewThread').classList.add('hidden');
      $('#viewList').classList.remove('hidden');
      $('#q').value = r.q;
      $('#sort').value = r.sort;
      await loadList(r);
    }
  }

  // ---------- 列表 ----------
  async function loadList(o) {
    const qs = new URLSearchParams({ page: String(o.page || 1), sort: o.sort || 'last' });
    if (o.board) qs.set('board', o.board);
    if (o.q) qs.set('q', o.q);
    let d;
    try { d = await api('/api/forum/list?' + qs.toString()); }
    catch (e) {
      renderBoards(o.board, {});
      $('#threads').innerHTML = '<div class="f-empty">' + esc(e.msg || T('forumNetFail')) +
        '<br><br><button class="f-btn" id="fRetry">' + esc(T('forumRetry')) + '</button></div>';
      return;
    }
    BOARDS = d.boards || [];
    LIST = d;
    renderBoards(o.board, d.counts || {});
    renderThreads();
    renderPager(o);
  }

  function renderBoards(active, counts) {
    const box = $('#boards');
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    let html = '<button class="f-tab' + (!active ? ' on' : '') + '" data-b="">' +
      esc(T('forumAll')) + '<b>' + total + '</b></button>';
    for (const b of BOARDS) {
      html += '<button class="f-tab' + (active === b.id ? ' on' : '') + '" data-b="' + b.id + '">' +
        esc(boardName(b.id)) + '<b>' + (counts[b.id] || 0) + '</b></button>';
    }
    box.innerHTML = html;
  }

  function renderThreads() {
    const box = $('#threads');
    if (!LIST.threads.length) {
      box.innerHTML = '<div class="f-empty">' + esc(T('forumEmpty')) + '</div>';
      return;
    }
    box.innerHTML = LIST.threads.map((t) => {
      const pin = t.pinned ? '<span class="pin">📌' + esc(T('forumPinned')) + '</span>' : '';
      return '<div class="f-row" data-id="' + t.id + '">' +
        '<div class="main">' +
          '<div class="ttl">' + pin + esc(t.title) + '</div>' +
          (t.preview ? '<div class="pv">' + esc(t.preview) + '</div>' : '') +
          '<div class="meta">' +
            '<span>' + esc(boardName(t.board)) + '</span>' +
            '<span>' + esc(name(t.u)) + '</span>' +
            '<span>' + esc(ago(t.lastAt)) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="cnt"><b>' + t.replies + '</b>' + esc(T('forumRepliesUnit')) +
          '<b>' + t.likes + '</b>' + esc(T('forumLikesUnit')) + '</div>' +
        '</div>';
    }).join('');
  }

  function renderPager(o) {
    const el = $('#pager');
    if (LIST.pages <= 1) {
      el.innerHTML = LIST.total ? esc(T('forumTotal', { n: LIST.total })) : '';
      return;
    }
    el.innerHTML =
      '<button class="f-btn" id="pgPrev"' + (LIST.page <= 1 ? ' disabled' : '') + '>' + esc(T('forumPrev')) + '</button>' +
      '<span>' + LIST.page + ' / ' + LIST.pages + ' · ' + esc(T('forumTotal', { n: LIST.total })) + '</span>' +
      '<button class="f-btn" id="pgNext"' + (LIST.page >= LIST.pages ? ' disabled' : '') + '>' + esc(T('forumNext')) + '</button>';
  }

  // ---------- 帖子 ----------
  async function openThread(id) {
    let d;
    try { d = await api('/api/forum/thread?id=' + id); }
    catch (e) {
      $('#replies').innerHTML = '';
      $('#tTitle').textContent = e.msg || '加载失败';
      $('#tBody').textContent = '';
      $('#tBy').textContent = '';
      return;
    }
    CUR = d.thread;
    renderThread();
  }

  function renderThread() {
    const t = CUR;
    $('#tTitle').textContent = t.title;
    $('#tBy').innerHTML =
      '<span>' + esc(name(t.u)) + '</span>' +
      '<span>' + esc(boardName(t.board)) + '</span>' +
      '<span>' + esc(ago(t.at)) + '</span>' +
      '<span>' + esc(T('forumViews', { n: t.views || 0 })) + '</span>' +
      (t.locked ? '<span>🔒' + esc(T('forumLocked')) + '</span>' : '');
    $('#tBody').innerHTML = rich(t.body);
    $('#likeN').textContent = t.likes;
    $('#likeBtn').classList.toggle('primary', !!t.liked);
    $('#delBtn').classList.toggle('hidden', !t.mine);

    const box = $('#replies');
    if (!t.replies.length) {
      box.innerHTML = '<div class="f-empty" style="padding:28px 0">' + esc(T('forumNoReply')) + '</div>';
    } else {
      box.innerHTML = t.replies.map((r) =>
        '<div class="f-rep" data-rid="' + r.id + '">' +
          '<div class="by">' +
            '<span class="n">' + esc(name(r.u)) + '</span>' +
            (r.u === t.u ? '<span>· ' + esc(T('forumOP')) + '</span>' : '') +
            '<span>' + esc(T('forumFloor', { n: r.floor })) + '</span>' +
            '<span>' + esc(ago(r.at)) + '</span>' +
          '</div>' +
          '<div class="body">' + rich(r.body) + '</div>' +
          '<div class="acts">' +
            '<span class="lk' + (r.liked ? ' on' : '') + '" data-act="like">👍 ' + r.likes + '</span>' +
            (r.mine ? '<span data-act="del">' + esc(T('forumDelBtn')) + '</span>' : '') +
          '</div>' +
        '</div>').join('');
    }
    syncWriteBox();
  }

  function syncWriteBox() {
    const logged = !!ME.user && !ME.guest;
    const muted = Number(ME.muteLeft) > 0;
    const ok = logged && !muted && !(CUR && CUR.locked);
    const ta = $('#replyInput'), btn = $('#replyBtn'), tip = $('#replyTip');
    if (ta) ta.disabled = !ok;
    if (btn) btn.disabled = !ok;
    if (tip) {
      if (!logged) tip.textContent = ME.user ? T('forumGuestTip') : T('forumLoginTip');
      else if (muted) tip.textContent = T('forumMuted');
      else if (CUR && CUR.locked) tip.textContent = T('forumLocked');
      else tip.textContent = '';
    }
  }

  // ---------- 事件 ----------
  $('#boards').addEventListener('click', (e) => {
    const b = e.target.closest('.f-tab'); if (!b) return;
    const r = parseRoute();
    go(listUrl({ board: b.dataset.b, sort: r.sort || 'last', q: r.q || '' }));
  });

  $('#threads').addEventListener('click', (e) => {
    const row = e.target.closest('.f-row'); if (!row) return;
    go('/forum/t/' + row.dataset.id);
  });

  $('#pager').addEventListener('click', (e) => {
    const r = parseRoute();
    if (e.target.id === 'pgPrev') go(listUrl({ board: r.board, sort: r.sort, q: r.q, page: LIST.page - 1 }));
    if (e.target.id === 'pgNext') go(listUrl({ board: r.board, sort: r.sort, q: r.q, page: LIST.page + 1 }));
  });

  let qTimer = null;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    const v = e.target.value.trim();
    qTimer = setTimeout(() => {
      const r = parseRoute();
      go(listUrl({ board: r.board, sort: r.sort, q: v }), true);
    }, 420);
  });
  $('#sort').addEventListener('change', (e) => {
    const r = parseRoute();
    go(listUrl({ board: r.board, sort: e.target.value, q: r.q }));
  });

  $('#fBack').addEventListener('click', (e) => {
    // 只在本站内回退：来源是本站的 /play 就按历史返回，否则直接去本域 /play
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === location.origin && ref.pathname.indexOf('/play') === 0 && history.length > 1) {
        e.preventDefault();
        history.back();
        return;
      }
    } catch (err) {}
    // 走到这里就用 a 自己的 href（相对地址，不会有跨域跳转）
  });

  $('#backBtn').addEventListener('click', () => {
    const r = parseRoute();
    if (history.length > 1) history.back(); else go('/forum');
  });
  $('#threads').addEventListener('click', (e) => {
    if (e.target.id === 'fRetry') route();
  });

  $('#newBtn').addEventListener('click', () => openComposer());

  $('#likeBtn').addEventListener('click', async () => {
    if (!ME.user) { toast(T('forumLoginTip')); return; }
    try {
      const d = await api('/api/forum/like', { id: CUR.id });
      CUR.likes = d.likes; CUR.liked = d.liked;
      renderThread();
    } catch (e) { toast(e.msg || '失败'); }
  });

  $('#delBtn').addEventListener('click', async () => {
    if (!confirm(T('forumDelAsk'))) return;
    try {
      await api('/api/forum/del', { id: CUR.id });
      toast(T('forumDeleted'));
      go('/forum');
    } catch (e) { toast(e.msg || '失败'); }
  });

  $('#replies').addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const wrap = act.closest('.f-rep');
    const rid = Number(wrap.dataset.rid);
    if (act.dataset.act === 'like') {
      if (!ME.user) { toast(T('forumLoginTip')); return; }
      try {
        const d = await api('/api/forum/like', { id: CUR.id, rid });
        const r = CUR.replies.find((x) => x.id === rid);
        if (r) { r.likes = d.likes; r.liked = d.liked; }
        renderThread();
      } catch (err) { toast(err.msg || '失败'); }
    } else if (act.dataset.act === 'del') {
      if (!confirm(T('forumDelAsk'))) return;
      try {
        await api('/api/forum/del', { id: CUR.id, rid });
        CUR.replies = CUR.replies.filter((x) => x.id !== rid);
        CUR.replies.forEach((x, i) => { x.floor = i + 1; });
        renderThread();
      } catch (err) { toast(err.msg || '失败'); }
    }
  });

  bindDrop($('#replyInput'));
  bindDrop($('#npBody'));

  $('#replyInput').addEventListener('input', (e) => {
    $('#replyLen').textContent = e.target.value.length + '/1000';
  });

  $('#replyBtn').addEventListener('click', async () => {
    const body = $('#replyInput').value.trim();
    if (!body) { toast(T('forumBodyEmpty')); return; }
    $('#replyBtn').disabled = true;
    try {
      await api('/api/forum/reply', { id: CUR.id, body });
      $('#replyInput').value = '';
      $('#replyLen').textContent = '0/1000';
      await openThread(CUR.id);
    } catch (e) {
      toast(e.msg || '失败');
    } finally {
      $('#replyBtn').disabled = false;
      syncWriteBox();
    }
  });

  // ---------- 发帖弹层 ----------
  function openComposer() {
    if (!ME.user) { toast(T('forumLoginTip')); return; }
    if (ME.guest || Number(ME.muteLeft) > 0) { toast(ME.guest ? T('forumGuestTip') : T('forumMuted')); return; }
    const sel = $('#npBoard');
    sel.innerHTML = BOARDS.map((b) => '<option value="' + b.id + '">' + esc(boardName(b.id)) + '</option>').join('');
    const r = parseRoute();
    if (r.board) sel.value = r.board;
    $('#npTitle').value = '';
    $('#npBody').value = '';
    $('#npLen').textContent = '0/2000';
    $('#npErr').textContent = '';
    $('#mask').classList.remove('hidden');
    setTimeout(() => $('#npTitle').focus(), 30);
  }
  function closeComposer() { $('#mask').classList.add('hidden'); }

  $('#npCancel').addEventListener('click', closeComposer);
  $('#mask').addEventListener('click', (e) => { if (e.target.id === 'mask') closeComposer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeComposer(); });
  $('#npBody').addEventListener('input', (e) => {
    $('#npLen').textContent = e.target.value.length + '/2000';
  });

  $('#npSend').addEventListener('click', async () => {
    const title = $('#npTitle').value.trim();
    const body = $('#npBody').value.trim();
    const board = $('#npBoard').value;
    const err = (m) => { $('#npErr').textContent = m; };
    if (title.length < 2) return err(T('forumTitleShort'));
    if (!body) return err(T('forumBodyEmpty'));
    $('#npSend').disabled = true;
    try {
      const d = await api('/api/forum/new', { board, title, body });
      closeComposer();
      toast(T('forumPosted'));
      go('/forum/t/' + d.id);
    } catch (e) {
      err(e.msg || '失败');
    } finally {
      $('#npSend').disabled = false;
    }
  });

  // ---------- 启动 ----------
  async function boot() {
    renderBoards(parseRoute().board || '', {});
    // 语言下拉：i18n.js 只会同步 value，选项得页面自己填
    const sel = $('#langSel');
    if (sel && window.LANG_LIST && !sel.options.length) {
      sel.innerHTML = window.LANG_LIST.map((l) =>
        '<option value="' + l.code + '">' + esc(l.name) + '</option>').join('');
      try { sel.value = window.getLang ? window.getLang() : 'zh-CN'; } catch (e) {}
    }
    try {
      const me = await api('/api/me');
      ME = { user: me.user, guest: !!me.guest, muteLeft: me.muteLeft || 0 };
    } catch (e) {
      ME = { user: '', guest: true, muteLeft: 0 };
    }
    // 先把版块名字拿到（列表接口会带上，头像切换语言时要用）
    try {
      const d = await fetch('/api/forum/list?page=1', { credentials: 'same-origin' }).then((r) => r.json());
      if (d && d.boards) BOARDS = d.boards;
    } catch (e) {}
    await route();
  }

  window.addEventListener('popstate', () => route());
  window.addEventListener('snakelangchange', () => {
    const r = parseRoute();
    if (r.view === 'list') { renderThreads(); renderPager(r); }
    else if (CUR) renderThread();
  });

  boot();
})();