'use strict';
/*
 * AI 助教 / 副驾（服务端部分）
 *
 * 干什么：
 *   - 存每个账号的对局历史（离线单人局 + 在线房间），跟着账号走，换设备也在
 *   - 存和 AI 的对话，作为"记忆"再喂回模型
 *   - 把智谱 GLM 包一层：前端只调 /api/ai/chat，key 只存在服务器环境变量里
 *
 * 接口：
 *   GET  /api/ai/state          取历史 + 统计 + 最近对话
 *   POST /api/ai/record         记一局（mode/diff/score/ticks/death）
 *   POST /api/ai/chat           聊一句（带上下文与战绩）
 *   POST /api/ai/review         让 AI 复盘刚结束的一局
 *
 * 没配 AI_KEY 时不会报错：聊天接口返回一句"没配模型"的提示，历史和提示照常可用。
 */
const fs = require('fs');
const path = require('path');
const egg = require('./snake-egg.js');

const MAX_GAMES = 300;      // 每个账号最多留这么多局
const MAX_CHATS = 80;       // 对话也留这么多条（user+assistant 合计）
const CHAT_KEEP_CONTEXT = 10; // 每次喂给模型的历史条数

module.exports = function createAiCoach(ctx) {
  const { dataDir, sendJSON, readBody, authFromReq, isGuest, atomicWrite, onSave } = ctx;
  const ai = ctx.ai || {};
  const FILE = path.join(dataDir, 'ai_memory.json');

  let mem = {};
  function loadMem() {
    try {
      const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      mem = (j && typeof j === 'object' && !Array.isArray(j)) ? j : {};
    } catch { mem = {}; }
  }
  loadMem();
  function reload() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    loadMem();
  }

  let saveTimer = null;
  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        atomicWrite(FILE, mem);
        if (typeof onSave === 'function') { try { onSave(); } catch {} }
      } catch (e) { console.warn('[ai] 存历史失败', e && e.message); }
    }, 400);
  }

  function bucket(user) {
    if (!mem[user]) mem[user] = { games: [], chats: [], prefs: {}, updated: 0 };
    const b = mem[user];
    if (!Array.isArray(b.games)) b.games = [];
    if (!Array.isArray(b.chats)) b.chats = [];
    if (!b.prefs || typeof b.prefs !== 'object') b.prefs = {};
    return b;
  }

  function stats(user) {
    const b = bucket(user);
    const best = { easy: 0, normal: 0, hard: 0, nightmare: 0, online: 0 };
    let sum = 0, solo = 0, online = 0;
    const deaths = {};
    for (const g of b.games) {
      sum += g.score || 0;
      if (g.mode === 'solo') {
        solo++;
        const d = g.diff || 'normal';
        if ((g.score || 0) > (best[d] || 0)) best[d] = g.score || 0;
      } else {
        online++;
        if ((g.score || 0) > best.online) best.online = g.score || 0;
      }
      if (g.death) deaths[g.death] = (deaths[g.death] || 0) + 1;
    }
    const topDeath = Object.keys(deaths).sort((a, c) => deaths[c] - deaths[a])[0] || '';
    return {
      games: b.games.length, solo, online, best,
      avg: b.games.length ? Math.round(sum / b.games.length) : 0,
      deaths, topDeath
    };
  }

  // 近期战绩压成几行短文本，喂给模型当事实依据
  function gamesBrief(user, n) {
    const b = bucket(user);
    const list = b.games.slice(-(n || 8)).reverse();
    if (!list.length) return '（还没有对局记录）';
    return list.map(g => {
      const t = new Date(g.ts || Date.now());
      const when = (t.getMonth() + 1) + '/' + t.getDate() + ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
      const where = g.mode === 'solo' ? ('单人·' + (g.diff || 'normal')) : '联机';
      return '- ' + when + ' ' + where + '：' + (g.score || 0) + ' 分，' + (g.ticks || 0) + ' 拍，死于 ' + (g.death || '未知');
    }).join('\n');
  }

  // 模型偶尔爱自作主张：问个问题也塞 [[act:solo]]。这里兜底——没明确让你动手就剥掉标记
  function askedToAct(text) {
    return /(帮我|替我|给我|请你|帮忙|麻烦|开一局|开个|开一把|打开|启动|关掉|关闭|退出|退出去|复活|重开|再来一局|切换|改成|改为|换成|界面语言|更改语言|\bleave\b|\bopen\b|\bstart\b|\bturn (on|off)\b|\benable\b|\bdisable\b|\brespawn\b|\brestart\b|\b(switch|change|set)\b.*\b(language|interface|ui)\b|\bswitch to\b|音乐|背景音乐|\bmusic\b|\bbgm\b|静音|\bmute\b)/i.test(String(text || ''));
  }
  function stripMarks(reply, text) {
    const t = String(reply || '');
    if (askedToAct(text)) return t;
    return t.replace(/\[\[\s*act\s*:[^\]]*\]\]/gi, '').replace(/[ \t]+\n/g, '\n').trim();
  }

  // 界面语言 -> 回复语言：面板是英文界面就别说中文，免得一句话两种语言
  function langRule(lang) {
    const l = String(lang || 'zh');
    if (l.indexOf('zh-TW') === 0 || l.indexOf('zh-HK') === 0) return { say: '繁體中文（台灣用語）', dir: '上下左右或箭頭', name: '小蛇' };
    if (l.indexOf('zh') === 0) return { say: '简体中文', dir: '上下左右或箭头', name: '小蛇' };
    if (l.indexOf('ja') === 0) return { say: '日本語', dir: '上下左右', name: '小蛇' };
    if (l.indexOf('ko') === 0) return { say: '한국어', dir: '상하좌우', name: '꼬마 뱀' };
    return { say: 'English', dir: 'up / down / left / right （或箭头 ↑↓←→）', name: 'Little Snake' };
  }

  function systemPrompt(user, lang) {
    const R = langRule(lang);
    const s = stats(user);
    const b = bucket(user);
    const notes = Array.isArray(b.prefs.notes) ? b.prefs.notes.slice(-8) : [];
    const eggLog = Array.isArray(b.prefs.eggLog) ? b.prefs.eggLog.slice(-3) : [];
    const eggMemory = eggLog.length
      ? '彩蛋记忆（真实发生过，必须保留，玩家问起要如实承认，不能装作什么都没发生）：'
        + eggLog.map(e => {
          const t = new Date(e.ts || Date.now());
          const when = (t.getMonth() + 1) + '/' + t.getDate() + ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
          return when + ' 玩家输入彩蛋口令，你进入报警复读状态，连续回复了 ' + (e.turns || 1) + ' 轮、每轮 100 遍「' + (e.line || '严重违反贪吃蛇法则，即将报警。') + '」'
            + (e.offAt ? '，后来玩家输入恢复口令，你回复「' + (e.offLine || '已恢复正常。') + '」并恢复正常' : '，目前仍在彩蛋状态') + '。';
        }).join(' ')
      : '';
    return [
      '你是「多人联机贪吃蛇」游戏里的陪玩 AI，名字叫' + R.name + '，说话简短、口语化，全程只用' + R.say + '。',
      '硬性要求：一整段回复只能用一种语言，不要中英夹杂、不要出现变量名或代码符号；方向一律用「' + R.dir + '」。',
      '单人局里只有一个机器人对手「派派」，它也会算路、也会撞到你；别称它为真人玩家。',
      '',
      '你可以让客户端真的替玩家动手，别再说“我无法操作游戏”。玩家要你做下面的事时，先把话说清楚，再在回复最后单独加一行标记（标记玩家看不到，客户端会执行）：',
      '  [[act:solo]] 打开离线单人局（要指定难度就写 [[act:solo:hard]]，可选 easy/normal/hard/nightmare）',
      '  [[act:assist_on]] 开副驾、[[act:assist_off]] 关副驾（副驾只在单人局有效）',
      '  [[act:respawn]] 死后再来一局、[[act:leave]] 退出房间回大厅',
      '  [[act:lang:en]] 切换整个界面语言（把 en 换成目标语言代码，如 zh-CN、zh-TW、ja、ko、fr、de、es、ru、pt-PT、pt-BR、it、nl、pl、tr、vi、ar 等）',
      '  [[act:music_off]] 关闭背景音乐、[[act:music_on]] 打开背景音乐',
      '一次最多给一个标记，放在最后一行。做不到的事（比如替你按方向键、改分数）就直说做不到，别编。',
      '只有玩家明确让你做事（例如「帮我开一局」「把副驾打开」「退出去」）才加标记；提问、闲聊、复盘、让我分析走位，一律不加标记。',
      '规矩：只聊这款游戏（走位、吃食、道具、战绩、心态），别跑题；建议要具体到格子或方向，别讲空话；每次回答尽量 120 字以内。',
      '你不替玩家操作（单人副驾功能由游戏本地开关控制），只负责提示、复盘、答疑和记住玩家的习惯。',
      '',
      '棋盘规则：42 列 × 30 行，一拍 150ms，初始 3 节，撞墙/咬自己/撞对手身体都会死；吃一个果子 +1 分并长一节；尸体每隔一节掉一个果子。',
      '道具：复活卡（死后原地复活，身体 3 节）、加速卡（下一拍多爬一格）、穿墙卡（下一拍可穿身体）；每种每条命限用一次。',
      '',
      '这名玩家的账号：' + user,
      '总对局 ' + s.games + '（单人 ' + s.solo + '、联机 ' + s.online + '），平均 ' + s.avg + ' 分；',
      '最高分：简单 ' + s.best.easy + ' / 普通 ' + s.best.normal + ' / 困难 ' + s.best.hard + ' / 噩梦 ' + s.best.nightmare + ' / 联机 ' + s.best.online + '；',
      '最常见的死因：' + (s.topDeath || '暂无'),
      '玩家自己说过的偏好（当作事实记住）：' + (notes.length ? notes.join('；') : '（暂无）'),
      ...(eggMemory ? ['', eggMemory] : []),
      '',
      '最近对局：',
      gamesBrief(user, 8)
    ].join('\n');
  }

  // 单人最高分：跟着账号存，换设备登录也能接上（不进排行榜）
  const DIFFS = ['easy', 'normal', 'hard', 'nightmare'];
  function bestOf(user) {
    const b = bucket(user);
    if (!b.prefs.best || typeof b.prefs.best !== 'object') b.prefs.best = {};
    const out = {};
    for (const d of DIFFS) out[d] = Number(b.prefs.best[d] || 0);
    return out;
  }
  function mergeBest(user, diff, score) {
    if (!DIFFS.includes(String(diff))) return bestOf(user);
    const b = bucket(user);
    const n = Math.max(0, Math.min(99999, Math.floor(Number(score) || 0)));
    if (!b.prefs.best || typeof b.prefs.best !== 'object') b.prefs.best = {};
    if (n > Number(b.prefs.best[diff] || 0)) {
      b.prefs.best[diff] = n;
      b.updated = Date.now();
      saveSoon();
    }
    return bestOf(user);
  }

  function remember(user, text) {
    // 玩家明确说"记住…"时落一条偏好，后续每次都会带上
    const m = String(text || '').match(/记住[：:，,\s]*(.{2,60})/);
    if (!m) return false;
    const b = bucket(user);
    if (!Array.isArray(b.prefs.notes)) b.prefs.notes = [];
    b.prefs.notes.push(m[1].trim());
    while (b.prefs.notes.length > 20) b.prefs.notes.shift();
    b.updated = Date.now();
    saveSoon();
    return true;
  }

  function pushChat(user, role, content) {
    const b = bucket(user);
    b.chats.push({ role, content: String(content || '').slice(0, 900), ts: Date.now() });
    while (b.chats.length > MAX_CHATS) b.chats.shift();
    b.updated = Date.now();
    saveSoon();
  }

  // 彩蛋事件单独长期留存，不随最近聊天窗口被挤掉
  function noteEgg(user, evt, line, offLine) {
    const b = bucket(user);
    if (!Array.isArray(b.prefs.eggLog)) b.prefs.eggLog = [];
    const log = b.prefs.eggLog;
    const last = log[log.length - 1];
    if (evt === 'on') {
      log.push({ evt: 'on', ts: Date.now(), line: line || '', turns: 1 });
    } else if (evt === 'again' && last && last.evt === 'on' && !last.offAt) {
      last.turns = (last.turns || 1) + 1;
      last.line = line || last.line;
    } else if (evt === 'off' && last && last.evt === 'on' && !last.offAt) {
      last.offAt = Date.now();
      last.offLine = offLine || '';
    }
    while (log.length > 10) log.shift();
    b.updated = Date.now();
  }

  // —— 限流：每个账号一分钟 8 次、一天 200 次，免费额度别被刷爆 ——
  const hits = new Map(); // user -> {min, minAt, day, dayN}
  function allow(user) {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    let r = hits.get(user);
    if (!r) { r = { min: 0, minAt: now, day, dayN: 0 }; hits.set(user, r); }
    if (now - r.minAt > 60000) { r.min = 0; r.minAt = now; }
    if (r.day !== day) { r.day = day; r.dayN = 0; }
    if (r.min >= 8) return { ok: false, key: 'aiTooFast', msg: '问得太快了，等一分钟再问' };
    if (r.dayN >= 200) return { ok: false, key: 'aiDailyCap', msg: '今天的 AI 次数用完了，明天再来' };
    r.min++; r.dayN++;
    return { ok: true };
  }

  async function callModel(messages, maxTokens) {
    if (!ai.key) return { ok: false, key: 'aiNoKey', msg: '服务器还没配 AI key' };
    const base = String(ai.base || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
    const models = [ai.chatModel, 'glm-4-flash', 'glm-4.6-flash'].filter(Boolean);
    let lastErr = '';
    for (const model of models) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 22000);
      try {
        const r = await fetch(base + '/chat/completions', {
          method: 'POST', signal: ctrl.signal,
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + ai.key },
          body: JSON.stringify({ model, messages, temperature: 0.6, max_tokens: maxTokens || 420, stream: false })
        });
        const j = await r.json().catch(() => null);
        clearTimeout(timer);
        if (r.ok && j && j.choices && j.choices[0] && j.choices[0].message) {
          return { ok: true, reply: String(j.choices[0].message.content || '').trim(), model };
        }
        lastErr = (j && (j.error && (j.error.message || j.error.code))) || ('HTTP ' + r.status);
      } catch (e) {
        clearTimeout(timer);
        lastErr = (e && e.name === 'AbortError') ? 'timeout' : (e && e.message) || 'fetch failed';
      }
    }
    return { ok: false, key: 'aiUpstream', msg: '模型没回应（' + lastErr + '）', detail: lastErr };
  }

  function stateOf(user) {
    const b = bucket(user);
    return {
      ok: true, user, stats: stats(user),
      games: b.games.slice(-20).reverse(),
      chats: b.chats.slice(-20),
      prefs: { notes: (b.prefs.notes || []).slice(-8) },
      egg: !!b.prefs.egg,
      guest: isGuest(user)
    };
  }

  async function chat(user, text, lang, locale) {
    const raw = String(text || '').trim();
    if (!raw) return { ok: false, key: 'badRequest', msg: '说点什么' };
    const b = bucket(user);
    const loc = locale || lang;
    // 彩蛋：说中正串进入“报警复读”状态，之后说什么都回 100 遍；说中倒序串恢复正常。
    // 彩蛋期间的对话和事件也会写进聊天记录/长期记忆，恢复后小蛇仍然记得发生过什么。
    if (egg.isOn(raw)) {
      const reply = egg.warn(loc);
      b.prefs.egg = true;
      noteEgg(user, 'on', reply.split('\n')[0]);
      pushChat(user, 'user', raw);
      pushChat(user, 'assistant', reply);
      return { ok: true, reply, egg: true, stats: stats(user) };
    }
    if (egg.isOff(raw) && b.prefs.egg) {
      const reply = egg.restored(loc);
      delete b.prefs.egg;
      noteEgg(user, 'off', '', reply);
      pushChat(user, 'user', raw);
      pushChat(user, 'assistant', reply);
      saveSoon();
      return { ok: true, reply, egg: false, stats: stats(user) };
    }
    if (b.prefs.egg) {
      const reply = egg.warn(loc);
      noteEgg(user, 'again', reply.split('\n')[0]);
      pushChat(user, 'user', raw);
      pushChat(user, 'assistant', reply);
      return { ok: true, reply, egg: true, stats: stats(user) };
    }
    const ask = raw.slice(0, 500);
    const history = b.chats.slice(-CHAT_KEEP_CONTEXT).map(c => ({ role: c.role, content: c.content }));
    const messages = [{ role: 'system', content: systemPrompt(user, lang) }]
      .concat(history)
      .concat([{ role: 'user', content: ask }]);
    const r = await callModel(messages, 480);
    pushChat(user, 'user', ask);
    if (!r.ok) return { ok: false, key: r.key, msg: r.msg, detail: r.detail };
    r.reply = stripMarks(r.reply, ask);
    remember(user, ask);
    pushChat(user, 'assistant', r.reply);
    return { ok: true, reply: r.reply, model: r.model, stats: stats(user) };
  }

  async function review(user, g, lang) {
    const game = {
      mode: g.mode === 'online' ? 'online' : 'solo',
      diff: ['easy', 'normal', 'hard', 'nightmare'].includes(g.diff) ? g.diff : 'normal',
      score: Math.max(0, Math.min(9999, Number(g.score) || 0)),
      ticks: Math.max(0, Math.min(99999, Number(g.ticks) || 0)),
      death: String(g.death || '').slice(0, 40),
      ts: Date.now()
    };
    // recorded=1：这局死亡时已经记过，复盘只出文案，不重复入账
    if (!g.recorded) {
      bucket(user).games.push(game);
      while (bucket(user).games.length > MAX_GAMES) bucket(user).games.shift();
      bucket(user).updated = Date.now();
      saveSoon();
    }
    const ask = '我刚打完一局：' + (game.mode === 'solo' ? '单人·' + game.diff : '联机')
      + '，' + game.score + ' 分，坚持了 ' + game.ticks + ' 拍，死因是「' + (game.death || '未知') + '」。'
      + '用两三句话复盘：这局主要问题在哪，下一局最该改的一个动作是什么。别复述我的数据。';
    const messages = [{ role: 'system', content: systemPrompt(user, lang) }, { role: 'user', content: ask }];
    const r = await callModel(messages, 320);
    pushChat(user, 'user', ask);
    if (!r.ok) return { ok: false, key: r.key, msg: r.msg, game };
    r.reply = stripMarks(r.reply, '');
    pushChat(user, 'assistant', r.reply);
    return { ok: true, reply: r.reply, game, stats: stats(user) };
  }

  async function handle(req, res, urlPath) {
    const user = authFromReq(req);
    if (!user) return sendJSON(res, 401, { ok: false, msg: '未登录', key: 'notLoggedIn' });

    if (req.method === 'GET' && urlPath === '/api/ai/state') {
      return sendJSON(res, 200, stateOf(user));
    }

    if (req.method === 'POST' && urlPath === '/api/ai/record') {
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
      const g = {
        mode: body.mode === 'online' ? 'online' : 'solo',
        diff: ['easy', 'normal', 'hard', 'nightmare'].includes(body.diff) ? body.diff : 'normal',
        score: Math.max(0, Math.min(9999, Number(body.score) || 0)),
        ticks: Math.max(0, Math.min(99999, Number(body.ticks) || 0)),
        death: String(body.death || '').slice(0, 40),
        ts: Date.now()
      };
      const b = bucket(user);
      b.games.push(g);
      while (b.games.length > MAX_GAMES) b.games.shift();
      b.updated = Date.now();
      saveSoon();
      return sendJSON(res, 200, { ok: true, game: g, stats: stats(user) });
    }

    if (req.method === 'POST' && urlPath === '/api/ai/chat') {
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
      const probe = String(body.text || '').trim();
      const eggTraffic = egg.isOn(probe) || !!bucket(user).prefs.egg;
      if (!eggTraffic) {
        const gate = allow(user);
        if (!gate.ok) return sendJSON(res, 429, gate);
      }
      const r = await chat(user, body.text, body.lang, body.locale);
      if (!r.ok) return sendJSON(res, 502, r);
      return sendJSON(res, 200, r);
    }

    if (req.method === 'POST' && urlPath === '/api/ai/like') {
      const body = await readBody(req) || {};
      const id = String(body.id || '').slice(0, 80) || ('t' + Date.now());
      const b = bucket(user);
      if (!Array.isArray(b.prefs.liked)) b.prefs.liked = [];
      let added = false;
      if (!b.prefs.liked.includes(id)) {
        b.prefs.liked.push(id);
        while (b.prefs.liked.length > 300) b.prefs.liked.shift();
        b.prefs.likes = Number(b.prefs.likes || 0) + 1;
        b.updated = Date.now();
        saveSoon();
        added = true;
      }
      let total = 0;
      for (const k in mem) {
        const p = mem[k] && mem[k].prefs;
        if (p && typeof p === 'object') total += Number(p.likes || 0) || 0;
      }
      return sendJSON(res, 200, { ok: true, liked: true, added, likes: total, mine: Number(b.prefs.likes || 0) });
    }

    if (urlPath === '/api/ai/best') {
      if (req.method === 'GET') return sendJSON(res, 200, { ok: true, best: bestOf(user) });
      if (req.method === 'POST') {
        const body = await readBody(req);
        if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
        return sendJSON(res, 200, { ok: true, best: mergeBest(user, body.diff, body.score) });
      }
    }

    if (req.method === 'POST' && urlPath === '/api/ai/review') {
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
      const gate = allow(user);
      if (!gate.ok) return sendJSON(res, 429, gate);
      const r = await review(user, body, body.lang);
      if (!r.ok) return sendJSON(res, 502, r);
      return sendJSON(res, 200, r);
    }

    return sendJSON(res, 404, { ok: false, msg: '接口不存在', key: 'notFound' });
  }

  return { handle, stats, bucket, systemPrompt, reload, ready: () => !!ai.key };
};
