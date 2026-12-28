'use strict';
/* Bug tracker front-end (bugs.snake-online.pc.ci)
 * Routes:
 *   /                  issue list (?q=&status=&category=&sort=&page=)
 *   /browse/SN-1       issue detail
 */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const STATUSES = ['open', 'confirmed', 'in_progress', 'resolved', 'closed', 'wontfix'];
  const CATS = ['all', 'gameplay', 'multiplayer', 'account', 'client', 'web', 'forum', 'other'];
  const SORTS = ['updated', 'new', 'votes', 'comments'];
  const TABS = ['all', 'unresolved', 'resolved', 'closed'];

  const L = {
    'zh-CN': {
      docTitle: 'Bug 追踪器 · 联机贪吃蛇', brandSub: 'Bug Tracker', home: '游戏首页',
      kicker: 'SNAKE ONLINE ISSUE TRACKER', title: '问题追踪器',
      sub: '发现 Bug？在这里提交报告，查看处理进度。每一条都有唯一编号。',
      searchPh: '搜索编号、标题或内容…', searchBtn: '搜索', reportBtn: '提交 Bug',
      statAll: '全部问题', statUnresolved: '待处理', statResolved: '已解决', statClosed: '已关闭',
      tabAll: '全部', tabUnresolved: '待处理', tabResolved: '已解决', tabClosed: '已关闭',
      sortUpdated: '最近更新', sortNew: '最新提交', sortVotes: '最多赞同', sortComments: '最多评论',
      catAll: '全部分类', catGameplay: '玩法内容', catMultiplayer: '联机对战', catAccount: '账号登录',
      catClient: '客户端', catWeb: '网页 / 下载页', catForum: '论坛', catOther: '其他',
      statusOpen: '待处理', statusConfirmed: '已确认', statusInProgress: '处理中',
      statusResolved: '已解决', statusClosed: '已关闭', statusWontfix: '不修复',
      votes: '赞同', comments: '评论', commentsTitle: '评论（{n}）', updatedAt: '更新于 {t}',
      by: '提交者', submittedAt: '提交于 {t}', lastUpdated: '最后更新 {t}', lastBy: '最后回复者',
      emptyTitle: '还没有问题', emptyDesc: '没有找到符合条件的问题记录。', clearFilters: '清除筛选',
      prev: '上一页', next: '下一页', pageInfo: '第 {page} / {pages} 页', backList: '返回问题列表',
      newTitle: '提交 Bug', fTitle: '标题', fTitlePh: '一句话说明问题（最多 100 字）',
      fCategory: '分类', fEnv: '环境', fEnvPh: '例如：Windows 11 / Chrome / 网页版',
      fBody: '问题描述', fBodyPh: '发生了什么？本来应该怎样？',
      fSteps: '复现步骤', fStepsPh: '1. 打开… 2. 点击… 3. 结果…',
      addImg: '📎 添加截图', imgHint: '也可以直接粘贴或拖入图片（最大 4 MB）',
      cancel: '取消', submit: '提交', submitting: '提交中…',
      titleShort: '标题至少写 2 个字', titleLong: '标题最多 100 个字', bodyEmpty: '请描述一下遇到的问题', bodyLong: '描述太长了',
      needLogin: '请先登录再操作', guestRead: '游客只能查看，注册一个账号就能提交 Bug 了',
      login: '登录', loginBtn: '登录后再提交', guestTag: '游客',
      descTitle: '问题描述', stepsTitle: '复现步骤', envTitle: '环境信息',
      noComments: '还没有评论。', commentPh: '补充信息或说明情况…', commentBtn: '发表评论',
      commentNeedLogin: '登录后参与讨论', commentGuest: '游客只能查看，注册账号后可以评论',
      voteNeedLogin: '登录后才能赞同', votedToast: '已赞同', unvotedToast: '已取消赞同',
      voteBtn: '赞同', statusChanged: '状态已更新', newCreated: '已提交，编号 {key}',
      adminTitle: '管理员操作', adminOpen: '管理员操作', adminPass: '管理员密码',
      adminLogin: '解锁', adminLoginFail: '密码不对', adminStatus: '修改状态', adminApply: '保存', adminApplied: '状态已修改',
      adminDelete: '删除这条问题', adminDeleteConfirm: '确定删除这条问题？删除后无法恢复', adminDeleted: '已删除',
      uploading: '上传中…', uploaded: '图片已插入', upFail: '上传失败', upBig: '图片最大 4 MB', upType: '只支持 png/jpg/gif/webp 图片',
      netFail: '网络不太好，请稍后再试', serverBusy: '服务器正在忙，请稍后再试',
      notFound: '没有找到这条问题记录', notFoundDesc: '它可能已被删除，或者编号写错了。',
      statusNote: '状态由管理员更新于 {t}'
    },
    'zh-TW': {
      docTitle: 'Bug 追蹤器 · 聯機貪吃蛇', brandSub: 'Bug Tracker', home: '遊戲首頁',
      kicker: 'SNAKE ONLINE ISSUE TRACKER', title: '問題追蹤器',
      sub: '發現 Bug？在這裡提交報告，查看處理進度。每一條都有唯一編號。',
      searchPh: '搜尋編號、標題或內容…', searchBtn: '搜尋', reportBtn: '提交 Bug',
      statAll: '全部問題', statUnresolved: '待處理', statResolved: '已解決', statClosed: '已關閉',
      tabAll: '全部', tabUnresolved: '待處理', tabResolved: '已解決', tabClosed: '已關閉',
      sortUpdated: '最近更新', sortNew: '最新提交', sortVotes: '最多贊同', sortComments: '最多留言',
      catAll: '全部分類', catGameplay: '玩法內容', catMultiplayer: '聯機對戰', catAccount: '帳號登入',
      catClient: '用戶端', catWeb: '網頁 / 下載頁', catForum: '論壇', catOther: '其他',
      statusOpen: '待處理', statusConfirmed: '已確認', statusInProgress: '處理中',
      statusResolved: '已解決', statusClosed: '已關閉', statusWontfix: '不修復',
      votes: '贊同', comments: '留言', commentsTitle: '留言（{n}）', updatedAt: '更新於 {t}',
      by: '提交者', submittedAt: '提交於 {t}', lastUpdated: '最後更新 {t}', lastBy: '最後回覆者',
      emptyTitle: '還沒有問題', emptyDesc: '沒有找到符合條件的問題記錄。', clearFilters: '清除篩選',
      prev: '上一頁', next: '下一頁', pageInfo: '第 {page} / {pages} 頁', backList: '返回問題列表',
      newTitle: '提交 Bug', fTitle: '標題', fTitlePh: '一句話說明問題（最多 100 字）',
      fCategory: '分類', fEnv: '環境', fEnvPh: '例如：Windows 11 / Chrome / 網頁版',
      fBody: '問題描述', fBodyPh: '發生了什麼？本來應該怎樣？',
      fSteps: '重現步驟', fStepsPh: '1. 開啟… 2. 點擊… 3. 結果…',
      addImg: '📎 新增截圖', imgHint: '也可以直接貼上或拖入圖片（最大 4 MB）',
      cancel: '取消', submit: '提交', submitting: '提交中…',
      titleShort: '標題至少寫 2 個字', titleLong: '標題最多 100 個字', bodyEmpty: '請描述一下遇到的問題', bodyLong: '描述太長了',
      needLogin: '請先登入再操作', guestRead: '遊客只能查看，註冊一個帳號就能提交 Bug 了',
      login: '登入', loginBtn: '登入後再提交', guestTag: '遊客',
      descTitle: '問題描述', stepsTitle: '重現步驟', envTitle: '環境資訊',
      noComments: '還沒有留言。', commentPh: '補充資訊或說明情況…', commentBtn: '發表留言',
      commentNeedLogin: '登入後參與討論', commentGuest: '遊客只能查看，註冊帳號後可以留言',
      voteNeedLogin: '登入後才能贊同', votedToast: '已贊同', unvotedToast: '已取消贊同',
      voteBtn: '贊同', statusChanged: '狀態已更新', newCreated: '已提交，編號 {key}',
      adminTitle: '管理員操作', adminOpen: '管理員操作', adminPass: '管理員密碼',
      adminLogin: '解鎖', adminLoginFail: '密碼不對', adminStatus: '修改狀態', adminApply: '儲存', adminApplied: '狀態已修改',
      adminDelete: '刪除這條問題', adminDeleteConfirm: '確定刪除這條問題？刪除後無法恢復', adminDeleted: '已刪除',
      uploading: '上傳中…', uploaded: '圖片已插入', upFail: '上傳失敗', upBig: '圖片最大 4 MB', upType: '只支援 png/jpg/gif/webp 圖片',
      netFail: '網路不太好，請稍後再試', serverBusy: '伺服器正在忙，請稍後再試',
      notFound: '沒有找到這條問題記錄', notFoundDesc: '它可能已被刪除，或者編號寫錯了。',
      statusNote: '狀態由管理員更新於 {t}'
    },
    en: {
      docTitle: 'Bug Tracker · Snake Online', brandSub: 'Bug Tracker', home: 'Game Home',
      kicker: 'SNAKE ONLINE ISSUE TRACKER', title: 'Issue Tracker',
      sub: 'Found a bug? Report it here and follow its progress. Every issue gets a unique ID.',
      searchPh: 'Search ID, title, or description…', searchBtn: 'Search', reportBtn: 'Report Bug',
      statAll: 'All issues', statUnresolved: 'Open', statResolved: 'Resolved', statClosed: 'Closed',
      tabAll: 'All', tabUnresolved: 'Open', tabResolved: 'Resolved', tabClosed: 'Closed',
      sortUpdated: 'Recently updated', sortNew: 'Newest', sortVotes: 'Most voted', sortComments: 'Most commented',
      catAll: 'All categories', catGameplay: 'Gameplay', catMultiplayer: 'Multiplayer', catAccount: 'Account',
      catClient: 'Client', catWeb: 'Web / Download', catForum: 'Forum', catOther: 'Other',
      statusOpen: 'Open', statusConfirmed: 'Confirmed', statusInProgress: 'In Progress',
      statusResolved: 'Resolved', statusClosed: 'Closed', statusWontfix: "Won't Fix",
      votes: 'Votes', comments: 'Comments', commentsTitle: 'Comments ({n})', updatedAt: 'Updated {t}',
      by: 'Reported by', submittedAt: 'Submitted {t}', lastUpdated: 'Last updated {t}', lastBy: 'Last reply by',
      emptyTitle: 'No issues yet', emptyDesc: 'No issues match your filters.', clearFilters: 'Clear filters',
      prev: 'Previous', next: 'Next', pageInfo: 'Page {page} of {pages}', backList: 'Back to issues',
      newTitle: 'Report a Bug', fTitle: 'Title', fTitlePh: 'One-line summary (max 100 chars)',
      fCategory: 'Category', fEnv: 'Environment', fEnvPh: 'e.g. Windows 11 / Chrome / Web',
      fBody: 'Description', fBodyPh: 'What happened? What did you expect?',
      fSteps: 'Steps to reproduce', fStepsPh: '1. Open… 2. Click… 3. Result…',
      addImg: '📎 Add screenshot', imgHint: 'You can also paste or drop an image (max 4 MB)',
      cancel: 'Cancel', submit: 'Submit', submitting: 'Submitting…',
      titleShort: 'Title needs at least 2 characters', titleLong: 'Title max 100 characters', bodyEmpty: 'Please describe the issue', bodyLong: 'Description is too long',
      needLogin: 'Please sign in first', guestRead: 'Guests can read only. Register an account to report bugs.',
      login: 'Sign in', loginBtn: 'Sign in to submit', guestTag: 'Guest',
      descTitle: 'Description', stepsTitle: 'Steps to Reproduce', envTitle: 'Environment',
      noComments: 'No comments yet.', commentPh: 'Add more details…', commentBtn: 'Post comment',
      commentNeedLogin: 'Sign in to join the discussion', commentGuest: 'Guests can read only. Register to comment.',
      voteNeedLogin: 'Sign in to vote', votedToast: 'Voted', unvotedToast: 'Vote removed',
      voteBtn: 'Vote', statusChanged: 'Status updated', newCreated: 'Submitted as {key}',
      adminTitle: 'Admin Actions', adminOpen: 'Admin actions', adminPass: 'Admin password',
      adminLogin: 'Unlock', adminLoginFail: 'Wrong password', adminStatus: 'Change status', adminApply: 'Save', adminApplied: 'Status updated',
      adminDelete: 'Delete issue', adminDeleteConfirm: 'Delete this issue? This cannot be undone.', adminDeleted: 'Deleted',
      uploading: 'Uploading…', uploaded: 'Image inserted', upFail: 'Upload failed', upBig: 'Image must be 4 MB or less', upType: 'Only png/jpg/gif/webp images are supported',
      netFail: 'Network error, please try again', serverBusy: 'Server is busy, please try again',
      notFound: 'Issue not found', notFoundDesc: 'It may have been removed, or the ID is wrong.',
      statusNote: 'Status updated by admin on {t}'
    }
  };

  let ME = { user: '', guest: false };
  let LIST = null;
  let CUR = null;
  let QUERY = { q: '', status: 'all', category: '', sort: 'updated', page: 1 };
  let lastListUrl = '/';

  function uiLang() {
    let code = (window.getLang && window.getLang()) || 'zh-CN';
    try { code = localStorage.getItem('snakeLang') || code; } catch (e) {}
    if (L[code]) return code;
    if (/^zh/i.test(code)) return /TW|HK|Hant/i.test(code) ? 'zh-TW' : 'zh-CN';
    return 'en';
  }
  function t(key, vars) {
    const dict = L[uiLang()] || L['zh-CN'];
    let s = dict[key] != null ? dict[key] : ((L['zh-CN'][key] != null) ? L['zh-CN'][key] : key);
    if (vars) for (const k in vars) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    return s;
  }
  function toast(msg) {
    const el = $('#bToast'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('on'), 2400);
  }
  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function authToken() { try { return localStorage.getItem('snakeToken') || ''; } catch (e) { return ''; } }
  function adminToken() { try { return sessionStorage.getItem('snakeAdminToken') || ''; } catch (e) { return ''; } }

  async function api(path, body, retry) {
    const headers = {};
    let opt = { credentials: 'same-origin', headers };
    if (body !== undefined) {
      opt.method = 'POST';
      headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    const tok = authToken();
    if (tok) headers.Authorization = 'Bearer ' + tok;
    const at = adminToken();
    if (at) headers['X-Admin-Token'] = at;
    let r, data, bad = null;
    try { r = await fetch(path, opt); }
    catch (e) { bad = { msg: t('netFail') }; }
    if (!bad) {
      try { data = await r.json(); }
      catch (e) { bad = { msg: t('serverBusy') }; }
    }
    if (bad) {
      if (retry !== false) { await sleep(1100); return api(path, body, false); }
      throw bad;
    }
    if (!r.ok || !data || data.ok === false) throw (data || { msg: t('serverBusy') });
    return data;
  }

  function fmtDate(ts, withTime) {
    if (!ts) return '';
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    const base = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    return withTime === false ? base : base + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function catLabel(id) {
    const map = { gameplay: 'catGameplay', multiplayer: 'catMultiplayer', account: 'catAccount', client: 'catClient', web: 'catWeb', forum: 'catForum', other: 'catOther' };
    return t(map[id] || 'catOther');
  }
  function statusLabel(st) {
    const map = { open: 'statusOpen', confirmed: 'statusConfirmed', in_progress: 'statusInProgress', resolved: 'statusResolved', closed: 'statusClosed', wontfix: 'statusWontfix' };
    return t(map[st] || 'statusOpen');
  }
  function displayName(u) {
    try { return window.dispName ? window.dispName(u) : u; } catch (e) { return u; }
  }
  function cleanPath() {
    return location.pathname.replace(/^\/[a-zA-Z]{2}(?:-[a-zA-Z]{2,4})?(?=\/)/, '') || '/';
  }
  function mainOrigin() {
    let h = location.hostname;
    if (/^bugs\./i.test(h)) h = h.replace(/^bugs\./i, '');
    else if (h === 'bugs.localhost') h = 'localhost';
    return location.protocol + '//' + h + (location.port ? ':' + location.port : '');
  }
  function goLogin() {
    const next = location.href;
    location.href = mainOrigin() + '/play/login?next=' + encodeURIComponent(next);
  }

  const IMG_RE = /!\[[^\]]*\]\(\/u\/[a-f0-9]{18}\.(?:png|jpg|gif|webp)\)/gi;
  const VID_RE = /\[video\]\(\/u\/[a-f0-9]{18}\.(?:mp4|webm|mov)\)/gi;
  function rich(text) {
    return esc(text)
      .replace(IMG_RE, (m) => {
        const u = m.slice(m.indexOf('(/u/') + 1, -1);
        return '<img class="b-img" src="' + u + '" alt="" loading="lazy">';
      })
      .replace(VID_RE, (m) => {
        const u = m.slice(m.indexOf('(/u/') + 1, -1);
        return '<video class="b-vid" src="' + u + '" controls preload="metadata" playsinline></video>';
      });
  }

  // ---------- static text & language ----------
  function populateLangs() {
    const sel = $('#langSel'); if (!sel) return;
    const list = (window.LANG_LIST && window.LANG_LIST.length) ? window.LANG_LIST : [
      { code: 'zh-CN', name: '简体中文' }, { code: 'zh-TW', name: '繁體中文' }, { code: 'en', name: 'English' }
    ];
    sel.innerHTML = list.map((x) => '<option value="' + esc(x.code) + '">' + esc(x.name) + '</option>').join('');
    let saved = 'zh-CN';
    try { saved = localStorage.getItem('snakeLang') || (window.getLang && window.getLang()) || (navigator.language || 'zh-CN'); } catch (e) {}
    if (!list.some((x) => x.code === saved)) saved = uiLang() === 'en' ? 'en' : 'zh-CN';
    sel.value = saved;
    sel.addEventListener('change', () => {
      try { if (window.setLang) window.setLang(sel.value); else localStorage.setItem('snakeLang', sel.value); } catch (e) {}
      applyStatic();
      renderUser();
      syncFilterOptions();
      navigate();
    });
  }
  function applyStatic() {
    document.documentElement.lang = uiLang();
    document.title = t('docTitle');
    document.querySelectorAll('[data-bugs]').forEach((el) => { el.textContent = t(el.getAttribute('data-bugs')); });
    document.querySelectorAll('[data-bugs-ph]').forEach((el) => { el.setAttribute('placeholder', t(el.getAttribute('data-bugs-ph'))); });
    const q = $('#q'); if (q && document.activeElement !== q) q.value = QUERY.q;
  }
  function syncFilterOptions() {
    const tabs = $('#statusTabs');
    if (tabs) {
      tabs.innerHTML = TABS.map((st) => '<button type="button" class="b-tab' + (tabActive(st) ? ' on' : '') + '" data-status="' + st + '">' + esc(t('tab' + st.charAt(0).toUpperCase() + st.slice(1))) + '</button>').join('');
    }
    const cat = $('#categorySel');
    if (cat) {
      cat.innerHTML = CATS.map((id) => '<option value="' + id + '">' + esc(id === 'all' ? t('catAll') : catLabel(id)) + '</option>').join('');
      cat.value = CATS.indexOf(QUERY.category) >= 0 ? QUERY.category : 'all';
    }
    const sort = $('#sortSel');
    if (sort) {
      const keys = { updated: 'sortUpdated', 'new': 'sortNew', votes: 'sortVotes', comments: 'sortComments' };
      sort.innerHTML = SORTS.map((id) => '<option value="' + id + '">' + esc(t(keys[id])) + '</option>').join('');
      sort.value = SORTS.indexOf(QUERY.sort) >= 0 ? QUERY.sort : 'updated';
    }
    const ncat = $('#nCat');
    if (ncat) {
      ncat.innerHTML = CATS.filter((x) => x !== 'all').map((id) => '<option value="' + id + '">' + esc(catLabel(id)) + '</option>').join('');
    }
    const asel = $('#adminStatusSel');
    if (asel) {
      asel.innerHTML = STATUSES.map((st) => '<option value="' + st + '">' + esc(statusLabel(st)) + '</option>').join('');
    }
  }
  function tabActive(st) {
    const cur = QUERY.status || 'all';
    if (st === 'all') return cur === 'all';
    if (st === 'unresolved') return cur === 'unresolved' || cur === 'open' || cur === 'confirmed' || cur === 'in_progress';
    if (st === 'resolved') return cur === 'resolved';
    if (st === 'closed') return cur === 'closed' || cur === 'wontfix';
    return false;
  }
  function renderUser() {
    const box = $('#userBox'); if (!box) return;
    if (ME.user) {
      box.innerHTML = '<span class="b-uname">👤 ' + esc(displayName(ME.user)) + '</span>' + (ME.guest ? '<span class="b-guest">' + esc(t('guestTag')) + '</span>' : '');
    } else {
      box.innerHTML = '<button type="button" class="b-btn small" id="loginBtn">' + esc(t('login')) + '</button>';
      const b = $('#loginBtn'); if (b) b.addEventListener('click', goLogin);
    }
  }

  // ---------- list ----------
  function parseQuery() {
    const p = new URLSearchParams(location.search);
    QUERY = {
      q: (p.get('q') || '').slice(0, 60),
      status: p.get('status') || 'all',
      category: p.get('category') || '',
      sort: p.get('sort') || 'updated',
      page: Math.max(1, parseInt(p.get('page'), 10) || 1)
    };
    if (CATS.indexOf(QUERY.category) < 0) QUERY.category = '';
  }
  function buildListUrl(q, withOrigin) {
    const p = new URLSearchParams();
    if (q.q) p.set('q', q.q);
    if (q.status && q.status !== 'all') p.set('status', q.status);
    if (q.category) p.set('category', q.category);
    if (q.sort && q.sort !== 'updated') p.set('sort', q.sort);
    if (q.page > 1) p.set('page', String(q.page));
    const s = p.toString();
    return (withOrigin ? location.origin : '') + '/' + (s ? '?' + s : '');
  }
  function showListShell() {
    $('#detailView').classList.add('hidden');
    $('#listView').classList.remove('hidden');
  }
  function showDetailShell() {
    $('#listView').classList.add('hidden');
    $('#detailView').classList.remove('hidden');
  }
  function setStatusFilter(st) {
    QUERY.status = st; QUERY.page = 1;
    history.pushState({}, '', buildListUrl(QUERY));
    loadList();
  }
  async function loadList() {
    parseQuery();
    lastListUrl = buildListUrl(QUERY);
    showListShell();
    document.title = t('docTitle');
    $('#q').value = QUERY.q;
    syncFilterOptions();
    $('#issueList').innerHTML = '<div class="b-empty"><div class="em">🐍</div><p>' + esc(t('serverBusy')) + '</p></div>';
    try {
      const p = new URLSearchParams();
      if (QUERY.q) p.set('q', QUERY.q);
      if (QUERY.status) p.set('status', QUERY.status);
      if (QUERY.category) p.set('category', QUERY.category);
      if (QUERY.sort) p.set('sort', QUERY.sort);
      p.set('page', String(QUERY.page));
      const d = await api('/api/bugs/list?' + p.toString());
      LIST = d;
      QUERY.page = d.page || QUERY.page;
      renderStats();
      renderIssues();
      renderPager();
    } catch (e) {
      $('#stats').innerHTML = '';
      $('#issueList').innerHTML = '<div class="b-empty"><div class="em">⚠️</div><p>' + esc((e && e.msg) || t('netFail')) + '</p></div>';
      $('#pager').innerHTML = '';
    }
  }
  function renderStats() {
    const c = (LIST && LIST.counts) || {};
    const cards = [
      { st: 'all', label: t('statAll'), n: c.all || 0, color: '#7aa2ff' },
      { st: 'unresolved', label: t('statUnresolved'), n: c.unresolved || 0, color: '#ffb454' },
      { st: 'resolved', label: t('statResolved'), n: c.resolved || 0, color: '#45d98d' },
      { st: 'closed', label: t('statClosed'), n: (c.closed || 0) + (c.wontfix || 0), color: '#a0a9bd' }
    ];
    const box = $('#stats');
    box.innerHTML = cards.map((x) => '<button type="button" class="b-stat' + (tabActive(x.st) ? ' on' : '') + '" data-st="' + x.st + '">' +
      '<b><span class="dotc" style="background:' + x.color + '"></span>' + x.n + '</b><span>' + esc(x.label) + '</span></button>').join('');
    box.querySelectorAll('.b-stat').forEach((el) => el.addEventListener('click', () => setStatusFilter(el.dataset.st)));
    syncFilterOptions();
  }
  function renderIssues() {
    const box = $('#issueList');
    const issues = (LIST && LIST.issues) || [];
    if (!issues.length) {
      const hasFilter = !!(QUERY.q || QUERY.category || (QUERY.status && QUERY.status !== 'all'));
      box.innerHTML = '<div class="b-empty"><div class="em">🗂️</div><p>' + esc(t('emptyDesc')) + '</p>' +
        (hasFilter ? '<button type="button" class="b-btn" id="clearFilters">' + esc(t('clearFilters')) + '</button>' : '') + '</div>';
      const cb = $('#clearFilters'); if (cb) cb.addEventListener('click', () => {
        QUERY = { q: '', status: 'all', category: '', sort: 'updated', page: 1 };
        history.pushState({}, '', '/');
        loadList();
      });
      return;
    }
    box.innerHTML = issues.map((x) => '<a class="b-row" href="/browse/' + esc(x.key) + '">' +
      '<div class="b-row-main">' +
        '<div class="b-row-top"><span class="b-key">' + esc(x.key) + '</span>' +
        '<span class="b-status st-' + esc(x.status) + '">' + esc(statusLabel(x.status)) + '</span>' +
        '<span class="b-cat">' + esc(catLabel(x.category)) + '</span></div>' +
        '<div class="b-row-title">' + esc(x.title) + '</div>' +
        (x.preview ? '<div class="b-row-preview">' + esc(x.preview) + '</div>' : '') +
        '<div class="b-row-meta"><span>👤 ' + esc(displayName(x.u)) + '</span>' +
        '<span>' + esc(t('updatedAt', { t: fmtDate(x.lastAt) })) + '</span>' +
        '<span>💬 ' + x.comments + ' ' + esc(t('comments')) + '</span></div>' +
      '</div>' +
      '<div class="b-row-side">' +
        '<div class="b-cell"><b>' + x.votes + '</b><span>' + esc(t('votes')) + '</span></div>' +
      '</div></a>').join('');
  }
  function renderPager() {
    const box = $('#pager');
    if (!LIST || LIST.pages <= 1) { box.innerHTML = ''; return; }
    box.innerHTML = '<button type="button" class="b-btn small" id="pgPrev"' + (LIST.page <= 1 ? ' disabled' : '') + '>' + esc(t('prev')) + '</button>' +
      '<span>' + esc(t('pageInfo', { page: LIST.page, pages: LIST.pages })) + '</span>' +
      '<button type="button" class="b-btn small" id="pgNext"' + (LIST.page >= LIST.pages ? ' disabled' : '') + '>' + esc(t('next')) + '</button>';
    const go = (pg) => { QUERY.page = pg; history.pushState({}, '', buildListUrl(QUERY)); loadList(); };
    const pv = $('#pgPrev'), nx = $('#pgNext');
    if (pv && LIST.page > 1) pv.addEventListener('click', () => go(LIST.page - 1));
    if (nx && LIST.page < LIST.pages) nx.addEventListener('click', () => go(LIST.page + 1));
  }

  // ---------- detail ----------
  function renderDetail() {
    const box = $('#detailBody');
    if (!CUR) { box.innerHTML = ''; return; }
    const x = CUR;
    document.title = x.key + ' · ' + x.title + ' · Bug Tracker';
    const logged = !!ME.user && !ME.guest;
    const commentsHtml = (x.comments && x.comments.length)
      ? x.comments.map((c) => '<div class="b-comment"><div class="cby"><b>' + esc(displayName(c.u)) + '</b><span>' + esc(fmtDate(c.at)) + '</span></div><div class="ctext">' + rich(c.body) + '</div></div>').join('')
      : '<div class="b-empty" style="padding:28px 16px"><p style="margin:0">' + esc(t('noComments')) + '</p></div>';
    let commentBox;
    if (logged) {
      commentBox = '<div class="b-comment-box"><textarea id="commentInput" maxlength="2000" placeholder="' + esc(t('commentPh')) + '"></textarea>' +
        '<div class="b-comment-bar"><span id="commentLen">0/2000</span><span class="sp"></span>' +
        '<button type="button" class="b-btn primary" id="commentBtn">' + esc(t('commentBtn')) + '</button></div></div>';
    } else if (ME.user && ME.guest) {
      commentBox = '<div class="b-login-tip"><span>' + esc(t('commentGuest')) + '</span></div>';
    } else {
      commentBox = '<div class="b-login-tip"><span>' + esc(t('commentNeedLogin')) + '</span><button type="button" class="b-btn primary small" id="detailLogin">' + esc(t('loginBtn')) + '</button></div>';
    }
    box.innerHTML = '<article class="b-issue">' +
      '<div class="b-issue-head">' +
        '<div class="b-issue-keyrow"><span class="b-key big">' + esc(x.key) + '</span>' +
        '<span class="b-status st-' + esc(x.status) + '">' + esc(statusLabel(x.status)) + '</span>' +
        '<span class="b-cat">' + esc(catLabel(x.category)) + '</span></div>' +
        '<h1>' + esc(x.title) + '</h1>' +
        '<div class="b-issue-meta"><span>' + esc(t('by')) + ' <b>' + esc(displayName(x.u)) + '</b></span>' +
        '<span>' + esc(t('submittedAt', { t: fmtDate(x.at) })) + '</span>' +
        '<span>' + esc(t('lastUpdated', { t: fmtDate(x.lastAt) })) + '</span></div>' +
      '</div>' +
      '<div class="b-vote-row">' +
        '<button type="button" class="b-vote' + (x.voted ? ' on' : '') + '" id="voteBtn">▲ <span>' + esc(t('voteBtn')) + '</span> <b id="voteCount">' + x.votes + '</b></button>' +
        (x.statusAt ? '<span class="b-status-note">' + esc(t('statusNote', { t: fmtDate(x.statusAt) })) + '</span>' : '') +
      '</div>' +
      '<section class="b-sec"><h2>' + esc(t('descTitle')) + '</h2><div class="b-text">' + rich(x.body) + '</div></section>' +
      (x.steps ? '<section class="b-sec"><h2>' + esc(t('stepsTitle')) + '</h2><div class="b-text">' + rich(x.steps) + '</div></section>' : '') +
      (x.env ? '<section class="b-sec"><h2>' + esc(t('envTitle')) + '</h2><div class="b-env">' + esc(x.env) + '</div></section>' : '') +
    '</article>' +
    '<section class="b-comments"><h2>' + esc(t('commentsTitle', { n: x.comments.length })) + '</h2>' +
      commentsHtml + commentBox +
    '</section>' +
    '<div class="b-admin-entry"><button type="button" class="b-link-btn" id="adminOpen">' + esc(t('adminOpen')) + '</button></div>';

    const voteBtn = $('#voteBtn');
    if (voteBtn) voteBtn.addEventListener('click', onVote);
    const dlogin = $('#detailLogin'); if (dlogin) dlogin.addEventListener('click', goLogin);
    const ci = $('#commentInput');
    if (ci) {
      ci.addEventListener('input', () => { const l = $('#commentLen'); if (l) l.textContent = ci.value.length + '/2000'; });
    }
    const cb = $('#commentBtn');
    if (cb) cb.addEventListener('click', onComment);
    const ao = $('#adminOpen'); if (ao) ao.addEventListener('click', openAdminModal);
  }
  async function loadDetail(key) {
    showDetailShell();
    $('#detailBody').innerHTML = '<div class="b-empty"><div class="em">⏳</div><p>' + esc(t('serverBusy')) + '</p></div>';
    try {
      const d = await api('/api/bugs/get?id=' + encodeURIComponent(key));
      CUR = d.issue;
      renderDetail();
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (e) {
      CUR = null;
      $('#detailBody').innerHTML = '<div class="b-empty"><div class="em">🔍</div><p><b>' + esc(t('notFound')) + '</b><br>' + esc(t('notFoundDesc')) + '</p>' +
        '<a class="b-btn" href="/">' + esc(t('backList')) + '</a></div>';
      document.title = t('docTitle');
    }
  }
  async function onVote() {
    if (!CUR) return;
    if (!ME.user) { goLogin(); return; }
    if (ME.guest) { toast(t('guestRead')); return; }
    try {
      const d = await api('/api/bugs/vote', { id: CUR.key });
      CUR.voted = !!d.voted; CUR.votes = d.votes;
      const btn = $('#voteBtn'), cnt = $('#voteCount');
      if (btn) btn.classList.toggle('on', CUR.voted);
      if (cnt) cnt.textContent = String(CUR.votes);
      toast(CUR.voted ? t('votedToast') : t('unvotedToast'));
    } catch (e) { toast((e && e.msg) || t('netFail')); }
  }
  async function onComment() {
    if (!CUR) return;
    if (!ME.user) { goLogin(); return; }
    if (ME.guest) { toast(t('guestRead')); return; }
    const input = $('#commentInput');
    const text = input ? input.value.trim() : '';
    if (!text) { toast(t('bodyEmpty')); if (input) input.focus(); return; }
    const btn = $('#commentBtn'); if (btn) btn.disabled = true;
    try {
      await api('/api/bugs/comment', { id: CUR.key, body: text });
      await loadDetail(CUR.key);
      toast(t('commentBtn') + ' ✓');
    } catch (e) {
      toast((e && e.msg) || t('netFail'));
      if (btn) btn.disabled = false;
    }
  }

  // ---------- new issue ----------
  function openNewModal() {
    if (!ME.user) { goLogin(); return; }
    if (ME.guest) { toast(t('guestRead')); return; }
    $('#nTitle').value = ''; $('#nBody').value = ''; $('#nSteps').value = ''; $('#nEnv').value = '';
    $('#nErr').textContent = ''; $('#nUpState').textContent = '';
    syncFilterOptions();
    const cat = $('#nCat'); if (cat) cat.value = 'gameplay';
    $('#newMask').classList.remove('hidden');
    setTimeout(() => { try { $('#nTitle').focus(); } catch (e) {} }, 30);
  }
  function closeNewModal() { $('#newMask').classList.add('hidden'); }
  async function submitNew() {
    const title = $('#nTitle').value.trim();
    const body = $('#nBody').value.trim();
    const steps = $('#nSteps').value.trim();
    const env = $('#nEnv').value.trim();
    const category = $('#nCat').value || 'other';
    const err = $('#nErr');
    err.textContent = '';
    if (title.length < 2) { err.textContent = t('titleShort'); $('#nTitle').focus(); return; }
    if (title.length > 100) { err.textContent = t('titleLong'); return; }
    if (!body) { err.textContent = t('bodyEmpty'); $('#nBody').focus(); return; }
    const btn = $('#newSend'); btn.disabled = true; btn.textContent = t('submitting');
    try {
      const d = await api('/api/bugs/new', { title, body, steps, env, category });
      closeNewModal();
      toast(t('newCreated', { key: d.key }));
      history.pushState({}, '', '/browse/' + encodeURIComponent(d.key));
      navigate();
    } catch (e) {
      if (e && (e.key === 'needLogin')) { closeNewModal(); goLogin(); return; }
      err.textContent = (e && e.msg) || t('netFail');
    } finally {
      btn.disabled = false; btn.textContent = t('submit');
    }
  }

  // ---------- upload ----------
  let lastTa = null;
  function readAsDataURL(f) {
    return new Promise((rs, rj) => {
      const r = new FileReader();
      r.onload = () => rs(String(r.result));
      r.onerror = () => rj(new Error('read'));
      r.readAsDataURL(f);
    });
  }
  function loadBitmap(file) {
    return new Promise((rs, rj) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); rs(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rj(new Error('img')); };
      img.src = url;
    });
  }
  async function shrinkImg(file) {
    if (!/^image\/(png|jpeg)$/i.test(String(file.type || ''))) return file;
    if (file.size <= 300 * 1024) return file;
    let img;
    try { img = await loadBitmap(file); } catch (e) { return file; }
    if (!img.naturalWidth || !img.naturalHeight) return file;
    let w = img.naturalWidth, h = img.naturalHeight;
    const MAXW = 1440;
    if (w > MAXW) { h = Math.max(1, Math.round(h * MAXW / w)); w = MAXW; }
    let q = 0.86, out = null;
    for (let i = 0; i < 5; i++) {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      out = await new Promise((rs) => { try { cv.toBlob(rs, 'image/jpeg', q); } catch (e) { rs(null); } });
      if (!out) return file;
      if (out.size <= 420 * 1024) break;
      if (q > 0.62) q -= 0.12;
      else { w = Math.max(160, Math.round(w * 0.8)); h = Math.max(90, Math.round(h * 0.8)); }
    }
    if (!out || out.size >= file.size) return file;
    return new File([out], 'screenshot.jpg', { type: 'image/jpeg' });
  }
  function insertAt(ta, text) {
    if (!ta) ta = $('#nBody');
    const a = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    const b = ta.selectionEnd == null ? a : ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + text + ta.value.slice(b);
    const pos = a + text.length;
    try { ta.setSelectionRange(pos, pos); } catch (e) {}
    ta.focus();
  }
  async function uploadOne(file) {
    const type0 = String(file.type || '');
    if (!/^image\/(png|jpeg|gif|webp)$/i.test(type0)) throw { msg: t('upType') };
    const f2 = await shrinkImg(file);
    if (f2.size > 4 * 1024 * 1024) throw { msg: t('upBig') };
    const data = await readAsDataURL(f2);
    const d = await api('/api/bugs/upload', { type: String(f2.type || type0), data });
    return '![](' + d.url + ')';
  }
  async function intake(files, ta) {
    if (!files || !files.length) return;
    if (!ME.user || ME.guest) { toast(t('needLogin')); return; }
    const st = $('#nUpState');
    for (const f of files) {
      if (st) st.textContent = t('uploading');
      try {
        const token = await uploadOne(f);
        const target = ta || lastTa || $('#nBody');
        const v = target.value;
        insertAt(target, (v && !/\n$/.test(v) ? '\n' : '') + token + '\n');
        if (st) st.textContent = t('uploaded');
      } catch (e) {
        if (st) st.textContent = '';
        toast((e && e.msg) || t('upFail'));
      }
    }
    const inp = $('#nFile'); if (inp) inp.value = '';
  }
  function setupUpload() {
    const body = $('#nBody'), steps = $('#nSteps');
    [body, steps].forEach((ta) => {
      if (!ta) return;
      ta.addEventListener('focus', () => { lastTa = ta; });
      ta.addEventListener('paste', (e) => {
        const items = (e.clipboardData && e.clipboardData.files) || [];
        const files = Array.prototype.slice.call(items).filter((f) => /^image\//i.test(f.type || ''));
        if (files.length) { e.preventDefault(); intake(files, ta); }
      });
      ta.addEventListener('dragover', (e) => { e.preventDefault(); });
      ta.addEventListener('drop', (e) => {
        const files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []).filter((f) => /^image\//i.test(f.type || ''));
        if (files.length) { e.preventDefault(); intake(files, ta); }
      });
    });
    const f = $('#nFile');
    if (f) f.addEventListener('change', () => {
      const files = Array.prototype.slice.call(f.files || []);
      if (files.length) intake(files, lastTa || $('#nBody'));
    });
  }

  // ---------- admin ----------
  function openAdminModal() {
    if (!CUR) return;
    $('#adminErr').textContent = ''; $('#adminErr2').textContent = '';
    $('#adminIssueKey').textContent = CUR.key + ' · ' + CUR.title;
    syncFilterOptions();
    const sel = $('#adminStatusSel'); if (sel) sel.value = CUR.status;
    const has = !!adminToken();
    $('#adminLoginBox').classList.toggle('hidden', has);
    $('#adminActionBox').classList.toggle('hidden', !has);
    if (!has) setTimeout(() => { try { $('#adminPass').focus(); } catch (e) {} }, 30);
    $('#adminMask').classList.remove('hidden');
  }
  function closeAdminModal() { $('#adminMask').classList.add('hidden'); }
  async function adminLogin() {
    const p = $('#adminPass').value;
    if (!p) return;
    const btn = $('#adminLoginBtn'); btn.disabled = true;
    try {
      const d = await api('/api/admin/login', { p });
      try { sessionStorage.setItem('snakeAdminToken', d.token); } catch (e) {}
      $('#adminPass').value = '';
      $('#adminLoginBox').classList.add('hidden');
      $('#adminActionBox').classList.remove('hidden');
    } catch (e) {
      $('#adminErr').textContent = (e && e.msg) || t('adminLoginFail');
    } finally { btn.disabled = false; }
  }
  async function adminApply() {
    if (!CUR) return;
    const status = $('#adminStatusSel').value;
    const btn = $('#adminApplyBtn'); btn.disabled = true;
    try {
      await api('/api/bugs/status', { id: CUR.key, status });
      closeAdminModal();
      await loadDetail(CUR.key);
      toast(t('adminApplied'));
    } catch (e) {
      if (e && e.key === 'unauthorized') {
        try { sessionStorage.removeItem('snakeAdminToken'); } catch (er) {}
        $('#adminActionBox').classList.add('hidden');
        $('#adminLoginBox').classList.remove('hidden');
        $('#adminErr').textContent = (e && e.msg) || t('adminLoginFail');
      } else {
        $('#adminErr2').textContent = (e && e.msg) || t('netFail');
      }
    } finally { btn.disabled = false; }
  }

  async function adminDelete() {
    if (!CUR) return;
    if (!confirm(t('adminDeleteConfirm'))) return;
    const btn = $('#adminDeleteBtn'); btn.disabled = true;
    try {
      await api('/api/bugs/delete', { id: CUR.key });
      closeAdminModal();
      toast(t('adminDeleted'));
      try { history.pushState({}, '', '/'); } catch (e) {}
      await loadList();
    } catch (e) {
      if (e && e.key === 'unauthorized') {
        try { sessionStorage.removeItem('snakeAdminToken'); } catch (er) {}
        $('#adminActionBox').classList.add('hidden');
        $('#adminLoginBox').classList.remove('hidden');
        $('#adminErr').textContent = (e && e.msg) || t('adminLoginFail');
      } else {
        $('#adminErr2').textContent = (e && e.msg) || t('netFail');
      }
    } finally { btn.disabled = false; }
  }

  // ---------- routing / init ----------
  async function navigate() {
    const m = /^\/(?:browse\/)?(SN-\d+)\/?$/i.exec(cleanPath());
    if (m) await loadDetail(m[1].toUpperCase());
    else await loadList();
  }
  async function loadMe() {
    try {
      const d = await api('/api/me');
      ME = { user: d.user || '', guest: !!d.guest };
    } catch (e) { ME = { user: '', guest: false }; }
    renderUser();
  }
  function bindEvents() {
    $('#searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      QUERY.q = ($('#q').value || '').trim().slice(0, 60);
      QUERY.page = 1;
      history.pushState({}, '', buildListUrl(QUERY));
      loadList();
    });
    $('#newBtn').addEventListener('click', openNewModal);
    $('#newClose').addEventListener('click', closeNewModal);
    $('#newCancel').addEventListener('click', closeNewModal);
    $('#newSend').addEventListener('click', submitNew);
    $('#newMask').addEventListener('click', (e) => { if (e.target === $('#newMask')) closeNewModal(); });
    $('#adminClose').addEventListener('click', closeAdminModal);
    $('#adminCancelBtn').addEventListener('click', closeAdminModal);
    $('#adminLoginBtn').addEventListener('click', adminLogin);
    $('#adminApplyBtn').addEventListener('click', adminApply);
    $('#adminDeleteBtn').addEventListener('click', adminDelete);
    $('#adminPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') adminLogin(); });
    $('#adminMask').addEventListener('click', (e) => { if (e.target === $('#adminMask')) closeAdminModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('#newMask').classList.contains('hidden')) closeNewModal();
        if (!$('#adminMask').classList.contains('hidden')) closeAdminModal();
      }
    });
    $('#statusTabs').addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-status]');
      if (b) setStatusFilter(b.getAttribute('data-status'));
    });
    $('#categorySel').addEventListener('change', (e) => {
      QUERY.category = e.target.value === 'all' ? '' : e.target.value;
      QUERY.page = 1;
      history.pushState({}, '', buildListUrl(QUERY));
      loadList();
    });
    $('#sortSel').addEventListener('change', (e) => {
      QUERY.sort = e.target.value;
      QUERY.page = 1;
      history.pushState({}, '', buildListUrl(QUERY));
      loadList();
    });
    $('#backList').addEventListener('click', (e) => {
      e.preventDefault();
      history.pushState({}, '', lastListUrl || '/');
      navigate();
    });
    window.addEventListener('popstate', () => navigate());
    setupUpload();
  }
  (async function init() {
    populateLangs();
    applyStatic();
    bindEvents();
    await loadMe();
    syncFilterOptions();
    await navigate();
  })();
})();
