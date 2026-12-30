/* 联机贪吃蛇 · 节日彩蛋
 *
 * 按「当前界面语言对应时区」的日历日期自动挂主题（不是服务器时间，也不是浏览器本地时间）：
 * 不同语言使用不同时区（见 world-time.js），比如英文按纽约时间、中文按北京时间判断节日。
 *   圣诞 12/23–12/26 · 元旦 12/30–1/2 · 情人节 2/14 · 万圣 10/30–11/1
 *   愚人节 4/1（方向键反转）
 *   外国节日（所有语言都显示，中文也显示外国节日）：
 *   复活节（Good Friday–Easter Monday）· 感恩节（11 月第 4 个周四 + 黑五）
 *   中国节日（只在中文界面显示，外语界面不显示）：春节（除夕到初五）· 儿童节 6/1 · 国庆 10/1–10/7
 *
 * 效果只动外观和愚人节的操作，不碰玩法数据：
 *   1. 登录/大厅飘落粒子（对局里不飘，免得挡视线）
 *   2. 食物换画法（礼物盒 / 红包 / 南瓜 / 气球 / 星星 / 红心 / 彩蛋 / 火鸡腿 / 问号）
 *   3. 蛇头戴帽子
 *
 * 不想看：localStorage.setItem('snakeFestive','off')
 * 想提前预览：?festive=xmas（xmas/newyear/valentine/spring/easter/halloween/thanksgiving/kids/national/april/none）
 * 想验证某一天：再加 &festiveDate=2026-11-26（只影响选主题，方便调试）
 */
