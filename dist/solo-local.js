/* 单人模式（离线）—— 不连服务器，浏览器里自己跑一份和服务器一样的规则
 *
 * 为什么要有这个：原来「单人模式」是让服务器开一间私密房，游客开不了房，
 * 而且每一步都要等服务器 150ms 回包。现在改成本地时钟驱动，0 延迟、断网也能玩。
 *
 * 对外只用三个动作：Solo.start / Solo.dir / Solo.respawn / Solo.stop
 * 产出和服务器 state 消息同构的对象，所以外面的渲染、面板、HUD 一行都不用改。
 */
(function () {
  const COLS = 42, ROWS = 30, START_LEN = 3, FOOD_TARGET = 7, FOOD_MAX = 60;
  const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const START_LEN_BY_DIFF = { easy: 3, normal: 3, hard: 5, nightmare: 8 };
  const COLORS = ['#5b8cff', '#f8b26a', '#4ade80', '#f472b6', '#a78bfa', '#38bdf8'];


  // —— 闯关模式：21×15 手工迷宫（# 墙 / . 路 / S 起点 / * 苹果 / P 传送门）——
  const CAMPAIGN_LEVELS = [
    { name: '青苔回廊', nameEn: 'Mossy Halls', rows: [
      '#####################',
      '#S..#...............#',
      '#.#.#########.#####.#',
      '#.#...#.......#.....#',
      '#.###.#.#######.#####',
      '#.......#....*#.#...#',
      '#.#######.###*#.#.#.#',
      '#.......#...#.#.#.#*#',
      '#.###.#.###.#.#.#.#.#',
      '#...#.#...#.#...#.#P#',
      '###.#.###.#.#####.###',
      '#.#.#.....#.....#...#',
      '#.#.#.#########.###.#',
      '#...#...............#',
      '#####################'
    ]},
    { name: '折光岔路', nameEn: 'Refracted Fork', rows: [
      '#####################',
      '#S....#.............#',
      '#.###.#.###.###.###.#',
      '#...........#*#.....#',
      '#.###########.#####.#',
      '#.........#.........#',
      '#.#######.#.#########',
      '#.#.......#...#P#...#',
      '#.#.#####.###.#.#.#.#',
      '#*#.#...#..*#.#...#.#',
      '###.#.#.#####.#####.#',
      '#...#.#.......#...#.#',
      '#.###.#########.#.#.#',
      '#...............#...#',
      '#####################'
    ]},
    { name: '回音长廊', nameEn: 'Echoing Corridor', rows: [
      '#####################',
      '#S..#...#...#*....#*#',
      '#.#.#.#.#.#.###.#.#.#',
      '#.#.#.#...#.#...#...#',
      '#.#.#.#####.#.#####.#',
      '#.#.#...#...#.....#.#',
      '#.#.###.#.#######.#.#',
      '#.#.....#.#.....#.#.#',
      '#.#######.#.###.#.#.#',
      '#.......#.#.#*....#.#',
      '#.#####.#.#.#######.#',
      '#.....#...#...#.....#',
      '#.###.#######.#.#####',
      '#.............#....P#',
      '#####################'
    ]},
    { name: '藤蔓深处', nameEn: 'Deep Vines', rows: [
      '#####################',
      '#S#.......#.........#',
      '#.###.###.#.#.#######',
      '#...#..*#...#.......#',
      '###.#.#############.#',
      '#.#.#.#...#.......#.#',
      '#.#.###.#.#.#####.#.#',
      '#.#.....#...#.....#.#',
      '#.###########.#####.#',
      '#...........#...#...#',
      '#.###.#####.###.#.#.#',
      '#...#.....#..*#...#.#',
      '###.#####.#########.#',
      '#*.....P#...........#',
      '#####################'
    ]},
    { name: '镜面迷阵', nameEn: 'Mirror Labyrinth', rows: [
      '#####################',
      '#S#.....#...........#',
      '#.###.#.#.#######.#.#',
      '#.....#.#...#.....#.#',
      '#######.#.#.#.#####.#',
      '#.....#...#.#...#...#',
      '#.###.#####.###.#.###',
      '#.#*.....P#.....#...#',
      '#.#################.#',
      '#.#.......#.........#',
      '#.#.#####.#.#.#####.#',
      '#.#...#*#...#.#...#.#',
      '#.###.#.#####.#.#.#.#',
      '#..........*#...#...#',
      '#####################'
    ]},
    { name: '终焉之门', nameEn: 'Gate of the End', rows: [
      '#####################',
      '#S#.........#.....#*#',
      '#.#.#####.#.#.###.#.#',
      '#.#.......#.#.#*....#',
      '#.#.###.###.#.#####.#',
      '#.#.#...#.#.#...#*#.#',
      '#.###.###.#.###.#.#.#',
      '#...#...#.......#...#',
      '###.###.###########.#',
      '#.#...#...........#.#',
      '#.###.#####.#####.#.#',
      '#.#...#...#.....#.#.#',
      '#.#.###.#.#######.#.#',
      '#.......#.........#P#',
      '#####################'
    ]}
  ];
  const CAMP_W = 21, CAMP_H = 15;

  let S = null;
  let assistWanted = false;   // 副驾开关：跨局记住，下次开单人仍然生效

  // —— 本地最高分：只存在这台机器的 localStorage，不进服务器排行榜 ——
  const BEST_KEY = 'snakeSoloBest';
  function bestAll() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function bestGet(d) { return Number(bestAll()[d] || 0); }
  function bestSet(d, n) {
    try { const a = bestAll(); a[d] = n; localStorage.setItem(BEST_KEY, JSON.stringify(a)); } catch (e) {}
  }

  const randInt = (n) => Math.floor(Math.random() * n);
  const key = (x, y) => x + ',' + y;

  function occupied(players, x, y, skip) {
    for (const p of players) {
      if (!p.alive || p === skip) continue;
      for (const s of p.body) if (s.x === x && s.y === y) return true;
    }
    return false;
  }

  function findSpawn(players, minLen) {
    const need = Math.max(START_LEN, minLen || 0) + 2;
    for (let i = 0; i < 300; i++) {
      const x = 6 + randInt(COLS - 12), y = 2 + randInt(ROWS - 4);
      let ok = true;
      for (let k = 0; k < need; k++) {
        if (x - k < 0 || occupied(players, x - k, y)) { ok = false; break; }
      }
      if (ok) return { x, y };
    }
    return { x: 8, y: randInt(ROWS - 4) + 2 };
  }

  function resetPlayer(p) {
    const c = findSpawn(S.players, p.startLen);
    const len = p.startLen || START_LEN;
    p.body = [];
    for (let i = 0; i < len; i++) p.body.push({ x: c.x - i, y: c.y });
    p.dir = 'right';
    p.queue = [];
    p.alive = true;
    p.score = 0;
    p.deathReason = '';
  }

  function spawnFood() {
    for (let i = 0; i < 200; i++) {
      const x = randInt(COLS), y = randInt(ROWS);
      if (!occupied(S.players, x, y) && !S.foods.some((f) => f.x === x && f.y === y)) {
        S.foods.push({ x, y });
        return;
      }
    }
  }

  function dropFoodFromBody(p) {
    for (let i = 0; i < p.body.length; i += 2) {
      if (S.foods.length >= FOOD_MAX) break;
      const s = p.body[i];
      if (!S.foods.some((f) => f.x === s.x && f.y === s.y)) S.foods.push({ x: s.x, y: s.y });
    }
  }

  function emitChat(text, key, args) {
    if (S.onChat) S.onChat({ t: 'chat', from: '系统', sys: 1, text: text, key: key, args: args });
  }
  function campChatName(C) {
    let lang = '';
    try { lang = window.getLang ? getLang() : (window.I18n && I18n.getLang ? I18n.getLang() : (document.documentElement.lang || '')); } catch (e) {}
    return /^zh/i.test(lang || 'zh') ? C.name : (C.nameEn || C.name);
  }

  // —— 闯关进度存档：刷新/切语言/重进后接着当前关卡和位置 ——
  const CAMP_SAVE_KEY = 'snakeCampaignSave';
  function campSaveLoad() {
    try {
      const o = JSON.parse(localStorage.getItem(CAMP_SAVE_KEY) || 'null');
      if (!o || !Number.isInteger(o.level) || o.level < 0 || o.level >= CAMPAIGN_LEVELS.length) return null;
      return o;
    } catch (e) { return null; }
  }
  function campCellOk(C, x, y) {
    return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < C.w && y < C.h && C.rows[y][x] !== '#';
  }
  function campSaveWrite() {
    if (!S || S.mode !== 'campaign' || !S.camp || S.won) return;
    try {
      const C = S.camp, p = S.me;
      if (!p || !p.body || !p.body.length) return;
      localStorage.setItem(CAMP_SAVE_KEY, JSON.stringify({
        level: C.level,
        score: p.score || 0,
        moves: C.moves || 0,
        campApples: C.campApples || 0,
        apples: C.apples.map((a) => [a.x, a.y]),
        body: p.body.map((q) => [q.x, q.y]),
        dir: p.dir || 'right'
      }));
    } catch (e) {}
  }
  function campSaveClear() {
    try { localStorage.removeItem(CAMP_SAVE_KEY); } catch (e) {}
  }

  // —— 离线单人局上报：只把这一局的年度统计交给页面回调（登录账号才会上报）——
  function beginLife() {
    if (!S || !S.me) return;
    S.lifeStartAt = Date.now();
    S.lifePausedMs = 0;
    S.lifeScoreBase = Number(S.me.score) || 0;
    S.lifeActive = true;
  }
  function reportLife(reason, endedAt) {
    if (!S || S.mode === 'campaign' || !S.me || !S.lifeActive) return;
    S.lifeActive = false;
    if (!S.onRound) return;
    const end = Number(endedAt) || Date.now();
    const pausedNow = S.paused && S.pausedAt ? Math.max(0, end - S.pausedAt) : 0;
    const activeMs = Math.max(0, end - (S.lifeStartAt || end) - (S.lifePausedMs || 0) - pausedNow);
    const sec = Math.round(activeMs / 1000);
    const score = Math.max(0, (Number(S.me.score) || 0) - (Number(S.lifeScoreBase) || 0));
    if (score <= 0 && sec < 5) return;
    try {
      S.onRound({
        score: score,
        sec: sec,
        skin: S.me.skin || 'classic',
        reason: reason || 'quit',
        mode: 'solo'
      });
    } catch (e) {}
  }

  // 死掉：掉食物 + 报死因；自己死了顺手结算本地最高分（只写 localStorage）
  function die(p, reason) {
    p.alive = false;
    p.deathReason = reason;
    p.burst = 0;
    p.ghost = 0;
    dropFoodFromBody(p);
    if (p.isBot) return;
    reportLife(reason, Date.now());
    const b = bestGet(S.diff);
    if (p.score > b) {
      bestSet(S.diff, p.score);
      emitChat('🎉 本地新纪录 ' + p.score + ' 分（不进排行榜）', 'soloNewBest', { n: p.score });
    } else {
      emitChat('你撞死了，按空格再来', 'soloDeadHint');
    }
  }

  // 复活卡：原地复活，身体 3 节，分数保留（离线局自己定规则，比线上宽松一点）
  function reviveMe() {
    const p = S.me;
    const c = findSpawn(S.players, START_LEN);
    p.body = [];
    for (let i = 0; i < START_LEN; i++) p.body.push({ x: c.x - i, y: c.y });
    p.dir = 'right';
    p.queue = [];
    p.newHead = null;
    p.alive = true;
    p.deathReason = '';
    beginLife();
  }

  // —— 副驾：只在"这一步必死"的时候替玩家拐一下，平时不插手 ——
  function fatalAt(p, d) {
    const v = DIRS[d]; if (!v) return true;
    const h = p.body[0];
    const x = h.x + v.x, y = h.y + v.y;
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
    for (const q of S.players) {
      if (!q.alive || q === p) continue;
      if (q.body.some((s) => s.x === x && s.y === y)) return true;
      // 头碰头：对方这一拍也要进这格，两边同归于尽
      const qv = DIRS[q.dir] || { x: 0, y: 0 };
      if (q.body[0].x + qv.x === x && q.body[0].y + qv.y === y) return true;
    }
    return p.body.slice(0, p.body.length - 1).some((s) => s.x === x && s.y === y);
  }
  function rescueDir(p) {
    const opts = ['up', 'down', 'left', 'right'].filter((d) => d !== OPPOSITE[p.dir] && !fatalAt(p, d));
    if (!opts.length) return null;
    let best = opts[0], bestScore = 1e9;
    const h = p.body[0];
    for (const d of opts) {
      const v = DIRS[d];
      const nx = h.x + v.x, ny = h.y + v.y;
      let near = 1e9;
      for (const f of S.foods) near = Math.min(near, Math.abs(f.x - nx) + Math.abs(f.y - ny));
      const edge = Math.min(nx, ny, COLS - 1 - nx, ROWS - 1 - ny);
      const score = near + (edge < 3 ? 4 : 0);
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best;
  }
  function assistStep(p) {
    if (!S.assist || p !== S.me || !p.alive) return;
    if (!fatalAt(p, p.dir)) return;
    const d = rescueDir(p);
    if (!d) return;
    p.queue.length = 0;
    p.dir = d;
  }

  // 每一步：AI 决策 → 转向 → 算新头 → 判死 → 吃/长 → 补食物 → 出状态
  function step() {
    if (!S || S.paused) return;
    S.tick++;

    for (const p of S.players) {
      if (!p.isBot) continue;
      if (!p.alive) {
        const now = Date.now();
        if (!p.botRespawnAt) p.botRespawnAt = now + 2000;
        else if (now >= p.botRespawnAt) {
          p.botRespawnAt = 0;
          resetPlayer(p);
          emitChat((p.name || '派派') + ' 复活了', 'botRevived', { name: p.name || '派派' });
        }
        continue;
      }
      const d = window.PaiAI
        ? window.PaiAI.decide({ players: S.playerMap, foods: S.foods }, p, COLS, ROWS, window.PaiAI.getTable(), window.PaiAI.profileOf(p.botDiff))
        : null;
      if (d) p.dir = d;
    }

    for (const p of S.players) {
      if (!p.alive) continue;
      while (p.queue.length) {
        const d = p.queue.shift();
        if (DIRS[d] && d !== OPPOSITE[p.dir]) { p.dir = d; break; }
      }
    }

    for (const p of S.players) assistStep(p);   // 副驾：必死的一步先兜住

    for (const p of S.players) {
      if (!p.alive) continue;
      const d = DIRS[p.dir];
      p.newHead = { x: p.body[0].x + d.x, y: p.body[0].y + d.y };
    }

    const dead = new Map();
    for (const p of S.players) {
      if (!p.alive) continue;
      const h = p.newHead;
      if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS) dead.set(p, 'deadWall');
    }

    // 两条蛇把头伸进同一格：都算撞对手
    const heads = new Map();
    for (const p of S.players) {
      if (!p.alive || dead.has(p)) continue;
      const k = key(p.newHead.x, p.newHead.y);
      if (!heads.has(k)) heads.set(k, []);
      heads.get(k).push(p);
    }
    for (const g of heads.values()) if (g.length > 1) for (const p of g) dead.set(p, 'deadOther');

    const eats = new Map();
    for (const p of S.players) {
      if (!p.alive || dead.has(p)) continue;
      const idx = S.foods.findIndex((f) => f.x === p.newHead.x && f.y === p.newHead.y);
      if (idx >= 0) eats.set(p, idx);
    }

    const bodyCells = new Map();
    for (const p of S.players) {
      if (!p.alive || dead.has(p)) continue;
      const keep = eats.has(p) ? p.body.length : p.body.length - 1;
      for (let i = 0; i < keep; i++) bodyCells.set(key(p.body[i].x, p.body[i].y), p);
    }

    for (const p of S.players) {
      if (!p.alive || dead.has(p)) continue;
      if (p.ghost) { p.ghost = 0; continue; }   // 穿墙卡：这一拍忽略身体碰撞
      const owner = bodyCells.get(key(p.newHead.x, p.newHead.y));
      if (owner) dead.set(p, owner === p ? 'deadSelf' : 'deadOther');
    }

    for (const p of S.players) {
      if (!p.alive) continue;
      if (dead.has(p)) {
        die(p, dead.get(p));
      } else {
        p.body.unshift(p.newHead);
        if (eats.has(p)) p.score++;
        else p.body.pop();
      }
    }

    for (const idx of [...eats.values()].sort((a, b) => b - a)) S.foods.splice(idx, 1);
    while (S.foods.length < FOOD_TARGET) spawnFood();

    // 加速卡：这一拍再多爬一格（多出来的那格单独判一次碰撞）
    for (const p of S.players) {
      if (!p.alive || !p.burst) continue;
      p.burst = 0;
      const d = DIRS[p.dir];
      const h = { x: p.body[0].x + d.x, y: p.body[0].y + d.y };
      if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS) { die(p, 'deadWall'); continue; }
      let hit = null;
      for (const q of S.players) {
        if (!q.alive || q === p) continue;
        if (q.body.some((s) => s.x === h.x && s.y === h.y)) { hit = 'deadOther'; break; }
      }
      if (!hit && p.body.slice(0, p.body.length - 1).some((s) => s.x === h.x && s.y === h.y)) hit = 'deadSelf';
      if (hit) { die(p, hit); continue; }
      const fi = S.foods.findIndex((f) => f.x === h.x && f.y === h.y);
      p.body.unshift(h);
      if (fi >= 0) { p.score++; S.foods.splice(fi, 1); while (S.foods.length < FOOD_TARGET) spawnFood(); }
      else p.body.pop();
    }

    if (S.onState) S.onState(snapshot());
  }

  function snapshot() {
    return {
      t: 'state',
      tick: S.tick,
      tickMs: S.tickMs,
      players: S.players.map((p) => ({
        id: p.id, name: p.name, av: null, fr: null, color: p.color, skin: p.skin || 'classic',
        score: p.score, mic: false, alive: p.alive, dir: p.dir, seq: p.seq || 0,
        deathReason: p.deathReason || '', body: p.body.map((s) => [s.x, s.y])
      })),
      foods: S.foods.map((f) => [f.x, f.y]),
      campaign: S.mode === 'campaign' && S.camp ? {
        level: S.camp.level + 1, total: CAMPAIGN_LEVELS.length,
        name: S.camp.name, nameEn: S.camp.nameEn,
        rows: S.camp.rows, w: S.camp.w, h: S.camp.h,
        apples: S.camp.apples.map((a) => [a.x, a.y]),
        portal: [S.camp.portal.x, S.camp.portal.y],
        collected: S.camp.collected, totalApples: S.camp.totalApples,
        allCollected: S.camp.campApples, allApples: S.camp.campTotal,
        moves: S.camp.moves,
        warp: S.camp.warp ? { startedAt: S.camp.warp.startedAt, duration: S.camp.warp.duration, x: S.camp.warp.x, y: S.camp.warp.y } : null,
        stepAt: S.camp.stepAt || 0,
        prevBody: (S.camp.prevBody || []).map((q) => [q.x, q.y]),
        bumpAt: S.camp.bumpAt || 0, bumpDir: S.camp.bumpDir || '',
        deadEndKey: S.camp.deadEndKey || '', deadEndAt: S.camp.deadEndAt || 0,
        won: !!S.won, levelKey: S.camp.level + '-' + S.camp.startedAt,
        levelStartedAt: S.camp.levelStartedAt || 0
      } : null
    };
  }

  // ============================================================
  //  闯关模式：一格一格走迷宫，吃苹果，进传送门下一关
  // ============================================================
  function loadCampLevel(C, idx) {
    const def = CAMPAIGN_LEVELS[idx];
    const rows = def.rows;
    let start = { x: 1, y: 1 }, portal = { x: 1, y: 1 };
    const apples = [];
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        if (ch === 'S') start = { x, y };
        else if (ch === 'P') portal = { x, y };
        else if (ch === '*') apples.push({ x, y });
      }
    }
    C.level = idx;
    C.name = def.name;
    C.nameEn = def.nameEn || def.name;
    C.rows = rows;
    C.w = rows[0].length;
    C.h = rows.length;
    C.start = start;
    C.portal = portal;
    C.apples = apples;
    C.totalApples = apples.length;
    C.collected = 0;
    C.stepAt = 0;
    C.prevBody = [{ x: start.x, y: start.y }];
    C.lastMoveAt = 0;
    C.lastBumpAt = 0;
    C.bumpAt = 0;
    C.bumpDir = '';
    C.deadEndKey = '';
    C.deadEndAt = 0;
    C.warp = null;
    C.startedAt = performance.now();
    C.levelStartedAt = C.startedAt;
  }

  function startCampaignWith(o) {
    const meName = o.name || '我';
    S = {
      mode: 'campaign', diff: 'campaign', tickMs: 120, tick: 0, foods: [],
      players: [], playerMap: new Map(), assist: false,
      onState: o.onState || null, onChat: o.onChat || null,
      timer: null, campTimer: null, inv: {}, used: new Set(), won: false,
      paused: false, pausedAt: 0, warpRemain: null
    };
    const campTotal = CAMPAIGN_LEVELS.reduce((n, lv) => n + lv.rows.join('').split('*').length - 1, 0);
    S.camp = {
      level: 0, rows: [], w: CAMP_W, h: CAMP_H, apples: [], totalApples: 0, collected: 0,
      campApples: 0, campTotal: campTotal, moves: 0,
      portal: { x: 1, y: 1 }, start: { x: 1, y: 1 },
      prevBody: [], stepAt: 0, lastMoveAt: 0, lastBumpAt: 0, bumpAt: 0, bumpDir: '',
      deadEndKey: '', deadEndAt: 0,
      warp: null, startedAt: 0, levelStartedAt: 0, name: '', nameEn: ''
    };
    const saved = o.fresh ? null : campSaveLoad();
    loadCampLevel(S.camp, saved ? saved.level : 0);
    const C0 = S.camp;
    const me = {
      id: 1, name: meName, color: o.color || COLORS[0], skin: o.skin || 'classic',
      body: [{ x: C0.start.x, y: C0.start.y }], queue: [], dir: 'right',
      alive: true, score: 0, deathReason: '', seq: 0, isBot: false
    };
    if (saved) {
      const apples = Array.isArray(saved.apples) ? saved.apples.filter((a) => Array.isArray(a) && campCellOk(C0, a[0], a[1])).map((a) => ({ x: a[0], y: a[1] })) : null;
      if (apples && apples.length <= C0.totalApples) {
        C0.apples = apples;
        C0.collected = Math.max(0, C0.totalApples - apples.length);
      }
      const body = Array.isArray(saved.body) ? saved.body.filter((q) => Array.isArray(q) && campCellOk(C0, q[0], q[1])).map((q) => ({ x: q[0], y: q[1] })) : [];
      if (body.length) { me.body = body; C0.prevBody = body.map((q) => ({ x: q.x, y: q.y })); }
      if (DIRS[saved.dir]) me.dir = saved.dir;
      me.score = Math.max(0, Math.floor(Number(saved.score) || 0));
      C0.moves = Math.max(0, Math.floor(Number(saved.moves) || 0));
      C0.campApples = Math.max(0, Math.floor(Number(saved.campApples) || 0));
    }
    S.players = [me];
    S.playerMap = new Map([[me.id, me]]);
    S.me = me;
    S.bot = null;
    if (o.onJoined) {
      o.onJoined({
        t: 'joined_room', roomId: 'local-campaign', roomName: '闯关模式',
        solo: true, soloOf: meName, id: me.id,
        cols: CAMP_W, rows: CAMP_H, tickMs: S.tickMs, offline: true, campaign: true
      });
    }
    campSaveWrite();
    if (S.onState) S.onState(snapshot());
    const lvNo = S.camp.level + 1;
    emitChat('🏁 闯关模式开始：第 ' + lvNo + ' 关 · ' + S.camp.name, 'campaignStart', { n: lvNo, name: campChatName(S.camp), nameZh: S.camp.name, nameEn: S.camp.nameEn || S.camp.name });
    return S;
  }

  function campaignBump(C) {
    const now = performance.now();
    if (now - C.lastBumpAt < 90) return;
    C.lastBumpAt = now;
    C.bumpAt = now;
    C.bumpDir = C._pendingDir || '';
    if (S.onState) S.onState(snapshot());
  }

  function scheduleWarpAdvance(C, delay) {
    if (!S) return;
    if (S.campTimer) clearTimeout(S.campTimer);
    S.campTimer = setTimeout(() => {
      if (!S || S.mode !== 'campaign' || S.camp !== C) return;
      S.campTimer = null;
      S.warpRemain = null;
      const p = S.me;
      if (C.level >= CAMPAIGN_LEVELS.length - 1) {
        C.warp = null;
        S.won = true;
        const b = bestGet('campaign');
        if (p.score > b) bestSet('campaign', p.score);
        campSaveClear();
        emitChat('🏆 全部通关！总分 ' + p.score, 'campaignWin', { n: p.score });
        if (S.onState) S.onState(snapshot());
        return;
      }
      loadCampLevel(C, C.level + 1);
      p.body = [{ x: C.start.x, y: C.start.y }];
      p.dir = 'right';
      p.alive = true;
      p.seq++;
      campSaveWrite();
      if (S.onState) S.onState(snapshot());
      emitChat('🌀 进入第 ' + (C.level + 1) + ' 关 · ' + C.name, 'campaignLevel', { n: C.level + 1, name: campChatName(C), nameZh: C.name, nameEn: C.nameEn || C.name });
    }, delay);
  }

  function campaignMove(d) {
    if (!S || S.mode !== 'campaign' || S.won || S.paused) return;
    const C = S.camp;
    const now = performance.now();
    if (C.warp || now - C.lastMoveAt < 68) return;
    const v = DIRS[d];
    const p = S.me;
    if (!v || !p || !p.alive) return;
    const h = p.body[0];
    const nx = h.x + v.x, ny = h.y + v.y;
    if (nx < 0 || ny < 0 || nx >= C.w || ny >= C.h || C.rows[ny][nx] === '#') {
      C._pendingDir = d; campaignBump(C); return;
    }
    const appleIdx = C.apples.findIndex((a) => a.x === nx && a.y === ny);
    const eating = appleIdx >= 0;
    // 闯关模式允许穿过/倒退经过自己身体，避免在单格宽死路里掉不了头被卡死
    const selfIdx = p.body.findIndex((s) => s.x === nx && s.y === ny);

    C.lastMoveAt = now;
    C.moves++;
    C.stepAt = now;
    C.prevBody = p.body.map((s) => ({ x: s.x, y: s.y }));
    C.bumpAt = 0;
    p.body.unshift({ x: nx, y: ny });
    p.dir = d;
    p.seq = (p.seq || 0) + 1;
    C.lastDir = d;
    if (eating) {
      C.apples.splice(appleIdx, 1);
      C.collected++;
      C.campApples++;
      p.score += 10;
    } else if (selfIdx >= 0) {
      p.body.splice(selfIdx + 1, 1);
    } else {
      p.body.pop();
    }

    // 死路提示：走进只有来路一个出口、且没有苹果/传送门的格子
    const openN = [[1,0],[-1,0],[0,1],[0,-1]].filter((v) => {
      const ax = nx + v[0], ay = ny + v[1];
      return ax >= 0 && ay >= 0 && ax < C.w && ay < C.h && C.rows[ay][ax] !== '#';
    }).length;
    const onPortal = nx === C.portal.x && ny === C.portal.y;
    if (!eating && !onPortal && openN <= 1) {
      C.deadEndKey = nx + ',' + ny;
      C.deadEndAt = now;
    } else {
      C.deadEndKey = '';
      C.deadEndAt = 0;
    }

    // 进传送门：先播 1.1 秒传送动画，再切下一关
    if (onPortal) {
      C.warp = { startedAt: now, duration: 1100, x: nx, y: ny };
      if (S.onState) S.onState(snapshot());
      scheduleWarpAdvance(C, 1100);
      return;
    }
    campSaveWrite();
    if (S.onState) S.onState(snapshot());
  }

  function start(opts) {
    const o = opts || {};
    stop();
    if (o.mode === 'campaign') return startCampaignWith(o);
    const diff = ['easy', 'normal', 'hard', 'nightmare'].includes(String(o.diff)) ? o.diff : 'normal';
    const meName = o.name || '我';

    S = {
      diff, tickMs: Math.max(50, Math.min(500, Number(o.tickMs) || 150)),
      tick: 0, foods: [], players: [], playerMap: new Map(), assist: !!assistWanted,
      onState: o.onState || null, onChat: o.onChat || null, onRound: typeof o.onRound === 'function' ? o.onRound : null,
      timer: null, paused: false, pausedAt: 0,
      lifeStartAt: 0, lifePausedMs: 0, lifeScoreBase: 0, lifeActive: false
    };

    const me = {
      id: 1, name: meName, color: o.color || COLORS[0], skin: o.skin || 'classic',
      body: [], queue: [], dir: 'right', alive: false, score: 0, deathReason: '',
      seq: 0, isBot: false
    };
    const bot = {
      id: 2, name: o.botName || '派派', color: COLORS[1], skin: 'classic',
      body: [], queue: [], dir: 'right', alive: false, score: 0, deathReason: '',
      seq: 0, isBot: true, botDiff: diff, startLen: START_LEN_BY_DIFF[diff] || START_LEN
    };
    S.players = [me, bot];
    S.playerMap = new Map([[me.id, me], [bot.id, bot]]);
    // 本地背包：每开一局补满，免登录、免兑换，反正只在本地生效
    S.inv = { revive: 1, speed: 2, through: 2 };
    S.used = new Set();

    resetPlayer(me);
    resetPlayer(bot);
    S.me = me;
    S.bot = bot;
    beginLife();
    while (S.foods.length < FOOD_TARGET) spawnFood();

    if (o.onJoined) {
      o.onJoined({
        t: 'joined_room', roomId: 'local-solo', roomName: meName + ' 的单人房', solo: true,
        soloOf: meName, id: me.id, cols: COLS, rows: ROWS, tickMs: S.tickMs, offline: true
      });
    }
    S.onState(snapshot());
    emitChat('本地单人局，没连服务器 · 派派难度 ' + diff, 'soloOfflineStart', { d: diff });
    emitChat('本地道具已发：复活卡×1 · 加速卡×2 · 穿墙卡×2', 'soloBagStart');
    S.timer = setInterval(step, S.tickMs);
    return S;
  }

  function stop() {
    if (S && S.mode !== 'campaign' && S.me && S.lifeActive) reportLife('quit', Date.now());
    if (S && S.timer) clearInterval(S.timer);
    if (S && S.campTimer) clearTimeout(S.campTimer);
    S = null;
  }

  function dir(d) {
    if (!S || !S.me || S.paused) return;
    if (S.mode === 'campaign') { campaignMove(d); return; }
    const p = S.me;
    if (!p.alive || !DIRS[d]) return;
    const last = p.queue.length ? p.queue[p.queue.length - 1] : p.dir;
    if (d === last || d === OPPOSITE[last]) return;
    p.queue.push(d);
    if (p.queue.length > 2) p.queue.shift();
    p.seq = (p.seq || 0) + 1;
  }

  function respawn() {
    if (!S || S.paused || !S.me || S.me.alive || S.mode === 'campaign') return;
    resetPlayer(S.me);
    S.used = new Set();
    beginLife();
    if (S.onState) S.onState(snapshot());
  }

  // 用道具：规则照着服务器的意思来（每条命每种只能用一次），但只在本地生效
  const ITEM_TEXT = { revive: 'soloItemRevive', speed: 'soloItemSpeed', through: 'soloItemThrough' };
  function useItem(sku) {
    if (!S || S.paused || !S.me) return { ok: false, key: 'notInRoom' };
    if (S.mode === 'campaign') return { ok: false, key: 'noItem' };
    if (!Object.prototype.hasOwnProperty.call(S.inv, sku)) return { ok: false, key: 'noItem' };
    const p = S.me;
    if (sku === 'revive' && p.alive) return { ok: false, key: 'stillAlive' };
    if ((S.inv[sku] || 0) < 1) return { ok: false, key: 'noItem' };
    if (S.used.has(sku)) return { ok: false, key: 'itemUsedThisLife' };
    S.inv[sku] -= 1;
    S.used.add(sku);
    if (sku === 'revive') { reviveMe(); emitChat('用了一张复活卡，原地复活', ITEM_TEXT[sku]); }
    else if (sku === 'speed') { p.burst = 1; emitChat('用了一张加速卡，这一拍多爬一格', ITEM_TEXT[sku]); }
    else { p.ghost = 1; emitChat('用了一张穿墙卡，这一拍能穿身体', ITEM_TEXT[sku]); }
    if (S.onState) S.onState(snapshot());
    return { ok: true, sku: sku, left: S.inv[sku], items: Object.assign({}, S.inv) };
  }

  function chat(text) {
    if (!S || !text) return;
    if (S.onChat) S.onChat({ t: 'chat', from: S.me.name, sys: 0, text: String(text).slice(0, 200) });
  }

  function pause() {
    if (!S || S.paused) return false;
    S.paused = true;
    S.pausedAt = Date.now();
    if (S.mode === 'campaign') {
      const C = S.camp;
      if (C && C.warp && S.campTimer) {
        S.warpRemain = Math.max(0, C.warp.duration - (performance.now() - C.warp.startedAt));
        clearTimeout(S.campTimer);
        S.campTimer = null;
      }
    } else if (S.timer) {
      clearInterval(S.timer);
      S.timer = null;
    }
    return true;
  }

  function resume() {
    if (!S || !S.paused) return false;
    S.paused = false;
    if (S.mode === 'campaign') {
      const C = S.camp;
      if (C && C.warp && S.warpRemain != null) {
        const remain = Math.max(0, S.warpRemain);
        S.warpRemain = null;
        C.warp.startedAt = performance.now() - (C.warp.duration - remain);
        scheduleWarpAdvance(C, remain);
      }
      return true;
    }
    const delta = Date.now() - (S.pausedAt || Date.now());
    for (const p of S.players) if (p.botRespawnAt) p.botRespawnAt += delta;
    S.lifePausedMs = (S.lifePausedMs || 0) + Math.max(0, delta);
    S.pausedAt = 0;
    if (!S.timer) S.timer = setInterval(step, S.tickMs);
    return true;
  }

  function togglePause() {
    if (!S) return false;
    if (S.paused) { resume(); return false; }
    pause(); return true;
  }

  function setSpeed(ms) {
    if (!S) return;
    const v = Math.max(50, Math.min(500, Math.round(Number(ms) || 150)));
    S.tickMs = v;
    if (S.timer) { clearInterval(S.timer); S.timer = setInterval(step, v); }
  }

  function setAssist(on) {
    if (!S) { assistWanted = !!on; return; }
    if (S.mode === 'campaign') { S.assist = false; return; }
    S.assist = !!on;
  }

  window.Solo = {
    start, stop, dir, respawn, chat, setSpeed, useItem, setAssist,
    pause, resume, togglePause, isPaused: () => !!(S && S.paused),
    clearCampaignSave: campSaveClear,
    assist: () => !!(S && S.mode !== 'campaign' && S.assist),
    inv: () => (S ? Object.assign({}, S.inv) : null),
    best: (d) => bestGet(d || (S && S.diff) || 'normal'),
    mode: () => (S ? (S.mode || 'classic') : null),
    isRunning: () => !!S,
    speed: () => (S ? S.tickMs : 150),
    COLS, ROWS
  };
})();
