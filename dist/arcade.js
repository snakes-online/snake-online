'use strict';
(function(){
  const W = 480, H = 480;
  const $ = id => document.getElementById(id);
  const canvas = $('gameCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const COL = {
    bg:'#0d1324', panel:'#18213a', line:'#2d3a5e', text:'#eef3ff', muted:'#94a3b8',
    accent:'#5b8cff', cyan:'#22d3ee', green:'#34d399', red:'#f87171', yellow:'#fbbf24',
    purple:'#a78bfa', pink:'#f472b6', orange:'#fb923c'
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = n => Math.floor(Math.random() * n);
  const rndf = (a, b) => a + Math.random() * (b - a);
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  function rr(x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillRR(x, y, w, h, r, color){
    rr(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function txt(s, x, y, size, color, align, weight){
    ctx.font = (weight || 700) + ' ' + size + 'px -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || COL.text;
    ctx.fillText(String(s), x, y);
  }
  function emoji(s, x, y, size, align){
    ctx.font = size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function bg(){
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
  }
  function shade(hex, amt){
    const n = parseInt(hex.slice(1), 16);
    const r = clamp((n >> 16) + amt, 0, 255);
    const g = clamp(((n >> 8) & 255) + amt, 0, 255);
    const b = clamp((n & 255) + amt, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  // ---------- 存储 ----------
  const PLAYED_KEY = 'snakeArcadePlayed_v1';
  const BEST_PREFIX = 'snakeArcadeBest_v1:';
  const VISITOR_KEY = 'snakeArcadeVisitor_v1';
  let serverBests = {};
  let arcadeViewer = null;
  let viewerLoaded = false;
  let viewerError = false;
  let rankModalGame = null;

  function makeVisitorId(){
    try {
      const old = localStorage.getItem(VISITOR_KEY) || '';
      if (/^[A-Za-z0-9_-]{8,64}$/.test(old)) return old;
    } catch (e) {}
    let rnd = '';
    try {
      const arr = new Uint8Array(8);
      crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i++) rnd += ('0' + arr[i].toString(16)).slice(-2);
    } catch (e) {
      rnd = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    const v = 'a' + Date.now().toString(36) + rnd.slice(0, 12);
    try { localStorage.setItem(VISITOR_KEY, v); } catch (e) {}
    return v;
  }
  const VISITOR_ID = makeVisitorId();

  function authHeaders(extra){
    const h = Object.assign({}, extra || {});
    try {
      const tok = localStorage.getItem('snakeToken');
      if (tok) h.Authorization = 'Bearer ' + tok;
    } catch (e) {}
    return h;
  }
  function apiJSON(url, opts){
    opts = opts || {};
    const headers = authHeaders(opts.headers || {});
    return fetch(url, Object.assign({ credentials:'same-origin', cache:'no-store' }, opts, { headers }))
      .then(r => r.json().catch(() => ({ ok:false, msg:'服务器返回异常' })));
  }
  function loadPlayed(){
    try {
      const arr = JSON.parse(localStorage.getItem(PLAYED_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) { return new Set(); }
  }
  function markPlayed(id){
    try {
      const set = loadPlayed(); set.add(id);
      localStorage.setItem(PLAYED_KEY, JSON.stringify([...set]));
      updateProgress();
    } catch (e) {}
  }
  function getLocalBest(g){
    try {
      const raw = localStorage.getItem(BEST_PREFIX + g.id);
      if (raw == null || raw === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    } catch (e) { return null; }
  }
  function getServerBest(g){
    return Object.prototype.hasOwnProperty.call(serverBests, g.id) ? serverBests[g.id] : null;
  }
  function getBest(g){
    const local = getLocalBest(g);
    const sv = getServerBest(g);
    if (local == null) return sv;
    if (sv == null) return local;
    return g.lowerBetter ? Math.min(local, sv) : Math.max(local, sv);
  }
  function setBest(g, score){
    if (typeof score !== 'number' || !Number.isFinite(score)) return;
    const old = getLocalBest(g);
    const better = old == null || (g.lowerBetter ? score < old : score > old);
    if (!better) return;
    try { localStorage.setItem(BEST_PREFIX + g.id, String(score)); } catch (e) {}
  }
  function formatScore(g, score){
    if (score == null || !Number.isFinite(Number(score))) return '—';
    const n = Math.round(Number(score) * 10) / 10;
    return n + ((g && g.unit) || '');
  }
  function bestText(g){
    const b = getBest(g);
    if (b == null) return g.noBest ? '休闲对战' : '最佳 —';
    return '最佳 ' + formatScore(g, b);
  }
  function syncServerBests(){
    return apiJSON('/api/arcade/bests?visitorId=' + encodeURIComponent(VISITOR_ID))
      .then(d => {
        if (!d || !d.ok) throw new Error((d && d.msg) || '连接失败');
        serverBests = (d.bests && typeof d.bests === 'object') ? d.bests : {};
        arcadeViewer = d.viewer || null;
        viewerLoaded = true; viewerError = false;
        const hub = $('arcHub');
        if (hub && !hub.classList.contains('hidden')) renderHub();
        if (currentGame) updateStageMeta(currentGame);
        renderRankViewer();
        return d;
      })
      .catch(err => {
        viewerError = true;
        renderRankViewer();
      });
  }
  function appendOverlayStatus(r, text){
    if (round !== r || !r.finished) return;
    const el = $('ovText');
    if (!el) return;
    const base = el.textContent.replace(/\n🌐[^\n]*/g, '').replace(/\n📴[^\n]*/g, '');
    el.textContent = base + '\n' + text;
  }
  function submitScore(g, score, r){
    if (g.noBest || typeof score !== 'number' || !Number.isFinite(score) || score <= 0) return;
    const gid = g.id;
    apiJSON('/api/arcade/score', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ game:gid, score, visitorId:VISITOR_ID })
    }).then(d => {
      if (!d || !d.ok) throw new Error((d && d.msg) || '上传失败');
      if (d.viewer) { arcadeViewer = d.viewer; viewerLoaded = true; }
      if (d.ranked){
        const best = Number(d.best);
        const old = getServerBest(g);
        if (Number.isFinite(best) && (old == null || (g.lowerBetter ? best < old : best > old))) serverBests[gid] = best;
        appendOverlayStatus(r, '🌐 已记录到排行榜' + (d.isRecord ? ' · 本局新纪录' : ''));
      } else {
        appendOverlayStatus(r, '🌐 ' + (d.msg || '成绩未计入排行榜'));
      }
      if (currentGame && currentGame.id === gid) updateStageMeta(g);
      renderHub();
      if (!$('arcRankModal').classList.contains('hidden') && rankModalGame === gid) loadLeaderboard(gid);
    }).catch(err => {
      appendOverlayStatus(r, '📴 成绩已保存在本地，联网后可再上榜');
    });
  }

  function populateRankGames(){
    const sel = $('arcRankGame');
    if (!sel || sel.options.length) return;
    GAMES.forEach(g => {
      const o = document.createElement('option');
      o.value = g.id;
      o.textContent = g.icon + ' ' + g.name + (g.noBest ? '（休闲）' : '');
      sel.appendChild(o);
    });
  }
  function renderRankViewer(text){
    const el = $('arcRankViewer');
    if (!el) return;
    if (typeof text === 'string'){ el.textContent = text; return; }
    if (arcadeViewer){
      el.textContent = '当前身份：' + arcadeViewer.name + (arcadeViewer.guest ? '（游客，登录账号后可同步上榜）' : '（已登录）');
    } else if (viewerLoaded){
      el.textContent = '未登录，将以游客身份记录最高分';
    } else if (viewerError){
      el.textContent = '未登录或无法连接服务器';
    } else {
      el.textContent = '正在连接服务器…';
    }
  }
  function renderRankList(g, d){
    const box = $('arcRankList');
    if (!box) return;
    box.innerHTML = '';
    if (d.ranked === false){
      const p = document.createElement('div');
      p.className = 'arc-rank-empty';
      p.textContent = '🎮 这是休闲对战游戏，不记录最高分，也不参与排行榜。';
      box.appendChild(p);
      return;
    }
    const info = document.createElement('div');
    info.className = 'arc-rank-info';
    info.textContent = (g ? g.icon + ' ' + g.name + ' · ' : '') +
      (d.lowerBetter ? '越少/越快越好' : '分数越高越好') + ' · 共 ' + (d.total || 0) + ' 人上榜';
    box.appendChild(info);
    if (!d.top || !d.top.length){
      const p = document.createElement('div');
      p.className = 'arc-rank-empty';
      p.textContent = '还没有人上榜，快玩一局抢第一！';
      box.appendChild(p);
    } else {
      const rows = document.createElement('div');
      rows.className = 'arc-rank-rows';
      d.top.forEach(row => {
        const r = document.createElement('div');
        r.className = 'arc-rank-row' + (row.me ? ' me' : '');
        const rk = document.createElement('span');
        rk.className = 'arc-rank-no';
        rk.textContent = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : String(row.rank);
        const nm = document.createElement('span');
        nm.className = 'arc-rank-name';
        nm.textContent = row.name + (row.me ? '（你）' : '');
        const sc = document.createElement('span');
        sc.className = 'arc-rank-score';
        sc.textContent = formatScore(g, row.score);
        r.appendChild(rk); r.appendChild(nm); r.appendChild(sc);
        rows.appendChild(r);
      });
      box.appendChild(rows);
    }
    if (d.me){
      const mine = document.createElement('div');
      mine.className = 'arc-rank-me';
      mine.textContent = '我的排名：第 ' + d.me.rank + ' 名 · ' + formatScore(g, d.me.score);
      box.appendChild(mine);
    } else if (d.viewer){
      const mine = document.createElement('div');
      mine.className = 'arc-rank-me';
      mine.textContent = '你还没有上榜成绩，玩一局试试！';
      box.appendChild(mine);
    }
  }
  function loadLeaderboard(gameId){
    rankModalGame = gameId;
    const box = $('arcRankList');
    if (box){
      box.innerHTML = '';
      const load = document.createElement('div');
      load.className = 'arc-rank-empty';
      load.textContent = '正在加载排行榜…';
      box.appendChild(load);
    }
    const g = GAMES.find(x => x.id === gameId);
    return apiJSON('/api/arcade/leaderboard?game=' + encodeURIComponent(gameId) + '&visitorId=' + encodeURIComponent(VISITOR_ID))
      .then(d => {
        if (rankModalGame !== gameId) return;
        if (!d || !d.ok) throw new Error((d && d.msg) || '加载失败');
        if (d.viewer){ arcadeViewer = d.viewer; viewerLoaded = true; }
        renderRankViewer();
        renderRankList(g, d);
      })
      .catch(err => {
        if (rankModalGame !== gameId) return;
        const box2 = $('arcRankList');
        if (!box2) return;
        box2.innerHTML = '';
        const p = document.createElement('div');
        p.className = 'arc-rank-empty';
        p.textContent = '无法连接排行榜，请稍后再试。';
        box2.appendChild(p);
        const local = g && !g.noBest ? getLocalBest(g) : null;
        if (local != null){
          const p2 = document.createElement('div');
          p2.className = 'arc-rank-me';
          p2.textContent = '本地最高分：' + formatScore(g, local);
          box2.appendChild(p2);
        }
      });
  }
  function openRank(gameId){
    populateRankGames();
    const modal = $('arcRankModal');
    if (!modal) return;
    const sel = $('arcRankGame');
    const want = gameId || rankModalGame || 'balloon';
    if (sel && GAMES.some(g => g.id === want)) sel.value = want;
    modal.classList.remove('hidden');
    document.body.classList.add('arc-modal-open');
    renderRankViewer();
    loadLeaderboard(sel ? sel.value : want);
  }
  function closeRank(){
    const modal = $('arcRankModal');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('arc-modal-open');
  }
  function updateProgress(){
    const n = loadPlayed().size;
    const total = GAMES.length || 50;
    $('arcProgress').textContent = '已玩 ' + Math.min(total, n) + '/' + total;
  }

  // ---------- 引擎 ----------
  let currentGame = null;
  let round = null;

  function killRound(){
    if (!round) return;
    round.dead = true;
    round.loop = null;
    if (round.raf) cancelAnimationFrame(round.raf);
    round.raf = 0;
    round = null;
  }

  function pos(e){
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  function makeApi(r){
    const api = {
      canvas, ctx, W, H,
      setScore(v, label){
        $('stageScore').textContent = (label || '得分') + ' ' + v;
      },
      loop(fn){
        r.loop = fn;
        if (!r.raf && !r.dead){
          r.last = performance.now();
          const tick = (ts) => {
            if (r.dead || !r.loop){ r.raf = 0; return; }
            let dt = (ts - r.last) / 1000;
            r.last = ts;
            if (!(dt > 0)) dt = 0.016;
            if (dt > 0.05) dt = 0.05;
            try { r.loop(dt, (ts - r.startTs) / 1000); } catch (err) { console.error(err); }
            if (!r.dead && r.loop) r.raf = requestAnimationFrame(tick);
            else r.raf = 0;
          };
          r.raf = requestAnimationFrame(tick);
        }
      },
      onKey(fn){ r.key = fn; },
      onPointer(o){
        o = o || {};
        r.pdown = o.down || null;
        r.pmove = o.move || null;
        r.pup = o.up || null;
      },
      onSwipe(fn){
        let sx = 0, sy = 0, active = false;
        r.pdown = (x, y) => { active = true; sx = x; sy = y; };
        r.pup = (x, y) => {
          if (!active) return;
          active = false;
          const dx = x - sx, dy = y - sy;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
          fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        };
      },
      addButton(label, onClick){
        const b = document.createElement('button');
        b.className = 'act-btn';
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', onClick);
        $('stageActions').appendChild(b);
        return b;
      },
      setPad(type){
        const pad = $('stagePad');
        pad.innerHTML = '';
        pad.className = 'stage-pad';
        if (!type) return;
        pad.classList.add('show');
        const mk = (text, code, cls) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pad-btn' + (cls ? ' ' + cls : '');
          b.textContent = text;
          if (code){
            b.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              try { b.setPointerCapture(e.pointerId); } catch (err) {}
              b.classList.add('down');
              fireKey(code, true);
            });
            const up = (e) => {
              if (!b.classList.contains('down')) return;
              b.classList.remove('down');
              fireKey(code, false);
            };
            b.addEventListener('pointerup', up);
            b.addEventListener('pointercancel', up);
            b.addEventListener('lostpointercapture', up);
          }
          return b;
        };
        if (type === 'dpad'){
          const grid = document.createElement('div');
          grid.className = 'pad-grid';
          grid.appendChild(mk('', null, 'blank'));
          grid.appendChild(mk('▲', 'ArrowUp'));
          grid.appendChild(mk('', null, 'blank'));
          grid.appendChild(mk('◀', 'ArrowLeft'));
          grid.appendChild(mk('', null, 'blank'));
          grid.appendChild(mk('▶', 'ArrowRight'));
          grid.appendChild(mk('', null, 'blank'));
          grid.appendChild(mk('▼', 'ArrowDown'));
          grid.appendChild(mk('', null, 'blank'));
          pad.appendChild(grid);
        } else if (type === 'lr'){
          pad.appendChild(mk('◀ 左', 'ArrowLeft', 'wide'));
          pad.appendChild(mk('右 ▶', 'ArrowRight', 'wide'));
        } else if (type === 'ud'){
          pad.appendChild(mk('▲ 上', 'ArrowUp', 'wide'));
          pad.appendChild(mk('▼ 下', 'ArrowDown', 'wide'));
        } else if (type === 'up'){
          pad.appendChild(mk('跳 / 按', 'Space', 'wide'));
        }
      },
      finish(title, text, score){
        if (r.finished || r.dead) return;
        r.finished = true;
        r.loop = null;
        if (r.raf) cancelAnimationFrame(r.raf);
        r.raf = 0;
        const g = r.game;
        const prevBest = getBest(g);
        const isRecord = typeof score === 'number' && !g.noBest &&
          (prevBest == null || (g.lowerBetter ? score < prevBest : score > prevBest));
        markPlayed(g.id);
        if (!g.noBest) setBest(g, score);
        let extra = '';
        if (typeof score === 'number' && !g.noBest){
          if (g.noScoreLine) extra = isRecord ? '\n🎉 新纪录！' : '';
          else extra = '\n本局：' + formatScore(g, score) + (isRecord ? '  🎉 新纪录！' : '');
        }
        showOverlay(g.icon, title, String(text || '') + extra, '再玩一次', () => startRound(g));
        updateStageMeta(g);
        renderHub();
        submitScore(g, score, r);
      }
    };
    return api;
  }

  function fireKey(code, down){
    if (!round || round.dead || round.finished) return;
    if (round.key) round.key(code, down, { preventDefault(){} });
  }

  window.addEventListener('keydown', (e) => {
    if (!round || round.dead || round.finished) return;
    if (e.repeat) return;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if (round.key) round.key(e.code, true, e);
  });
  window.addEventListener('keyup', (e) => {
    if (!round || round.dead || round.finished) return;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if (round.key) round.key(e.code, false, e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!round || round.dead || round.finished) return;
    e.preventDefault();
    const p = pos(e);
    if (round.pdown) round.pdown(p.x, p.y, e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!round || round.dead || round.finished) return;
    const p = pos(e);
    if (round.pmove) round.pmove(p.x, p.y, e);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!round || round.dead || round.finished) return;
    const p = pos(e);
    if (round.pup) round.pup(p.x, p.y, e);
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (!round || round.dead || round.finished) return;
    const p = pos(e);
    if (round.pup) round.pup(p.x, p.y, e);
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function showOverlay(icon, title, text, btnText, onClick){
    $('ovEmoji').textContent = icon || '';
    $('ovTitle').textContent = title || '';
    $('ovText').textContent = text || '';
    const btn = $('ovBtn');
    btn.textContent = btnText || '开始游戏';
    btn.onclick = onClick;
    $('stageOverlay').classList.remove('hidden');
  }
  function hideOverlay(){ $('stageOverlay').classList.add('hidden'); }

  function updateStageMeta(g){
    $('stageName').textContent = g.icon + ' ' + g.name;
    $('stageBest').textContent = bestText(g);
    $('stageHint').textContent = g.hint || '';
    document.title = g.name + ' · 小游戏乐园';
  }

  function startRound(g){
    killRound();
    hideOverlay();
    markPlayed(g.id);
    $('stageActions').innerHTML = '';
    $('stagePad').innerHTML = '';
    $('stagePad').className = 'stage-pad';
    $('stageScore').textContent = (g.scoreLabel || '得分') + ' 0';
    bg();
    const r = {
      game: g, dead: false, raf: 0, last: 0, loop: null,
      key: null, pdown: null, pmove: null, pup: null,
      startTs: performance.now(), finished: false
    };
    round = r;
    const api = makeApi(r);
    updateStageMeta(g);
    if (g.pad) api.setPad(g.pad);
    try { g.start(api); } catch (err) {
      console.error(err);
      api.finish('出错了', String(err && err.message || err), null);
    }
  }

  function openGame(g){
    killRound();
    currentGame = g;
    $('arcHub').classList.add('hidden');
    $('arcStage').classList.remove('hidden');
    updateStageMeta(g);
    $('stageActions').innerHTML = '';
    $('stagePad').innerHTML = '';
    $('stagePad').className = 'stage-pad';
    $('stageScore').textContent = (g.scoreLabel || '得分') + ' 0';
    bg();
    showOverlay(g.icon, g.name, (g.desc || '') + '\n\n' + (g.hint || ''), '开始游戏', () => startRound(g));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToHub(){
    killRound();
    currentGame = null;
    $('stageOverlay').classList.add('hidden');
    $('arcStage').classList.add('hidden');
    $('arcHub').classList.remove('hidden');
    document.title = '小游戏乐园 · ' + (GAMES.length || 50) + ' 款小游戏';
    renderHub();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHub(){
    const grid = $('arcGrid');
    const played = loadPlayed();
    grid.innerHTML = '';
    updateProgress();
    GAMES.forEach((g, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'arc-card';
      b.dataset.game = g.id;
      const best = getBest(g);
      const bestLine = g.noBest ? '🎮 休闲对战' : (best == null ? '🏆 最佳 —' : '🏆 ' + bestText(g));
      b.innerHTML =
        '<div class="arc-card-top"><span class="arc-card-icon">' + g.icon + '</span>' +
          (played.has(g.id) ? '<span class="arc-card-played">已玩</span>' : '<span class="arc-card-tag">' + String(idx + 1).padStart(2, '0') + '</span>') +
        '</div>' +
        '<div class="arc-card-name">' + g.name + '</div>' +
        '<div class="arc-card-desc">' + (g.desc || '') + '</div>' +
        '<div class="arc-card-best">' + bestLine + '</div>';
      b.addEventListener('click', () => openGame(g));
      grid.appendChild(b);
    });
  }

  // ============================================================
  //  50 款小游戏
  // ============================================================
  const GAMES = [];
  function add(g){ GAMES.push(g); }

  // 1. 打气球
  add({
    id:'balloon', name:'打气球', icon:'🎈', desc:'点击或触摸飘上来的气球，看你能打破多少。',
    hint:'点击 / 触摸气球，限时 30 秒', unit:'个', scoreLabel:'打破',
    start(api){
      let t = 0, score = 0, spawn = 0, balloons = [], pops = [];
      const COLORS = ['#f87171','#fbbf24','#34d399','#60a5fa','#a78bfa','#f472b6'];
      function spawnBalloon(){
        const r = 16 + rnd(9);
        balloons.push({
          x: r + 16 + Math.random() * (W - 2*r - 32),
          y: H + r + 10,
          r, vy: -(55 + Math.random() * 45),
          c: COLORS[rnd(COLORS.length)],
          ph: Math.random() * 6.28
        });
      }
      api.onPointer({
        down(x, y){
          for (let i = balloons.length - 1; i >= 0; i--){
            const b = balloons[i];
            if (dist(x, y, b.x, b.y) < b.r + 10){
              balloons.splice(i, 1);
              score++;
              api.setScore(score);
              pops.push({ x:b.x, y:b.y, t:0, r:b.r });
              return;
            }
          }
        }
      });
      api.loop((dt) => {
        t += dt;
        spawn -= dt;
        if (spawn <= 0){
          spawn = Math.max(0.3, 0.72 - t * 0.012);
          spawnBalloon();
        }
        ctx.fillStyle = '#0d1324';
        ctx.fillRect(0, 0, W, H);
        // 云朵装饰
        for (let i = 0; i < 4; i++){
          const cx = ((i * 137 + t * 8) % (W + 120)) - 60;
          ctx.fillStyle = 'rgba(148,163,184,.08)';
          ctx.beginPath();
          ctx.arc(cx, 50 + i * 105, 30, 0, 7);
          ctx.arc(cx + 28, 42 + i * 105, 22, 0, 7);
          ctx.arc(cx - 26, 44 + i * 105, 20, 0, 7);
          ctx.fill();
        }
        for (let i = balloons.length - 1; i >= 0; i--){
          const b = balloons[i];
          b.y += b.vy * dt;
          b.x += Math.sin(t * 2.2 + b.ph) * 18 * dt;
          if (b.y < -b.r - 30){ balloons.splice(i, 1); continue; }
          // 气球线
          ctx.strokeStyle = 'rgba(226,232,240,.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.r);
          ctx.quadraticCurveTo(b.x + Math.sin(t * 4 + b.ph) * 8, b.y + b.r + 12, b.x, b.y + b.r + 24);
          ctx.stroke();
          // 气球
          ctx.fillStyle = b.c;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * 0.82, b.r, 0, 0, 7);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.32)';
          ctx.beginPath();
          ctx.ellipse(b.x - b.r * 0.28, b.y - b.r * 0.32, b.r * 0.16, b.r * 0.26, -0.5, 0, 7);
          ctx.fill();
          // 小三角
          ctx.fillStyle = b.c;
          ctx.beginPath();
          ctx.moveTo(b.x - 4, b.y + b.r);
          ctx.lineTo(b.x + 4, b.y + b.r);
          ctx.lineTo(b.x, b.y + b.r + 7);
          ctx.closePath();
          ctx.fill();
        }
        for (let i = pops.length - 1; i >= 0; i--){
          const p = pops[i];
          p.t += dt;
          if (p.t > 0.35){ pops.splice(i, 1); continue; }
          const k = p.t / 0.35;
          ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + k * 26, 0, 7);
          ctx.stroke();
        }
        txt('时间 ' + Math.max(0, Math.ceil(30 - t)), 64, 24, 16, COL.muted);
        txt('气球 ' + score, W - 64, 24, 16, COL.muted);
        if (t >= 30) api.finish('时间到', '你打破了 ' + score + ' 个气球！', score);
      });
    }
  });

  // 2. 2048
  add({
    id:'2048', name:'2048', icon:'🔢', desc:'滑动合并相同数字，合成 2048！',
    hint:'方向键 / WASD / 滑动屏幕', pad:'dpad', unit:'分',
    start(api){
      const N = 4, GAP = 12, CELL = (W - GAP*(N+1))/N;
      const TILE = {2:'#334155',4:'#475569',8:'#f59e0b',16:'#f97316',32:'#ef4444',64:'#dc2626',
        128:'#eab308',256:'#eab308',512:'#a855f7',1024:'#7c3aed',2048:'#06b6d4',4096:'#10b981'};
      let board = Array(N*N).fill(0), score = 0, won = false;
      function addTile(){
        const empty = [];
        board.forEach((v,i) => { if (!v) empty.push(i); });
        if (!empty.length) return;
        board[empty[rnd(empty.length)]] = Math.random() < 0.9 ? 2 : 4;
      }
      function canMove(){
        if (board.includes(0)) return true;
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          const v = board[r*N+c];
          if (c < N-1 && board[r*N+c+1] === v) return true;
          if (r < N-1 && board[(r+1)*N+c] === v) return true;
        }
        return false;
      }
      function draw(){
        ctx.fillStyle = '#131b30'; ctx.fillRect(0,0,W,H);
        fillRR(0,0,W,H,0,'#131b30');
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          const x = GAP + c*(CELL + GAP), y = GAP + r*(CELL + GAP);
          fillRR(x, y, CELL, CELL, 12, 'rgba(255,255,255,.06)');
          const v = board[r*N+c];
          if (v){
            fillRR(x, y, CELL, CELL, 12, TILE[v] || '#0891b2');
            const digits = String(v).length;
            txt(v, x + CELL/2, y + CELL/2, digits <= 2 ? 44 : digits === 3 ? 36 : 28, v <= 4 ? '#e2e8f0' : '#fff');
          }
        }
      }
      function move(dir){
        let moved = false;
        const merged = [];
        const get = (r,c) => board[r*N+c];
        const set = (r,c,v) => { board[r*N+c] = v; };
        const lines = [];
        if (dir === 'left') for (let r=0;r<N;r++) lines.push([0,1,2,3].map(c => [r,c]));
        if (dir === 'right') for (let r=0;r<N;r++) lines.push([3,2,1,0].map(c => [r,c]));
        if (dir === 'up') for (let c=0;c<N;c++) lines.push([0,1,2,3].map(r => [r,c]));
        if (dir === 'down') for (let c=0;c<N;c++) lines.push([3,2,1,0].map(r => [r,c]));
        lines.forEach(line => {
          const vals = line.map(([r,c]) => get(r,c)).filter(v => v);
          const out = [];
          let gain = 0;
          for (let i = 0; i < vals.length; i++){
            if (vals[i] === vals[i+1]){ out.push(vals[i]*2); gain += vals[i]*2; i++; }
            else out.push(vals[i]);
          }
          while (out.length < N) out.push(0);
          line.forEach(([r,c], i) => {
            if (get(r,c) !== out[i]) moved = true;
            set(r,c, out[i]);
          });
          if (gain){ score += gain; merged.push(gain); }
        });
        if (!moved) return;
        api.setScore(score);
        addTile();
        draw();
        if (!won && board.includes(2048)){
          won = true;
          api.finish('🎉 合成 2048！', '太厉害了！', score);
          return;
        }
        if (!canMove()) api.finish('无路可走', '棋盘满了，没有可以合并的数字。', score);
      }
      addTile(); addTile(); api.setScore(0); draw();
      const KM = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'};
      api.onKey((code, down) => { if (down && KM[code]) move(KM[code]); });
      api.onSwipe(d => move(d));
    }
  });

  // 3. 俄罗斯方块
  add({
    id:'tetris', name:'俄罗斯方块', icon:'🧱', desc:'旋转、摆放方块，消掉整行拿高分。',
    hint:'← → 移动 · ↑ 旋转 · ↓ 加速 · 空格 直接落下', pad:'dpad', unit:'分',
    start(api){
      const COLS = 10, ROWS = 20, CELL = 22, BX = 130, BY = 20;
      const PIECES = [
        [[1,1,1,1]],
        [[1,1],[1,1]],
        [[0,1,0],[1,1,1]],
        [[0,1,1],[1,1,0]],
        [[1,1,0],[0,1,1]],
        [[1,0,0],[1,1,1]],
        [[0,0,1],[1,1,1]]
      ];
      const COLORS = ['#22d3ee','#fbbf24','#a78bfa','#34d399','#f87171','#60a5fa','#f472b6'];
      let grid = Array.from({length:ROWS}, () => Array(COLS).fill(0));
      let cur = null, next = null, score = 0, lines = 0, dropAcc = 0, dropGap = 0.65;
      function newPiece(){
        const i = rnd(PIECES.length);
        return { m:PIECES[i].map(r => r.slice()), c:COLORS[i], x:3, y:0 };
      }
      function collide(m, px, py){
        for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++){
          if (!m[r][c]) continue;
          const x = px + c, y = py + r;
          if (x < 0 || x >= COLS || y >= ROWS) return true;
          if (y >= 0 && grid[y][x]) return true;
        }
        return false;
      }
      function spawn(){
        cur = next || newPiece();
        next = newPiece();
        cur.x = Math.floor((COLS - cur.m[0].length) / 2);
        cur.y = 0;
        if (collide(cur.m, cur.x, cur.y)){
          cur = null;
          api.finish('游戏结束', '方块堆到顶了。', score);
          return false;
        }
        return true;
      }
      function clearLines(){
        let n = 0;
        for (let r = ROWS-1; r >= 0; r--){
          if (grid[r].every(v => v)){
            grid.splice(r,1); grid.unshift(Array(COLS).fill(0));
            n++; r++;
          }
        }
        if (n){
          lines += n;
          score += [0,100,300,500,800][n] || 800;
          api.setScore(score);
          dropGap = Math.max(0.12, 0.65 - lines * 0.02);
        }
      }
      function lock(){
        if (!cur) return;
        cur.m.forEach((row,r) => row.forEach((v,c) => {
          if (v && cur.y + r >= 0) grid[cur.y + r][cur.x + c] = cur.c;
        }));
        clearLines();
        spawn();
      }
      function rotate(){
        if (!cur) return;
        const m = cur.m;
        const nm = m[0].map((_,c) => m.map(row => row[c]).reverse());
        for (const dx of [0,-1,1,-2,2]){
          if (!collide(nm, cur.x + dx, cur.y)){ cur.m = nm; cur.x += dx; return; }
        }
      }
      function move(dx){
        if (cur && !collide(cur.m, cur.x + dx, cur.y)) cur.x += dx;
      }
      function softDrop(){
        if (!cur) return;
        if (!collide(cur.m, cur.x, cur.y + 1)){ cur.y++; score += 1; api.setScore(score); }
        else lock();
      }
      function hardDrop(){
        if (!cur) return;
        while (!collide(cur.m, cur.x, cur.y + 1)){ cur.y++; score += 2; }
        api.setScore(score);
        lock();
      }
      next = newPiece();
      spawn();
      api.setScore(0);
      api.onKey((code, down) => {
        if (!down) return;
        if (code === 'ArrowLeft' || code === 'KeyA') move(-1);
        else if (code === 'ArrowRight' || code === 'KeyD') move(1);
        else if (code === 'ArrowDown' || code === 'KeyS') softDrop();
        else if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyX') rotate();
        else if (code === 'Space') hardDrop();
      });
      api.addButton('↻ 旋转', () => rotate());
      api.addButton('⤓ 直接落下', () => hardDrop());
      api.loop(dt => {
        dropAcc += dt;
        if (dropAcc >= dropGap){
          dropAcc = 0;
          if (cur){
            if (!collide(cur.m, cur.x, cur.y + 1)) cur.y++;
            else lock();
          }
        }
        bg();
        fillRR(BX - 4, BY - 4, COLS*CELL + 8, ROWS*CELL + 8, 10, '#0a0f1e');
        ctx.strokeStyle = 'rgba(255,255,255,.045)';
        for (let r = 0; r <= ROWS; r++){ ctx.beginPath(); ctx.moveTo(BX, BY + r*CELL); ctx.lineTo(BX + COLS*CELL, BY + r*CELL); ctx.stroke(); }
        for (let c = 0; c <= COLS; c++){ ctx.beginPath(); ctx.moveTo(BX + c*CELL, BY); ctx.lineTo(BX + c*CELL, BY + ROWS*CELL); ctx.stroke(); }
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
          if (grid[r][c]){
            fillRR(BX + c*CELL + 1, BY + r*CELL + 1, CELL - 2, CELL - 2, 4, grid[r][c]);
            fillRR(BX + c*CELL + 3, BY + r*CELL + 3, CELL - 6, 4, 2, 'rgba(255,255,255,.22)');
          }
        }
        if (cur){
          cur.m.forEach((row,r) => row.forEach((v,c) => {
            if (!v) return;
            const x = BX + (cur.x + c)*CELL, y = BY + (cur.y + r)*CELL;
            if (y >= BY - CELL){
              fillRR(x + 1, y + 1, CELL - 2, CELL - 2, 4, cur.c);
              fillRR(x + 3, y + 3, CELL - 6, 4, 2, 'rgba(255,255,255,.25)');
            }
          }));
        }
        // 侧栏
        const sx = 18;
        txt('得分', sx, 46, 12, COL.muted, 'left');
        txt(score, sx, 70, 24, COL.text, 'left', 900);
        txt('消除', sx, 112, 12, COL.muted, 'left');
        txt(lines + ' 行', sx, 136, 18, COL.cyan, 'left', 800);
        txt('下一个', sx, 190, 12, COL.muted, 'left');
        fillRR(sx, 208, 88, 88, 12, 'rgba(255,255,255,.05)');
        if (next){
          const n = next.m, cs = 18;
          const ox = sx + (88 - n[0].length*cs)/2, oy = 208 + (88 - n.length*cs)/2;
          n.forEach((row,r) => row.forEach((v,c) => {
            if (v) fillRR(ox + c*cs + 1, oy + r*cs + 1, cs - 2, cs - 2, 3, next.c);
          }));
        }
        txt('🎮 空格：直接落下', 18, 330, 11, COL.muted, 'left');
      });
    }
  });

  // 4. 打砖块
  add({
    id:'breakout', name:'打砖块', icon:'🧱', desc:'控制挡板反弹小球，把砖块全部打掉。',
    hint:'鼠标 / 手指左右移动，或按 ← →', pad:'lr', unit:'分',
    start(api){
      const COLS = 8, ROWS = 5, BW = 52, BH = 22, GAP = 4, OX = 16, OY = 46;
      const BCOL = ['#f87171','#fb923c','#fbbf24','#34d399','#60a5fa'];
      let px = 198, pw = 84, lives = 3, score = 0, over = false;
      let bricks = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
        bricks.push({ x:OX + c*(BW + GAP), y:OY + r*(BH + GAP), hit:false, color:BCOL[r] });
      }
      let ball = { x:240, y:330, vx:210, vy:-230, r:7 };
      const keys = {};
      function resetBall(){
        ball.x = px + pw/2; ball.y = 380;
        const a = rndf(-0.35, 0.35);
        ball.vx = Math.sin(a) * 300; ball.vy = -Math.cos(a) * 300;
      }
      resetBall();
      api.setScore(0);
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x) => { px = clamp(x - pw/2, 0, W - pw); } });
      api.loop(dt => {
        if (keys.ArrowLeft || keys.KeyA) px -= 430*dt;
        if (keys.ArrowRight || keys.KeyD) px += 430*dt;
        px = clamp(px, 0, W - pw);
        // 分成两小步防止穿砖
        for (let s = 0; s < 2; s++){
          ball.x += ball.vx * dt/2;
          ball.y += ball.vy * dt/2;
          if (ball.x - ball.r < 0){ ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
          if (ball.x + ball.r > W){ ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
          if (ball.y - ball.r < 0){ ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
          if (ball.vy > 0 && ball.y + ball.r >= 440 && ball.y - ball.r <= 456 && ball.x >= px - 4 && ball.x <= px + pw + 4){
            ball.y = 440 - ball.r;
            const hit = clamp((ball.x - (px + pw/2)) / (pw/2), -1, 1);
            const sp = Math.min(520, Math.hypot(ball.vx, ball.vy) * 1.03);
            const ang = hit * 1.0;
            ball.vx = Math.sin(ang) * sp;
            ball.vy = -Math.cos(ang) * sp;
          }
          for (const br of bricks){
            if (br.hit) continue;
            if (ball.x + ball.r > br.x && ball.x - ball.r < br.x + BW && ball.y + ball.r > br.y && ball.y - ball.r < br.y + BH){
              br.hit = true;
              score += 10; api.setScore(score);
              const fromSide = Math.abs(ball.x - (br.x + BW/2)) > Math.abs(ball.y - (br.y + BH/2));
              if (fromSide) ball.vx = -ball.vx; else ball.vy = -ball.vy;
              break;
            }
          }
        }
        if (ball.y - ball.r > H){
          lives--;
          if (lives <= 0){
            api.finish('游戏结束', '小球掉光了！', score);
            return;
          }
          resetBall();
        }
        if (bricks.every(b => b.hit)){
          api.finish('🎉 全部打掉！', '漂亮通关！', score + 50);
          return;
        }
        bg();
        // 背景光
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#101a33'); g.addColorStop(1,'#0a0f1e');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        for (const br of bricks){
          if (br.hit) continue;
          fillRR(br.x, br.y, BW, BH, 6, br.color);
          fillRR(br.x + 3, br.y + 3, BW - 6, 5, 3, 'rgba(255,255,255,.25)');
        }
        fillRR(px, 442, pw, 14, 7, '#e2e8f0');
        fillRR(px + 3, 444, pw - 6, 4, 2, 'rgba(255,255,255,.7)');
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 7);
        ctx.fillStyle = '#22d3ee'; ctx.fill();
        ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
        txt('❤️'.repeat(lives), 16, 22, 16, '#f87171', 'left');
      });
    }
  });

  // 5. 五子棋
  add({
    id:'gomoku', name:'五子棋', icon:'⚫', desc:'和 AI 下五子棋，先连成五子获胜。',
    hint:'点击棋盘交叉点落子，你执黑棋先行 · AI 也会失误', noBest:true, scoreLabel:'步数',
    start(api){
      const N = 15, CELL = 30, M = 15;
      let board = Array.from({length:N}, () => Array(N).fill(0));
      let over = false, moves = 0, last = null, aiThinking = false;
      function winAt(r,c,p){
        const dirs = [[1,0],[0,1],[1,1],[1,-1]];
        for (const [dr,dc] of dirs){
          let n = 1;
          for (const s of [1,-1]){
            let rr = r + dr*s, cc = c + dc*s;
            while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === p){ n++; rr += dr*s; cc += dc*s; }
          }
          if (n >= 5) return true;
        }
        return false;
      }
      function hasNeighbor(r,c){
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++){
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc]) return true;
        }
        return false;
      }
      function shapeScore(r,c,p){
        const dirs = [[1,0],[0,1],[1,1],[1,-1]];
        let total = 0;
        for (const [dr,dc] of dirs){
          let count = 1, open = 0;
          for (const s of [1,-1]){
            let rr = r + dr*s, cc = c + dc*s;
            while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === p){ count++; rr += dr*s; cc += dc*s; }
            if (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === 0) open++;
          }
          if (count >= 5) total += 1000000;
          else if (count === 4) total += open >= 2 ? 50000 : (open === 1 ? 8000 : 0);
          else if (count === 3) total += open >= 2 ? 4000 : (open === 1 ? 400 : 0);
          else if (count === 2) total += open >= 2 ? 180 : (open === 1 ? 20 : 0);
          else total += open >= 2 ? 8 : 1;
        }
        return total;
      }
      function aiMove(){
        let best = null, bestScore = -Infinity;
        if (moves === 0){ board[7][7] = 2; last = {r:7,c:7}; return; }
        const candidates = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          if (board[r][c] || !hasNeighbor(r,c)) continue;
          const atk = shapeScore(r,c,2);
          const def = shapeScore(r,c,1);
          const center = -(Math.abs(r-7) + Math.abs(c-7));
          const sc = atk * 1.08 + def + center * 0.5 + Math.random() * 12;
          candidates.push({r, c, sc});
          if (sc > bestScore){ bestScore = sc; best = {r,c}; }
        }
        candidates.sort((a, b) => b.sc - a.sc);
        // AI 也会失误：偶尔不走最优解，改走次优位置
        if (candidates.length > 1 && Math.random() < 0.24){
          best = candidates[1 + rnd(Math.min(5, candidates.length - 1))];
        }
        if (!best) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!board[r][c]) best = {r,c};
        if (best){ board[best.r][best.c] = 2; last = {r:best.r,c:best.c}; }
      }
      function draw(){
        ctx.fillStyle = '#c98a4b'; ctx.fillRect(0,0,W,H);
        const g = ctx.createLinearGradient(0,0,W,H);
        g.addColorStop(0,'rgba(255,255,255,.18)'); g.addColorStop(1,'rgba(0,0,0,.12)');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        ctx.strokeStyle = 'rgba(60,30,10,.65)'; ctx.lineWidth = 1;
        for (let i = 0; i < N; i++){
          const p = M + i*CELL;
          ctx.beginPath(); ctx.moveTo(M,p); ctx.lineTo(M + (N-1)*CELL,p); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(p,M); ctx.lineTo(p,M + (N-1)*CELL); ctx.stroke();
        }
        [[3,3],[3,11],[11,3],[11,11],[7,7]].forEach(([r,c]) => {
          ctx.beginPath(); ctx.arc(M + c*CELL, M + r*CELL, 3.5, 0, 7); ctx.fillStyle = 'rgba(60,30,10,.8)'; ctx.fill();
        });
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          if (!board[r][c]) continue;
          const x = M + c*CELL, y = M + r*CELL;
          ctx.beginPath(); ctx.arc(x, y, 12, 0, 7);
          ctx.fillStyle = board[r][c] === 1 ? '#1e293b' : '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = board[r][c] === 1 ? '#0f172a' : '#cbd5e1'; ctx.lineWidth = 1; ctx.stroke();
          const rg = ctx.createRadialGradient(x-4, y-4, 1, x, y, 12);
          rg.addColorStop(0, board[r][c] === 1 ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.9)');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x,y,11,0,7); ctx.fill();
        }
        if (last){
          const x = M + last.c*CELL, y = M + last.r*CELL;
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke();
        }
        txt('你 ●  vs  AI ○', 12, 12, 11, 'rgba(60,30,10,.75)', 'left', 800);
      }
      function endCheck(r,c,p){
        if (winAt(r,c,p)){ over = true; api.finish(p === 1 ? '🎉 你赢了！' : '😢 AI 赢了', p === 1 ? '黑棋五连！' : '再试一次吧', null); return true; }
        if (board.every(row => row.every(v => v))){ over = true; api.finish('平局', '棋盘下满了。', null); return true; }
        return false;
      }
      api.onPointer({ down:(x,y) => {
        if (over) return;
        const c = Math.round((x - M)/CELL), r = Math.round((y - M)/CELL);
        if (r < 0 || r >= N || c < 0 || c >= N || board[r][c]) return;
        if (Math.hypot(x - (M + c*CELL), y - (M + r*CELL)) > 18) return;
        board[r][c] = 1; last = {r,c}; moves++; api.setScore(moves,'步数');
        if (endCheck(r,c,1)) { draw(); return; }
        aiMove(); moves++;
        if (last && endCheck(last.r, last.c, 2)){ draw(); return; }
        draw();
      }});
      draw();
    }
  });

  // 6. 记忆翻牌
  add({
    id:'memory', name:'记忆翻牌', icon:'🃏', desc:'翻开两张牌，找出所有相同的图案。',
    hint:'点击卡片翻开，记住位置，用最少步数配对成功', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const N = 4, GAP = 12, SZ = 95, M = 32;
      const ICONS = ['🍎','🍌','🍇','🍓','🍒','🍑','🥝','🍍'];
      let cards = [];
      ICONS.concat(ICONS).forEach(e => cards.push({e, state:'down'}));
      for (let i = cards.length-1; i > 0; i--){ const j = rnd(i+1); [cards[i],cards[j]] = [cards[j],cards[i]]; }
      let first = -1, second = -1, lock = false, flipT = 0, matched = 0, moves = 0, won = false;
      api.setScore(0,'步数');
      function center(i){ const r = Math.floor(i/N), c = i % N; return {x:M + c*(SZ+GAP) + SZ/2, y:M + r*(SZ+GAP) + SZ/2}; }
      function draw(){
        bg();
        for (let i = 0; i < cards.length; i++){
          const r = Math.floor(i/N), c = i % N;
          const x = M + c*(SZ+GAP), y = M + r*(SZ+GAP);
          const card = cards[i];
          if (card.state === 'down'){
            fillRR(x, y, SZ, SZ, 16, '#25345a');
            fillRR(x + 4, y + 4, SZ - 8, SZ - 8, 12, '#31436f');
            emoji('❓', x + SZ/2, y + SZ/2, 34);
          } else {
            fillRR(x, y, SZ, SZ, 16, card.state === 'done' ? '#14532d' : '#f8fafc');
            ctx.strokeStyle = card.state === 'done' ? '#34d399' : '#cbd5e1';
            ctx.lineWidth = 2; rr(x+2,y+2,SZ-4,SZ-4,14); ctx.stroke();
            emoji(card.e, x + SZ/2, y + SZ/2, 46);
          }
        }
        txt('配对 ' + (matched/2) + '/8', W/2, 12, 12, COL.muted);
      }
      api.onPointer({ down:(x,y) => {
        if (won || lock) return;
        const c = Math.floor((x - M)/(SZ+GAP)), r = Math.floor((y - M)/(SZ+GAP));
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const x0 = M + c*(SZ+GAP), y0 = M + r*(SZ+GAP);
        if (x < x0 || x > x0+SZ || y < y0 || y > y0+SZ) return;
        const i = r*N + c;
        if (cards[i].state !== 'down') return;
        cards[i].state = 'up';
        if (first < 0){ first = i; draw(); return; }
        second = i; moves++; api.setScore(moves,'步数');
        if (cards[first].e === cards[second].e){
          cards[first].state = 'done'; cards[second].state = 'done';
          matched += 2; first = second = -1;
          draw();
          if (matched === 16){ won = true; api.finish('🎉 全部配对成功！', '太棒了！', moves); }
        } else {
          lock = true; flipT = 0.65; draw();
        }
      }});
      api.loop(dt => {
        if (won || !lock) return;
        flipT -= dt;
        if (flipT <= 0){
          if (first >= 0) cards[first].state = 'down';
          if (second >= 0) cards[second].state = 'down';
          first = second = -1; lock = false; draw();
        }
      });
      draw();
    }
  });

  // 7. 扫雷
  add({
    id:'minesweeper', name:'扫雷', icon:'💣', desc:'点开安全格子，避开所有地雷。',
    hint:'左键 / 点击翻开 · 右键或开启标记模式插旗', unit:'分', scoreLabel:'用时(秒)',
    start(api){
      const N = 9, CELL = 48, M = 24, MINES = 10;
      let cells = Array.from({length:N*N}, () => ({mine:false, rev:false, flag:false, n:0}));
      let first = true, over = false, flagMode = false, elapsed = 0, minesPlaced = 0;
      function idx(r,c){ return r*N + c; }
      function neighbors(i){
        const r = Math.floor(i/N), c = i % N, out = [];
        for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++){
          if (!dr && !dc) continue;
          const rr = r+dr, cc = c+dc;
          if (rr>=0 && rr<N && cc>=0 && cc<N) out.push(idx(rr,cc));
        }
        return out;
      }
      function placeMines(safe){
        let pool = [];
        for (let i = 0; i < N*N; i++) if (i !== safe && !neighbors(safe).includes(i)) pool.push(i);
        for (let i = pool.length-1; i > 0; i--){ const j = rnd(i+1); [pool[i],pool[j]] = [pool[j],pool[i]]; }
        pool.slice(0, MINES).forEach(i => { cells[i].mine = true; minesPlaced++; });
        cells.forEach((cell, i) => { if (!cell.mine) cell.n = neighbors(i).filter(j => cells[j].mine).length; });
      }
      function flood(i){
        const stack = [i];
        while (stack.length){
          const k = stack.pop();
          const cell = cells[k];
          if (cell.rev || cell.flag) continue;
          cell.rev = true;
          if (cell.mine){ over = true; cell.rev = true; return; }
          if (cell.n === 0) neighbors(k).forEach(j => { if (!cells[j].rev && !cells[j].flag) stack.push(j); });
        }
      }
      function checkWin(){
        if (cells.every(cell => cell.mine || cell.rev)){
          over = true;
          const score = Math.max(10, 1000 - Math.floor(elapsed * 2));
          api.finish('🎉 排雷成功！', '用时 ' + elapsed.toFixed(1) + ' 秒', score);
        }
      }
      function reveal(i){
        if (over || cells[i].rev || cells[i].flag) return;
        if (first){ first = false; placeMines(i); }
        flood(i);
        if (over){
          cells.forEach(cell => { if (cell.mine) cell.rev = true; });
          api.finish('💥 踩到地雷了', '下次小心一点！', null);
          return;
        }
        checkWin();
      }
      function toggleFlag(i){
        if (over || cells[i].rev) return;
        cells[i].flag = !cells[i].flag;
      }
      const flagBtn = api.addButton('🚩 标记模式：关', () => {
        flagMode = !flagMode;
        flagBtn.textContent = '🚩 标记模式：' + (flagMode ? '开' : '关');
      });
      api.onPointer({ down:(x,y,e) => {
        if (over) return;
        const c = Math.floor((x - M)/CELL), r = Math.floor((y - M)/CELL);
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const i = idx(r,c);
        if (flagMode || (e && e.button === 2)) toggleFlag(i);
        else reveal(i);
      }});
      api.loop(dt => {
        if (!over){
          if (!first) elapsed += dt;
          api.setScore(elapsed.toFixed(1), '用时(秒)');
        }
        bg();
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          const cell = cells[idx(r,c)];
          const x = M + c*CELL, y = M + r*CELL;
          const size = CELL - 2;
          if (!cell.rev){
            fillRR(x+1, y+1, size, size, 7, '#2a3a60');
            fillRR(x+3, y+3, size-4, 5, 3, 'rgba(255,255,255,.12)');
            if (cell.flag) emoji('🚩', x + CELL/2, y + CELL/2, 23);
          } else {
            fillRR(x+1, y+1, size, size, 7, cell.mine ? '#7f1d1d' : '#111a2e');
            if (cell.mine) emoji('💣', x + CELL/2, y + CELL/2, 24);
            else if (cell.n){
              const colors = ['','#60a5fa','#34d399','#f87171','#a78bfa','#fb923c','#22d3ee','#e2e8f0','#f472b6'];
              txt(cell.n, x + CELL/2, y + CELL/2 + 1, 22, colors[cell.n]);
            }
          }
        }
      });
    }
  });

  // 8. 井字棋
  add({
    id:'tictactoe', name:'井字棋', icon:'⭕', desc:'和 AI 对战三连棋，先连成一条线就赢。',
    hint:'点击空格落子，你执 X 先手 · AI 会失误', noBest:true, scoreLabel:'步数',
    start(api){
      const M = 45, CELL = 130;
      let b = Array(9).fill(0), over = false, moves = 0, turn = 1;
      const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      function win(bd){ for (const [a,c,d] of LINES) if (bd[a] && bd[a] === bd[c] && bd[a] === bd[d]) return bd[a]; return 0; }
      function full(bd){ return bd.every(v => v); }
      function minimax(bd, player, depth){
        const w = win(bd);
        if (w === 2) return 10 - depth;
        if (w === 1) return depth - 10;
        if (full(bd)) return 0;
        if (player === 2){
          let best = -Infinity;
          for (let i = 0; i < 9; i++) if (!bd[i]){ bd[i] = 2; best = Math.max(best, minimax(bd,1,depth+1)); bd[i] = 0; }
          return best;
        } else {
          let best = Infinity;
          for (let i = 0; i < 9; i++) if (!bd[i]){ bd[i] = 1; best = Math.min(best, minimax(bd,2,depth+1)); bd[i] = 0; }
          return best;
        }
      }
      function ai(){
        const cand = [];
        for (let i = 0; i < 9; i++) if (!b[i]){
          b[i] = 2; const sc = minimax(b,1,0); b[i] = 0;
          cand.push({ i, sc });
        }
        if (!cand.length) return;
        cand.sort((x, y) => y.sc - x.sc);
        let pick = cand[0];
        // AI 会失误：有概率不走最优解
        if (cand.length > 1 && Math.random() < 0.35){
          pick = cand[1 + rnd(cand.length - 1)];
        }
        b[pick.i] = 2; moves++;
      }
      function draw(){
        bg();
        fillRR(M, M, CELL*3, CELL*3, 20, '#131c33');
        ctx.strokeStyle = '#3b4b73'; ctx.lineWidth = 5;
        for (let i = 1; i < 3; i++){
          ctx.beginPath(); ctx.moveTo(M + i*CELL, M + 12); ctx.lineTo(M + i*CELL, M + CELL*3 - 12); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(M + 12, M + i*CELL); ctx.lineTo(M + CELL*3 - 12, M + i*CELL); ctx.stroke();
        }
        for (let i = 0; i < 9; i++){
          if (!b[i]) continue;
          const c = i % 3, r = Math.floor(i/3);
          const cx = M + c*CELL + CELL/2, cy = M + r*CELL + CELL/2;
          if (b[i] === 1){
            ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 10; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(cx-34, cy-34); ctx.lineTo(cx+34, cy+34); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx+34, cy-34); ctx.lineTo(cx-34, cy+34); ctx.stroke();
          } else {
            ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 10;
            ctx.beginPath(); ctx.arc(cx, cy, 36, 0, 7); ctx.stroke();
          }
        }
        api.setScore(moves, '步数');
      }
      function check(){
        const w = win(b);
        if (w){ over = true; draw(); api.finish(w === 1 ? '🎉 你赢了！' : '😢 AI 赢了', w === 1 ? 'X 三连成功！' : '再试一次吧', null); return true; }
        if (full(b)){ over = true; draw(); api.finish('平局', '势均力敌！', null); return true; }
        return false;
      }
      api.onPointer({ down:(x,y) => {
        if (over || turn !== 1) return;
        const c = Math.floor((x - M)/CELL), r = Math.floor((y - M)/CELL);
        if (r < 0 || r >= 3 || c < 0 || c >= 3) return;
        const i = r*3 + c;
        if (b[i]) return;
        b[i] = 1; moves++; turn = 2;
        if (check()) return;
        ai(); turn = 1;
        if (check()) return;
        draw();
      }});
      draw();
    }
  });

  // 9. 太空射击
  add({
    id:'shooter', name:'太空射击', icon:'🚀', desc:'驾驶飞船击落外星敌机，小心别被撞到。',
    hint:'← → / A D 或拖动屏幕移动，自动开火', pad:'lr', unit:'分',
    start(api){
      let px = 240, lives = 3, score = 0, inv = 0, fireT = 0, spawnT = 0.5;
      let bullets = [], enemies = [], particles = [];
      let stars = Array.from({length:70}, () => ({x:rnd(W), y:rnd(H), s:rndf(0.4,1.8), v:rndf(18,65)}));
      const keys = {};
      api.setScore(0);
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x) => { px = clamp(x, 24, W-24); } });
      function boom(x,y,color){
        for (let i = 0; i < 12; i++){
          const a = Math.random()*Math.PI*2, sp = rndf(40,180);
          particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:0.5,c:color});
        }
      }
      api.loop(dt => {
        if (keys.ArrowLeft || keys.KeyA) px -= 330*dt;
        if (keys.ArrowRight || keys.KeyD) px += 330*dt;
        px = clamp(px, 24, W-24);
        if (inv > 0) inv -= dt;
        stars.forEach(s => { s.y += s.v*dt; if (s.y > H){ s.y = -2; s.x = rnd(W); } });
        fireT -= dt;
        if (fireT <= 0){ bullets.push({x:px, y:400, vy:-560}); fireT = 0.15; }
        bullets.forEach(b => b.y += b.vy*dt);
        bullets = bullets.filter(b => b.y > -12);
        spawnT -= dt;
        if (spawnT <= 0){
          spawnT = Math.max(0.32, 0.85 - score * 0.002);
          const type = Math.random() < 0.18 ? 'ufo' : 'bug';
          enemies.push({x:rndf(36, W-36), y:-30, r:type === 'ufo' ? 21 : 18, vy:rndf(85,130) + score*0.35, type, hp:type === 'ufo' ? 2 : 1, phase:Math.random()*6});
        }
        for (const e of enemies){
          e.y += e.vy*dt;
          e.x += Math.sin(e.y*0.02 + e.phase) * 36 * dt;
          e.x = clamp(e.x, 26, W-26);
        }
        for (const b of bullets){
          for (const e of enemies){
            if (e.dead) continue;
            if (dist(b.x, b.y, e.x, e.y) < e.r + 4){
              b.dead = true; e.hp--;
              if (e.hp <= 0){ e.dead = true; score += e.type === 'ufo' ? 30 : 10; api.setScore(score); boom(e.x, e.y, e.type === 'ufo' ? COL.yellow : COL.green); }
              break;
            }
          }
        }
        bullets = bullets.filter(b => !b.dead);
        for (const e of enemies){
          if (e.dead) continue;
          if (e.y - e.r > H) { e.dead = true; continue; }
          if (inv <= 0 && dist(e.x, e.y, px, 420) < e.r + 17){
            e.dead = true; lives--; inv = 1.5; boom(px, 420, COL.red);
            if (lives <= 0){ api.finish('飞船坠毁', '被外星敌机撞到了！', score); return; }
          }
        }
        enemies = enemies.filter(e => !e.dead);
        particles.forEach(p => { p.x += p.vx*dt; p.y += p.vy*dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);

        // 绘制
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#050816'); g.addColorStop(0.65,'#0b1530'); g.addColorStop(1,'#111d3d');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        stars.forEach(s => { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + s.s/2.2) + ')'; ctx.fillRect(s.x, s.y, s.s, s.s); });
        bullets.forEach(b => { fillRR(b.x-2, b.y-10, 4, 16, 2, '#fde047'); });
        enemies.forEach(e => {
          if (e.type === 'ufo') emoji('🛸', e.x, e.y, 36);
          else emoji('👾', e.x, e.y, 32);
          if (e.hp > 1){ ctx.strokeStyle = 'rgba(251,191,36,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x,e.y,e.r+4,0,7); ctx.stroke(); }
        });
        particles.forEach(p => { ctx.globalAlpha = Math.max(0,p.life*2); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x,p.y,3,0,7); ctx.fill(); });
        ctx.globalAlpha = 1;
        if (inv <= 0 || Math.floor(inv*10) % 2 === 0){
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath(); ctx.moveTo(px, 404); ctx.lineTo(px-18, 438); ctx.lineTo(px, 430); ctx.lineTo(px+18, 438); ctx.closePath(); ctx.fill();
          fillRR(px-4, 430, 8, 12, 3, '#fb923c');
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(px,410); ctx.lineTo(px-5,420); ctx.lineTo(px+5,420); ctx.closePath(); ctx.fill();
        }
        txt('❤️'.repeat(lives), 14, 20, 15, '#f87171', 'left');
        txt('得分 ' + score, W-14, 20, 13, COL.text, 'right');
      });
    }
  });

  // 10. 跳一跳
  add({
    id:'jump', name:'跳一跳', icon:'🦘', desc:'蓄力跳到下一个平台，越远越好。',
    hint:'按住屏幕 / 空格蓄力，松开起跳', pad:'up', unit:'分',
    start(api){
      const TOP = 360, PW_PLAYER = 28, PH = 28, STAND_Y = TOP - PH;
      let player = { x:35, y:STAND_Y, vx:0, vy:0 };
      let platforms = [{ x:0, w:92, landed:true }];
      let cam = 0, score = 0, charging = false, charge = 0, air = false, dead = false;
      function nextPlatform(){
        const last = platforms[platforms.length - 1];
        const gap = rndf(58, 140);
        const w = rndf(62, 96);
        platforms.push({ x:last.x + last.w + gap, w, landed:false });
      }
      nextPlatform(); nextPlatform();
      function release(){
        if (!charging || air || dead) return;
        charging = false;
        air = true;
        player.vx = 130 + charge * 265;
        player.vy = -(360 + charge * 220);
        charge = 0;
      }
      api.onPointer({ down:() => { if (!air) charging = true; }, up:() => release() });
      api.onKey((code, down) => {
        if (code !== 'Space' && code !== 'ArrowUp') return;
        if (down) { if (!air) charging = true; }
        else release();
      });
      api.setScore(0);
      api.loop(dt => {
        if (dead) return;
        if (charging) charge = Math.min(1, charge + dt / 1.05);
        if (air){
          player.vy += 1050 * dt;
          player.x += player.vx * dt;
          player.y += player.vy * dt;
          if (player.vy > 0 && player.y >= STAND_Y){
            let landed = null;
            for (const p of platforms){
              const left = p.x + 5, right = p.x + p.w - 5;
              if (player.x + PW_PLAYER > left && player.x < right) landed = p;
            }
            if (landed){
              player.y = STAND_Y; player.vx = player.vy = 0; air = false;
              if (!landed.landed){ landed.landed = true; score++; api.setScore(score); }
              while (platforms[platforms.length-1].x < cam + 760) nextPlatform();
            } else if (player.y > 520){
              dead = true;
              api.finish('掉下去了！', '蓄力要刚刚好哦～', score);
              return;
            }
          }
        }
        const targetCam = Math.max(0, player.x - 130);
        cam += (targetCam - cam) * Math.min(1, dt * 8);
        platforms = platforms.filter(p => p.x + p.w > cam - 80 || p.landed && Math.abs(p.x - player.x) < 200);
        bg();
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#172554'); g.addColorStop(1,'#0f172a');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        // 远景
        ctx.fillStyle = 'rgba(91,140,255,.12)';
        for (let i = 0; i < 5; i++){ ctx.beginPath(); ctx.arc(((i*137 - cam*0.2) % 640 + 640) % 640 - 80, 270 + (i%2)*30, 70, 0, 7); ctx.fill(); }
        platforms.forEach(p => {
          const x = p.x - cam;
          fillRR(x, TOP, p.w, 22, 8, p.landed ? '#34d399' : '#5b8cff');
          fillRR(x+4, TOP+3, p.w-8, 5, 3, 'rgba(255,255,255,.28)');
          fillRR(x + p.w/2 - 8, TOP + 28, 16, 100, 4, 'rgba(15,23,42,.85)');
        });
        // 玩家
        const px = player.x - cam, py = player.y;
        const squash = charging ? 1 - charge * 0.28 : 1;
        const h = PH * squash;
        fillRR(px, py + (PH - h), PW_PLAYER, h, 8, '#fbbf24');
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(px + 9, py + (PH-h) + 10, 3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 19, py + (PH-h) + 10, 3, 0, 7); ctx.fill();
        if (charging){
          fillRR(px - 14, py - 18, 56, 8, 4, 'rgba(255,255,255,.18)');
          fillRR(px - 14, py - 18, 56 * charge, 8, 4, charge > 0.8 ? '#f87171' : '#34d399');
        }
        txt('得分 ' + score, W/2, 24, 18, '#fff');
        txt('按住蓄力 · 松开起跳', W/2, H - 18, 12, COL.muted);
      });
    }
  });

  // 11. 躲避陨石
  add({
    id:'asteroid', name:'躲避陨石', icon:'☄️', desc:'左右躲避掉落的陨石，看你能坚持多久。',
    hint:'← → / A D 或拖动屏幕移动', pad:'lr', unit:'分',
    start(api){
      let px = 240, rocks = [], spawnT = 0.3, time = 0, score = 0, dead = false, shake = 0;
      let stars = Array.from({length:40}, () => ({x:rnd(W), y:rnd(H), s:rndf(1,2.4), v:rndf(20,60)}));
      const keys = {};
      api.setScore(0);
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x) => { px = clamp(x, 20, W-20); } });
      api.loop(dt => {
        if (dead) return;
        if (keys.ArrowLeft || keys.KeyA) px -= 320*dt;
        if (keys.ArrowRight || keys.KeyD) px += 320*dt;
        px = clamp(px, 20, W-20);
        time += dt;
        score = Math.floor(time * 10);
        api.setScore(score);
        spawnT -= dt;
        if (spawnT <= 0){
          spawnT = Math.max(0.18, 0.55 - time * 0.018);
          const r = rndf(12, 25);
          rocks.push({ x:rndf(20, W-20), y:-30, r, v:rndf(130, 230) + time*5, rot:Math.random()*6, vr:rndf(-2,2), shape:Array.from({length:7}, () => rndf(0.78,1.12)) });
        }
        for (const rk of rocks){
          rk.y += rk.v * dt + time * 1.2;
          rk.rot += rk.vr * dt;
          if (rk.y - rk.r > H) rk.dead = true;
          if (dist(rk.x, rk.y, px, 430) < rk.r + 12){
            dead = true; shake = 1;
            api.finish('被陨石砸中了！', '坚持了 ' + time.toFixed(1) + ' 秒', score);
            return;
          }
        }
        rocks = rocks.filter(r => !r.dead);
        stars.forEach(s => { s.y += s.v*dt; if (s.y > H){ s.y = 0; s.x = rnd(W); } });
        bg();
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#050816'); g.addColorStop(1,'#131c3a');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        stars.forEach(s => { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(s.x,s.y,s.s,s.s); });
        rocks.forEach(rk => {
          ctx.save(); ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
          ctx.beginPath();
          rk.shape.forEach((k, i) => { const a = i/rk.shape.length*Math.PI*2; const x = Math.cos(a)*rk.r*k, y = Math.sin(a)*rk.r*k; if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); });
          ctx.closePath(); ctx.fillStyle = '#64748b'; ctx.fill();
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = 'rgba(30,41,59,.6)';
          ctx.beginPath(); ctx.arc(-rk.r*0.25, -rk.r*0.15, rk.r*0.22, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(rk.r*0.25, rk.r*0.25, rk.r*0.15, 0, 7); ctx.fill();
          ctx.restore();
        });
        // 玩家小船
        const blink = Math.sin(time*10) * 0.1 + 1;
        ctx.save(); ctx.translate(px, 430); ctx.scale(blink, 1);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.moveTo(0,-20); ctx.lineTo(16,16); ctx.lineTo(0,9); ctx.lineTo(-16,16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0,-4,5,0,7); ctx.fill();
        ctx.restore();
        txt('坚持 ' + time.toFixed(1) + 's', W/2, 20, 13, COL.muted);
      });
    }
  });

  // 12. 接水果
  add({
    id:'catch', name:'接水果', icon:'🍉', desc:'移动篮子接住水果，小心别接到炸弹。',
    hint:'← → / A D 或拖动屏幕移动', pad:'lr', unit:'分',
    start(api){
      let bx = 200, bw = 84, lives = 3, score = 0, spawnT = 0.3, flash = 0;
      let items = [];
      const FRUITS = ['🍎','🍌','🍇','🍓','🍉','🍊','🍑','🥝'];
      const keys = {};
      api.setScore(0);
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x) => { bx = clamp(x - bw/2, 0, W - bw); } });
      api.loop(dt => {
        if (keys.ArrowLeft || keys.KeyA) bx -= 360*dt;
        if (keys.ArrowRight || keys.KeyD) bx += 360*dt;
        bx = clamp(bx, 0, W - bw);
        if (flash > 0) flash -= dt;
        spawnT -= dt;
        if (spawnT <= 0){
          spawnT = Math.max(0.28, 0.62 - score * 0.004);
          const bomb = Math.random() < 0.2;
          items.push({ x:rndf(26, W-26), y:-24, vy:rndf(140, 200) + Math.min(140, score*0.8), kind:bomb ? '💣' : FRUITS[rnd(FRUITS.length)], bomb });
        }
        for (const it of items){
          it.y += it.vy * dt;
          if (it.y + 22 >= 442 && it.y - 22 <= 466 && it.x > bx && it.x < bx + bw){
            it.dead = true;
            if (it.bomb){ lives--; flash = 0.3; if (lives <= 0){ api.finish('被炸到了！', '最后得分：' + score, score); return; } }
            else { score += 10; api.setScore(score); }
          } else if (it.y > H + 30) it.dead = true;
        }
        items = items.filter(it => !it.dead);
        bg();
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#1e3a5f'); g.addColorStop(1,'#0f172a');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        if (flash > 0){ ctx.fillStyle = 'rgba(248,113,113,' + (flash*0.5) + ')'; ctx.fillRect(0,0,W,H); }
        items.forEach(it => emoji(it.kind, it.x, it.y, 34));
        // 篮子
        ctx.fillStyle = '#d97706';
        ctx.beginPath(); ctx.moveTo(bx, 442); ctx.lineTo(bx + bw, 442); ctx.lineTo(bx + bw - 12, 466); ctx.lineTo(bx + 12, 466); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx+6, 446); ctx.lineTo(bx+bw-6, 446); ctx.stroke();
        txt('❤️'.repeat(lives), 14, 20, 15, '#f87171', 'left');
        txt('得分 ' + score, W-14, 20, 13, COL.text, 'right');
      });
    }
  });

  // 13. 弹弹球
  add({
    id:'pong', name:'弹弹球', icon:'🏓', desc:'和 AI 打乒乓球，先得 7 分获胜。',
    hint:'↑ ↓ / W S 或上下拖动挡板 · AI 会失误', pad:'ud', noBest:true, scoreLabel:'比分',
    start(api){
      const PW = 12, PH = 84, PX = 24, AX = W - 24 - PW, WIN = 7;
      let py = (H-PH)/2, ay = (H-PH)/2, playerScore = 0, aiScore = 0, over = false;
      let ball = { x:W/2, y:H/2, vx:230, vy:150, r:8 };
      let aiTarget = (H - PH) / 2, aiThink = 0;
      const keys = {};
      function serve(dir){
        ball.x = W/2; ball.y = H/2;
        const a = rndf(-0.5, 0.5);
        const sp = 250;
        ball.vx = Math.cos(a) * sp * dir;
        ball.vy = Math.sin(a) * sp;
      }
      api.setScore('0 : 0', '比分');
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x,y) => { py = clamp(y - PH/2, 0, H - PH); } });
      api.loop(dt => {
        if (keys.ArrowUp || keys.KeyW) py -= 380*dt;
        if (keys.ArrowDown || keys.KeyS) py += 380*dt;
        py = clamp(py, 0, H - PH);
        // AI：会预判但也会看错，偶尔出现明显失误
        aiThink -= dt;
        if (aiThink <= 0){
          aiThink = rndf(0.12, 0.26);
          let pred = ball.y;
          if (ball.vx > 0){
            const tt = Math.max(0, (AX - ball.x) / Math.max(1, ball.vx));
            pred = ball.y + ball.vy * tt;
            const span = H - 2 * ball.r;
            let yy = ((pred - ball.r) % (2 * span) + 2 * span) % (2 * span);
            if (yy > span) yy = 2 * span - yy;
            pred = yy + ball.r;
          }
          const miss = Math.random() < 0.28;
          aiTarget = clamp(pred - PH / 2 + (miss ? rndf(-190, 190) : rndf(-55, 55)), 0, H - PH);
        }
        const aiSpeed = 235;
        if (ay < aiTarget) ay = Math.min(ay + aiSpeed*dt, aiTarget);
        else if (ay > aiTarget) ay = Math.max(ay - aiSpeed*dt, aiTarget);
        ay = clamp(ay, 0, H - PH);
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (ball.y - ball.r < 0){ ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
        if (ball.y + ball.r > H){ ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); }
        // 玩家挡板
        if (ball.vx < 0 && ball.x - ball.r <= PX + PW && ball.x + ball.r >= PX && ball.y >= py && ball.y <= py + PH){
          ball.x = PX + PW + ball.r;
          const hit = clamp((ball.y - (py + PH/2))/(PH/2), -1, 1);
          const sp = Math.min(480, Math.hypot(ball.vx, ball.vy) * 1.05);
          ball.vx = Math.cos(hit*0.9) * sp;
          ball.vy = Math.sin(hit*0.9) * sp;
        }
        // AI 挡板
        if (ball.vx > 0 && ball.x + ball.r >= AX && ball.x - ball.r <= AX + PW && ball.y >= ay && ball.y <= ay + PH){
          ball.x = AX - ball.r;
          const hit = clamp((ball.y - (ay + PH/2))/(PH/2), -1, 1);
          const sp = Math.min(480, Math.hypot(ball.vx, ball.vy) * 1.05);
          ball.vx = -Math.cos(hit*0.9) * sp;
          ball.vy = Math.sin(hit*0.9) * sp;
        }
        if (ball.x < -20){
          aiScore++; api.setScore(playerScore + ' : ' + aiScore, '比分');
          if (aiScore >= WIN){ over = true; api.finish('AI 获胜', '比分 ' + playerScore + ' : ' + aiScore, null); return; }
          serve(1);
        }
        if (ball.x > W + 20){
          playerScore++; api.setScore(playerScore + ' : ' + aiScore, '比分');
          if (playerScore >= WIN){ over = true; api.finish('🎉 你赢了！', '比分 ' + playerScore + ' : ' + aiScore, null); return; }
          serve(-1);
        }
        bg();
        ctx.fillStyle = '#141e38'; ctx.fillRect(0,0,W,H);
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 3; ctx.setLineDash([10,10]);
        ctx.beginPath(); ctx.moveTo(W/2,0); ctx.lineTo(W/2,H); ctx.stroke(); ctx.setLineDash([]);
        fillRR(PX, py, PW, PH, 6, '#22d3ee');
        fillRR(AX, ay, PW, PH, 6, '#f472b6');
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 7);
        ctx.fillStyle = '#fde047'; ctx.fill();
        ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
        txt(playerScore + ' : ' + aiScore, W/2, 22, 24, '#fff', 'center', 900);
      });
    }
  });

  // 14. 记忆序列
  add({
    id:'simon', name:'记忆序列', icon:'🎵', desc:'记住亮起的顺序，按得越来越长。',
    hint:'看一遍灯亮顺序，然后按同样顺序点击', unit:'关',
    start(api){
      const PADS = [
        { x:50, y:50, c:'#f87171', glow:'#fca5a5' },
        { x:248, y:50, c:'#fbbf24', glow:'#fde68a' },
        { x:50, y:248, c:'#34d399', glow:'#86efac' },
        { x:248, y:248, c:'#60a5fa', glow:'#93c5fd' }
      ];
      const SZ = 182;
      let seq = [], step = 0, roundNum = 0, playing = false, playIdx = 0, showIdx = -1, showT = 0;
      let userFlash = -1, userFlashT = 0, nextT = 0, over = false;
      function beginShow(){
        playing = true; playIdx = 0; showIdx = seq[0]; showT = 0.48;
      }
      function addStep(){
        seq.push(rnd(4));
        beginShow();
      }
      function drawPad(i, active){
        const p = PADS[i];
        fillRR(p.x, p.y, SZ, SZ, 26, active ? p.glow : p.c);
        if (active){ ctx.shadowColor = p.glow; ctx.shadowBlur = 26; rr(p.x,p.y,SZ,SZ,26); ctx.fill(); ctx.shadowBlur = 0; }
        else { fillRR(p.x + 10, p.y + 10, SZ - 20, 8, 4, 'rgba(255,255,255,.18)'); }
      }
      function draw(){
        bg();
        ctx.fillStyle = '#0e162b'; ctx.fillRect(0,0,W,H);
        for (let i = 0; i < 4; i++) drawPad(i, i === showIdx || i === userFlash);
        fillRR(178, 188, 124, 104, 22, 'rgba(13,19,36,.92)');
        txt(playing ? '看…' : (nextT > 0 ? '准备…' : '按顺序点'), 240, 222, 15, COL.muted);
        txt('第 ' + seq.length + ' 关', 240, 252, 22, '#fff');
      }
      api.setScore(0, '通关');
      addStep();
      api.onPointer({ down:(x,y) => {
        if (over || playing || nextT > 0) return;
        let hit = -1;
        for (let i = 0; i < 4; i++){
          const p = PADS[i];
          if (x >= p.x && x <= p.x+SZ && y >= p.y && y <= p.y+SZ) hit = i;
        }
        if (hit < 0) return;
        userFlash = hit; userFlashT = 0.14;
        if (hit === seq[step]){
          step++;
          if (step === seq.length){
            roundNum = seq.length;
            api.setScore(roundNum, '通关');
            playing = false; step = 0; nextT = 0.55;
          }
        } else {
          over = true;
          api.finish('按错了！', '你记住了 ' + (seq.length - 1) + ' 步', Math.max(0, seq.length - 1));
        }
      }});
      api.loop(dt => {
        if (over) return;
        if (userFlashT > 0){ userFlashT -= dt; if (userFlashT <= 0) userFlash = -1; }
        if (nextT > 0){
          nextT -= dt;
          if (nextT <= 0){ nextT = 0; addStep(); }
        } else if (playing){
          showT -= dt;
          if (showT <= 0){
            if (showIdx >= 0){ showIdx = -1; showT = 0.16; }
            else {
              playIdx++;
              if (playIdx < seq.length){ showIdx = seq[playIdx]; showT = 0.48; }
              else { playing = false; showIdx = -1; step = 0; }
            }
          }
        }
        draw();
      });
    }
  });

  // 15. 数字华容道
  add({
    id:'slide15', name:'数字华容道', icon:'🧩', desc:'滑动数字块，把 1～8 按顺序拼好。',
    hint:'点击空格旁边的数字块滑动', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const N = 3, SZ = 136, GAP = 8, M = (W - N*SZ - (N-1)*GAP)/2;
      let board = [1,2,3,4,5,6,7,8,0], moves = 0, won = false;
      function solved(){ return board.every((v,i) => v === (i === 8 ? 0 : i+1)); }
      function shuffle(){
        let blank = 8, prev = -1;
        for (let k = 0; k < 220; k++){
          const r = Math.floor(blank/3), c = blank % 3;
          const cand = [];
          if (r > 0) cand.push(blank - 3);
          if (r < 2) cand.push(blank + 3);
          if (c > 0) cand.push(blank - 1);
          if (c < 2) cand.push(blank + 1);
          const opts = cand.filter(x => x !== prev);
          const ni = opts[rnd(opts.length)];
          prev = blank;
          board[blank] = board[ni]; board[ni] = 0; blank = ni;
        }
        if (solved()) shuffle();
      }
      shuffle();
      api.setScore(0,'步数');
      function draw(){
        bg();
        fillRR(M-10, M-10, N*SZ + (N-1)*GAP + 20, N*SZ + (N-1)*GAP + 20, 20, '#131c33');
        for (let i = 0; i < 9; i++){
          const r = Math.floor(i/N), c = i % N;
          const x = M + c*(SZ+GAP), y = M + r*(SZ+GAP);
          const v = board[i];
          if (!v){ fillRR(x, y, SZ, SZ, 16, 'rgba(255,255,255,.04)'); continue; }
          const hue = 190 + v * 12;
          fillRR(x, y, SZ, SZ, 16, 'hsl(' + hue + ',55%,52%)');
          fillRR(x+6, y+6, SZ-12, 10, 6, 'rgba(255,255,255,.22)');
          txt(v, x + SZ/2, y + SZ/2 + 2, 52, '#fff', 'center', 900);
        }
        txt('点击空格旁边的数字', W/2, 16, 12, COL.muted);
      }
      api.onPointer({ down:(x,y) => {
        if (won) return;
        const c = Math.floor((x - M)/(SZ+GAP)), r = Math.floor((y - M)/(SZ+GAP));
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const x0 = M + c*(SZ+GAP), y0 = M + r*(SZ+GAP);
        if (x > x0 + SZ || y > y0 + SZ) return;
        const i = r*N + c;
        if (!board[i]) return;
        const blank = board.indexOf(0);
        const br = Math.floor(blank/N), bc = blank % N;
        if (Math.abs(br - r) + Math.abs(bc - c) !== 1) return;
        board[blank] = board[i]; board[i] = 0; moves++;
        api.setScore(moves,'步数');
        draw();
        if (solved()){ won = true; api.finish('🎉 拼好了！', '用了 ' + moves + ' 步', moves); }
      }});
      draw();
    }
  });

  // 16. 推箱子
  add({
    id:'sokoban', name:'推箱子', icon:'📦', desc:'把所有箱子推到目标点上，注意别把箱子推死。',
    hint:'方向键 / WASD / 方向按钮移动，碰到箱子就会推动它', pad:'dpad',
    lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const MAP = [
        '########',
        '#      #',
        '# . $  #',
        '#   @  #',
        '#  . $ #',
        '#      #',
        '#      #',
        '########'
      ];
      const N = 8, CELL = 56, M = 16;
      let walls = new Set(), goals = [], boxes = [], player = {r:0,c:0}, moves = 0, won = false;
      MAP.forEach((row, r) => row.split('').forEach((ch, c) => {
        if (ch === '#') walls.add(r + ',' + c);
        else if (ch === '.') goals.push({r,c});
        else if (ch === '$') boxes.push({r,c});
        else if (ch === '@') player = {r,c};
        else if (ch === '*'){ boxes.push({r,c}); goals.push({r,c}); }
        else if (ch === '+'){ player = {r,c}; goals.push({r,c}); }
      }));
      const isWall = (r,c) => r < 0 || r >= N || c < 0 || c >= N || walls.has(r + ',' + c);
      const boxAt = (r,c) => boxes.findIndex(b => b.r === r && b.c === c);
      const onGoal = (r,c) => goals.some(g => g.r === r && g.c === c);
      function resetScore(){ api.setScore(0,'步数'); }
      function move(dr, dc){
        if (won) return;
        const nr = player.r + dr, nc = player.c + dc;
        if (isWall(nr,nc)) return;
        const bi = boxAt(nr,nc);
        if (bi >= 0){
          const tr = nr + dr, tc = nc + dc;
          if (isWall(tr,tc) || boxAt(tr,tc) >= 0) return;
          boxes[bi] = {r:tr, c:tc};
        }
        player.r = nr; player.c = nc;
        moves++;
        api.setScore(moves,'步数');
        draw();
        if (goals.every(g => boxAt(g.r, g.c) >= 0)){
          won = true;
          api.finish('🎉 箱子都归位了！', '用了 ' + moves + ' 步', moves);
        }
      }
      function draw(){
        bg();
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          const x = M + c*CELL, y = M + r*CELL;
          if (walls.has(r + ',' + c)){
            fillRR(x+1, y+1, CELL-2, CELL-2, 8, '#243252');
            fillRR(x+4, y+4, CELL-8, 6, 3, 'rgba(255,255,255,.08)');
          } else {
            fillRR(x+1, y+1, CELL-2, CELL-2, 8, ((r+c)%2 ? '#121b31' : '#0f172a'));
            if (onGoal(r,c)){
              ctx.beginPath(); ctx.arc(x + CELL/2, y + CELL/2, 9, 0, 7);
              ctx.fillStyle = 'rgba(52,211,153,.28)'; ctx.fill();
              ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5; ctx.stroke();
            }
          }
        }
        boxes.forEach(b => {
          const x = M + b.c*CELL, y = M + b.r*CELL;
          const ok = onGoal(b.r,b.c);
          fillRR(x+7, y+5, CELL-14, CELL-12, 8, ok ? '#fbbf24' : '#b06a2c');
          fillRR(x+11, y+9, CELL-22, 8, 4, ok ? '#fde68a' : '#d98b45');
          ctx.strokeStyle = ok ? '#fef3c7' : '#7c3f16'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x+14, y+14); ctx.lineTo(x+CELL-14, y+CELL-14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x+CELL-14, y+14); ctx.lineTo(x+14, y+CELL-14); ctx.stroke();
        });
        const px = M + player.c*CELL, py = M + player.r*CELL;
        ctx.beginPath(); ctx.arc(px + CELL/2, py + CELL/2, 17, 0, 7); ctx.fillStyle = '#5b8cff'; ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(px + CELL/2 - 6, py + CELL/2 - 3, 3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(px + CELL/2 + 6, py + CELL/2 - 3, 3, 0, 7); ctx.fill();
        ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px + CELL/2, py + CELL/2 + 2, 7, 0.2, Math.PI - 0.2); ctx.stroke();
      }
      api.onKey((code, down) => {
        if (!down) return;
        if (code === 'ArrowUp' || code === 'KeyW') move(-1,0);
        else if (code === 'ArrowDown' || code === 'KeyS') move(1,0);
        else if (code === 'ArrowLeft' || code === 'KeyA') move(0,-1);
        else if (code === 'ArrowRight' || code === 'KeyD') move(0,1);
      });
      resetScore();
      draw();
    }
  });

  // 17. 像素鸟
  add({
    id:'flappy', name:'像素鸟', icon:'🐤', desc:'点击或按键让小鸟飞起来，穿过管道。',
    hint:'点击屏幕 / 空格 / ↑ 让小鸟向上飞', pad:'up', unit:'分',
    start(api){
      const GROUND = 70, PIPE_W = 70, GAP = 155, SPEED = 155;
      let bird = { x:120, y:220, vy:0, r:16 };
      let pipes = [], score = 0, started = false, dead = false, spawnT = 0, groundX = 0, clouds = [{x:80,y:80,s:.7},{x:320,y:140,s:.5},{x:220,y:50,s:.9}];
      function flap(){
        if (dead) return;
        if (!started) started = true;
        bird.vy = -290;
      }
      api.onPointer({ down:() => flap() });
      api.onKey((code, down) => {
        if (!down) return;
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') flap();
      });
      api.setScore(0);
      function spawnPipe(){
        const minY = 90, maxY = H - GROUND - GAP - 90;
        const gy = rndf(minY, maxY);
        pipes.push({ x:W + 20, gy, passed:false });
      }
      api.loop(dt => {
        if (dead) return;
        groundX = (groundX - SPEED*dt) % 36;
        clouds.forEach(c => { c.x -= SPEED * 0.15 * c.s * dt; if (c.x < -70) { c.x = W + 60; c.y = rndf(30, 170); } });
        if (!started){
          bird.y = 220 + Math.sin(performance.now()/350) * 8;
        } else {
          bird.vy += 1150 * dt;
          bird.y += bird.vy * dt;
          spawnT -= dt;
          if (spawnT <= 0){ spawnPipe(); spawnT = 1.55; }
          pipes.forEach(p => p.x -= SPEED * dt);
          for (const p of pipes){
            if (!p.passed && p.x + PIPE_W < bird.x - bird.r){ p.passed = true; score++; api.setScore(score); }
            if (bird.x + bird.r > p.x && bird.x - bird.r < p.x + PIPE_W && (bird.y - bird.r < p.gy || bird.y + bird.r > p.gy + GAP)){
              dead = true;
              api.finish('撞到管道了！', '穿过了 ' + score + ' 根管道', score);
              return;
            }
          }
          pipes = pipes.filter(p => p.x + PIPE_W > -10);
          if (bird.y + bird.r >= H - GROUND){
            dead = true; bird.y = H - GROUND - bird.r;
            api.finish('掉到地上了！', '穿过了 ' + score + ' 根管道', score);
            return;
          }
          if (bird.y - bird.r < 0){ bird.y = bird.r; bird.vy = 0; }
        }
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#38bdf8'); g.addColorStop(0.7,'#bae6fd'); g.addColorStop(1,'#e0f2fe');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        clouds.forEach(c => {
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          ctx.beginPath(); ctx.arc(c.x, c.y, 30*c.s, 0, 7); ctx.arc(c.x+28*c.s, c.y+6*c.s, 22*c.s, 0, 7); ctx.arc(c.x-26*c.s, c.y+8*c.s, 20*c.s, 0, 7); ctx.fill();
        });
        // 管道
        pipes.forEach(p => {
          const bottomY = p.gy + GAP;
          const col = ctx.createLinearGradient(p.x,0,p.x+PIPE_W,0);
          col.addColorStop(0,'#16a34a'); col.addColorStop(0.45,'#4ade80'); col.addColorStop(1,'#15803d');
          ctx.fillStyle = col;
          ctx.fillRect(p.x, 0, PIPE_W, p.gy);
          ctx.fillRect(p.x, bottomY, PIPE_W, H - GROUND - bottomY);
          fillRR(p.x - 6, p.gy - 24, PIPE_W + 12, 26, 6, '#22c55e');
          fillRR(p.x - 6, bottomY - 2, PIPE_W + 12, 26, 6, '#22c55e');
          ctx.strokeStyle = 'rgba(6,78,59,.4)'; ctx.lineWidth = 2;
          ctx.strokeRect(p.x, 0, PIPE_W, p.gy);
          ctx.strokeRect(p.x, bottomY, PIPE_W, H - GROUND - bottomY);
        });
        // 地面
        ctx.fillStyle = '#84cc16'; ctx.fillRect(0, H - GROUND, W, 14);
        ctx.fillStyle = '#d9a066'; ctx.fillRect(0, H - GROUND + 14, W, GROUND - 14);
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        for (let x = groundX; x < W; x += 36) ctx.fillRect(x, H - GROUND + 14, 18, 8);
        // 小鸟
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.rotate(clamp(bird.vy / 600, -0.5, 0.7));
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.ellipse(0, 0, 19, 15, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.ellipse(-5, 3, 10, 7, -0.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(8, -5, 6, 0, 7); ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(10, -5, 2.8, 0, 7); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(29, 4); ctx.lineTo(17, 8); ctx.closePath(); ctx.fill();
        ctx.restore();
        txt(score, W/2, 48, 36, '#fff', 'center', 900);
        if (!started) txt('点击 / 空格 起飞', W/2, 140, 15, 'rgba(15,23,42,.7)');
      });
    }
  });

  // 18. 打地鼠
  add({
    id:'whack', name:'打地鼠', icon:'🔨', desc:'30 秒内看到地鼠就敲它，看你能打中几只。',
    hint:'地鼠冒头时点击 / 触摸它', unit:'只', scoreLabel:'得分',
    start(api){
      let holes = Array.from({length:9}, () => ({ mole:false, life:0, anim:0 }));
      let score = 0, timeLeft = 30, spawnT = 0.3, over = false;
      const CELL = 140, M = 30;
      function center(i){
        const r = Math.floor(i/3), c = i % 3;
        return { x:M + c*CELL + CELL/2, y:M + r*CELL + CELL/2 };
      }
      api.setScore(0);
      api.onPointer({ down:(x,y) => {
        if (over) return;
        for (let i = 0; i < 9; i++){
          const p = center(i);
          if (dist(x,y,p.x,p.y) < 62 && holes[i].mole){
            holes[i].mole = false; holes[i].life = 0; holes[i].anim = 0.25;
            score++; api.setScore(score);
            break;
          }
        }
      }});
      api.loop(dt => {
        if (over) return;
        timeLeft -= dt;
        if (timeLeft <= 0){
          over = true;
          api.finish('时间到！', '你敲中了 ' + score + ' 只地鼠', score);
          return;
        }
        spawnT -= dt;
        if (spawnT <= 0){
          const empty = [];
          holes.forEach((h,i) => { if (!h.mole) empty.push(i); });
          if (empty.length){
            const i = empty[rnd(empty.length)];
            holes[i].mole = true; holes[i].life = Math.max(0.45, 0.85 - score * 0.008);
          }
          spawnT = Math.max(0.28, 0.55 - score * 0.006);
        }
        holes.forEach(h => {
          if (h.mole){ h.life -= dt; if (h.life <= 0) h.mole = false; }
          if (h.anim > 0) h.anim -= dt;
        });
        const g = ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,'#166534'); g.addColorStop(1,'#14532d');
        ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        holes.forEach((h,i) => {
          const p = center(i);
          // 洞
          ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 58, 38, 0, 0, 7);
          ctx.fillStyle = '#0b2a16'; ctx.fill();
          ctx.strokeStyle = 'rgba(134,239,172,.25)'; ctx.lineWidth = 4; ctx.stroke();
          if (h.mole){
            const pop = clamp(h.life * 5, 0, 1);
            emoji('🐹', p.x, p.y - 18 + (1-pop)*40, 62);
            if (h.anim > 0) txt('+1', p.x, p.y - 74, 20, '#fde047');
          } else if (h.anim > 0){
            txt('💥', p.x, p.y - 10, 34);
          }
        });
        fillRR(14, 12, 190, 34, 17, 'rgba(0,0,0,.35)');
        txt('⏱ ' + Math.max(0, timeLeft).toFixed(1) + 's', 109, 30, 17, '#fff');
        fillRR(W-154, 12, 140, 34, 17, 'rgba(0,0,0,.35)');
        txt('得分 ' + score, W-84, 30, 15, '#fde047');
      });
    }
  });

  // 19. 反应测试
  add({
    id:'reaction', name:'反应测试', icon:'⚡', desc:'变绿瞬间立刻点击，看看你的反应有多快。',
    hint:'等屏幕变绿后马上点击 / 触摸', lowerBetter:true, unit:'ms', scoreLabel:'反应(ms)', noScoreLine:true,
    start(api){
      let phase = 'wait', timer = 0, waitFor = rndf(1.4, 3.6), readyAt = 0, over = false;
      api.setScore('—', '反应(ms)');
      function resultBg(){
        bg();
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#12233a');
        g.addColorStop(1, '#0d1324');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(52,211,153,.12)'; ctx.lineWidth = 2;
        for (let i = 0; i < 7; i++){
          ctx.beginPath();
          ctx.arc(W/2, H/2, 60 + i * 38, 0, 7);
          ctx.stroke();
        }
      }
      api.onPointer({ down:() => {
        if (over) return;
        if (phase === 'ready'){
          over = true;
          const ms = Math.max(1, Math.round(performance.now() - readyAt));
          api.setScore(ms, '反应(ms)');
          resultBg();
          api.finish('⚡ ' + ms + ' ms', ms < 200 ? '闪电般的反应！' : ms < 300 ? '非常快！' : '还不错，再来试试？', ms);
        } else if (phase === 'wait'){
          over = true;
          resultBg();
          api.finish('太早了！', '还没变绿就点了，再来一次吧', null);
        }
      }});
      api.loop(dt => {
        if (over) return;
        if (phase === 'wait'){
          timer += dt;
          if (timer >= waitFor){ phase = 'ready'; readyAt = performance.now(); }
        }
        bg();
        ctx.fillStyle = phase === 'ready' ? '#059669' : '#7f1d1d';
        ctx.fillRect(0,0,W,H);
        if (phase === 'wait'){
          ctx.fillStyle = 'rgba(255,255,255,.06)';
          ctx.beginPath(); ctx.arc(W/2, H/2, 150, 0, 7); ctx.fill();
          txt('等待变绿…', W/2, H/2 - 8, 36, '#fff');
          txt('不要提前点哦', W/2, H/2 + 42, 15, 'rgba(255,255,255,.65)');
        } else {
          ctx.fillStyle = 'rgba(255,255,255,.12)';
          ctx.beginPath(); ctx.arc(W/2, H/2, 150, 0, 7); ctx.fill();
          txt('点！', W/2, H/2 - 6, 66, '#fff');
          txt('越快越好', W/2, H/2 + 62, 15, 'rgba(255,255,255,.75)');
        }
      });
    }
  });

  // 20. 点灯游戏
  add({
    id:'lights', name:'点灯游戏', icon:'💡', desc:'每次点击会翻转自己和上下左右的灯，把所有灯熄灭。',
    hint:'点击灯格翻转十字，全部熄灭即过关', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const N = 5, CELL = 80, GAP = 8, M = 24;
      let lights = Array(N*N).fill(false), moves = 0, won = false;
      function toggle(i){
        const r = Math.floor(i/N), c = i % N;
        [[0,0],[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc]) => {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) lights[rr*N+cc] = !lights[rr*N+cc];
        });
      }
      function scramble(){
        do {
          lights = Array(N*N).fill(false);
          for (let k = 0; k < 12; k++) toggle(rnd(N*N));
        } while (!lights.some(Boolean));
      }
      function draw(){
        bg();
        for (let i = 0; i < N*N; i++){
          const r = Math.floor(i/N), c = i % N;
          const x = M + c*(CELL+GAP), y = M + r*(CELL+GAP);
          if (lights[i]){
            ctx.save();
            ctx.shadowColor = '#fde047'; ctx.shadowBlur = 22;
            fillRR(x, y, CELL, CELL, 14, '#facc15');
            ctx.restore();
            fillRR(x+6, y+6, CELL-12, 8, 4, 'rgba(255,255,255,.45)');
            txt('💡', x + CELL/2, y + CELL/2 + 2, 34);
          } else {
            fillRR(x, y, CELL, CELL, 14, '#1e293b');
            fillRR(x+4, y+4, CELL-8, CELL-8, 10, '#172033');
            ctx.strokeStyle = 'rgba(148,163,184,.28)'; ctx.lineWidth = 2;
            rr(x+18, y+18, CELL-36, CELL-36, 8); ctx.stroke();
          }
        }
      }
      scramble();
      api.setScore(0,'步数');
      api.onPointer({ down:(x,y) => {
        if (won) return;
        const c = Math.floor((x - M)/(CELL+GAP)), r = Math.floor((y - M)/(CELL+GAP));
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const x0 = M + c*(CELL+GAP), y0 = M + r*(CELL+GAP);
        if (x > x0 + CELL || y > y0 + CELL) return;
        toggle(r*N+c); moves++; api.setScore(moves,'步数');
        draw();
        if (lights.every(v => !v)){
          won = true;
          api.finish('🎉 全部熄灭！', '用了 ' + moves + ' 步', moves);
        }
      }});
      draw();
    }
  });

  // 21. 猜拳
  add({
    id:'rps', name:'猜拳', icon:'✊', desc:'石头剪刀布，先赢 5 局获胜。',
    hint:'点下面的按钮出拳 · AI 随机出招', noBest:true, scoreLabel:'比分',
    start(api){
      let ps = 0, as = 0, player = -1, ai = -1, msg = '第一局开始！', over = false;
      const HANDS = ['✊','✌️','✋'];
      function choose(i){
        if (over) return;
        player = i; ai = rnd(3);
        if ((i === 0 && ai === 1) || (i === 1 && ai === 2) || (i === 2 && ai === 0)){ ps++; msg = '你赢了！'; }
        else if (i === ai){ msg = '平局'; }
        else { as++; msg = 'AI 赢了'; }
        api.setScore(ps + ' : ' + as, '比分');
        if (ps >= 5 || as >= 5){
          over = true;
          api.finish(ps >= 5 ? '🎉 你获胜！' : '😢 AI 获胜', '比分 ' + ps + ' : ' + as, null);
        }
      }
      api.addButton('✊ 石头', () => choose(0));
      api.addButton('✌️ 剪刀', () => choose(1));
      api.addButton('✋ 布', () => choose(2));
      api.loop(() => {
        bg();
        txt('石头剪刀布', W/2, 52, 30, COL.text);
        txt(player >= 0 ? HANDS[player] : '❔', 150, 200, 88);
        txt('VS', W/2, 200, 28, COL.muted);
        txt(ai >= 0 ? HANDS[ai] : '❔', 330, 200, 88);
        txt(msg, W/2, 310, 22, COL.yellow);
        txt('你 ' + ps + '  :  ' + as + ' AI', W/2, 370, 20, COL.muted);
      });
    }
  });

  // 22. 数字快算
  add({
    id:'math', name:'数字快算', icon:'🧮', desc:'30 秒内答对更多口算题，答错会扣时间。',
    hint:'点击正确答案', unit:'分', scoreLabel:'得分',
    start(api){
      let score = 0, time = 30, ans = 0, opts = [], flash = 0, over = false;
      const BOXES = [{x:35,y:185,w:190,h:95},{x:255,y:185,w:190,h:95},{x:35,y:300,w:190,h:95},{x:255,y:300,w:190,h:95}];
      function gen(){
        let a, b, op, val;
        const kind = rnd(3);
        if (kind === 0){ a = 10 + rnd(40); b = 10 + rnd(40); op = '+'; val = a + b; }
        else if (kind === 1){ a = 20 + rnd(50); b = 1 + rnd(a - 1); op = '−'; val = a - b; }
        else { a = 2 + rnd(10); b = 2 + rnd(10); op = '×'; val = a * b; }
        ans = val; opts = [val];
        while (opts.length < 4){
          const d = val + (rnd(2) ? 1 : -1) * (1 + rnd(12));
          if (d > 0 && !opts.includes(d)) opts.push(d);
        }
        for (let i = opts.length - 1; i > 0; i--){ const j = rnd(i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
        api.setScore(score, '得分');
        return { text: a + ' ' + op + ' ' + b + ' = ?', value: val };
      }
      let q = gen();
      api.onPointer({ down:(x, y) => {
        if (over) return;
        for (let i = 0; i < 4; i++){
          const b = BOXES[i];
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h){
            if (opts[i] === ans){ score++; flash = 0.25; }
            else { time = Math.max(0, time - 2); flash = -0.25; }
            q = gen();
            return;
          }
        }
      }});
      api.loop(dt => {
        if (over) return;
        time -= dt;
        if (time <= 0){ time = 0; over = true; api.finish('⏰ 时间到', '答对了 ' + score + ' 题', score); return; }
        if (flash > 0) flash -= dt; else if (flash < 0) flash += dt;
        bg();
        if (flash > 0) ctx.fillStyle = 'rgba(52,211,153,.06)', ctx.fillRect(0,0,W,H);
        if (flash < 0) ctx.fillStyle = 'rgba(248,113,113,.06)', ctx.fillRect(0,0,W,H);
        txt('⏱ ' + Math.ceil(time) + 's', W/2, 40, 20, COL.muted);
        txt(q.text, W/2, 115, 44, COL.text, null, 800);
        for (let i = 0; i < 4; i++){
          const b = BOXES[i];
          fillRR(b.x, b.y, b.w, b.h, 16, '#1a2746');
          fillRR(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 12, '#223355');
          txt(opts[i], b.x + b.w/2, b.y + b.h/2, 34, COL.text);
        }
      });
    }
  });

  // 23. 走迷宫
  add({
    id:'maze', name:'走迷宫', icon:'🐭', desc:'用方向键走出迷宫，用时越短越好。',
    hint:'方向键 / WASD / 滑动 / 方向键按钮移动', pad:'dpad', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const N = 15, CELL = 30, M = 15;
      const grid = Array.from({length:N}, () => Array(N).fill(1));
      function carve(r, c){
        grid[r][c] = 0;
        const dirs = [[0,2],[0,-2],[2,0],[-2,0]].sort(() => Math.random() - 0.5);
        for (const [dr, dc] of dirs){
          const nr = r + dr, nc = c + dc;
          if (nr > 0 && nr < N-1 && nc > 0 && nc < N-1 && grid[nr][nc] === 1){
            grid[r + dr/2][c + dc/2] = 0;
            carve(nr, nc);
          }
        }
      }
      carve(1, 1);
      grid[13][13] = 0;
      let pr = 1, pc = 1, steps = 0, over = false;
      function move(dr, dc){
        if (over) return;
        const nr = pr + dr, nc = pc + dc;
        if (nr < 0 || nr >= N || nc < 0 || nc >= N || grid[nr][nc] === 1) return;
        pr = nr; pc = nc; steps++;
        api.setScore(steps, '步数');
        if (pr === 13 && pc === 13){
          over = true;
          api.finish('🎉 走出迷宫！', '用了 ' + steps + ' 步', steps);
        }
      }
      api.onKey((code, down) => {
        if (!down) return;
        if (code === 'ArrowUp' || code === 'KeyW') move(-1, 0);
        if (code === 'ArrowDown' || code === 'KeyS') move(1, 0);
        if (code === 'ArrowLeft' || code === 'KeyA') move(0, -1);
        if (code === 'ArrowRight' || code === 'KeyD') move(0, 1);
      });
      api.onSwipe(d => {
        if (d === 'up') move(-1,0); else if (d === 'down') move(1,0);
        else if (d === 'left') move(0,-1); else move(0,1);
      });
      api.setScore(0, '步数');
      api.loop(() => {
        bg();
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++){
          const x = M + c * CELL, y = M + r * CELL;
          fillRR(x, y, CELL, CELL, 2, grid[r][c] ? '#25345a' : '#10182d');
        }
        emoji('🏁', M + 13*CELL + CELL/2, M + 13*CELL + CELL/2, 24);
        emoji('🐭', M + pc*CELL + CELL/2, M + pr*CELL + CELL/2, 24);
      });
    }
  });

  // 24. 像素跑酷
  add({
    id:'runner', name:'像素跑酷', icon:'🏃', desc:'跳过仙人掌，跑得越远越好。',
    hint:'空格 / ↑ / 点击跳跃', pad:'up', unit:'米', scoreLabel:'距离',
    start(api){
      const ground = 395;
      let y = ground, vy = 0, onGround = true, obs = [], spawn = 0, dist = 0, speed = 260, over = false;
      function jump(){ if (onGround && !over){ vy = -430; onGround = false; } }
      api.onKey((code, down) => { if (down && (code === 'Space' || code === 'ArrowUp' || code === 'KeyW')) jump(); });
      api.onPointer({ down:jump });
      api.setScore(0, '距离');
      api.loop(dt => {
        if (over) return;
        speed += dt * 5;
        dist += speed * dt;
        spawn -= dt;
        if (spawn <= 0){
          obs.push({ x: W + 40, w: 24 + rnd(16), h: 34 + rnd(26) });
          spawn = rndf(0.85, 1.35) * Math.max(0.65, 260 / speed);
        }
        if (!onGround){ vy += 1200 * dt; y += vy * dt; if (y >= ground){ y = ground; vy = 0; onGround = true; } }
        for (const o of obs){
          o.x -= speed * dt;
          if (o.x < 95 && o.x + o.w > 72 && y > ground - o.h - 6){
            over = true;
            api.finish('💥 撞到了！', '跑了 ' + Math.floor(dist / 10) + ' 米', Math.floor(dist / 10));
            return;
          }
        }
        obs = obs.filter(o => o.x > -60);
        api.setScore(Math.floor(dist / 10), '距离');
        bg();
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#17233f'); g.addColorStop(1, '#0d1324');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#1f3358'; ctx.fillRect(0, ground, W, H - ground);
        ctx.fillStyle = '#334e7c'; ctx.fillRect(0, ground, W, 4);
        for (const o of obs) fillRR(o.x, ground - o.h, o.w, o.h, 6, '#34d399');
        emoji('🏃', 76, y - 24, 42);
        txt('距离 ' + Math.floor(dist / 10) + 'm', W/2, 28, 16, COL.muted);
      });
    }
  });

  // 25. 躲避激光
  add({
    id:'laser', name:'躲避激光', icon:'🔥', desc:'左右移动，躲开从天而降的激光，坚持 30 秒。',
    hint:'← → / A D / 拖动屏幕 / 左右按钮', pad:'lr', unit:'秒', scoreLabel:'存活',
    start(api){
      let px = W/2, t = 0, beams = [], spawn = 0.4, over = false;
      const keys = {};
      api.onKey((code, down) => { keys[code] = down; });
      api.onPointer({ move:(x) => { px = clamp(x, 18, W - 18); } });
      api.setScore('0.0', '存活');
      api.loop(dt => {
        if (over) return;
        t += dt;
        if (keys.ArrowLeft || keys.KeyA) px -= 330 * dt;
        if (keys.ArrowRight || keys.KeyD) px += 330 * dt;
        px = clamp(px, 18, W - 18);
        spawn -= dt;
        if (spawn <= 0){
          beams.push({ x: rndf(30, W - 30), w: rndf(14, 30), y: -70, vy: 250 + t * 5 });
          spawn = rndf(0.28, 0.55) * Math.max(0.6, 1 - t * 0.01);
        }
        for (const b of beams){
          b.y += b.vy * dt;
          if (b.y + 70 > 395 && Math.abs(px - b.x) < b.w / 2 + 10){
            over = true;
            api.finish('🔥 被激光击中了', '坚持了 ' + t.toFixed(1) + ' 秒', Math.min(30, Math.round(t * 10) / 10));
            return;
          }
        }
        beams = beams.filter(b => b.y < H + 80);
        api.setScore(t.toFixed(1), '存活');
        if (t >= 30){
          over = true;
          api.finish('🎉 成功躲过激光！', '坚持满 30 秒', 30);
          return;
        }
        bg();
        ctx.fillStyle = '#111a30'; ctx.fillRect(0, 0, W, H);
        for (const b of beams){
          ctx.fillStyle = 'rgba(248,113,113,.18)'; ctx.fillRect(b.x - b.w/2 - 4, 0, b.w + 8, H);
          ctx.fillStyle = '#f87171'; ctx.fillRect(b.x - b.w/2, b.y, b.w, 70);
          ctx.fillStyle = '#fecaca'; ctx.fillRect(b.x - b.w/4, b.y, b.w/2, 70);
        }
        emoji('🧍', px, 405, 34);
        txt('坚持 ' + t.toFixed(1) + 's / 30s', W/2, 22, 15, COL.muted);
      });
    }
  });

  // 26. 打靶
  add({
    id:'target', name:'打靶', icon:'🎯', desc:'30 秒内点击移动靶，看看能打中多少。',
    hint:'点击 / 触摸靶子', unit:'分', scoreLabel:'得分',
    start(api){
      let targets = [], score = 0, time = 30, over = false;
      function spawn(){
        const r = rndf(20, 30);
        targets.push({ x: rndf(r + 20, W - r - 20), y: rndf(r + 70, H - r - 40), r,
          vx: rndf(45, 100) * (rnd(2) ? 1 : -1), vy: rndf(35, 80) * (rnd(2) ? 1 : -1) });
      }
      for (let i = 0; i < 3; i++) spawn();
      api.onPointer({ down:(x, y) => {
        if (over) return;
        for (let i = targets.length - 1; i >= 0; i--){
          if (dist(x, y, targets[i].x, targets[i].y) <= targets[i].r + 4){
            targets.splice(i, 1); spawn(); score++; api.setScore(score, '得分'); return;
          }
        }
      }});
      api.loop(dt => {
        if (over) return;
        time -= dt;
        if (time <= 0){ time = 0; over = true; api.finish('⏰ 时间到', '打中了 ' + score + ' 次', score); return; }
        for (const t of targets){
          t.x += t.vx * dt; t.y += t.vy * dt;
          if (t.x < t.r + 8 || t.x > W - t.r - 8){ t.vx *= -1; t.x = clamp(t.x, t.r + 8, W - t.r - 8); }
          if (t.y < t.r + 44 || t.y > H - t.r - 12){ t.vy *= -1; t.y = clamp(t.y, t.r + 44, H - t.r - 12); }
        }
        bg();
        for (const t of targets){
          ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fillStyle = '#f87171'; ctx.fill();
          ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.72, 0, 7); ctx.fillStyle = '#f8fafc'; ctx.fill();
          ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.44, 0, 7); ctx.fillStyle = '#f87171'; ctx.fill();
          ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.18, 0, 7); ctx.fillStyle = '#fde047'; ctx.fill();
        }
        txt('⏱ ' + Math.ceil(time) + 's', W/2, 24, 15, COL.muted);
      });
    }
  });

  // 27. 钓鱼
  add({
    id:'fish', name:'钓鱼', icon:'🎣', desc:'按住放下鱼钩，碰到鱼就收线，30 秒内钓更多。',
    hint:'按住屏幕 / 空格放下鱼钩，松开收线', pad:'up', unit:'条', scoreLabel:'钓到',
    start(api){
      let hookY = 100, holding = false, fish = [], score = 0, time = 30, spawn = 0.3, over = false;
      api.onPointer({ down:() => { holding = true; }, up:() => { holding = false; } });
      api.onKey((code, down) => { if (code === 'Space') holding = down; });
      api.setScore(0, '钓到');
      api.loop(dt => {
        if (over) return;
        time -= dt;
        if (time <= 0){ time = 0; over = true; api.finish('⏰ 时间到', '钓到了 ' + score + ' 条鱼', score); return; }
        hookY += (holding ? 230 : -170) * dt;
        hookY = clamp(hookY, 95, 430);
        spawn -= dt;
        if (spawn <= 0){
          fish.push({ x: W + 30, y: rndf(160, 420), v: rndf(55, 105) });
          spawn = rndf(0.65, 1.25);
        }
        for (const f of fish){
          f.x -= f.v * dt;
          if (!f.dead && Math.abs(f.x - 240) < 28 && Math.abs(f.y - hookY) < 24){
            f.dead = true; score++; api.setScore(score, '钓到');
          }
        }
        fish = fish.filter(f => !f.dead && f.x > -40);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#153b5c'); g.addColorStop(1, '#081b33');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(34,211,238,.08)'; ctx.fillRect(0, 70, W, 70);
        ctx.strokeStyle = 'rgba(226,232,240,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(240, 68); ctx.lineTo(240, hookY); ctx.stroke();
        emoji('🪝', 240, hookY + 4, 22);
        emoji('🚤', 240, 62, 42);
        for (const f of fish) emoji('🐟', f.x, f.y, 28);
        txt('⏱ ' + Math.ceil(time) + 's', W/2, 22, 15, COL.muted);
        txt('鱼 ' + score, W - 54, 22, 15, COL.text);
      });
    }
  });

  // 28. 拔河
  add({
    id:'tug', name:'拔河', icon:'🪢', desc:'快速按空格或点击，把绳子拉过中线。',
    hint:'连续按空格 / 快速点击屏幕', noBest:true, scoreLabel:'绳子',
    start(api){
      let rope = 0, t = 0, over = false;
      function pull(v){ if (!over) rope = clamp(rope + v, -100, 100); }
      api.onKey((code, down) => { if (down && (code === 'Space' || code === 'ArrowUp')) pull(9); });
      api.onPointer({ down:() => pull(9) });
      api.setScore(0, '绳子');
      api.loop(dt => {
        if (over) return;
        t += dt;
        rope -= (8.5 + Math.sin(t * 1.6) * 4) * dt;
        rope = clamp(rope, -100, 100);
        api.setScore(Math.round(rope), '绳子');
        if (rope >= 100){ over = true; api.finish('🎉 你赢下拔河！', '把 AI 拉了过来', Math.round(rope)); return; }
        if (rope <= -100){ over = true; api.finish('😢 被 AI 拉过去了', '再快一点！', Math.round(rope)); return; }
        bg();
        fillRR(40, 64, 400, 22, 11, '#1a2746');
        if (rope >= 0) fillRR(240, 64, rope * 2, 22, 11, '#34d399');
        else fillRR(240 + rope * 2, 64, -rope * 2, 22, 11, '#f87171');
        ctx.fillStyle = '#fff'; ctx.fillRect(236, 54, 8, 42);
        txt('你', 90, 140, 24, COL.cyan);
        emoji('🧑', 100, 220, 52);
        txt('AI', 390, 140, 24, COL.pink);
        emoji('🤖', 380, 220, 52);
        ctx.strokeStyle = '#d6a85f'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(120, 260); ctx.lineTo(360, 260); ctx.stroke();
        const markerX = 240 + rope * 1.1;
        emoji('🪢', markerX, 260, 36);
        txt('快速按空格 / 点击！', W/2, 400, 20, COL.muted);
      });
    }
  });

  // 29. 跳远
  add({
    id:'longjump', name:'跳远', icon:'🦘', desc:'按住蓄力，松开起跳，三次机会跳出最远距离。',
    hint:'按住屏幕 / 空格蓄力，松开起跳', pad:'up', unit:'米', scoreLabel:'最佳',
    start(api){
      let phase = 'ready', charge = 0, attempts = 0, best = 0, flyT = 0, power = 0, lastDist = 0, over = false;
      function startCharge(){ if (!over && phase === 'ready'){ phase = 'charge'; charge = 0; } }
      function release(){
        if (phase !== 'charge') return;
        phase = 'fly'; flyT = 0; power = charge;
      }
      api.onKey((code, down) => {
        if (code !== 'Space' && code !== 'ArrowUp') return;
        if (down) startCharge(); else release();
      });
      api.onPointer({ down:startCharge, up:release });
      api.setScore(0, '最佳');
      api.loop(dt => {
        if (over) return;
        if (phase === 'charge'){ charge = Math.min(1, charge + dt * 1.25); }
        if (phase === 'fly'){
          flyT += dt;
          if (flyT >= 0.72){
            lastDist = Math.round(170 + power * 230 + rndf(-8, 8));
            best = Math.max(best, lastDist);
            attempts++;
            api.setScore(best, '最佳');
            if (attempts >= 3){
              over = true;
              api.finish('🏁 跳远结束', '最佳成绩 ' + best + ' 米', best);
              return;
            }
            phase = 'ready'; charge = 0; flyT = 0; power = 0;
          }
        }
        bg();
        ctx.fillStyle = '#1a2746'; ctx.fillRect(0, 360, W, 120);
        ctx.fillStyle = '#d97706'; ctx.fillRect(30, 358, 420, 8);
        for (let i = 1; i <= 6; i++){
          const x = 30 + i * 60;
          ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x, 366, 2, 16);
          txt(i * 7, x, 398, 11, COL.muted);
        }
        let jx = 74, jy = 348;
        if (phase === 'fly'){
          const k = flyT / 0.72;
          jx = 74 + k * (130 + power * 200);
          jy = 348 - Math.sin(k * Math.PI) * (80 + power * 90);
        }
        emoji('🏃', jx, jy, 42);
        txt('第 ' + Math.min(3, attempts + 1) + ' / 3 次', 16, 26, 14, COL.muted, 'left');
        txt('最佳 ' + best + 'm', W - 16, 26, 14, COL.text, 'right');
        fillRR(70, 80, 340, 16, 8, '#1a2746');
        fillRR(70, 80, 340 * charge, 16, 8, '#5b8cff');
        txt(phase === 'charge' ? '蓄力中…松开起跳' : phase === 'fly' ? '飞行中…' : '按住蓄力，松开起跳', W/2, 118, 15, COL.muted);
        if (phase === 'ready' && lastDist) txt('上一跳 ' + lastDist + 'm', W/2, 146, 14, COL.yellow);
      });
    }
  });

  // 30. 投篮
  add({
    id:'basketball', name:'投篮', icon:'🏀', desc:'看准力度条按停，10 次投篮拿高分。',
    hint:'按空格 / 点击停止力度条', unit:'分', scoreLabel:'得分',
    start(api){
      let marker = 60, dir = 1, shots = 0, score = 0, last = '', flash = 0, over = false;
      function shoot(){
        if (over || shots >= 10) return;
        const d = Math.abs(marker - 240);
        const pts = d <= 18 ? 2 : (d <= 42 ? 1 : 0);
        score += pts; shots++; flash = 0.35;
        last = pts === 2 ? '空心入网 +2' : pts === 1 ? '擦板命中 +1' : '没进…';
        api.setScore(score, '得分');
        if (shots >= 10){ over = true; api.finish('🏀 投篮结束', '最终得分 ' + score, score); }
      }
      api.onPointer({ down:shoot });
      api.onKey((code, down) => { if (down && code === 'Space') shoot(); });
      api.loop(dt => {
        if (over) return;
        marker += dir * 330 * dt;
        if (marker > 430){ marker = 430; dir = -1; }
        if (marker < 50){ marker = 50; dir = 1; }
        if (flash > 0) flash -= dt;
        bg();
        // 篮筐
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(350, 170, 48, 15, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
        for (let i = -3; i <= 3; i++){
          ctx.beginPath(); ctx.moveTo(350 + i * 14, 180); ctx.lineTo(350 + i * 10, 235); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(302, 235); ctx.lineTo(398, 235); ctx.stroke();
        emoji('🏀', flash > 0 ? 350 : 120, flash > 0 ? 190 : 330, 46);
        fillRR(50, 390, 380, 22, 11, '#1a2746');
        fillRR(50, 390, marker - 50, 22, 11, '#5b8cff');
        fillRR(222, 386, 36, 30, 8, 'rgba(52,211,153,.85)');
        txt('第 ' + Math.min(10, shots + 1) + ' / 10 投', 16, 24, 14, COL.muted, 'left');
        txt(last, W/2, 110, 20, COL.yellow);
      });
    }
  });

  // 31. 点球大战
  add({
    id:'penalty', name:'点球大战', icon:'⚽', desc:'5 次点球，猜错方向就能骗过 AI 门将。',
    hint:'点击球门左 / 中 / 右区域射门', unit:'球', scoreLabel:'进球',
    start(api){
      let shots = 0, goals = 0, over = false, keeper = -1, last = '选一个方向射门';
      function shoot(zone){
        if (over || shots >= 5) return;
        keeper = rnd(3);
        const scored = zone !== keeper;
        if (scored) goals++;
        shots++;
        last = scored ? '⚽ 进球！' : '🧤 被门将扑出了！';
        api.setScore(goals, '进球');
        if (shots >= 5){ over = true; api.finish('🏁 点球结束', '5 罚 ' + goals + ' 中', goals); }
      }
      api.onPointer({ down:(x, y) => {
        if (y < 95 || y > 285) return;
        const zone = x < 195 ? 0 : (x < 285 ? 1 : 2);
        shoot(zone);
      }});
      api.loop(() => {
        bg();
        fillRR(70, 80, 340, 210, 10, '#0f2a1e');
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6;
        ctx.strokeRect(85, 95, 310, 190);
        ctx.lineWidth = 3;
        for (let i = 1; i < 3; i++){
          const x = 85 + i * 103;
          ctx.beginPath(); ctx.moveTo(x, 95); ctx.lineTo(x, 285); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(85, 95 + i * 64); ctx.lineTo(395, 95 + i * 64); ctx.stroke();
        }
        if (keeper >= 0) emoji('🧤', 135 + keeper * 105, 210, 44);
        emoji('⚽', 240, 340, 42);
        txt('第 ' + Math.min(5, shots + 1) + ' / 5 球', W/2, 34, 16, COL.muted);
        txt(last, W/2, 390, 20, COL.yellow);
        txt('进球 ' + goals, W/2, 430, 16, COL.text);
      });
    }
  });

  // 32. 二十一点
  add({
    id:'blackjack', name:'二十一点', icon:'🃏', desc:'尽量接近 21 点，但别超过。',
    hint:'点「要牌」继续拿牌，点「停牌」结束', noBest:true, scoreLabel:'点数',
    start(api){
      let player = [], dealer = [], over = false, revealed = false;
      function card(){ return 1 + rnd(11); }
      function total(arr){ return arr.reduce((s, v) => s + v, 0); }
      function start(){
        player = [card(), card()]; dealer = [card(), card()];
        api.setScore(total(player), '点数');
      }
      function hit(){
        if (over) return;
        player.push(card()); api.setScore(total(player), '点数');
        if (total(player) > 21){
          over = true; api.finish('💥 爆牌了', '你的点数 ' + total(player), null);
        }
      }
      function stand(){
        if (over) return;
        revealed = true;
        while (total(dealer) < 17) dealer.push(card());
        const p = total(player), d = total(dealer);
        let title = '🤝 平局', txt2 = '你 ' + p + ' : AI ' + d;
        if (d > 21 || p > d){ title = '🎉 你赢了！'; } else if (p < d){ title = '😢 AI 赢了'; }
        over = true;
        api.finish(title, txt2, null);
      }
      api.addButton('要牌', hit);
      api.addButton('停牌', stand);
      start();
      function drawCards(x, y, arr, hideSecond){
        arr.forEach((v, i) => {
          const cx = x + i * 38;
          fillRR(cx, y, 48, 66, 8, '#f8fafc');
          if (hideSecond && i === 1) txt('?', cx + 24, y + 33, 24, '#0f172a');
          else txt(v, cx + 24, y + 33, 24, '#0f172a');
        });
      }
      api.loop(() => {
        bg();
        txt('AI', 60, 60, 24, COL.pink);
        drawCards(60, 92, dealer, !revealed && !over);
        txt('你', 60, 240, 24, COL.cyan);
        drawCards(60, 272, player, false);
        txt('你的点数：' + total(player), 60, 380, 18, COL.text, 'left');
        txt('AI 点数：' + (revealed || over ? total(dealer) : '?'), 60, 410, 18, COL.muted, 'left');
      });
    }
  });

  // 33. 老虎机
  add({
    id:'slots', name:'老虎机', icon:'🎰', desc:'10 次机会，转到三个相同图案就能拿大奖。',
    hint:'点「转一次」或点击画面', unit:'分', scoreLabel:'得分',
    start(api){
      const SYMS = ['🍒','🔔','⭐','💎','🍋','7️⃣'];
      const N = SYMS.length;
      let pos = [0, 1, 2], startPos = [0, 0, 0], targetPos = [0, 0, 0];
      let durs = [0.9, 1.2, 1.5], stopped = [false, false, false], land = [0, 0, 0];
      let finalIdx = [0, 0, 0];
      let spins = 10, score = 0, last = '试试手气！', over = false;
      let spinning = false, spinT = 0, finishT = 0, flashT = 0, winKind = '', t = 0;
      let particles = [];
      let spinBtn = null;

      function updateBtn(){
        if (!spinBtn) return;
        spinBtn.disabled = spinning || finishT > 0 || over;
        spinBtn.textContent = (spinning || finishT > 0) ? '🎰 转动中…' : '🎰 转一次';
      }
      function burst(kind){
        const count = kind === 'triple' ? 48 : 22;
        for (let i = 0; i < count; i++){
          const a = rndf(0, Math.PI * 2), sp = rndf(80, 320);
          particles.push({
            x: W/2 + rndf(-60, 60), y: 226 + rndf(-20, 20),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
            r: rndf(2, 5), life: rndf(0.5, 1.1), max: 1.1,
            c: ['#fbbf24','#22d3ee','#f472b6','#34d399','#fff'][rnd(5)]
          });
        }
      }
      function evaluate(){
        const triple = finalIdx[0] === finalIdx[1] && finalIdx[1] === finalIdx[2];
        const pair = !triple && (finalIdx[0] === finalIdx[1] || finalIdx[1] === finalIdx[2] || finalIdx[0] === finalIdx[2]);
        if (triple){ score += 50; last = '💎 三个一样！+50'; winKind = 'triple'; flashT = 1.25; burst('triple'); }
        else if (pair){ score += 10; last = '两个一样 +10'; winKind = 'pair'; flashT = 0.85; burst('pair'); }
        else { last = '没中…'; winKind = ''; flashT = 0; }
        api.setScore(score, '得分');
        if (spins <= 0) finishT = 0.95;
        updateBtn();
      }
      function spin(){
        if (over || spinning || finishT > 0 || spins <= 0) return;
        spinning = true; spinT = 0; flashT = 0; winKind = ''; particles = [];
        last = '🎰 转动中…';
        spins--;
        finalIdx = [rnd(N), rnd(N), rnd(N)];
        for (let i = 0; i < 3; i++){
          startPos[i] = Math.round(pos[i]);
          const delta = ((finalIdx[i] - startPos[i]) % N + N) % N;
          targetPos[i] = startPos[i] + N * 10 + delta;
          durs[i] = 0.85 + i * 0.32 + rndf(0, 0.1);
          stopped[i] = false; land[i] = 0;
        }
        updateBtn();
      }
      spinBtn = api.addButton('🎰 转一次', spin);
      api.onPointer({ down:spin });
      api.setScore(0, '得分');

      api.loop(dt => {
        t += dt;
        if (spinning){
          spinT += dt;
          for (let i = 0; i < 3; i++){
            const p = Math.min(1, spinT / durs[i]);
            const e = 1 - Math.pow(1 - p, 4);
            pos[i] = startPos[i] + (targetPos[i] - startPos[i]) * e;
            if (p >= 1 && !stopped[i]){
              stopped[i] = true; pos[i] = targetPos[i]; land[i] = 0.35;
            }
          }
          if (spinT >= durs[2]){
            spinning = false;
            pos = targetPos.slice();
            evaluate();
          }
        }
        for (let i = 0; i < 3; i++) if (land[i] > 0) land[i] = Math.max(0, land[i] - dt);
        if (flashT > 0) flashT = Math.max(0, flashT - dt);
        if (finishT > 0){
          finishT -= dt;
          if (finishT <= 0){
            finishT = 0; over = true;
            api.finish('🎰 游戏结束', '最终得分 ' + score, score);
            return;
          }
        }
        for (const p of particles){
          p.life -= dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
        particles = particles.filter(p => p.life > 0);

        bg();
        // 整体中奖抖动
        const shake = flashT > 0 && winKind ? Math.sin(flashT * 70) * 3 * Math.min(1, flashT * 3) : 0;
        ctx.save();
        ctx.translate(shake, 0);

        // 顶部跑马灯
        for (let i = 0; i < 12; i++){
          const on = (Math.floor(t * 5) + i) % 3 === 0;
          ctx.beginPath(); ctx.arc(78 + i * 30, 132, 3.2, 0, 7);
          ctx.fillStyle = on ? '#fde047' : '#334155'; ctx.fill();
        }
        fillRR(50, 150, 380, 150, 20, '#1a2746');
        ctx.strokeStyle = flashT > 0 ? (winKind === 'triple' ? 'rgba(251,191,36,.9)' : 'rgba(34,211,238,.85)') : 'rgba(45,58,94,.8)';
        ctx.lineWidth = flashT > 0 ? 3 : 1.5;
        rr(50, 150, 380, 150, 20); ctx.stroke();

        for (let i = 0; i < 3; i++){
          const x = 72 + i * 120, y = 170, w = 104, h = 110;
          fillRR(x, y, w, h, 14, '#0b1020');
          ctx.save();
          rr(x + 2, y + 2, w - 4, h - 4, 12); ctx.clip();
          const cur = pos[i], base = Math.floor(cur), frac = cur - base;
          const bounce = land[i] > 0 ? Math.sin((0.35 - land[i]) * 55) * 4 * (land[i] / 0.35) : 0;
          for (let k = -2; k <= 2; k++){
            const idx = ((base + k) % N + N) % N;
            const cy = y + h / 2 + bounce + (k - frac) * 86;
            ctx.globalAlpha = Math.max(0, 1 - Math.abs(k - frac) * 0.3);
            emoji(SYMS[idx], x + w / 2, cy, 48);
          }
          ctx.globalAlpha = 1;
          ctx.restore();
          if (flashT > 0 && winKind){
            const pulse = 0.5 + 0.5 * Math.sin(flashT * 24);
            ctx.strokeStyle = winKind === 'triple'
              ? 'rgba(251,191,36,' + (0.45 + pulse * 0.5) + ')'
              : 'rgba(34,211,238,' + (0.4 + pulse * 0.45) + ')';
            ctx.lineWidth = 3;
            rr(x + 2, y + 2, w - 4, h - 4, 12); ctx.stroke();
          }
        }
        for (const p of particles){
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.5));
          ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        if (flashT > 0 && winKind){
          const pulse = 1 + Math.sin(flashT * 26) * 0.05;
          ctx.save(); ctx.translate(W/2, 350); ctx.scale(pulse, pulse);
          txt(last, 0, 0, 21, winKind === 'triple' ? '#fde047' : COL.cyan);
          ctx.restore();
        } else {
          txt(last, W/2, 350, 20, COL.yellow);
        }
        txt('剩余 ' + spins + ' 次', W/2, 400, 16, COL.muted);
      });
    }
  });

  // 34. 幸运转盘
  add({
    id:'wheel', name:'幸运转盘', icon:'🎡', desc:'转 5 次转盘，看看能拿多少分。',
    hint:'点击画面或按钮转动转盘', unit:'分', scoreLabel:'得分',
    start(api){
      const VALS = [10, 20, 30, 50, 5, 15, 25, 40];
      const COLS = ['#5b8cff','#22d3ee','#34d399','#fbbf24','#f472b6','#a78bfa','#fb923c','#60a5fa'];
      let angle = 0, spinning = false, spinT = 0, startAngle = 0, targetAngle = 0, chosen = 0;
      let spins = 5, score = 0, last = '', over = false;
      function spin(){
        if (over || spinning || spins <= 0) return;
        chosen = rnd(VALS.length);
        const center = chosen * Math.PI / 4 + Math.PI / 8;
        let delta = (-Math.PI/2 - center - angle) % (Math.PI * 2);
        if (delta < 0) delta += Math.PI * 2;
        startAngle = angle;
        targetAngle = angle + Math.PI * 2 * 5 + delta;
        spinT = 0; spinning = true;
      }
      api.onPointer({ down:spin });
      api.setScore(0, '得分');
      api.loop(dt => {
        if (spinning){
          spinT += dt / 2.2;
          const k = Math.min(1, spinT);
          const e = 1 - Math.pow(1 - k, 3);
          angle = startAngle + (targetAngle - startAngle) * e;
          if (k >= 1){
            spinning = false; spins--;
            score += VALS[chosen]; last = '+' + VALS[chosen] + ' 分';
            api.setScore(score, '得分');
            if (spins <= 0){ over = true; api.finish('🎡 转盘结束', '总分 ' + score, score); }
          }
        } else if (!over) {
          angle += dt * 0.05;
        }
        bg();
        const cx = W/2, cy = H/2, R = 185;
        for (let i = 0; i < VALS.length; i++){
          const a0 = angle + i * Math.PI / 4, a1 = a0 + Math.PI / 4;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath();
          ctx.fillStyle = COLS[i]; ctx.fill();
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(a0 + Math.PI / 8);
          ctx.fillStyle = '#fff'; ctx.font = '700 18px -apple-system,sans-serif';
          ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.fillText(VALS[i], R - 16, 0);
          ctx.restore();
        }
        ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.fillStyle = '#0d1324'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx, cy - R - 18); ctx.lineTo(cx - 13, cy - R + 8); ctx.lineTo(cx + 13, cy - R + 8); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
        txt('剩余 ' + spins + ' 次  ' + last, W/2, 28, 16, COL.muted);
      });
    }
  });

  // 35. 汉诺塔
  add({
    id:'hanoi', name:'汉诺塔', icon:'🗼', desc:'把三只圆盘全部移到最右边的柱子上。',
    hint:'先点柱子拿起圆盘，再点另一根柱子放下 · 小盘不能压大盘', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const pegs = [[3, 2, 1], [], []];
      let selected = -1, moves = 0, over = false;
      function top(i){ return pegs[i].length ? pegs[i][pegs[i].length - 1] : 0; }
      api.onPointer({ down:(x) => {
        if (over) return;
        const p = x < 160 ? 0 : (x < 320 ? 1 : 2);
        if (selected < 0){
          if (pegs[p].length) selected = p;
          return;
        }
        if (selected === p){ selected = -1; return; }
        const d = top(selected);
        if (d && (!top(p) || d < top(p))){
          pegs[p].push(pegs[selected].pop());
          moves++; selected = -1;
          api.setScore(moves, '步数');
          if (pegs[2].length === 3){
            over = true;
            api.finish('🎉 汉诺塔完成！', '用了 ' + moves + ' 步', moves);
          }
        } else selected = -1;
      }});
      api.setScore(0, '步数');
      api.loop(() => {
        bg();
        for (let i = 0; i < 3; i++){
          const cx = 80 + i * 160;
          fillRR(cx - 5, 150, 10, 250, 5, i === selected ? '#fbbf24' : '#64748b');
          fillRR(cx - 72, 396, 144, 12, 6, '#475569');
          pegs[i].forEach((d, j) => {
            const w = 44 + d * 34;
            fillRR(cx - w/2, 372 - j * 34, w, 28, 8, ['#5b8cff','#22d3ee','#34d399'][d - 1]);
          });
        }
        txt('点柱子拿起 / 放下', W/2, 444, 14, COL.muted);
      });
    }
  });

  // 36. 数独 4x4
  add({
    id:'sudoku', name:'数独 4×4', icon:'🔢', desc:'把 1～4 填进空格，每行每列和每个小宫都不能重复。',
    hint:'点空格选中，再点下面的数字填入', lowerBetter:true, unit:'步', scoreLabel:'步数',
    start(api){
      const BASE = [
        [1,2,3,4],
        [3,4,1,2],
        [2,1,4,3],
        [4,3,2,1]
      ];
      const map = [0,1,2,3,4].sort(() => Math.random() - 0.5);
      const sol = BASE.map(row => row.map(v => map[v] || v));
      const grid = sol.map(row => row.slice());
      const blanks = [];
      for (let i = 0; i < 16; i++) blanks.push(i);
      for (let i = blanks.length - 1; i > 0; i--){ const j = rnd(i + 1); [blanks[i], blanks[j]] = [blanks[j], blanks[i]]; }
      blanks.slice(0, 5).forEach(k => { grid[Math.floor(k/4)][k % 4] = 0; });
      let sel = null, moves = 0, over = false;
      const M = 90, CELL = 75;
      function draw(){
        bg();
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++){
          const x = M + c * CELL, y = M + r * CELL;
          fillRR(x, y, CELL, CELL, 0, (r < 2) === (c < 2) ? '#16223d' : '#1b2b4d');
          if (sel && sel.r === r && sel.c === c){
            ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
            ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
          }
          const v = grid[r][c];
          if (v) txt(v, x + CELL/2, y + CELL/2, 34, sol[r][c] === v || !v ? COL.text : '#f87171');
        }
        ctx.strokeStyle = '#9fb0cf'; ctx.lineWidth = 3;
        ctx.strokeRect(M, M, CELL * 4, CELL * 4);
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(M + CELL * 2, M); ctx.lineTo(M + CELL * 2, M + CELL * 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(M, M + CELL * 2); ctx.lineTo(M + CELL * 4, M + CELL * 2); ctx.stroke();
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++){
          ctx.beginPath(); ctx.moveTo(M + i * CELL, M); ctx.lineTo(M + i * CELL, M + CELL * 4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(M, M + i * CELL); ctx.lineTo(M + CELL * 4, M + i * CELL); ctx.stroke();
        }
        txt('点空格，再点数字 1～4', W/2, 42, 15, COL.muted);
      }
      function fill(n){
        if (over || !sel) return;
        if (grid[sel.r][sel.c] && grid[sel.r][sel.c] !== 0 && sol[sel.r][sel.c] === grid[sel.r][sel.c]) return;
        grid[sel.r][sel.c] = n;
        moves++;
        api.setScore(moves, '步数');
        draw();
        if (grid.every((row, r) => row.every((v, c) => v === sol[r][c]))){
          over = true;
          api.finish('🎉 数独完成！', '用了 ' + moves + ' 步', moves);
        }
      }
      api.addButton('1', () => fill(1));
      api.addButton('2', () => fill(2));
      api.addButton('3', () => fill(3));
      api.addButton('4', () => fill(4));
      api.onPointer({ down:(x, y) => {
        if (over) return;
        const c = Math.floor((x - M) / CELL), r = Math.floor((y - M) / CELL);
        if (r < 0 || r >= 4 || c < 0 || c >= 4) return;
        if (grid[r][c] === 0 || grid[r][c] !== sol[r][c]) sel = { r, c };
        draw();
      }});
      api.setScore(0, '步数');
      draw();
      api.loop(() => {});
    }
  });

  // 37. 钢琴块
  add({
    id:'piano', name:'钢琴块', icon:'🎹', desc:'点击落到底部的黑块，别让黑块溜走。',
    hint:'点击黑块所在列，或按 D F J K', unit:'分', scoreLabel:'得分',
    start(api){
      const COLS = 4, CW = W / COLS, TH = 105;
      const KEYS = ['KeyD','KeyF','KeyJ','KeyK'];
      let tiles = [], spawn = 0.2, score = 0, time = 30, over = false, flash = 0;
      function hitCol(col){
        if (over) return;
        let pick = -1;
        for (let i = 0; i < tiles.length; i++){
          const t = tiles[i];
          if (t.col === col && !t.hit && t.y + TH >= 300){
            if (pick < 0 || t.y > tiles[pick].y) pick = i;
          }
        }
        if (pick >= 0){
          tiles[pick].hit = true; score++; flash = 0.15;
          api.setScore(score, '得分');
        }
      }
      api.onPointer({ down:(x) => hitCol(clamp(Math.floor(x / CW), 0, 3)) });
      api.onKey((code, down) => { if (down){ const i = KEYS.indexOf(code); if (i >= 0) hitCol(i); } });
      api.setScore(0, '得分');
      api.loop(dt => {
        if (over) return;
        time -= dt;
        if (time <= 0){ time = 0; over = true; api.finish('🎹 演奏结束', '得分 ' + score, score); return; }
        spawn -= dt;
        if (spawn <= 0){
          tiles.push({ col: rnd(COLS), y: -TH, hit: false });
          spawn = Math.max(0.32, 0.62 - time * 0.004);
        }
        for (const t of tiles){
          t.y += (170 + (30 - time) * 3) * dt;
          if (!t.hit && t.y > H + 20){
            over = true;
            api.finish('💨 漏掉了一个黑块', '得分 ' + score, score);
            return;
          }
        }
        tiles = tiles.filter(t => !t.hit && t.y < H + 130);
        if (flash > 0) flash -= dt;
        bg();
        for (let i = 0; i < COLS; i++){
          ctx.fillStyle = i % 2 ? '#eef3ff' : '#dfe7f7';
          ctx.fillRect(i * CW, 0, CW, H);
          ctx.strokeStyle = 'rgba(15,23,42,.2)'; ctx.strokeRect(i * CW, 0, CW, H);
        }
        for (const t of tiles){
          fillRR(t.col * CW + 3, t.y, CW - 6, TH - 4, 10, '#0b1020');
          fillRR(t.col * CW + 8, t.y + 8, 8, TH - 20, 4, 'rgba(255,255,255,.14)');
        }
        fillRR(0, 420, W, 60, 0, flash > 0 ? 'rgba(34,211,238,.7)' : 'rgba(15,23,42,.75)');
        for (let i = 0; i < COLS; i++) txt(['D','F','J','K'][i], i * CW + CW/2, 450, 20, '#fff');
        txt('⏱ ' + Math.ceil(time) + 's', 14, 20, 13, COL.muted, 'left');
      });
    }
  });

  // 38. 数字寻宝
  add({
    id:'numbers', name:'数字寻宝', icon:'🔢', desc:'按 1～25 的顺序点击数字，用时越短越好。',
    hint:'从 1 开始按顺序点', lowerBetter:true, unit:'秒', scoreLabel:'用时',
    start(api){
      const N = 5, M = 40, SZ = 80;
      let nums = Array.from({length:25}, (_, i) => i + 1);
      for (let i = nums.length - 1; i > 0; i--){ const j = rnd(i + 1); [nums[i], nums[j]] = [nums[j], nums[i]]; }
      let next = 1, elapsed = 0, over = false, flash = 0;
      api.onPointer({ down:(x, y) => {
        if (over) return;
        const c = Math.floor((x - M) / SZ), r = Math.floor((y - M) / SZ);
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        const i = r * N + c;
        if (nums[i] === next){
          next++; flash = 0.12;
          if (next > 25){
            over = true;
            const sc = Math.round(elapsed * 10) / 10;
            api.finish('🎉 全部找到！', '用时 ' + sc + ' 秒', sc);
          }
        } else elapsed += 1;
      }});
      api.setScore('0.0', '用时');
      api.loop(dt => {
        if (over) return;
        elapsed += dt;
        if (flash > 0) flash -= dt;
        api.setScore((Math.round(elapsed * 10) / 10).toFixed(1), '用时');
        bg();
        if (flash > 0) { ctx.fillStyle = 'rgba(52,211,153,.06)'; ctx.fillRect(0,0,W,H); }
        for (let i = 0; i < 25; i++){
          const r = Math.floor(i / N), c = i % N;
          const x = M + c * SZ, y = M + r * SZ;
          const v = nums[i];
          fillRR(x + 4, y + 4, SZ - 8, SZ - 8, 10, v < next ? '#123b2c' : '#1a2746');
          txt(v, x + SZ/2, y + SZ/2, 24, v < next ? '#34d399' : (v === next ? COL.yellow : COL.text));
        }
      });
    }
  });

  // 39. 冰壶
  add({
    id:'curling', name:'冰壶', icon:'🥌', desc:'按住蓄力，松开推出冰壶，3 次机会尽量靠近圆心。',
    hint:'按住屏幕 / 空格蓄力，松开投壶', pad:'up', unit:'分', scoreLabel:'最佳',
    start(api){
      let phase = 'ready', power = 0, stoneX = 60, v = 0, throws = 0, best = 0, last = '', over = false;
      function down(){ if (!over && phase === 'ready'){ phase = 'charge'; power = 0; } }
      function up(){
        if (phase !== 'charge') return;
        phase = 'moving';
        v = 90 + power * 430;
      }
      api.onKey((code, d) => { if (code === 'Space' || code === 'ArrowUp'){ if (d) down(); else up(); } });
      api.onPointer({ down, up });
      api.setScore(0, '最佳');
      api.loop(dt => {
        if (over) return;
        if (phase === 'charge') power = Math.min(1, power + dt * 1.1);
        if (phase === 'moving'){
          stoneX += v * dt; v -= 60 * dt;
          if (v <= 0){
            const d = Math.abs(stoneX - 360);
            const sc = Math.max(0, Math.round(100 - d * 0.95));
            best = Math.max(best, sc); throws++;
            last = '这一壶 ' + sc + ' 分'; api.setScore(best, '最佳');
            if (throws >= 3){
              over = true;
              api.finish('🥌 冰壶结束', '最佳 ' + best + ' 分', best);
              return;
            }
            phase = 'ready'; stoneX = 60; v = 0; power = 0;
          }
        }
        bg();
        ctx.fillStyle = '#dbeafe'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#bfdbfe'; ctx.fillRect(0, 230, W, 160);
        ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2; ctx.strokeRect(60, 240, 350, 140);
        for (let r = 58; r > 8; r -= 16){
          ctx.beginPath(); ctx.arc(360, 310, r, 0, 7);
          ctx.strokeStyle = r === 58 ? '#ef4444' : '#fff'; ctx.lineWidth = 4; ctx.stroke();
        }
        emoji('🥌', clamp(stoneX, 30, 445), 310, 42);
        fillRR(60, 90, 360, 20, 10, '#93c5fd');
        fillRR(60, 90, 360 * power, 20, 10, '#2563eb');
        txt('第 ' + Math.min(3, throws + 1) + ' / 3 壶', 16, 26, 14, '#1e3a8a', 'left');
        txt(last || '按住蓄力，松开投壶', W/2, 140, 16, '#1e3a8a');
      });
    }
  });

  // 40. 套圈
  add({
    id:'ringtoss', name:'套圈', icon:'⭕', desc:'看准时机点击，把圈套到瓶子上，10 次机会。',
    hint:'点击 / 空格扔出圈', unit:'中', scoreLabel:'套中',
    start(api){
      let t = 0, tries = 10, hits = 0, over = false, last = '';
      const bottles = [120, 200, 280, 360];
      function toss(){
        if (over || tries <= 0) return;
        const x = W/2 + Math.sin(t * 2.2) * 175;
        const ok = bottles.some(b => Math.abs(x - b) < 26);
        if (ok) hits++;
        tries--;
        last = ok ? '⭕ 套中了！' : '差一点…';
        api.setScore(hits, '套中');
        if (tries <= 0){ over = true; api.finish('⭕ 套圈结束', '套中了 ' + hits + ' 个', hits); }
      }
      api.onPointer({ down:toss });
      api.onKey((code, down) => { if (down && code === 'Space') toss(); });
      api.setScore(0, '套中');
      api.loop(dt => {
        if (over) return;
        t += dt;
        bg();
        ctx.fillStyle = '#17351f'; ctx.fillRect(0, 330, W, 150);
        for (const b of bottles) emoji('🍾', b, 330, 36);
        const rx = W/2 + Math.sin(t * 2.2) * 175;
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(rx, 126, 28, 10, 0, 0, 7); ctx.stroke();
        txt(last, W/2, 410, 20, COL.yellow);
        txt('剩余 ' + tries + ' 次', W/2, 445, 15, COL.muted);
      });
    }
  });

  // 41. 射箭
  add({
    id:'archery', name:'射箭', icon:'🏹', desc:'等准星对准靶心时松手，5 支箭算总环数。',
    hint:'点击 / 空格射箭', unit:'环', scoreLabel:'总分',
    start(api){
      let ay = 150, dir = 1, shots = 0, score = 0, arrows = [], over = false;
      function shoot(){
        if (over || shots >= 5) return;
        const d = Math.abs(ay - 240);
        const pts = d < 22 ? 10 : d < 48 ? 8 : d < 80 ? 6 : d < 120 ? 4 : 2;
        score += pts; shots++; arrows.push({ y: ay, t: 0 });
        api.setScore(score, '总分');
        if (shots >= 5){ over = true; api.finish('🏹 射箭结束', '总分 ' + score + ' 环', score); }
      }
      api.onPointer({ down:shoot });
      api.onKey((code, down) => { if (down && code === 'Space') shoot(); });
      api.setScore(0, '总分');
      api.loop(dt => {
        if (over) return;
        ay += dir * 250 * dt;
        if (ay > 400){ ay = 400; dir = -1; }
        if (ay < 80){ ay = 80; dir = 1; }
        for (const a of arrows) a.t += dt;
        arrows = arrows.filter(a => a.t < 0.5);
        bg();
        for (let r = 100; r > 8; r -= 18){
          ctx.beginPath(); ctx.arc(390, 240, r, 0, 7);
          ctx.fillStyle = r > 82 ? '#f8fafc' : r > 64 ? '#60a5fa' : r > 46 ? '#f87171' : r > 28 ? '#fde047' : '#ef4444';
          ctx.fill();
        }
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(54, ay); ctx.lineTo(390, ay); ctx.stroke();
        emoji('🏹', 46, ay, 36);
        for (const a of arrows){
          const x = 70 + Math.min(1, a.t / 0.35) * 310;
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x - 24, a.y); ctx.lineTo(x, a.y); ctx.stroke();
        }
        txt('第 ' + Math.min(5, shots + 1) + ' / 5 支', 16, 24, 14, COL.muted, 'left');
      });
    }
  });

  // 42. 守城
  add({
    id:'defense', name:'守城', icon:'🏰', desc:'30 秒内点击靠近城门的敌人，别让它们冲进来。',
    hint:'点击 / 触摸敌人消灭它', unit:'个', scoreLabel:'击败',
    start(api){
      let enemies = [], spawn = 0.4, score = 0, lives = 3, time = 30, over = false;
      api.onPointer({ down:(x, y) => {
        if (over) return;
        for (let i = enemies.length - 1; i >= 0; i--){
          if (dist(x, y, enemies[i].x, enemies[i].y) <= 28){
            enemies.splice(i, 1); score++; api.setScore(score, '击败'); return;
          }
        }
      }});
      api.setScore(0, '击败');
      api.loop(dt => {
        if (over) return;
        time -= dt;
        if (time <= 0){ time = 0; over = true; api.finish('🎉 守城成功！', '击败 ' + score + ' 个敌人', score); return; }
        spawn -= dt;
        if (spawn <= 0){
          enemies.push({ x: rndf(40, W - 40), y: -30, v: rndf(45, 75) + (30 - time) * 1.2 });
          spawn = rndf(0.55, 0.95);
        }
        for (const e of enemies){
          e.y += e.v * dt;
          if (e.y > 410){
            e.dead = true; lives--;
            if (lives <= 0){
              over = true;
              api.finish('💥 城门失守', '击败了 ' + score + ' 个敌人', score);
              return;
            }
          }
        }
        enemies = enemies.filter(e => !e.dead);
        bg();
        fillRR(0, 420, W, 60, 0, '#1a2746');
        emoji('🏰', W/2, 450, 40);
        for (const e of enemies) emoji('👾', e.x, e.y, 34);
        txt('⏱ ' + Math.ceil(time) + 's', 14, 22, 14, COL.muted, 'left');
        txt('❤️'.repeat(Math.max(0, lives)), 14, 48, 16, '#f87171', 'left');
      });
    }
  });

  // 43. 找规律
  add({
    id:'pattern', name:'找规律', icon:'🔍', desc:'看数字规律，选出问号处应该填什么，共 10 题。',
    hint:'点击正确答案', unit:'分', scoreLabel:'得分',
    start(api){
      let score = 0, qNo = 0, ans = 0, opts = [], seq = [], over = false;
      const BOXES = [{x:35,y:245,w:190,h:90},{x:255,y:245,w:190,h:90},{x:35,y:355,w:190,h:90},{x:255,y:355,w:190,h:90}];
      function gen(){
        const start = 1 + rnd(12), step = 1 + rnd(6);
        seq = [start, start + step, start + 2*step, start + 3*step, start + 4*step];
        ans = seq[4]; opts = [ans];
        while (opts.length < 4){
          const d = ans + (rnd(2) ? 1 : -1) * (1 + rnd(step * 3));
          if (d > 0 && !opts.includes(d)) opts.push(d);
        }
        for (let i = opts.length - 1; i > 0; i--){ const j = rnd(i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      }
      gen();
      api.onPointer({ down:(x, y) => {
        if (over) return;
        for (let i = 0; i < 4; i++){
          const b = BOXES[i];
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h){
            if (opts[i] === ans) score++;
            qNo++;
            api.setScore(score, '得分');
            if (qNo >= 10){
              over = true;
              api.finish('🔍 找规律结束', '答对了 ' + score + ' / 10 题', score);
            } else gen();
            return;
          }
        }
      }});
      api.setScore(0, '得分');
      api.loop(() => {
        bg();
        txt('第 ' + Math.min(10, qNo + 1) + ' / 10 题', W/2, 46, 18, COL.muted);
        txt(seq.slice(0, 4).join('  ,  ') + '  ,  ?', W/2, 140, 34, COL.text, null, 800);
        for (let i = 0; i < 4; i++){
          const b = BOXES[i];
          fillRR(b.x, b.y, b.w, b.h, 14, '#1a2746');
          fillRR(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 10, '#223355');
          txt(opts[i], b.x + b.w/2, b.y + b.h/2, 30, COL.text);
        }
      });
    }
  });

  // 44. 赛车躲避
  add({
    id:'racing', name:'赛车躲避', icon:'🏎️', desc:'左右变道躲避迎面而来的车，跑得越远越好。',
    hint:'← → / A D / 点击左右半屏变道', pad:'lr', unit:'米', scoreLabel:'距离',
    start(api){
      const lanes = [120, 240, 360];
      let lane = 1, cars = [], spawn = 0.4, dist = 0, speed = 240, over = false;
      api.onKey((code, down) => {
        if (!down) return;
        if (code === 'ArrowLeft' || code === 'KeyA') lane = clamp(lane - 1, 0, 2);
        if (code === 'ArrowRight' || code === 'KeyD') lane = clamp(lane + 1, 0, 2);
      });
      api.onPointer({ down:(x) => { lane = clamp(x < W/2 ? lane - 1 : lane + 1, 0, 2); } });
      api.setScore(0, '距离');
      api.loop(dt => {
        if (over) return;
        speed += dt * 4; dist += speed * dt;
        spawn -= dt;
        if (spawn <= 0){
          cars.push({ lane: rnd(3), y: -70, v: speed * 0.85 + rndf(20, 60) });
          spawn = rndf(0.6, 1.05) * Math.max(0.6, 240 / speed);
        }
        for (const c of cars){
          c.y += c.v * dt;
          if (c.y > 340 && c.lane === lane){
            over = true;
            api.finish('💥 撞车了！', '跑了 ' + Math.floor(dist / 10) + ' 米', Math.floor(dist / 10));
            return;
          }
        }
        cars = cars.filter(c => c.y < H + 80);
        api.setScore(Math.floor(dist / 10), '距离');
        bg();
        ctx.fillStyle = '#1b2438'; ctx.fillRect(80, 0, 320, H);
        ctx.fillStyle = '#0d1324'; ctx.fillRect(0, 0, 80, H); ctx.fillRect(400, 0, 80, H);
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.setLineDash([22, 24]);
        ctx.beginPath(); ctx.moveTo(160, 0); ctx.lineTo(160, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(320, 0); ctx.lineTo(320, H); ctx.stroke();
        ctx.setLineDash([]);
        for (const c of cars) emoji('🚙', lanes[c.lane], c.y, 44);
        emoji('🏎️', lanes[lane], 400, 46);
        txt('距离 ' + Math.floor(dist / 10) + 'm', W/2, 24, 14, COL.muted);
      });
    }
  });

  // 45. 猜大小
  add({
    id:'dice', name:'猜大小', icon:'🎲', desc:'两颗骰子，8 次机会猜大（8～12）或小（2～6）。',
    hint:'点「押大」或「押小」', unit:'分', scoreLabel:'得分',
    start(api){
      let score = 0, rounds = 0, d1 = 1, d2 = 1, last = '押大还是押小？', over = false;
      const FACE = ['','⚀','⚁','⚂','⚃','⚄','⚅'];
      function guess(big){
        if (over || rounds >= 8) return;
        d1 = 1 + rnd(6); d2 = 1 + rnd(6);
        const sum = d1 + d2;
        const win = (big && sum >= 8) || (!big && sum <= 6);
        if (win) score++;
        rounds++;
        last = '掷出 ' + sum + ' 点 · ' + (sum === 7 ? '7 点庄家赢' : (win ? '你猜对了！' : '你猜错了…'));
        api.setScore(score, '得分');
        if (rounds >= 8){ over = true; api.finish('🎲 猜大小结束', '猜对了 ' + score + ' / 8 次', score); }
      }
      api.addButton('押大（8～12）', () => guess(true));
      api.addButton('押小（2～6）', () => guess(false));
      api.setScore(0, '得分');
      api.loop(() => {
        bg();
        emoji(FACE[d1], 170, 190, 100);
        emoji(FACE[d2], 310, 190, 100);
        txt(last, W/2, 300, 20, COL.yellow);
        txt('第 ' + Math.min(8, rounds + 1) + ' / 8 次', W/2, 360, 16, COL.muted);
        txt('大：8～12    小：2～6    7 点算庄赢', W/2, 410, 14, COL.muted);
      });
    }
  });

  // 46. 夹娃娃
  add({
    id:'claw', name:'夹娃娃', icon:'🧸', desc:'看准娃娃再下爪，5 次机会能夹到几只？',
    hint:'点击 / 空格下爪', unit:'只', scoreLabel:'抓到',
    start(api){
      const plush = ['🧸','🐰','🐱','🐶'];
      let clawX = 100, dir = 1, tries = 5, caught = 0, dropT = 0, dropOk = false, dropTarget = -1, over = false, last = '';
      function drop(){
        if (over || tries <= 0 || dropT > 0) return;
        dropT = 0.7;
        dropTarget = -1;
        for (let i = 0; i < plush.length; i++){
          if (plush[i] && Math.abs(clawX - (80 + i * 105)) < 32){ dropTarget = i; break; }
        }
        dropOk = dropTarget >= 0;
        tries--;
      }
      api.onPointer({ down:drop });
      api.onKey((code, down) => { if (down && code === 'Space') drop(); });
      api.setScore(0, '抓到');
      api.loop(dt => {
        if (over) return;
        if (dropT > 0){
          dropT -= dt;
          if (dropT <= 0){
            if (dropOk && dropTarget >= 0){
              plush[dropTarget] = ''; caught++; last = '🧸 抓到了！';
              api.setScore(caught, '抓到');
            } else last = '爪子空了…';
            if (tries <= 0){
              over = true;
              api.finish('🧸 夹娃娃结束', '抓到了 ' + caught + ' 只', caught);
              return;
            }
          }
        } else {
          clawX += dir * 180 * dt;
          if (clawX > 420){ clawX = 420; dir = -1; }
          if (clawX < 60){ clawX = 60; dir = 1; }
        }
        bg();
        fillRR(40, 330, 400, 80, 18, '#1a2746');
        for (let i = 0; i < plush.length; i++){
          if (plush[i]) emoji(plush[i], 80 + i * 105, 300, 46);
        }
        const clawY = dropT > 0 ? 120 + (0.7 - dropT) / 0.7 * 180 : 120;
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(clawX, 0); ctx.lineTo(clawX, clawY); ctx.stroke();
        emoji('🦾', clawX, clawY + 12, 36);
        txt('剩余 ' + tries + ' 次', 14, 24, 14, COL.muted, 'left');
        txt(last, W/2, 440, 18, COL.yellow);
      });
    }
  });

  // 47. 敲钉子
  add({
    id:'nail', name:'敲钉子', icon:'🔨', desc:'力度条到绿色区域时点击，10 锤内敲进 5 根钉子。',
    hint:'点击 / 空格敲钉子', unit:'根', scoreLabel:'敲进',
    start(api){
      let marker = 0.5, dir = 1, hits = 0, swings = 0, nails = [0,0,0,0,0], last = '看准绿色区域再敲！', over = false, flash = 0;
      function swing(){
        if (over) return;
        swings++;
        if (Math.abs(marker - 0.5) <= 0.12){
          if (hits < 5){ nails[hits] = 1; hits++; }
          last = '🔨 命中！'; flash = 0.2;
        } else { last = '敲偏了…'; flash = -0.2; }
        api.setScore(hits, '敲进');
        if (hits >= 5 || swings >= 10){
          over = true;
          api.finish(hits >= 5 ? '🎉 钉子全敲进去了！' : '🔨 锤子用完了', '敲进 ' + hits + ' / 5 根', hits);
        }
      }
      api.onPointer({ down:swing });
      api.onKey((code, down) => { if (down && code === 'Space') swing(); });
      api.setScore(0, '敲进');
      api.loop(dt => {
        if (over) return;
        marker += dir * 1.4 * dt;
        if (marker > 1){ marker = 1; dir = -1; }
        if (marker < 0){ marker = 0; dir = 1; }
        if (flash > 0) flash -= dt; else if (flash < 0) flash += dt;
        bg();
        for (let i = 0; i < 5; i++) txt(nails[i] ? '✅' : '🔩', 90 + i * 75, 160, 34);
        fillRR(60, 270, 360, 32, 16, '#1a2746');
        fillRR(60, 270, 360, 32, 16, '#1e2a44');
        fillRR(60 + 360 * 0.38, 266, 360 * 0.24, 40, 8, 'rgba(52,211,153,.85)');
        const mx = 60 + marker * 360;
        fillRR(mx - 4, 258, 8, 56, 4, '#fff');
        emoji('🔨', mx, 210, 42);
        txt(last, W/2, 350, 20, COL.yellow);
        txt('第 ' + swings + ' / 10 锤', W/2, 400, 16, COL.muted);
      });
    }
  });

  // 48. 弹珠台
  add({
    id:'plinko', name:'弹珠台', icon:'🔮', desc:'10 颗弹珠掉进不同分数的格子，总分越高越好。',
    hint:'点击 / 空格放一颗弹珠', unit:'分', scoreLabel:'得分',
    start(api){
      const pegs = [];
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++){
        pegs.push({ x: 75 + c * 65 + (r % 2 ? 32 : 0), y: 110 + r * 52 });
      }
      const MULT = [1, 2, 5, 10, 5, 2, 1];
      let balls = [], drops = 10, score = 0, cooldown = 0, over = false;
      function drop(){
        if (over || drops <= 0 || cooldown > 0) return;
        drops--; cooldown = 0.16;
        balls.push({ x: W/2 + rndf(-35, 35), y: 36, vx: rndf(-30, 30), vy: 80, r: 9 });
      }
      api.onPointer({ down:drop });
      api.onKey((code, down) => { if (down && code === 'Space') drop(); });
      api.setScore(0, '得分');
      api.loop(dt => {
        if (over) return;
        cooldown -= dt;
        for (const b of balls){
          b.vy += 480 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          for (const p of pegs){
            const d = dist(b.x, b.y, p.x, p.y);
            if (d < 20){
              const nx = (b.x - p.x) / (d || 1), ny = (b.y - p.y) / (d || 1);
              b.x = p.x + nx * 20; b.y = p.y + ny * 20;
              b.vy = Math.abs(b.vy) * 0.62 + 20;
              b.vx += nx * 110 + rndf(-35, 35);
            }
          }
          if (b.y > 422){
            b.dead = true;
            const idx = clamp(Math.floor(b.x / (W / 7)), 0, 6);
            score += MULT[idx];
            api.setScore(score, '得分');
          }
        }
        balls = balls.filter(b => !b.dead && b.y < H + 30);
        if (drops <= 0 && !balls.length){
          over = true;
          api.finish('🔮 弹珠结束', '总分 ' + score, score);
          return;
        }
        bg();
        for (let i = 0; i < 7; i++){
          const x = i * (W / 7);
          ctx.fillStyle = MULT[i] >= 5 ? 'rgba(251,191,36,.25)' : 'rgba(91,140,255,.16)';
          ctx.fillRect(x + 3, 400, W / 7 - 6, 80);
          txt(MULT[i], x + W / 14, 440, 20, COL.text);
        }
        for (const p of pegs){
          ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7);
          ctx.fillStyle = '#94a3b8'; ctx.fill();
        }
        for (const b of balls) emoji('🔮', b.x, b.y, 20);
        txt('剩余 ' + drops + ' 颗', 14, 24, 14, COL.muted, 'left');
      });
    }
  });

  // 49. 叠高塔
  add({
    id:'stacking', name:'叠高塔', icon:'🏗️', desc:'看准位置放下方块，叠得越高越好。',
    hint:'点击 / 空格放下方块', unit:'层', scoreLabel:'高度',
    start(api){
      const colors = ['#5b8cff','#22d3ee','#34d399','#fbbf24','#f472b6','#a78bfa'];
      let blocks = [{ x: 120, y: 420, w: 240, h: 32, c: colors[0] }];
      let curX = 40, dir = 1, speed = 150, score = 0, over = false;
      function drop(){
        if (over) return;
        const last = blocks[blocks.length - 1];
        const left = Math.max(curX, last.x), right = Math.min(curX + last.w, last.x + last.w);
        const overlap = Math.max(0, right - left);
        if (overlap <= 2){
          over = true;
          api.finish('💥 塔倒了！', '叠到了 ' + score + ' 层', score);
          return;
        }
        let ny = last.y - 30;
        if (ny < 55){
          blocks.forEach(b => { b.y += 160; });
          ny += 160;
        }
        blocks.push({ x: left, y: ny, w: overlap, h: 30, c: colors[blocks.length % colors.length] });
        blocks.forEach(b => { b.w = Math.min(b.w, overlap); });
        blocks[blocks.length - 1].w = overlap;
        score = blocks.length - 1;
        api.setScore(score, '高度');
        curX = -overlap; speed += 8;
      }
      api.onPointer({ down:drop });
      api.onKey((code, down) => { if (down && code === 'Space') drop(); });
      api.setScore(0, '高度');
      api.loop(dt => {
        if (over) return;
        const w = blocks[blocks.length - 1].w;
        curX += dir * speed * dt;
        if (curX + w > W){ curX = W - w; dir = -1; }
        if (curX < 0){ curX = 0; dir = 1; }
        bg();
        for (let i = blocks.length - 1; i >= 0; i--){
          const b = blocks[i];
          fillRR(b.x, b.y, b.w, b.h, 5, b.c);
          fillRR(b.x + 3, b.y + 3, b.w - 6, 5, 2, 'rgba(255,255,255,.22)');
        }
        const top = blocks[blocks.length - 1];
        fillRR(curX, top.y - 34, top.w, 30, 5, colors[blocks.length % colors.length]);
        txt('层数 ' + score, W/2, 24, 16, COL.muted);
      });
    }
  });

  // 50. 坦克大战
  add({
    id:'tank', name:'坦克大战', icon:'🚀', desc:'左右移动坦克，消灭冲下来的敌人，守住基地。',
    hint:'← → 移动 · 空格 / ↑ / 点击开火', pad:'lr', unit:'辆', scoreLabel:'击毁',
    start(api){
      let px = W/2, bullets = [], enemies = [], lives = 3, score = 0, spawn = 0.3, time = 0, cool = 0, over = false;
      const keys = {};
      function fire(){
        if (over || cool > 0) return;
        cool = 0.22; bullets.push({ x: px, y: 392, vy: -380 });
      }
      api.onKey((code, down) => {
        keys[code] = down;
        if (down && (code === 'Space' || code === 'ArrowUp')) fire();
      });
      api.onPointer({ down:fire });
      api.setScore(0, '击毁');
      api.loop(dt => {
        if (over) return;
        time += dt; cool -= dt;
        if (keys.ArrowLeft || keys.KeyA) px -= 280 * dt;
        if (keys.ArrowRight || keys.KeyD) px += 280 * dt;
        px = clamp(px, 30, W - 30);
        spawn -= dt;
        if (spawn <= 0){
          enemies.push({ x: rndf(36, W - 36), y: -30, vy: rndf(42, 70) + time });
          spawn = rndf(0.55, 0.95);
        }
        for (const b of bullets) b.y += b.vy * dt;
        bullets = bullets.filter(b => b.y > -20);
        for (const e of enemies){
          e.y += e.vy * dt;
          if (e.y > 400){ e.dead = true; lives--; }
        }
        for (const b of bullets){
          for (const e of enemies){
            if (!e.dead && !b.dead && dist(b.x, b.y, e.x, e.y) < 25){
              b.dead = true; e.dead = true; score++; api.setScore(score, '击毁');
            }
          }
        }
        bullets = bullets.filter(b => !b.dead);
        enemies = enemies.filter(e => !e.dead);
        if (lives <= 0){
          over = true; api.finish('💥 基地失守', '击毁 ' + score + ' 辆', score); return;
        }
        if (time >= 35 || score >= 15){
          over = true; api.finish('🎉 守住了！', '击毁 ' + score + ' 辆敌军坦克', score); return;
        }
        bg();
        ctx.fillStyle = '#131c33'; ctx.fillRect(0, 0, W, H);
        for (const e of enemies) emoji('🚙', e.x, e.y, 32);
        for (const b of bullets) fillRR(b.x - 2, b.y - 8, 4, 14, 2, '#fde047');
        fillRR(px - 22, 400, 44, 28, 7, '#34d399');
        fillRR(px - 4, 370, 8, 34, 3, '#e2e8f0');
        txt('❤️'.repeat(Math.max(0, lives)), 14, 24, 15, '#f87171', 'left');
        txt('⏱ ' + Math.max(0, Math.ceil(35 - time)) + 's', W - 54, 24, 14, COL.muted, 'right');
      });
    }
  });

  // 初始化
  renderHub();
  syncServerBests();
  $('arcHubBtn').addEventListener('click', backToHub);
  $('arcRestartBtn').addEventListener('click', () => { if (currentGame) startRound(currentGame); });
  const hubRankBtn = $('arcHubRankBtn');
  if (hubRankBtn) hubRankBtn.addEventListener('click', () => openRank(rankModalGame || 'balloon'));
  const stageRankBtn = $('arcRankBtn');
  if (stageRankBtn) stageRankBtn.addEventListener('click', () => openRank(currentGame ? currentGame.id : rankModalGame || 'balloon'));
  const rankSel = $('arcRankGame');
  if (rankSel) rankSel.addEventListener('change', () => loadLeaderboard(rankSel.value));
  const rankClose = $('arcRankClose');
  if (rankClose) rankClose.addEventListener('click', closeRank);
  const rankModal = $('arcRankModal');
  if (rankModal) rankModal.addEventListener('click', e => { if (e.target === rankModal) closeRank(); });
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape') closeRank();
  });
})();
