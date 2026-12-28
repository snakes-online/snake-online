'use strict';
/*
 * 论坛（服务端部分）
 *
 * 干什么：
 *   - 版块 + 帖子 + 回复 + 点赞，数据存在 DATA_DIR/forum.json，跟账号一起走
 *   - 发帖/回复要登录账号（游客只能看），有违禁词过滤和发帖频率限制
 *   - 自己的帖子自己能删，管理员谁都能删
 *
 * 接口：
 *   GET  /api/forum/list?board=&q=&sort=&page=     帖子列表（分页）
 *   GET  /api/forum/thread?id=                     帖子详情 + 全部回复
 *   POST /api/forum/new     {board,title,body}     发帖
 *   POST /api/forum/reply   {id,body}              回帖
 *   POST /api/forum/like    {id,rid}               点赞/取消（rid 为空就是赞主帖）
 *   POST /api/forum/del     {id,rid}               删帖 / 删楼
 *   POST /api/forum/upload  {type,data}            传图 / 传视频，返回 /u/xxx 地址
 *   GET  /u/<文件名>                               取上传的图片 / 视频
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_THREADS = 3000;      // 总帖子数上限，超了从最老的开始扔
const MAX_REPLIES = 500;       // 单帖回复上限
const PAGE_SIZE = 20;
const TITLE_MIN = 1, TITLE_MAX = 80;   // 标题别卡太死，1 个字也收，最长 80
const BODY_MAX = 5000, REPLY_MAX = 2000;
const PREVIEW = 90;

// —— 上传：图片和短视频存在 dataDir/forum-uploads ——
const UP_DIR = 'forum-uploads';
const UP_MIME = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov'
};
const UP_IMG_MAX = 4 * 1024 * 1024;    // 图片 4 MB
const UP_VID_MAX = 12 * 1024 * 1024;   // 视频 12 MB
const UP_TOTAL_MAX = 300 * 1024 * 1024; // 整个目录最多 300 MB，超了先删最旧的
const UP_PER_HOUR = 40;                 // 每人每小时最多传这么多个

const BOARDS = [
  { id: 'chat',  name: '综合讨论' },
  { id: 'help',  name: '玩法求助' },
  { id: 'score', name: '晒分数' },
  { id: 'team',  name: '组队开黑' }
];
const BOARD_IDS = new Set(BOARDS.map((b) => b.id));

module.exports = function createForum(ctx) {
  const { dataDir, sendJSON, readBody, authFromReq, isGuest, atomicWrite, hasBannedWord, muteLeftOf, isOfficial, onSave } = ctx;
  const FILE = path.join(dataDir, 'forum.json');

  const uploads = path.join(dataDir, UP_DIR);
  try { fs.mkdirSync(uploads, { recursive: true }); } catch (e) {}

  let db = { seq: 0, threads: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (raw && Array.isArray(raw.threads)) db = { seq: Number(raw.seq) || 0, threads: raw.threads };
  } catch (e) { db = { seq: 0, threads: [] }; }

  let saveTimer = null;
  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const fn = typeof atomicWrite === 'function'
          ? atomicWrite
          : (f, d) => { const t = f + '.new'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, f); };
        fn(FILE, db);
        if (typeof onSave === 'function') { try { onSave(); } catch (e) {} }
      } catch (e) { console.warn('[forum] 存盘失败', e && e.message); }
    }, 400);
    if (saveTimer.unref) saveTimer.unref();
  }

  // —— 发帖频率：内存记一下最近的动作，重启清零不打紧 ——
  const hits = new Map(); // user -> {post:[ts], reply:[ts]}
  function tooFast(u, kind) {
    const now = Date.now();
    const cap = kind === 'post' ? 6 : 30;
    const win = 10 * 60 * 1000;
    const rec = hits.get(u) || { post: [], reply: [] };
    const arr = (rec[kind] || []).filter((t) => now - t < win);
    if (arr.length >= cap) { rec[kind] = arr; hits.set(u, rec); return true; }
    arr.push(now); rec[kind] = arr; hits.set(u, rec);
    if (hits.size > 5000) hits.clear();
    return false;
  }

  const now = () => Date.now();
  const clip = (s, n) => String(s == null ? '' : s).replace(/\r\n/g, '\n').trim().slice(0, n);
  function findThread(id) { return db.threads.find((t) => t.id === Number(id)) || null; }
  function replyCount(t) { return t.replies.length; }
  function likeCount(arr) { return Array.isArray(arr) ? arr.length : 0; }

  // —— 上传频率 ——
  const upHits = new Map(); // user -> [ts]
  function upCheck(u) {
    const nw = Date.now();
    const arr = (upHits.get(u) || []).filter((t) => nw - t < 3600000);
    if (arr.length >= UP_PER_HOUR) { upHits.set(u, arr); return { ok: false, msg: '一小时最多传 ' + UP_PER_HOUR + ' 个，先歇会儿' }; }
    arr.push(nw); upHits.set(u, arr);
    if (upHits.size > 5000) upHits.clear();
    return { ok: true };
  }

  // 看文件头，防止把网页/脚本改名成 .png 传上来
  function sniff(buf, mime) {
    const b = buf;
    const hex = (i, n) => b.slice(i, i + n).toString('hex');
    if (mime === 'image/png') return hex(0, 4) === '89504e47';
    if (mime === 'image/jpeg') return hex(0, 3) === 'ffd8ff';
    if (mime === 'image/gif') return b.slice(0, 4).toString('latin1') === 'GIF8';
    if (mime === 'image/webp') return b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP';
    if (mime === 'video/mp4' || mime === 'video/quicktime') return b.slice(4, 8).toString('latin1') === 'ftyp';
    if (mime === 'video/webm') return hex(0, 4) === '1a45dfa3';
    return false;
  }

  // 目录总大小超了就从最旧的删起
  function pruneUploads() {
    let files;
    try { files = fs.readdirSync(uploads); } catch (e) { return; }
    const list = files.map((f) => {
      const p = path.join(uploads, f);
      try { const st = fs.statSync(p); return { p, t: st.mtimeMs, s: st.size }; } catch (e) { return null; }
    }).filter(Boolean).sort((a, b) => a.t - b.t);
    let total = list.reduce((n, x) => n + x.s, 0);
    for (const x of list) {
      if (total <= UP_TOTAL_MAX) break;
      try { fs.unlinkSync(x.p); total -= x.s; } catch (e) {}
    }
  }

  // GET /u/<文件名>：把上传的图/视频发出去
  function serveUpload(req, res, urlPath) {
    const name = String(urlPath).replace(/^\/u\//, '');
    if (!/^[a-f0-9]{18}\.(png|jpg|gif|webp|mp4|webm|mov)$/i.test(name)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404');
    }
    const ext = name.split('.').pop().toLowerCase();
    const mime = {
      png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
      mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime'
    }[ext] || 'application/octet-stream';
    const file = path.join(uploads, name);
    const send = (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
      const range = req.headers && req.headers.range;
      // 视频要支持 Range，否则 iOS/Safari 不让播
      if (range && mime.indexOf('video/') === 0) {
        const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
        if (start > end || start >= data.length) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + data.length });
          return res.end();
        }
        res.writeHead(206, {
          'Content-Type': mime,
          'Content-Range': 'bytes ' + start + '-' + end + '/' + data.length,
          'Content-Length': end - start + 1,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff'
        });
        return res.end(data.slice(start, end + 1));
      }
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': data.length,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(data);
    };
    fs.readFile(file, (err, data) => {
      if (!err) return send(null, data);
      // 容器重建后本地文件没了：从数据仓库拉一次再发
      if (typeof ctx.getUpload !== 'function') return send(err, null);
      Promise.resolve(ctx.getUpload(name))
        .then((ok) => { if (!ok) return send(err, null); fs.readFile(file, send); })
        .catch(() => send(err, null));
    });
  }

  function brief(t) {
    return {
      id: t.id,
      board: t.board,
      title: t.title,
      u: t.u,
      at: t.at,
      lastAt: t.lastAt || t.at,
      lastU: t.lastU || t.u,
      replies: replyCount(t),
      likes: likeCount(t.likes),
      pinned: !!t.pinned,
      locked: !!t.locked,
      preview: clip(String(t.body || '').replace(/\n+/g, ' '), PREVIEW)
    };
  }

  function requireAccount(req, res) {
    const u = authFromReq(req);
    if (!u) { sendJSON(res, 401, { ok: false, key: 'needLogin', msg: '先登录才能发帖，游客只能看' }); return null; }
    if (isGuest && isGuest(u)) { sendJSON(res, 403, { ok: false, key: 'guestRead', msg: '游客只能看，注册一个账号就能发帖了' }); return null; }
    let left = 0;
    try { left = muteLeftOf ? muteLeftOf(u) : 0; } catch (e) { left = 0; }
    if (left > 0) {
      const mins = Math.ceil(left / 60000);
      sendJSON(res, 403, { ok: false, key: 'muted', msg: '你还在禁言中，剩 ' + mins + ' 分钟' });
      return null;
    }
    return u;
  }

  async function handle(req, res, urlPath) {
    const sub = urlPath.slice('/api/forum'.length);
    const method = req.method;

    if (method === 'GET' && sub === '/list') {
      const qs = new URL(req.url, 'http://x').searchParams;
      const board = BOARD_IDS.has(qs.get('board')) ? qs.get('board') : '';
      const q = clip(qs.get('q'), 40).toLowerCase();
      const sort = qs.get('sort') || 'last';
      let page = Math.max(1, Math.floor(Number(qs.get('page')) || 1));

      let list = db.threads.slice();
      if (board) list = list.filter((t) => t.board === board);
      if (q) list = list.filter((t) => (t.title + '\n' + t.body).toLowerCase().includes(q));

      const weight = (t) => likeCount(t.likes) + replyCount(t) * 2;
      list.sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        if (sort === 'hot') return weight(b) - weight(a) || (b.lastAt || b.at) - (a.lastAt || a.at);
        if (sort === 'new') return b.at - a.at;
        return (b.lastAt || b.at) - (a.lastAt || a.at);
      });

      const total = list.length;
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (page > pages) page = pages;
      const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

      const counts = {};
      for (const b of BOARDS) counts[b.id] = 0;
      for (const t of db.threads) if (counts[t.board] != null) counts[t.board]++;

      return sendJSON(res, 200, {
        ok: true, boards: BOARDS, counts,
        threads: slice.map(brief),
        total, page, pages, pageSize: PAGE_SIZE
      });
    }

    if (method === 'GET' && sub === '/thread') {
      const id = Number(new URL(req.url, 'http://x').searchParams.get('id'));
      const t = findThread(id);
      if (!t) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这帖不在了' });
      t.views = (t.views || 0) + 1;
      saveSoon();
      const u = authFromReq(req);
      return sendJSON(res, 200, {
        ok: true,
        thread: {
          id: t.id, board: t.board, title: t.title, body: t.body, u: t.u, at: t.at,
          lastAt: t.lastAt || t.at, pinned: !!t.pinned, locked: !!t.locked,
          views: t.views || 0, likes: likeCount(t.likes),
          liked: !!u && Array.isArray(t.likes) && t.likes.indexOf(u) >= 0,
          mine: !!u && t.u === u,
          replies: (t.replies || []).map((r, i) => ({
            id: r.id, u: r.u, at: r.at, body: r.body, floor: i + 1,
            likes: likeCount(r.likes),
            liked: !!u && Array.isArray(r.likes) && r.likes.indexOf(u) >= 0,
            mine: !!u && r.u === u
          }))
        }
      });
    }

    if (method === 'POST' && sub === '/new') {
      const u = requireAccount(req, res);
      if (!u) return;
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '格式不对' });
      const board = BOARD_IDS.has(body.board) ? body.board : 'chat';
      const title = clip(body.title, TITLE_MAX + 1);
      const text = clip(body.body, BODY_MAX + 1);
      if (title.length < TITLE_MIN) return sendJSON(res, 400, { ok: false, key: 'titleShort', msg: '标题不能是空的' });
      if (title.length > TITLE_MAX) return sendJSON(res, 400, { ok: false, key: 'titleLong', msg: '标题最多 80 个字' });
      if (!text) return sendJSON(res, 400, { ok: false, key: 'bodyEmpty', msg: '写点内容再发' });
      if (text.length > BODY_MAX) return sendJSON(res, 400, { ok: false, key: 'bodyLong', msg: '正文最多 5000 个字' });
      if (hasBannedWord && hasBannedWord(title + ' ' + text) && !(isOfficial && isOfficial(u))) {
        return sendJSON(res, 400, { ok: false, key: 'banned', msg: '内容里有不合适的话，改一下' });
      }
      if (tooFast(u, 'post')) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: '发得太快了，歇十分钟再发' });

      const t = {
        id: ++db.seq, board, title, body: text, u,
        at: now(), lastAt: now(), lastU: u,
        pinned: false, locked: false, views: 0, likes: [], replies: []
      };
      db.threads.push(t);
      if (db.threads.length > MAX_THREADS) {
        // 先扔最老的、没置顶的
        const idx = db.threads.findIndex((x) => !x.pinned);
        db.threads.splice(idx >= 0 ? idx : 0, 1);
      }
      saveSoon();
      return sendJSON(res, 200, { ok: true, id: t.id });
    }

    if (method === 'POST' && sub === '/reply') {
      const u = requireAccount(req, res);
      if (!u) return;
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '格式不对' });
      const t = findThread(body.id);
      if (!t) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这帖不在了' });
      if (t.locked) return sendJSON(res, 403, { ok: false, key: 'locked', msg: '这帖已锁定，不能再回' });
      const text = clip(body.body, REPLY_MAX + 1);
      if (!text) return sendJSON(res, 400, { ok: false, key: 'bodyEmpty', msg: '写点内容再回' });
      if (text.length > REPLY_MAX) return sendJSON(res, 400, { ok: false, key: 'bodyLong', msg: '回复最多 2000 个字' });
      if (hasBannedWord && hasBannedWord(text) && !(isOfficial && isOfficial(u))) {
        return sendJSON(res, 400, { ok: false, key: 'banned', msg: '内容里有不合适的话，改一下' });
      }
      if (tooFast(u, 'reply')) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: '回得太快了，歇一会儿' });
      if (!Array.isArray(t.replies)) t.replies = [];
      if (t.replies.length >= MAX_REPLIES) return sendJSON(res, 403, { ok: false, key: 'full', msg: '这帖回复满了，另开一帖吧' });

      const r = { id: (t.replies.length ? t.replies[t.replies.length - 1].id : 0) + 1, u, at: now(), body: text, likes: [] };
      t.replies.push(r);
      t.lastAt = r.at; t.lastU = u;
      saveSoon();
      return sendJSON(res, 200, { ok: true, rid: r.id });
    }

    if (method === 'POST' && sub === '/like') {
      const u = authFromReq(req);
      if (!u) return sendJSON(res, 401, { ok: false, key: 'needLogin', msg: '登录后才能点赞' });
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '格式不对' });
      const t = findThread(body.id);
      if (!t) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这帖不在了' });
      let target = t;
      if (body.rid) {
        target = (t.replies || []).find((r) => r.id === Number(body.rid));
        if (!target) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这楼不在了' });
      }
      if (!Array.isArray(target.likes)) target.likes = [];
      const i = target.likes.indexOf(u);
      if (i >= 0) target.likes.splice(i, 1); else target.likes.push(u);
      saveSoon();
      return sendJSON(res, 200, { ok: true, liked: i < 0, likes: target.likes.length });
    }

    if (method === 'POST' && sub === '/del') {
      const u = authFromReq(req);
      if (!u) return sendJSON(res, 401, { ok: false, key: 'needLogin', msg: '登录后才能删' });
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '格式不对' });
      const t = findThread(body.id);
      if (!t) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这帖不在了' });
      const admin = !!(ctx.isAdmin && ctx.isAdmin(req));
      if (body.rid) {
        const idx = (t.replies || []).findIndex((r) => r.id === Number(body.rid));
        if (idx < 0) return sendJSON(res, 404, { ok: false, key: 'notFound', msg: '这楼不在了' });
        if (!admin && t.replies[idx].u !== u) return sendJSON(res, 403, { ok: false, key: 'notMine', msg: '只能删自己的回复' });
        t.replies.splice(idx, 1);
        saveSoon();
        return sendJSON(res, 200, { ok: true });
      }
      if (!admin && t.u !== u) return sendJSON(res, 403, { ok: false, key: 'notMine', msg: '只能删自己的帖子' });
      const i = db.threads.indexOf(t);
      if (i >= 0) db.threads.splice(i, 1);
      saveSoon();
      return sendJSON(res, 200, { ok: true });
    }

    if (method === 'POST' && sub === '/upload') {
      const u = requireAccount(req, res);
      if (!u) return;
      const up = upCheck(u);
      if (!up.ok) return sendJSON(res, 429, { ok: false, key: 'tooFast', msg: up.msg });

      const body = await readBody(req, 20 * 1024 * 1024);   // 视频 12 MB，base64 之后约 16 MB
      if (!body) return sendJSON(res, 400, { ok: false, key: 'badBody', msg: '格式不对' });
      const mime = String(body.type || '').toLowerCase();
      const ext = UP_MIME[mime];
      if (!ext) return sendJSON(res, 400, { ok: false, key: 'upType', msg: '只支持 png/jpg/gif/webp 图片和 mp4/webm 视频' });

      const raw = String(body.data || '');
      const b64 = raw.indexOf(',') >= 0 ? raw.slice(raw.indexOf(',') + 1) : raw;
      let buf;
      try { buf = Buffer.from(b64, 'base64'); } catch (e) { buf = null; }
      if (!buf || !buf.length) return sendJSON(res, 400, { ok: false, key: 'upEmpty', msg: '文件是空的' });

      const isVid = mime.indexOf('video/') === 0;
      const cap = isVid ? UP_VID_MAX : UP_IMG_MAX;
      if (buf.length > cap) {
        return sendJSON(res, 413, {
          ok: false, key: 'upBig',
          msg: (isVid ? '视频最大 12 MB' : '图片最大 4 MB') + '，这个有 ' + (buf.length / 1048576).toFixed(1) + ' MB'
        });
      }
      if (!sniff(buf, mime)) return sendJSON(res, 400, { ok: false, key: 'upType', msg: '文件内容不像 ' + ext + '，换个试试' });

      let name;
      try {
        name = crypto.randomBytes(9).toString('hex') + '.' + ext;
        fs.writeFileSync(path.join(uploads, name), buf);
        if (typeof ctx.onUpload === 'function') { try { ctx.onUpload(name); } catch (e) {} }
      } catch (e) {
        return sendJSON(res, 500, { ok: false, key: 'upFail', msg: '存不下，服务器磁盘出问题了' });
      }
      pruneUploads();
      return sendJSON(res, 200, { ok: true, url: '/u/' + name, size: buf.length, kind: isVid ? 'video' : 'image' });
    }

    return sendJSON(res, 404, { ok: false, key: 'noRoute', msg: '没有这个接口' });
  }

  // 把历史「Bug 反馈」版块的帖子整批取走（迁移到 bugs.snake-online.pc.ci 用）
  // 取走后论坛不再保留这个版块的数据，后续启动不会重复迁移。
  function extractBugThreads() {
    if (!Array.isArray(db.threads)) return [];
    const moved = db.threads.filter((t) => t && t.board === 'bug');
    if (!moved.length) return [];
    db.threads = db.threads.filter((t) => !t || t.board !== 'bug');
    saveSoon();
    return moved.map((t) => ({
      id: t.id, title: t.title, body: t.body, u: t.u, at: t.at,
      lastAt: t.lastAt || t.at, lastU: t.lastU || t.u,
      likes: Array.isArray(t.likes) ? t.likes.slice() : [],
      replies: Array.isArray(t.replies) ? t.replies.map((r) => ({ u: r.u, at: r.at, body: r.body })) : []
    }));
  }

  // —— 给云备份用：导出 / 导入（导入只在本地是空库或 force 时才生效） ——
  function dump() { return JSON.stringify(db); }
  function load(raw, force) {
    try {
      const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!j || !Array.isArray(j.threads)) return 0;
      if (!force && db.threads.length) return 0;
      db = { seq: Number(j.seq) || 0, threads: j.threads };
      const fn = typeof atomicWrite === 'function'
        ? atomicWrite
        : (f, d) => { const t = f + '.new'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, f); };
      fn(FILE, db);
      console.log('[forum] 已从云备份恢复 ' + db.threads.length + ' 个帖子');
      return db.threads.length;
    } catch (e) { console.warn('[forum] 恢复失败', e && e.message); return 0; }
  }

  return { handle, serveUpload, BOARDS, dump, load, extractBugThreads };
};