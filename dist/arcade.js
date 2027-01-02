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
  function getBest(g){
    try {
      const raw = localStorage.getItem(BEST_PREFIX + g.id);
      if (raw == null || raw === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    } catch (e) { return null; }
  }
  function setBest(g, score){
    if (typeof score !== 'number' || !Number.isFinite(score)) return;
    const old = getBest(g);
    const better = old == null || (g.lowerBetter ? score < old : score > old);
    if (!better) return;
    try { localStorage.setItem(BEST_PREFIX + g.id, String(score)); } catch (e) {}
  }
  function bestText(g){
    const b = getBest(g);
    if (b == null) return g.noBest ? '休闲对战' : '最佳 —';
    return '最佳 ' + b + (g.unit || '');
  }
  function updateProgress(){
    const n = loadPlayed().size;
    $('arcProgress').textContent = '已玩 ' + Math.min(20, n) + '/20';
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
          else extra = '\n本局：' + score + (g.unit || '') + (isRecord ? '  🎉 新纪录！' : '');
        }
        showOverlay(g.icon, title, String(text || '') + extra, '再玩一次', () => startRound(g));
        updateStageMeta(g);
        renderHub();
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
    document.title = '小游戏乐园 · 20 款小游戏';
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
  //  20 款小游戏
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

  // 初始化
  renderHub();
  $('arcHubBtn').addEventListener('click', backToHub);
  $('arcRestartBtn').addEventListener('click', () => { if (currentGame) startRound(currentGame); });
})();
