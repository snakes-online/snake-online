/* 联机贪吃蛇 · 节日彩蛋
 *
 * 按当天日期自动挂主题：
 *   圣诞 12/23–12/26 · 元旦 12/30–1/2 · 春节（除夕到初五）· 万圣 10/30–11/1
 *   儿童节 6/1 · 国庆 10/1–10/7 · 愚人节 4/1（方向键反转）
 *
 * 效果只有三样，不动玩法：
 *   1. 登录/大厅飘落粒子（对局里不飘，免得挡视线）
 *   2. 食物换成礼物盒 / 红包 / 南瓜 / 气球 / 星星
 *   3. 蛇头戴上帽子（圣诞帽、南瓜帽）
 *
 * 不想看：localStorage.setItem('snakeFestive','off')
 * 想提前预览：地址后面加 ?festive=xmas（可选 xmas/newyear/spring/halloween/kids/national/april/none）
 */
(function () {
  'use strict';

  var OFF = 'off';
  try { if (localStorage.getItem('snakeFestive') === OFF) { window.Festive = null; return; } } catch (e) {}

  // ---------- 今天是哪个节 ----------
  // 农历春节没有内置算法，这里手写近几年正月初一的公历日期（2030 之后再补）
  var CNY = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'];

  var THEMES = {
    xmas:      { name: '圣诞', particle: '#eaf2ff', greeting: '🎄 圣诞快乐！礼物盒管够', accent: '#ef4444' },
    newyear:   { name: '元旦', particle: '#ffe9a8', greeting: '🎉 新年快乐！今年也要吃满屏', accent: '#facc15' },
    spring:    { name: '春节', particle: '#ffd166', greeting: '🧧 新春大吉，红包掉一地', accent: '#dc2626' },
    halloween: { name: '万圣节', particle: '#ffa94d', greeting: '🎃 万圣节快乐，今晚南瓜管饱', accent: '#f97316' },
    kids:      { name: '儿童节', particle: '#7dd3fc', greeting: '🎈 儿童节快乐！', accent: '#38bdf8' },
    national:  { name: '国庆', particle: '#ff8a8a', greeting: '🎆 国庆快乐！', accent: '#ef4444' },
    april:     { name: '愚人节', particle: '#a78bfa', greeting: '🙃 愚人节！今天按键是反的，加油', accent: '#a78bfa', flip: true }
  };

  function dayKey(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function addDays(d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }
  function isSpring(d) {
    for (var i = 0; i < CNY.length; i++) {
      var base = new Date(CNY[i] + 'T00:00:00');
      var diff = Math.round((d - base) / 86400000);
      if (diff >= -1 && diff <= 5) return true;   // 除夕到初五
    }
    return false;
  }
  function pickTheme(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    if (isSpring(d)) return 'spring';
    if (m === 12 && day >= 23) return 'xmas';
    if (m === 12 && day >= 30) return 'newyear';
    if (m === 1 && day <= 2) return 'newyear';
    if (m === 10 && day === 31) return 'halloween';
    if (m === 11 && day === 1) return 'halloween';
    if (m === 10 && day === 30) return 'halloween';
    if (m === 4 && day === 1) return 'april';
    if (m === 6 && day === 1) return 'kids';
    if (m === 10 && day >= 1 && day <= 7) return 'national';
    return null;
  }

  var forced = (location.search.match(/[?&]festive=([a-z]+)/) || [])[1];
  var id = forced === 'none' ? null : (forced && THEMES[forced] ? forced : pickTheme(new Date()));
  if (!id) { window.Festive = null; return; }
  var theme = THEMES[id];

  // ---------- 食物：换个画法 ----------
  function star(ctx, cx, cy, r1, r2, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var r = i % 2 ? r2 : r1;
      var a = rot + i * Math.PI / n;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawFood(ctx, cx, cy, cell, now) {
    var r = cell * 0.36;
    ctx.save();
    if (id === 'xmas') {
      // 礼物盒
      ctx.fillStyle = '#e5484d';
      roundRect(ctx, cx - r, cy - r, r * 2, r * 2, cell * 0.08); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(cx - r * 0.16, cy - r, r * 0.32, r * 2);
      ctx.fillRect(cx - r, cy - r * 0.16, r * 2, r * 0.32);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'spring') {
      // 红包
      ctx.fillStyle = '#d92b2b';
      roundRect(ctx, cx - r * 0.8, cy - r, r * 1.6, r * 2, cell * 0.1); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.1, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d92b2b';
      ctx.fillRect(cx - r * 0.12, cy - r * 0.34, r * 0.24, r * 0.48);
    } else if (id === 'halloween') {
      // 南瓜
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.1, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx - r * 0.1, cy - r * 0.95, r * 0.2, r * 0.32);
      ctx.fillStyle = '#3b1f0a';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy); ctx.lineTo(cx - r * 0.15, cy); ctx.lineTo(cx - r * 0.3, cy + r * 0.2);
      ctx.moveTo(cx + r * 0.15, cy); ctx.lineTo(cx + r * 0.45, cy); ctx.lineTo(cx + r * 0.3, cy + r * 0.2);
      ctx.fill();
    } else if (id === 'kids') {
      // 气球
      var hue = Math.abs(Math.round(cx * 1.7 + cy * 2.9 + now / 45)) % 360;
      ctx.fillStyle = 'hsl(' + hue + ',85%,62%)';
      ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.15, r * 0.78, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, cell * 0.04);
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.78); ctx.lineTo(cx + r * 0.12, cy + r * 1.1); ctx.stroke();
    } else if (id === 'april') {
      // 问号方块：今天吃什么都猜不到
      ctx.fillStyle = '#7c5cff';
      roundRect(ctx, cx - r, cy - r, r * 2, r * 2, cell * 0.12); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + Math.round(cell * 0.62) + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy + cell * 0.02);
    } else if (id === 'national') {
      // 五角星
      ctx.fillStyle = '#ffd34d';
      star(ctx, cx, cy, r * 1.05, r * 0.44, 5, -Math.PI / 2);
    } else {
      // 元旦：烟花小星
      ctx.fillStyle = 'rgba(255,211,77,' + (0.5 + 0.5 * Math.sin(now / 300)) + ')';
      star(ctx, cx, cy, r * 1.1, r * 0.4, 6, now / 900);
    }
    ctx.restore();
  }

  // ---------- 帽子 ----------
  // 统一在"头心为原点、y 轴朝上"的局部坐标里画，朝下走的时候整体翻过来
  function drawHat(ctx, hx, hy, cell, dir) {
    var r = cell * 0.46;
    var up = !dir || dir.y <= 0;
    if (id !== 'xmas' && id !== 'halloween' && id !== 'spring' && id !== 'april') return;
    ctx.save();
    ctx.translate(hx, hy);
    if (!up) ctx.scale(1, -1);

    if (id === 'xmas') {
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.78);
      ctx.quadraticCurveTo(-r * 0.15, -r * 1.95, r * 0.5, -r * 1.2);
      ctx.quadraticCurveTo(r * 0.28, -r * 0.98, r * 0.72, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.76, r * 0.84, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.56, -r * 1.28, r * 0.23, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'halloween') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.02, r * 0.5, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b1f0a';
      ctx.fillRect(-r * 0.26, -r * 1.02, r * 0.1, r * 0.12);
      ctx.fillRect(r * 0.16, -r * 1.02, r * 0.1, r * 0.12);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-r * 0.06, -r * 1.52, r * 0.12, r * 0.2);
    } else if (id === 'april') {
      // 小丑帽：紫黄撞色三角 + 顶上小球
      ctx.fillStyle = '#7c5cff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.78);
      ctx.lineTo(-r * 0.1, -r * 2.05);
      ctx.lineTo(r * 0.8, -r * 0.78);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.78);
      ctx.lineTo(r * 0.28, -r * 1.62);
      ctx.lineTo(r * 0.8, -r * 0.78);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.78, r * 0.86, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.arc(-r * 0.08, -r * 2.02, r * 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'spring') {
      ctx.fillStyle = '#d92b2b';
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.06, r * 0.42, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-r * 0.2, -r * 1.52, r * 0.4, r * 0.08);
      ctx.fillRect(-r * 0.2, -r * 0.64, r * 0.4, r * 0.08);
      ctx.fillRect(-r * 0.05, -r * 0.62, r * 0.1, r * 0.26);
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- 飘落粒子（只在登录 / 大厅） ----------
  var cv = null, cctx = null, flakes = [], raf = 0;
  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function inGame() {
    var g = document.getElementById('panel-game');
    return !!(g && !g.classList.contains('hidden'));
  }

  function makeSnow() {
    cv = document.createElement('canvas');
    cv.id = 'festiveSnow';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:95;opacity:.85';
    document.body.appendChild(cv);
    cctx = cv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    if (!reduceMotion) loop();
  }

  function resize() {
    if (!cv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(innerWidth * dpr);
    cv.height = Math.floor(innerHeight * dpr);
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(70, Math.max(24, innerWidth / 22)));
    flakes = [];
    for (var i = 0; i < want; i++) {
      flakes.push({
        x: Math.random() * innerWidth,
        y: Math.random() * innerHeight,
        r: 1 + Math.random() * 2.4,
        vy: 0.25 + Math.random() * 0.7,
        vx: -0.25 + Math.random() * 0.5,
        a: 0.25 + Math.random() * 0.55,
        ph: Math.random() * Math.PI * 2
      });
    }
  }

  var badgeEl = null;
  function draw(t) {
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    if (badgeEl) badgeEl.style.display = inGame() ? 'none' : 'block';   // 对局里让位给分数
    if (inGame()) return;
    cctx.fillStyle = theme.particle;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      cctx.globalAlpha = f.a;
      cctx.beginPath();
      cctx.arc(f.x + Math.sin(t / 1400 + f.ph) * 8, f.y, f.r, 0, Math.PI * 2);
      cctx.fill();
    }
    cctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!cctx) return;
    var t = ts || performance.now();
    // 静帧每帧算位置，动起来才不会跳
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(t / 1800 + f.ph) * 0.25;
      if (f.y > innerHeight + 6) { f.y = -6; f.x = Math.random() * innerWidth; }
      if (f.x < -8) f.x = innerWidth + 6;
      if (f.x > innerWidth + 8) f.x = -6;
    }
    draw(t);
    raf = requestAnimationFrame(loop);
  }

  // ---------- 打个招呼：一天一次 ----------
  function greet() {
    try {
      var k = 'snakeFestiveSeen';
      if (localStorage.getItem(k) === dayKey(new Date())) return;
      localStorage.setItem(k, dayKey(new Date()));
    } catch (e) {}
    var msg = theme.greeting;
    if (typeof window.showToast === 'function') setTimeout(function () { window.showToast(msg); }, 1400);
  }

  // ---------- 愚人节：方向对调 ----------
  var OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  function flipDir(d) { return (theme.flip && OPP[d]) ? OPP[d] : d; }

  function badge() {
    if (!theme.flip) return;
    var el = document.createElement('div');
    el.id = 'festiveBadge';
    el.textContent = '🙃 愚人节 · 方向反转中';
    el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:96;' +
      'padding:6px 14px;border-radius:999px;font-size:12px;letter-spacing:.02em;pointer-events:none;' +
      'background:rgba(124,92,255,.22);color:#d8ccff;border:1px solid rgba(167,139,250,.5);backdrop-filter:blur(6px)';
    document.body.appendChild(el);
    badgeEl = el;
  }

  window.Festive = {
    dir: flipDir,
    id: id,
    theme: theme,
    food: drawFood,
    hat: drawHat,
    stop: function () { cancelAnimationFrame(raf); if (cv) cv.remove(); cv = cctx = null; }
  };

  function boot() {
    try { document.title = '🎉 ' + document.title; } catch (e) {}
    makeSnow();
    badge();
    greet();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