(function () {
  'use strict';

  var OFF = 'off';
  try { if (localStorage.getItem('snakeFestive') === OFF) { window.Festive = null; return; } } catch (e) {}

  // ---------- 今天是哪个节 ----------
  // 农历春节没有内置算法，这里手写近几年正月初一的公历日期（2030 之后再补）
  var CNY = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'];

  var THEMES = {
    xmas:         { name: '圣诞', particle: '#eaf2ff', accent: '#ef4444',
                    greeting: '🎄 圣诞快乐！礼物盒管够', greetingEn: '🎄 Merry Christmas! Gift boxes everywhere' },
    newyear:      { name: '元旦', particle: '#ffe9a8', accent: '#facc15',
                    greeting: '🎉 新年快乐！今年也要吃满屏', greetingEn: '🎉 Happy New Year! Eat the whole board' },
    valentine:    { name: '情人节', particle: '#ff9ec4', accent: '#f43f5e',
                    greeting: '💗 情人节快乐，红心随便吃', greetingEn: "💗 Happy Valentine's Day — hearts on the menu" },
    spring:       { name: '春节', particle: '#ffd166', accent: '#dc2626',
                    greeting: '🧧 新春大吉，红包掉一地', greetingEn: '🧧 Happy Lunar New Year! Red envelopes everywhere' },
    easter:       { name: '复活节', particle: '#c7f0d0', accent: '#a3e635',
                    greeting: '🐣 复活节快乐，彩蛋藏不完了', greetingEn: '🐣 Happy Easter! Eggs everywhere' },
    halloween:    { name: '万圣节', particle: '#ffa94d', accent: '#f97316',
                    greeting: '🎃 万圣节快乐，今晚南瓜管饱', greetingEn: '🎃 Happy Halloween! Pumpkins for dinner' },
    thanksgiving: { name: '感恩节', particle: '#ffbe76', accent: '#f59e0b',
                    greeting: '🦃 感恩节快乐，来只火鸡腿', greetingEn: '🦃 Happy Thanksgiving! Turkey legs all around' },
    kids:         { name: '儿童节', particle: '#7dd3fc', accent: '#38bdf8',
                    greeting: '🎈 儿童节快乐！', greetingEn: "🎈 Happy Children's Day!" },
    national:     { name: '国庆', particle: '#ff8a8a', accent: '#ef4444',
                    greeting: '🎆 国庆快乐！', greetingEn: '🎆 Happy National Day!' },
    april:        { name: '愚人节', particle: '#a78bfa', accent: '#a78bfa', flip: true,
                    greeting: '🙃 愚人节！今天按键是反的，加油', greetingEn: '🙃 April Fools! Your controls are reversed today' }
  };

  var langOverride = (location.search.match(/[?&]festiveLang=([a-zA-Z-]+)/) || [])[1];
  function lang() {
    if (langOverride) return langOverride.toLowerCase();
    var l = '';
    try { l = document.documentElement.lang || navigator.language || 'en'; } catch (e) { l = 'en'; }
    return String(l || 'en').toLowerCase();
  }
  function isCN() { return lang().indexOf('zh') === 0; }

  function dayKey(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function days(a, b) {
    // 都归到本地零点再比，跨时区/夏令时也不会差一天
    var x = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    var y = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((x - y) / 86400000);
  }
  function isSpring(d) {
    for (var i = 0; i < CNY.length; i++) {
      var diff = days(d, new Date(CNY[i] + 'T00:00:00'));
      if (diff >= -1 && diff <= 5) return true;   // 除夕到初五
    }
    return false;
  }
  // 复活节：Anonymous Gregorian algorithm
  function easterDate(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
        h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
        l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
        month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function isEaster(d) {
    var off = days(d, easterDate(d.getFullYear()));
    return off >= -2 && off <= 1;   // Good Friday 到 Easter Monday
  }
  function isThanksgiving(d) {
    if (d.getMonth() !== 10) return false;                         // 十一月
    var first = new Date(d.getFullYear(), 10, 1);
    var firstThu = 1 + ((4 - first.getDay() + 7) % 7);             // 第一个周四
    var fourthThu = firstThu + 21;
    return d.getDate() === fourthThu || d.getDate() === fourthThu + 1;   // 感恩节 + 黑五
  }

  function pickTheme(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    if (m === 4 && day === 1) return 'april';
    if (m === 12 && day >= 23 && day <= 26) return 'xmas';
    if ((m === 12 && day >= 30) || (m === 1 && day <= 2)) return 'newyear';
    if (m === 2 && day === 14) return 'valentine';
    if (m === 10 && day >= 30) return 'halloween';
    if (m === 11 && day === 1) return 'halloween';
    // 中国节日只在中文界面显示；外语界面不显示春节 / 儿童节 / 国庆
    if (isCN()) {
      if (m === 6 && day === 1) return 'kids';
      if (m === 10 && day >= 1 && day <= 7) return 'national';
      if (isSpring(d)) return 'spring';
    }
    // 外国节日：中文界面也显示
    if (isEaster(d)) return 'easter';
    if (isThanksgiving(d)) return 'thanksgiving';
    return null;
  }

  var forced = (location.search.match(/[?&]festive=([a-z]+)/) || [])[1];
  var dateOverride = (location.search.match(/[?&]festiveDate=(\d{4}-\d{2}-\d{2})/) || [])[1];
  function today() {
    if (dateOverride) {
      var p = dateOverride.split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    // 按当前界面语言对应时区取日历日期（不同语言不同时间）
    try {
      if (window.SnakeTime) return window.SnakeTime.civilDate(new Date(), lang());
    } catch (e) {}
    return new Date();
  }

  var id = null, theme = THEMES.xmas;
  function resolve() {
    var next = forced === 'none' ? null : (forced && THEMES[forced] ? forced : pickTheme(today()));
    id = next;
    theme = next ? THEMES[next] : THEMES.xmas;
    return next;
  }
  if (!resolve()) { window.Festive = null; return; }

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

  function heart(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.72);
    ctx.bezierCurveTo(cx - r * 1.55, cy - r * 0.25, cx - r * 0.62, cy - r * 1.45, cx, cy - r * 0.5);
    ctx.bezierCurveTo(cx + r * 0.62, cy - r * 1.45, cx + r * 1.55, cy - r * 0.25, cx, cy + r * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  function drawFood(ctx, cx, cy, cell, now) {
    if (!id) return;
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
    } else if (id === 'valentine') {
      // 红心
      ctx.fillStyle = '#f43f5e';
      heart(ctx, cx, cy, r);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.42, cy - r * 0.5, r * 0.17, r * 0.11, -0.6, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'easter') {
      // 彩蛋
      ctx.fillStyle = '#fdf2f8';
      ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.05, r * 0.72, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.05, r * 0.72, r * 0.9, 0, 0, Math.PI * 2); ctx.clip();
      var bands = ['#f472b6', '#60a5fa', '#facc15'];
      for (var bi = 0; bi < bands.length; bi++) {
        ctx.fillStyle = bands[bi];
        ctx.fillRect(cx - r, cy - r * 0.55 + bi * r * 0.55, r * 2, r * 0.24);
      }
      ctx.restore();
    } else if (id === 'thanksgiving') {
      // 火鸡腿：肉 + 骨头
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.5);
      ctx.fillStyle = '#f6e7c8';                    // 骨头
      roundRect(ctx, r * 0.28, -r * 0.16, r * 0.86, r * 0.32, r * 0.16); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 1.12, -r * 0.18, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 1.12, r * 0.18, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a9552c';                    // 肉
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.5);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.2, -r * 0.42, -r * 0.62);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.92, r * 0.5, -r * 0.2);
      ctx.quadraticCurveTo(r * 0.68, r * 0.62, -r * 0.72, r * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)';      // 高光
      ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.3, r * 0.12, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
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
  var HATS = { xmas: 1, halloween: 1, spring: 1, april: 1, valentine: 1, easter: 1, thanksgiving: 1 };
  function drawHat(ctx, hx, hy, cell, dir) {
    var r = cell * 0.46;
    var up = !dir || dir.y <= 0;
    if (!HATS[id]) return;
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
    } else if (id === 'halloween' || id === 'thanksgiving') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.02, r * 0.5, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b1f0a';
      ctx.fillRect(-r * 0.26, -r * 1.02, r * 0.1, r * 0.12);
      ctx.fillRect(r * 0.16, -r * 1.02, r * 0.1, r * 0.12);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-r * 0.06, -r * 1.52, r * 0.12, r * 0.2);
    } else if (id === 'spring') {
      ctx.fillStyle = '#d92b2b';
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.06, r * 0.42, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-r * 0.2, -r * 1.52, r * 0.4, r * 0.08);
      ctx.fillRect(-r * 0.2, -r * 0.64, r * 0.4, r * 0.08);
      ctx.fillRect(-r * 0.05, -r * 0.62, r * 0.1, r * 0.26);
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
    } else if (id === 'valentine') {
      // 头顶一颗小红心
      ctx.fillStyle = '#f43f5e';
      heart(ctx, 0, -r * 1.12, r * 0.42);
    } else if (id === 'easter') {
      // 兔耳
      ctx.fillStyle = '#fdf2f8';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 1.5, r * 0.19, r * 0.62, -0.18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 1.5, r * 0.19, r * 0.62, 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 1.5, r * 0.09, r * 0.42, -0.18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 1.5, r * 0.09, r * 0.42, 0.18, 0, Math.PI * 2); ctx.fill();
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
  var cv = null, cctx = null, flakes = [], raf = 0, badgeEl = null;
  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function inGame() {
    var g = document.getElementById('panel-game');
    return !!(g && !g.classList.contains('hidden'));
  }

  function makeSnow() {
    if (cv) return;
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
      var todayKey = dayKey(today());
      if (localStorage.getItem(k) === todayKey) return;
      localStorage.setItem(k, todayKey);
    } catch (e) {}
    var msg = isCN() ? theme.greeting : theme.greetingEn;
    if (typeof window.showToast === 'function') setTimeout(function () { window.showToast(msg); }, 1400);
  }

  // ---------- 愚人节：方向对调 ----------
  var OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  function flipDir(d) { return (theme.flip && OPP[d]) ? OPP[d] : d; }

  function badge() {
    if (!theme.flip) return;
    var el = document.createElement('div');
    el.id = 'festiveBadge';
    el.textContent = isCN() ? '🙃 愚人节 · 方向反转中' : '🙃 April Fools · controls reversed';
    el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:96;' +
      'padding:6px 14px;border-radius:999px;font-size:12px;letter-spacing:.02em;pointer-events:none;' +
      'background:rgba(124,92,255,.22);color:#d8ccff;border:1px solid rgba(167,139,250,.5);backdrop-filter:blur(6px)';
    document.body.appendChild(el);
    badgeEl = el;
  }

  window.Festive = {
    get id() { return id; },
    get theme() { return theme; },
    dir: flipDir,
    food: drawFood,
    hat: drawHat,
    // 调试用：传 '2026-11-26' 看那天会选哪个主题
    pick: function (iso) {
      var p = String(iso || '').split('-');
      var d = p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : new Date();
      return pickTheme(d);
    },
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

  // 在设置里换语言时，主题集和时区也跟着换（中国节日只在中文显示，外国节日所有语言都显示）
  try {
    window.addEventListener('snakelangchange', function () {
      if (forced) return;
      var before = id;
      resolve();
      if (id && id !== before && badgeEl) {
        badgeEl.textContent = isCN() ? '🙃 愚人节 · 方向反转中' : '🙃 April Fools · controls reversed';
      }
      if (!id) {
        if (cv) cv.style.display = 'none';
        if (badgeEl) badgeEl.style.display = 'none';
      } else {
        if (cv) cv.style.display = '';
        if (badgeEl) badgeEl.style.display = '';
      }
    });
  } catch (e) {}
})();
