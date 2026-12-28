'use strict';
/*
 * Bug tracker (server side)
 *
 * 数据保存在 DATA_DIR/bugs.json，编号格式 SN-1、SN-2 ...
 * 接口：
 *   GET  /api/bugs/list?q=&status=&category=&sort=&page=
 *   GET  /api/bugs/get?id=SN-1
 *   POST /api/bugs/new      {title,category,body,steps,env}
 *   POST /api/bugs/comment  {id,body}
 *   POST /api/bugs/vote     {id}
 *   POST /api/bugs/status   {id,status}   (管理员)
 *   POST /api/bugs/delete   {id}          (管理员)
 *   POST /api/bugs/upload                 复用论坛上传（server.js 里转发）
 */
const fs = require('fs');
const path = require('path');

const KEY_PREFIX = 'SN';
const PAGE_SIZE = 20;
const TITLE_MIN = 2, TITLE_MAX = 100;
const BODY_MAX = 6000, STEPS_MAX = 4000, ENV_MAX = 400, COMMENT_MAX = 2000;
const MAX_ISSUES = 5000;
const MAX_COMMENTS = 500;

const CATEGORIES = [
  { id: 'gameplay', name: '玩法内容' },
  { id: 'multiplayer', name: '联机对战' },
  { id: 'account', name: '账号登录' },
  { id: 'client', name: '客户端' },
  { id: 'web', name: '网页 / 下载页' },
  { id: 'forum', name: '论坛' },
  { id: 'other', name: '其他' }
];
const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
const STATUSES = ['open', 'confirmed', 'in_progress', 'resolved', 'closed', 'wontfix'];
const STATUS_SET = new Set(STATUSES);
const UNRESOLVED = new Set(['open', 'confirmed', 'in_progress']);

