/* 联机贪吃蛇 · 天气特效
 * 开启后根据浏览器定位获取实时天气（Open-Meteo，无需 API Key），在游戏区域绘制对应氛围特效：
 * 雨滴滑落、飘雪、热化热浪、雾气、风吹落叶、结霜、夜星等。
 * 开关保存在 localStorage['snakeSettings'].weatherFx，默认关闭；关闭时不会请求定位。
 */
(function () {
  'use strict';

  var SETTINGS_KEY = 'snakeSettings';
  var CACHE_KEY = 'snakeWeatherCacheV1';
  var LOCATION_TTL = 15 * 60 * 1000; // 天气缓存 15 分钟
  var FALLBACK = {
    weatherFxTitle: '🌦 天气特效',
    weatherFxTip: '开启后根据所在位置的实时天气显示雨滴、飘雪、热浪、雾等特效；需要位置权限',
    weatherFxOff: '关闭',
    weatherFxOn: '已开启',
    weatherFxLocating: '正在定位…',
    weatherFxLoading: '正在获取天气…',
    weatherFxLocErr: '无法获取位置，请检查定位权限',
    weatherFxNetErr: '天气获取失败，请稍后再试',
    weatherFxNow: '当前：{weather} {temp}°C · {effect}',
    weatherClear: '晴',
    weatherPartly: '多云',
    weatherOvercast: '阴',
    weatherFog: '雾',
    weatherDrizzle: '小雨',
    weatherRain: '雨',
    weatherSnow: '雪',
    weatherShowers: '阵雨',
    weatherThunder: '雷雨',
    weatherEffectClear: '阳光微粒',
    weatherEffectNight: '夜星',
    weatherEffectCloud: '云影',
    weatherEffectRain: '雨滴滑走',
    weatherEffectThunder: '雷雨',
    weatherEffectSnow: '飘雪',
    weatherEffectFog: '雾气流动',
    weatherEffectHeat: '热化',
    weatherEffectWind: '风吹落叶',
    weatherEffectFrost: '结霜'
  };

  function tr(key, vars) {
    var s = null;
    try {
      if (typeof window.t === 'function') {
        var v = window.t(key, vars);
        if (v && v !== key) s = v;
      }
    } catch (e) {}
    if (s == null) s = FALLBACK[key] || key;
    if (vars && typeof s === 'string') {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? String(vars[k]) : m;
      });
    }
    return s;
  }
  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveSettings(patch) {
    var s = loadSettings();
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }

  var canvas = null, ctx = null, host = null;
  var W = 0, H = 0, dpr = 1;
  var raf = 0, running = false, lastTs = 0, clock = 0;
  var mode = 'clear';
  var effectKey = 'weatherEffectClear';
  var weatherText = '';
  var weatherCondKey = '';
  var tempValue = null;
  var refreshTimer = 0;
  var enabled = false;
  var resizeObs = null;
  var flash = 0, nextFlash = 4;
  var parts = [], drops = [], leaves = [], stars = [], motes = [], waves = [];
  var reduceMotion = false;
  try { reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  function statusEl() { return document.getElementById('weatherFxStatus'); }
  function toggleEl() { return document.getElementById('weatherFxToggle'); }
  function sayStatus(text) {
    var el = statusEl();
    if (el) el.textContent = text;
  }
  function syncToggle() {
    var b = toggleEl();
    if (!b) return;
    b.classList.toggle('active', !!enabled);
    b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    b.textContent = enabled ? tr('weatherFxOn') : tr('weatherFxOff');
    var g = document.getElementById('weatherFxGroup');
    if (g) g.classList.toggle('weather-on', !!enabled);
  }

  // ---------- 画布与尺寸 ----------
  function ensureCanvas() {
    if (canvas) return true;
    host = document.getElementById('canvasWrap') || document.getElementById('stage');
    if (!host) return false;
    canvas = document.createElement('canvas');
    canvas.id = 'weatherFxCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;border-radius:inherit;';
    host.appendChild(canvas);
    ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); canvas = null; return false; }
    if (window.ResizeObserver) {
      try {
        resizeObs = new ResizeObserver(function () { resize(); });
        resizeObs.observe(host);
      } catch (e) {}
    }
    window.addEventListener('resize', resize);
    resize();
    return true;
  }
  function resize() {
    if (!canvas || !host) return;
    var r = host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) { W = 0; H = 0; return; }
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spawnParticles();
  }
  function density() {
    return Math.max(0.35, Math.min(1.6, (W * H) / (840 * 600))) * (reduceMotion ? 0.5 : 1);
  }

  // ---------- 粒子初始化 ----------
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawnParticles() {
    parts = []; drops = []; leaves = []; stars = []; motes = []; waves = [];
    if (!W || !H) return;
    var d = density();
    var i, n;
    if (mode === 'rain' || mode === 'thunder') {
      n = Math.round(85 * d);
      for (i = 0; i < n; i++) drops.push({ x: rnd(-0.2 * W, W + 20), y: rnd(-H, H), len: rnd(14, 34), sp: rnd(520, 820), a: rnd(0.18, 0.48) });
      n = Math.round(7 * d);
      for (i = 0; i < n; i++) parts.push({ x: rnd(0.04 * W, 0.96 * W), y: rnd(-H, H), r: rnd(1.3, 2.6), sp: rnd(22, 55), ph: rnd(0, 6.28) });
      if (mode === 'thunder') { flash = 0; nextFlash = rnd(2.5, 7); }
    } else if (mode === 'snow') {
      n = Math.round(90 * d);
      for (i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(-H, H), r: rnd(1, 3.2), sp: rnd(18, 55), ph: rnd(0, 6.28), drift: rnd(0.3, 1.3), a: rnd(0.35, 0.85) });
    } else if (mode === 'heat') {
      n = Math.round(26 * d);
      for (i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1.2, 3.5), sp: rnd(12, 38), ph: rnd(0, 6.28), a: rnd(0.15, 0.4) });
    } else if (mode === 'wind') {
      n = Math.round(22 * d);
      for (i = 0; i < n; i++) leaves.push({ x: rnd(-W, W), y: rnd(0, H), r: rnd(4, 9), sp: rnd(90, 190), rot: rnd(0, 6.28), vr: rnd(-3, 3), ph: rnd(0, 6.28), col: ['#8bd17c', '#e3b55c', '#c98a4b', '#7fc29b'][Math.floor(rnd(0, 4))], a: rnd(0.3, 0.65) });
      for (i = 0; i < 12; i++) parts.push({ x: rnd(0, W), y: rnd(0, H), len: rnd(30, 100), sp: rnd(180, 360), a: rnd(0.08, 0.18), ph: rnd(0, 6.28) });
    } else if (mode === 'fog') {
      n = Math.round(5 * Math.max(0.6, d));
      for (i = 0; i < n; i++) waves.push({ x: rnd(-0.5 * W, W), y: rnd(0.15 * H, 0.95 * H), rx: rnd(W * 0.28, W * 0.55), ry: rnd(H * 0.12, H * 0.28), sp: rnd(6, 20), ph: rnd(0, 6.28), a: rnd(0.055, 0.11) });
    } else if (mode === 'cloud') {
      n = Math.round(4 * Math.max(0.6, d));
      for (i = 0; i < n; i++) waves.push({ x: rnd(-0.3 * W, W), y: rnd(0.1 * H, 0.8 * H), rx: rnd(W * 0.3, W * 0.6), ry: rnd(H * 0.12, H * 0.25), sp: rnd(5, 16), ph: rnd(0, 6.28), a: rnd(0.035, 0.075) });
    } else if (mode === 'frost') {
      n = Math.round(34 * d);
      for (i = 0; i < n; i++) stars.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.8, 2.4), ph: rnd(0, 6.28), sp: rnd(1.2, 3.2), a: rnd(0.25, 0.7) });
    } else if (mode === 'night') {
      n = Math.round(58 * d);
      for (i = 0; i < n; i++) stars.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.5, 1.8), ph: rnd(0, 6.28), sp: rnd(0.8, 2.6), a: rnd(0.2, 0.75) });
      n = Math.round(10 * d);
      for (i = 0; i < n; i++) motes.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1, 2.2), sp: rnd(8, 24), ph: rnd(0, 6.28), a: rnd(0.15, 0.4) });
    } else {
      n = Math.round(20 * d);
      for (i = 0; i < n; i++) motes.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1, 2.8), sp: rnd(7, 24), ph: rnd(0, 6.28), a: rnd(0.1, 0.28) });
    }
  }

  // ---------- 绘制 ----------
  function drawRain(dt) {
    var slant = 0.17;
    ctx.lineCap = 'round';
    for (var i = 0; i < drops.length; i++) {
      var p = drops[i];
      p.y += p.sp * dt;
      p.x += p.sp * slant * dt;
      if (p.y > H + p.len || p.x > W + 30) { p.y = rnd(-80, -10); p.x = rnd(-0.2 * W, W); }
      ctx.strokeStyle = 'rgba(170,215,255,' + p.a.toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.len * slant, p.y - p.len);
      ctx.stroke();
    }
    // 玻璃上慢慢滑落的雨滴
    for (var j = 0; j < parts.length; j++) {
      var d = parts[j];
      d.y += d.sp * dt;
      d.x += Math.sin(clock * 0.9 + d.ph) * 5 * dt;
      if (d.y > H + 24) { d.y = rnd(-40, -8); d.x = rnd(0.04 * W, 0.96 * W); }
      if (d.x < 4) d.x = 4; if (d.x > W - 4) d.x = W - 4;
      var tail = 16 + d.r * 8;
      ctx.strokeStyle = 'rgba(190,225,255,0.22)';
      ctx.lineWidth = d.r * 0.9;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - tail);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
      var g = ctx.createRadialGradient(d.x - d.r * 0.4, d.y - d.r * 0.4, 0.2, d.x, d.y, d.r * 2.1);
      g.addColorStop(0, 'rgba(240,250,255,0.62)');
      g.addColorStop(0.55, 'rgba(170,215,255,0.28)');
      g.addColorStop(1, 'rgba(150,200,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 2.2, 0, 6.2832);
      ctx.fill();
    }
    if (mode === 'thunder') {
      nextFlash -= dt;
      if (nextFlash <= 0) { flash = 1; nextFlash = rnd(3.5, 9); }
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 3.2);
        ctx.fillStyle = 'rgba(230,240,255,' + (flash * 0.28).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
        if (flash > 0.72) drawBolt();
      }
    }
  }
  function drawBolt() {
    var x = rnd(W * 0.2, W * 0.8), y = 0, seg = 7;
    ctx.save();
    ctx.strokeStyle = 'rgba(235,245,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = '#bcd7ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (var i = 1; i <= seg; i++) {
      x += rnd(-22, 22);
      y = (H * 0.45) * (i / seg);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  function drawSnow(dt) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y += p.sp * dt;
      p.x += Math.sin(clock * 0.8 + p.ph) * p.drift * 14 * dt + 8 * dt;
      if (p.y > H + 8) { p.y = rnd(-20, -2); p.x = rnd(0, W); }
      if (p.x > W + 8) p.x = -8;
      ctx.fillStyle = 'rgba(240,248,255,' + (p.a * (0.75 + 0.25 * Math.sin(clock * 2 + p.ph))).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.2832);
      ctx.fill();
      if (p.r > 2.4) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (p.a * 0.5).toFixed(3) + ')';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x - p.r * 1.8, p.y); ctx.lineTo(p.x + p.r * 1.8, p.y);
        ctx.moveTo(p.x, p.y - p.r * 1.8); ctx.lineTo(p.x, p.y + p.r * 1.8);
        ctx.stroke();
      }
    }
  }
  function drawFog(dt) {
    for (var i = 0; i < waves.length; i++) {
      var f = waves[i];
      f.x += f.sp * dt;
      if (f.x - f.rx > W) f.x = -f.rx;
      var cx = f.x + Math.sin(clock * 0.23 + f.ph) * 16;
      var cy = f.y + Math.cos(clock * 0.17 + f.ph) * 8;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, f.rx);
      g.addColorStop(0, 'rgba(215,228,245,' + f.a.toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(200,218,238,' + (f.a * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(200,218,238,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, f.ry / f.rx);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, f.rx, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }
  }
  function drawCloud(dt) {
    for (var i = 0; i < waves.length; i++) {
      var f = waves[i];
      f.x += f.sp * dt;
      if (f.x - f.rx > W) f.x = -f.rx;
      var cx = f.x, cy = f.y + Math.sin(clock * 0.15 + f.ph) * 10;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, f.rx);
      g.addColorStop(0, 'rgba(120,140,180,' + f.a.toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(100,120,165,' + (f.a * 0.5).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(90,110,160,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, f.ry / f.rx);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, f.rx, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }
  }
  function drawHeat(dt) {
    // 底部热浪渐变
    var bg = ctx.createLinearGradient(0, H * 0.35, 0, H);
    bg.addColorStop(0, 'rgba(255,170,80,0)');
    bg.addColorStop(0.62, 'rgba(255,140,60,0.055)');
    bg.addColorStop(1, 'rgba(255,105,45,0.16)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // 右上角太阳光晕
    var sg = ctx.createRadialGradient(W * 0.82, H * 0.12, 0, W * 0.82, H * 0.12, Math.max(W, H) * 0.55);
    var pulse = 0.1 + 0.03 * Math.sin(clock * 1.3);
    sg.addColorStop(0, 'rgba(255,220,150,' + pulse.toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    // 扭曲热浪线
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 7; i++) {
      var baseY = H * (0.42 + i * 0.075);
      ctx.beginPath();
      for (var x = -20; x <= W + 20; x += 14) {
        var y = baseY + Math.sin(x * 0.032 + clock * (2.1 + i * 0.13) + i) * (3.2 + i * 0.35);
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(255,175,95,' + (0.075 + 0.025 * Math.sin(clock * 1.7 + i)).toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
    // 上升的热气小泡
    for (var j = 0; j < parts.length; j++) {
      var p = parts[j];
      p.y -= p.sp * dt;
      p.x += Math.sin(clock * 1.4 + p.ph) * 8 * dt;
      if (p.y < -8) { p.y = H + 8; p.x = rnd(0, W); }
      ctx.fillStyle = 'rgba(255,205,145,' + (p.a * (0.7 + 0.3 * Math.sin(clock * 2.5 + p.ph))).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.2832);
      ctx.fill();
    }
  }
  function drawWind(dt) {
    for (var i = 0; i < parts.length; i++) {
      var s = parts[i];
      s.x += s.sp * dt;
      if (s.x > W + s.len) { s.x = -s.len - rnd(0, 120); s.y = rnd(0, H); }
      ctx.strokeStyle = 'rgba(190,220,255,' + s.a.toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + Math.sin(clock + s.ph) * 4);
      ctx.quadraticCurveTo(s.x + s.len * 0.5, s.y - 8 + Math.sin(clock * 1.2 + s.ph) * 5, s.x + s.len, s.y + Math.sin(clock * 0.8 + s.ph) * 4);
      ctx.stroke();
    }
    for (var j = 0; j < leaves.length; j++) {
      var l = leaves[j];
      l.x += l.sp * dt;
      l.y += Math.sin(clock * 1.8 + l.ph) * 22 * dt;
      l.rot += l.vr * dt;
      if (l.x > W + 20) { l.x = -20 - rnd(0, 60); l.y = rnd(0, H); }
      if (l.y < -20) l.y = H + 10; if (l.y > H + 20) l.y = -10;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.globalAlpha = l.a;
      ctx.fillStyle = l.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.r * 1.35, l.r * 0.65, 0, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(-l.r * 1.1, 0); ctx.lineTo(l.r * 1.1, 0); ctx.stroke();
      ctx.restore();
    }
  }
  function drawFrost(dt) {
    var cg = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(W, H) * 0.55);
    cg.addColorStop(0, 'rgba(180,225,255,0.14)');
    cg.addColorStop(1, 'rgba(180,225,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W * 0.5, H * 0.5);
    var sg = ctx.createRadialGradient(W, H, 0, W, H, Math.max(W, H) * 0.5);
    sg.addColorStop(0, 'rgba(200,235,255,0.12)');
    sg.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(W * 0.5, H * 0.5, W * 0.5, H * 0.5);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = s.a * (0.55 + 0.45 * Math.sin(clock * s.sp + s.ph));
      ctx.fillStyle = 'rgba(225,245,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
      if (s.r > 1.8) {
        ctx.strokeStyle = 'rgba(225,245,255,' + (a * 0.45).toFixed(3) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(s.x - s.r * 2, s.y); ctx.lineTo(s.x + s.r * 2, s.y);
        ctx.moveTo(s.x, s.y - s.r * 2); ctx.lineTo(s.x, s.y + s.r * 2);
        ctx.stroke();
      }
    }
  }
  function drawNight(dt) {
    var mg = ctx.createRadialGradient(W * 0.82, H * 0.16, 0, W * 0.82, H * 0.16, Math.max(W, H) * 0.45);
    mg.addColorStop(0, 'rgba(180,205,255,0.12)');
    mg.addColorStop(1, 'rgba(120,150,255,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = s.a * (0.5 + 0.5 * Math.sin(clock * s.sp + s.ph));
      ctx.fillStyle = 'rgba(225,235,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }
    for (var j = 0; j < motes.length; j++) {
      var p = motes[j];
      p.x += Math.sin(clock * 0.5 + p.ph) * 14 * dt;
      p.y += Math.cos(clock * 0.43 + p.ph) * 8 * dt;
      if (p.x < -6) p.x = W + 6; if (p.x > W + 6) p.x = -6;
      if (p.y < -6) p.y = H + 6; if (p.y > H + 6) p.y = -6;
      var glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      glow.addColorStop(0, 'rgba(255,240,170,' + (p.a * (0.65 + 0.35 * Math.sin(clock * 2 + p.ph))).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.2832); ctx.fill();
    }
  }
  function drawClear(dt) {
    var sg = ctx.createRadialGradient(W * 0.84, H * 0.12, 0, W * 0.84, H * 0.12, Math.max(W, H) * 0.6);
    var pulse = 0.075 + 0.02 * Math.sin(clock * 0.9);
    sg.addColorStop(0, 'rgba(255,225,160,' + pulse.toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < motes.length; i++) {
      var p = motes[i];
      p.x += Math.sin(clock * 0.35 + p.ph) * 9 * dt;
      p.y += Math.cos(clock * 0.31 + p.ph) * 6 * dt - 2 * dt;
      if (p.x < -6) p.x = W + 6; if (p.x > W + 6) p.x = -6;
      if (p.y < -6) p.y = H + 6; if (p.y > H + 6) p.y = -6;
      ctx.fillStyle = 'rgba(255,235,190,' + (p.a * (0.6 + 0.4 * Math.sin(clock * 1.6 + p.ph))).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    if (!W || !H) { resize(); if (!W || !H) return; }
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    clock += dt;
    ctx.clearRect(0, 0, W, H);
    if (mode === 'rain' || mode === 'thunder') drawRain(dt);
    else if (mode === 'snow') drawSnow(dt);
    else if (mode === 'fog') drawFog(dt);
    else if (mode === 'heat') drawHeat(dt);
    else if (mode === 'wind') drawWind(dt);
    else if (mode === 'frost') drawFrost(dt);
    else if (mode === 'night') drawNight(dt);
    else if (mode === 'cloud') drawCloud(dt);
    else drawClear(dt);
  }
  function startLoop() {
    if (running) return;
    if (!ensureCanvas()) return;
    running = true;
    lastTs = 0;
    resize();
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (ctx && W && H) ctx.clearRect(0, 0, W, H);
  }

  // ---------- 天气数据 ----------
  function conditionKey(code) {
    if (code === 0) return 'weatherClear';
    if (code === 1 || code === 2) return 'weatherPartly';
    if (code === 3) return 'weatherOvercast';
    if (code === 45 || code === 48) return 'weatherFog';
    if (code >= 51 && code <= 57) return 'weatherDrizzle';
    if (code >= 61 && code <= 67) return 'weatherRain';
    if (code >= 71 && code <= 77) return 'weatherSnow';
    if (code >= 80 && code <= 82) return 'weatherShowers';
    if (code >= 85 && code <= 86) return 'weatherSnow';
    if (code >= 95) return 'weatherThunder';
    return 'weatherClear';
  }
  function modeFor(code, temp, wind, isDay) {
    if (code >= 95) return { mode: 'thunder', effect: 'weatherEffectThunder' };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { mode: 'snow', effect: 'weatherEffectSnow' };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { mode: 'rain', effect: 'weatherEffectRain' };
    if (code === 45 || code === 48) return { mode: 'fog', effect: 'weatherEffectFog' };
    if (temp >= 30) return { mode: 'heat', effect: 'weatherEffectHeat' };
    if (temp <= 0) return { mode: 'frost', effect: 'weatherEffectFrost' };
    if (wind >= 28) return { mode: 'wind', effect: 'weatherEffectWind' };
    if (code === 3 || code === 2) return { mode: 'cloud', effect: 'weatherEffectCloud' };
    if (code <= 1 && isDay === 0) return { mode: 'night', effect: 'weatherEffectNight' };
    return { mode: 'clear', effect: 'weatherEffectClear' };
  }
  function applyWeather(data) {
    if (!data) return;
    var code = Number(data.code != null ? data.code : data.weather_code);
    if (!isFinite(code)) code = 0;
    var temp = Number(data.temp != null ? data.temp : data.temperature_2m);
    if (!isFinite(temp)) temp = 20;
    var wind = Number(data.wind != null ? data.wind : data.wind_speed_10m);
    if (!isFinite(wind)) wind = 0;
    var isDay = Number(data.isDay != null ? data.isDay : data.is_day);
    if (!isFinite(isDay)) isDay = 1;
    var m = modeFor(code, temp, wind, isDay);
    mode = m.mode;
    effectKey = m.effect;
    tempValue = Math.round(temp);
    weatherCondKey = conditionKey(code);
    weatherText = tr(weatherCondKey);
    spawnParticles();
    sayStatus(tr('weatherFxNow', { weather: weatherText, temp: tempValue, effect: tr(effectKey) }));
  }
  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!c || !c.ts || Date.now() - c.ts > LOCATION_TTL) return null;
      if (typeof c.code !== 'number' || typeof c.temp !== 'number') return null;
      return c;
    } catch (e) { return null; }
  }
  function writeCache(obj) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function fetchWeather(lat, lon) {
    sayStatus(tr('weatherFxLoading'));
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) +
      '&longitude=' + encodeURIComponent(lon) +
      '&current=temperature_2m,is_day,weather_code,wind_speed_10m&timezone=auto';
    return fetch(url, { method: 'GET', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) {
      var cur = j && j.current;
      if (!cur) throw new Error('no current');
      var data = {
        ts: Date.now(),
        lat: Math.round(Number(lat) * 100) / 100,
        lon: Math.round(Number(lon) * 100) / 100,
        temp: Number(cur.temperature_2m),
        code: Number(cur.weather_code),
        wind: Number(cur.wind_speed_10m) || 0,
        isDay: Number(cur.is_day)
      };
      writeCache(data);
      applyWeather(data);
    });
  }
  function locateAndLoad() {
    if (!enabled) return;
    var cached = readCache();
    if (cached) {
      applyWeather(cached);
      scheduleRefresh();
      return;
    }
    if (!navigator.geolocation) {
      setEnabled(false, true);
      sayStatus(tr('weatherFxLocErr'));
      return;
    }
    sayStatus(tr('weatherFxLocating'));
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (!enabled) return;
      var c = pos.coords || {};
      fetchWeather(c.latitude, c.longitude).then(function () {
        scheduleRefresh();
      }).catch(function () {
        if (enabled) sayStatus(tr('weatherFxNetErr'));
      });
    }, function () {
      if (!enabled) return;
      // 没定位成功就恢复成关闭，避免每次刷新都弹权限框
      setEnabled(false, true);
      sayStatus(tr('weatherFxLocErr'));
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 });
  }
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      if (!enabled) return;
      // 缓存过期后重新定位（权限已允许时通常会直接返回）
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      locateAndLoad();
    }, LOCATION_TTL + 10000);
  }

  function setEnabled(on, persist) {
    enabled = !!on;
    syncToggle();
    if (enabled) {
      startLoop();
      locateAndLoad();
    } else {
      clearTimeout(refreshTimer);
      refreshTimer = 0;
      stopLoop();
      sayStatus(tr('weatherFxTip'));
      if (persist) saveSettings({ weatherFx: false });
    }
    if (persist && enabled) saveSettings({ weatherFx: true });
  }

  function bindToggle(btn) {
    if (!btn || btn.__weatherBound) return;
    btn.__weatherBound = true;
    btn.addEventListener('click', function () { setEnabled(!enabled, true); });
  }

  function refreshTexts() {
    syncToggle();
    if (!enabled) {
      sayStatus(tr('weatherFxTip'));
    } else if (weatherCondKey && tempValue != null) {
      weatherText = tr(weatherCondKey);
      sayStatus(tr('weatherFxNow', { weather: weatherText, temp: tempValue, effect: tr(effectKey) }));
    }
  }

  function init() {
    var btn = toggleEl();
    if (!btn) { setTimeout(init, 400); return; }
    bindToggle(btn);
    var s = loadSettings();
    if (s.weatherFx) setEnabled(true, false);
    else refreshTexts();
    // 语言补丁/切换后刷新动态文案（按钮和天气状态）
    window.addEventListener('snakelangchange', function () { setTimeout(refreshTexts, 0); });
    setTimeout(refreshTexts, 600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
