/* 联机贪吃蛇 · 地球字体（Earth Nova + EarthNovaCN）
 * 开启后全站界面字体切换为卫星地貌彩色字体：
 *   - 英文字母使用 Earth Nova 原字体
 *   - 中文、数字、标点符号使用配套的 EarthNovaCN（同样为卫星地貌纹理）
 * 开关保存在 localStorage['snakeSettings'].earthFont，默认关闭；关闭时不加载字体文件。
 */
(function () {
  'use strict';

  var SETTINGS_KEY = 'snakeSettings';
  var STYLE_ID = 'earthFontStyle';
  var ROOT_CLASS = 'earth-font-on';
  var FONT_STACK = "'EarthNova','EarthNovaCN',-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',sans-serif";
  var CSS = [
    "@font-face{font-family:'EarthNova';src:url('/fonts/EarthNova-Web.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap;}",
    "@font-face{font-family:'EarthNovaCN';src:url('/fonts/EarthNovaCN-Regular.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap;}",
    "html." + ROOT_CLASS + "{--font-ui:" + FONT_STACK + " !important;}"
  ].join('\n');

  var FALLBACK = {
    earthFontTitle: '🌍 地球字体',
    earthFontTip: '开启后全站文字变为卫星地貌地球字体（含中文、数字和符号）',
    earthFontOff: '关闭',
    earthFontOn: '已开启',
    earthFontLoading: '正在加载字体…',
    earthFontReady: '已开启：中文、数字和符号均已切换为地球字体',
    earthFontFail: '字体加载失败，已回退系统字体'
  };

  function tr(key) {
    var s = null;
    try {
      if (typeof window.t === 'function') {
        var v = window.t(key);
        if (v && v !== key) s = v;
      }
    } catch (e) {}
    if (s == null) s = FALLBACK[key] || key;
    return s;
  }
  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveSettings(patch) {
    var s = loadSettings();
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(s, k)) s[k] = patch[k];
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }

  var enabled = false;
  var state = 'off'; // off | loading | ready | fail
  var loadingPromise = null;

  function toggleEl() { return document.getElementById('earthFontToggle'); }
  function statusEl() { return document.getElementById('earthFontStatus'); }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function applyCss(on) {
    var root = document.documentElement;
    if (on) {
      ensureStyle();
      root.classList.add(ROOT_CLASS);
    } else {
      root.classList.remove(ROOT_CLASS);
    }
  }

  function refreshTexts() {
    var b = toggleEl();
    if (b) {
      b.classList.toggle('active', !!enabled);
      b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      b.textContent = enabled ? tr('earthFontOn') : tr('earthFontOff');
    }
    var el = statusEl();
    if (el) {
      if (!enabled) el.textContent = tr('earthFontTip');
      else if (state === 'fail') el.textContent = tr('earthFontFail');
      else if (state === 'ready') el.textContent = tr('earthFontReady');
      else el.textContent = tr('earthFontLoading');
    }
    var g = document.getElementById('earthFontGroup');
    if (g) g.classList.toggle('earth-font-active', !!enabled);
  }

  function loadFonts() {
    if (loadingPromise) return loadingPromise;
    if (!document.fonts || typeof document.fonts.load !== 'function') {
      loadingPromise = Promise.resolve(true);
      return loadingPromise;
    }
    loadingPromise = Promise.all([
      document.fonts.load('16px EarthNova', 'Snake'),
      document.fonts.load('16px EarthNovaCN', '贪吃蛇')
    ]).then(function (lists) {
      // 两个字体都应至少返回一个 FontFace；加载失败返回空数组
      var ok1 = !!(lists && lists[0] && lists[0].length);
      var ok2 = !!(lists && lists[1] && lists[1].length);
      return ok1 && ok2;
    }).catch(function () { return false; });
    return loadingPromise;
  }

  function setEnabled(on, persist) {
    enabled = !!on;
    if (!enabled) {
      state = 'off';
      applyCss(false);
      refreshTexts();
      if (persist) saveSettings({ earthFont: false });
      return;
    }
    state = 'loading';
    applyCss(true);
    refreshTexts();
    if (persist) saveSettings({ earthFont: true });
    loadFonts().then(function (ok) {
      if (!enabled) return;
      state = ok ? 'ready' : 'fail';
      refreshTexts();
    });
  }

  function bindToggle(btn) {
    if (!btn || btn.__earthFontBound) return;
    btn.__earthFontBound = true;
    btn.addEventListener('click', function () { setEnabled(!enabled, true); });
  }

  function init() {
    var btn = toggleEl();
    if (!btn) { setTimeout(init, 400); return; }
    bindToggle(btn);
    var s = loadSettings();
    if (s.earthFont) setEnabled(true, false);
    else refreshTexts();
    window.addEventListener('snakelangchange', function () { setTimeout(refreshTexts, 0); });
    setTimeout(refreshTexts, 600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