module.exports = function createBugs(ctx) {
  const { dataDir, sendJSON, readBody, authFromReq, isGuest, atomicWrite, hasBannedWord, muteLeftOf, isOfficial, isAdmin, onSave } = ctx;
  const FILE = path.join(dataDir, 'bugs.json');

  let db = { seq: 0, issues: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (raw && Array.isArray(raw.issues)) {
      db = { seq: Number(raw.seq) || 0, issues: raw.issues };
    }
  } catch (e) { db = { seq: 0, issues: [] }; }

  let saveTimer = null;
  function writeDb() {
    try {
      const fn = typeof atomicWrite === 'function'
        ? atomicWrite
        : (f, d) => { const tmp = f + '.new'; fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, f); };
      fn(FILE, db);
      if (typeof onSave === 'function') { try { onSave(); } catch (e) {} }
    } catch (e) { console.warn('[bugs] 存盘失败', e && e.message); }
  }
  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = null; writeDb(); }, 400);
    if (saveTimer.unref) saveTimer.unref();
  }
  function saveNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    writeDb();
  }

  const now = () => Date.now();
  const clip = (s, n) => String(s == null ? '' : s).replace(/\r\n/g, '\n').trim().slice(0, n);
  const keyOf = (issue) => KEY_PREFIX + '-' + issue.id;

  function findIssue(input) {
    const q = String(input == null ? '' : input).trim().toUpperCase();
    if (!q) return null;
    const m = /^(?:SN-)?(\d+)$/.exec(q);
    const id = m ? Number(m[1]) : 0;
    if (!id) return null;
    return db.issues.find((x) => Number(x.id) === id) || null;
  }

  function requireAccount(req, res) {
    const u = authFromReq(req);
    if (!u) { sendJSON(res, 401, { ok: false, key: 'needLogin', msg: '请先登录再操作' }); return null; }
    if (isGuest && isGuest(u)) { sendJSON(res, 403, { ok: false, key: 'guestRead', msg: '游客只能查看，注册一个账号就能提交 Bug 了' }); return null; }
    let left = 0;
    try { left = muteLeftOf ? muteLeftOf(u) : 0; } catch (e) { left = 0; }
    if (left > 0) {
      const mins = Math.ceil(left / 60000);
      sendJSON(res, 403, { ok: false, key: 'muted', msg: '你还在禁言中，剩 ' + mins + ' 分钟' });
      return null;
    }
    return u;
  }

  const hits = new Map();
  function tooFast(u, kind) {
    const t = now();
    const cap = kind === 'post' ? 5 : (kind === 'comment' ? 30 : 30);
    const win = 10 * 60 * 1000;
    const rec = hits.get(u) || { post: [], comment: [], vote: [] };
    const arr = (rec[kind] || []).filter((x) => t - x < win);
    if (arr.length >= cap) { rec[kind] = arr; hits.set(u, rec); return true; }
    arr.push(t); rec[kind] = arr; hits.set(u, rec);
    if (hits.size > 5000) hits.clear();
    return false;
  }

  function brief(x, viewer) {
    const votes = Array.isArray(x.votes) ? x.votes : [];
    return {
      id: x.id, key: keyOf(x), title: x.title, category: x.category, status: x.status,
      u: x.u, at: x.at, lastAt: x.lastAt || x.at, lastU: x.lastU || x.u,
      votes: votes.length, voted: !!viewer && votes.indexOf(viewer) >= 0,
      comments: Array.isArray(x.comments) ? x.comments.length : 0,
      preview: clip(String(x.body || '').replace(/\n+/g, ' '), 110)
    };
  }

  function detail(x, viewer) {
    const votes = Array.isArray(x.votes) ? x.votes : [];
    return {
      id: x.id, key: keyOf(x), title: x.title, category: x.category, status: x.status,
      body: x.body || '', steps: x.steps || '', env: x.env || '',
      u: x.u, at: x.at, lastAt: x.lastAt || x.at, lastU: x.lastU || x.u,
      statusBy: x.statusBy || '', statusAt: x.statusAt || 0,
      votes: votes.length, voted: !!viewer && votes.indexOf(viewer) >= 0,
      mine: !!viewer && x.u === viewer,
      comments: (Array.isArray(x.comments) ? x.comments : []).map((c, i) => ({
        id: c.id || i + 1, u: c.u, at: c.at, body: c.body
      }))
    };
  }

  async function handle(req, res, urlPath) {
    const sub = urlPath.slice('/api/bugs'.length);
    const method = req.method;

    if (method === 'GET' && sub === '/list') {
      const qs = new URL(req.url, 'http://x').searchParams;
      const q = clip(qs.get('q'), 60).toLowerCase();
      const status = String(qs.get('status') || 'all');
      const category = String(qs.get('category') || '');
      const sort = String(qs.get('sort') || 'updated');
      let page = Math.max(1, Math.floor(Number(qs.get('page')) || 1));
      const viewer = authFromReq(req);

      let list = db.issues.slice();
      if (status === 'unresolved') list = list.filter((x) => UNRESOLVED.has(x.status));
      else if (status === 'resolved') list = list.filter((x) => x.status === 'resolved');
      else if (status === 'closed') list = list.filter((x) => x.status === 'closed' || x.status === 'wontfix');
      else if (STATUS_SET.has(status)) list = list.filter((x) => x.status === status);
      if (CATEGORY_IDS.has(category)) list = list.filter((x) => x.category === category);
      if (q) {
        list = list.filter((x) => {
          const hay = [keyOf(x), x.title, x.body, x.steps, x.env, x.u].join('\n').toLowerCase();
          return hay.indexOf(q) >= 0;
        });
      }

      const weight = (x) => (Array.isArray(x.votes) ? x.votes.length : 0) * 2 + (Array.isArray(x.comments) ? x.comments.length : 0);
      list.sort((a, b) => {
        if (sort === 'new' || sort === 'created') return (b.at || 0) - (a.at || 0) || b.id - a.id;
        if (sort === 'votes') return weight(b) - weight(a) || (b.lastAt || b.at) - (a.lastAt || a.at);
        if (sort === 'comments') return ((b.comments || []).length) - ((a.comments || []).length) || (b.lastAt || b.at) - (a.lastAt || a.at);
        return (b.lastAt || b.at) - (a.lastAt || a.at) || b.id - a.id;
      });

      const total = list.length;
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (page > pages) page = pages;
      const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

      const counts = { all: db.issues.length, unresolved: 0, open: 0, confirmed: 0, in_progress: 0, resolved: 0, closed: 0, wontfix: 0 };
      for (const x of db.issues) {
        if (counts[x.status] != null) counts[x.status]++;
        if (UNRESOLVED.has(x.status)) counts.unresolved++;
      }

      return sendJSON(res, 200, {
        ok: true, issues: slice.map((x) => brief(x, viewer)),
        total, page, pages, pageSize: PAGE_SIZE,
        counts, categories: CATEGORIES, statuses: STATUSES
      }, { 'Cache-Control': 'no-store' });
    }

    if (method === 'GET' && sub === '/get') {
      const qs = new URL(req.url, 'http://x').searchParams;
      const x = findIssue(qs.get('id') || qs.get('key'));
      if (!x) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '没有找到这条问题记录' });
      const viewer = authFromReq(req);
      return sendJSON(res, 200, { ok: true, issue: detail(x, viewer) }, { 'Cache-Control': 'no-store' });
    }

    if (method === 'POST' && sub === '/new') {
      const u = requireAccount(req, res);
      if (!u) return;
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '请求格式不对' });
      const title = clip(body.title, TITLE_MAX + 1);
      const text = clip(body.body, BODY_MAX + 1);
      const steps = clip(body.steps, STEPS_MAX + 1);
      const env = clip(body.env, ENV_MAX + 1);
      const category = CATEGORY_IDS.has(body.category) ? body.category : 'other';
      if (title.length < TITLE_MIN) return sendJSON(res, 400, { ok: false, key: 'titleShort', msg: '标题至少写 2 个字' });
      if (title.length > TITLE_MAX) return sendJSON(res, 400, { ok: false, key: 'titleLong', msg: '标题最多 100 个字' });
      if (!text) return sendJSON(res, 400, { ok: false, key: 'bodyEmpty', msg: '请描述一下遇到的问题' });
      if (text.length > BODY_MAX) return sendJSON(res, 400, { ok: false, key: 'bodyLong', msg: '描述最多 6000 个字' });
      if (steps.length > STEPS_MAX) return sendJSON(res, 400, { ok: false, key: 'stepsLong', msg: '复现步骤最多 4000 个字' });
      if (env.length > ENV_MAX) return sendJSON(res, 400, { ok: false, key: 'envLong', msg: '环境信息最多 400 个字' });
      const checkText = title + ' ' + text + ' ' + steps + ' ' + env;
      if (hasBannedWord && hasBannedWord(checkText) && !(isOfficial && isOfficial(u))) {
        return sendJSON(res, 400, { ok: false, key: 'banned', msg: '内容里有不合适的话，改一下' });
      }
      if (tooFast(u, 'post')) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: '提交得太快了，歇十分钟再试' });

      const ts = now();
      const issue = {
        id: ++db.seq, title, body: text, steps, env, category, status: 'open',
        u, at: ts, lastAt: ts, lastU: u,
        votes: [], comments: [], statusBy: '', statusAt: 0
      };
      db.issues.push(issue);
      if (db.issues.length > MAX_ISSUES) db.issues.shift();
      saveSoon();
      return sendJSON(res, 200, { ok: true, id: issue.id, key: keyOf(issue) });
    }

    if (method === 'POST' && sub === '/comment') {
      const u = requireAccount(req, res);
      if (!u) return;
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '请求格式不对' });
      const x = findIssue(body.id);
      if (!x) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '没有找到这条问题记录' });
      const text = clip(body.body, COMMENT_MAX + 1);
      if (!text) return sendJSON(res, 400, { ok: false, key: 'bodyEmpty', msg: '写点内容再发送' });
      if (text.length > COMMENT_MAX) return sendJSON(res, 400, { ok: false, key: 'bodyLong', msg: '评论最多 2000 个字' });
      if (hasBannedWord && hasBannedWord(text) && !(isOfficial && isOfficial(u))) {
        return sendJSON(res, 400, { ok: false, key: 'banned', msg: '内容里有不合适的话，改一下' });
      }
      if (tooFast(u, 'comment')) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: '评论得太快了，歇一会儿' });
      if (!Array.isArray(x.comments)) x.comments = [];
      if (x.comments.length >= MAX_COMMENTS) return sendJSON(res, 403, { ok: false, key: 'full', msg: '这条问题评论太多了，另开一条吧' });
      const lastId = x.comments.length ? Number(x.comments[x.comments.length - 1].id) || x.comments.length : 0;
      const c = { id: lastId + 1, u, at: now(), body: text };
      x.comments.push(c);
      x.lastAt = c.at; x.lastU = u;
      saveSoon();
      return sendJSON(res, 200, { ok: true, cid: c.id });
    }

    if (method === 'POST' && sub === '/vote') {
      const u = requireAccount(req, res);
      if (!u) return;
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '请求格式不对' });
      const x = findIssue(body.id);
      if (!x) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '没有找到这条问题记录' });
      if (tooFast(u, 'vote')) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: '操作太快了，稍后再试' });
      if (!Array.isArray(x.votes)) x.votes = [];
      const i = x.votes.indexOf(u);
      if (i >= 0) x.votes.splice(i, 1); else x.votes.push(u);
      saveSoon();
      return sendJSON(res, 200, { ok: true, voted: i < 0, votes: x.votes.length });
    }

    if (method === 'POST' && sub === '/delete') {
      const admin = !!(isAdmin && isAdmin(req));
      if (!admin) return sendJSON(res, 401, { ok: false, key: 'unauthorized', msg: '需要管理员权限' });
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '请求格式不对' });
      const x = findIssue(body.id);
      if (!x) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '没有找到这条问题记录' });
      const idx = db.issues.indexOf(x);
      if (idx >= 0) db.issues.splice(idx, 1);
      saveSoon();
      return sendJSON(res, 200, { ok: true });
    }

    if (method === 'POST' && sub === '/status') {
      const admin = !!(isAdmin && isAdmin(req));
      if (!admin) return sendJSON(res, 401, { ok: false, key: 'unauthorized', msg: '需要管理员权限' });
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '请求格式不对' });
      const x = findIssue(body.id);
      if (!x) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '没有找到这条问题记录' });
      const status = String(body.status || '');
      if (!STATUS_SET.has(status)) return sendJSON(res, 400, { ok: false, key: 'badStatus', msg: '状态不正确' });
      x.status = status;
      x.statusBy = 'admin';
      x.statusAt = now();
      x.lastAt = x.statusAt;
      saveSoon();
      return sendJSON(res, 200, { ok: true, status });
    }

    return sendJSON(res, 404, { ok: false, key: 'noRoute', msg: '没有这个接口' });
  }

  // 把论坛原来的 Bug 反馈帖子导入成 Bug 记录（只导一次；按 sourceId 去重）
  function importLegacyThreads(threads) {
    if (!Array.isArray(threads) || !threads.length) return 0;
    const list = threads.slice().sort((a, b) => (a.at || 0) - (b.at || 0));
    let added = 0;
    for (const t of list) {
      if (!t || !t.id) continue;
      const sourceId = 'forum:' + t.id;
      if (db.issues.some((x) => x.source === sourceId)) continue;
      const ts = Number(t.at) || now();
      const comments = Array.isArray(t.replies) ? t.replies.map((r) => ({
        u: r.u, at: Number(r.at) || ts, body: clip(r.body, COMMENT_MAX)
      })) : [];
      const issue = {
        id: ++db.seq, title: clip(t.title, TITLE_MAX) || ('论坛旧反馈 #' + t.id),
        body: clip(t.body, BODY_MAX), steps: '', env: '',
        category: 'other', status: 'open',
        u: t.u || 'unknown', at: ts, lastAt: Number(t.lastAt) || ts, lastU: t.lastU || t.u || 'unknown',
        votes: Array.isArray(t.likes) ? t.likes.slice() : [], comments,
        statusBy: '', statusAt: 0, source: sourceId
      };
      db.issues.push(issue);
      added++;
    }
    if (added) saveNow();
    return added;
  }

  function dump() { return JSON.stringify(db); }
  function load(raw, force) {
    try {
      const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!j || !Array.isArray(j.issues)) return 0;
      if (!force && db.issues.length) return 0;
      db = { seq: Number(j.seq) || 0, issues: j.issues };
      try {
        const fn = typeof atomicWrite === 'function'
          ? atomicWrite
          : (f, d) => { const tmp = f + '.new'; fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, f); };
        fn(FILE, db);
      } catch (e) {}
      console.log('[bugs] 已恢复 ' + db.issues.length + ' 条问题');
      return db.issues.length;
    } catch (e) { console.warn('[bugs] 恢复失败', e && e.message); return 0; }
  }

  return { handle, importLegacyThreads, dump, load, CATEGORIES, STATUSES, KEY_PREFIX };
};
