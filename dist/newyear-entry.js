/* 联机贪吃蛇 · 跨年倒计时入口
 * 入口元素带 data-newyear-entry，只在每年 12-25 到次年 1-1 00:30（按当前语言时区）显示。
 */
(function () {
  'use strict';

  var FALLBACK = {
    newyearEntrySub: 'Only {days} days until {year}',
    newyearArrivedTitle: '🎉 Happy {year}!'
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
      s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
    }
    return s;
  }

  function updateAnnual(now, tz) {
    var els = document.querySelectorAll('[data-annual-entry]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var deadlineYear = parseInt(el.getAttribute('data-annual-entry'), 10) || 2027;
      var deadline = window.SnakeTime.newYearTs(deadlineYear, tz);
      if (now.getTime() < deadline) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    }
  }

  function update() {
    if (!window.SnakeTime) return;
    var lang = '';
    try { lang = (typeof window.getLang === 'function') ? window.getLang() : (document.documentElement.lang || ''); } catch (e) {}
    var now = new Date();
    var info = window.SnakeTime.newYearInfo(now, lang);
    updateAnnual(now, info.tz);
    var els = document.querySelectorAll('[data-newyear-entry]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (info.visible) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
      var subs = el.querySelectorAll('.newyear-entry-sub');
      if (info.visible && subs.length) {
        var txt;
        if (info.arrived) {
          txt = tr('newyearArrivedTitle', { year: info.targetYear });
        } else {
          var total = Math.max(0, info.targetTs - info.now.getTime());
          var days = Math.floor(total / 86400000);
          txt = tr('newyearEntrySub', { year: info.targetYear, days: days });
        }
        for (var j = 0; j < subs.length; j++) subs[j].textContent = txt;
      }
    }
  }

  function boot() {
    update();
    try {
      window.addEventListener('snakelangchange', function () { setTimeout(update, 0); });
      window.addEventListener('load', function () { setTimeout(update, 0); });
      setInterval(update, 5000);
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
