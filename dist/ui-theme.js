/* 前端：AI 自定义界面主题（GLM 生成预览 + 保存 / 设为默认 / 取消 / 重新生成）
 * 只把服务端校验后的固定字段映射成 CSS 变量，不执行任何模型返回的 CSS/HTML/JS。
 * 和现有设置共用 localStorage['snakeSettings']。
 */
(function () {
  'use strict';
  var KEY = 'snakeSettings';
  var root = document.documentElement;
  var VARS = [
    '--bg', '--panel', '--panel-solid', '--panel2', '--line', '--text', '--muted',
    '--accent', '--accent-text', '--accent-2', '--accent2', '--purple', '--gold', '--danger',
    '--radius', '--shadow', '--glow', '--bg-glow-1', '--bg-glow-2', '--bg-glow-3',
    '--grid-line', '--font-ui', '--card-bg', '--card-border', '--accent-grad-2', '--on-accent'
  ];
  var FONTS = {
    system: "-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif",
    rounded: "'SF Pro Rounded','Nunito','PingFang SC','Microsoft YaHei',-apple-system,sans-serif",
    serif: "Georgia,'Songti SC','STSong','SimSun',serif",
    mono: "'SF Mono',Menlo,Consolas,'PingFang SC',monospace"
  };
  var FALLBACK = {
    customUiTitle: '🎨 AI 自定义界面',
    customUiTip: '描述你想要的风格，GLM 会生成预览；只改配色、圆角、字体和背景，不动布局。',
    customUiPh: '例如：深海蓝背景、青色霓虹、圆角大一点、像素风',
    customUiGenerate: '生成预览',
    customUiRegenerate: '重新生成',
    customUiCancel: '取消',
    customUiSetDefault: '设为默认',
    customUiSave: '保存',
    customUiNeedPrompt: '先写一句你想要的界面风格',
    customUiNeedTheme: '先生成一个自定义主题再切换',
    customUiGenerating: 'GLM 正在解析你的描述…',
    customUiRegenerating: 'GLM 正在换一个风格…',
    customUiPreviewHint: '预览中，还没有保存；可以重新生成、取消、保存或设为默认',
    customUiSaved: '已保存并启用，刷新后仍然生效',
    customUiSavedDefault: '已保存并设为默认主题，点「恢复默认」会回到它',
    customUiCanceled: '已取消预览，恢复原来的界面',
    customUiBadJson: '模型返回的主题格式不对，请重新生成一次',
    customUiTooFast: '生成得太快了，等一分钟再试',
    customUiDailyCap: '今天生成自定义界面的次数用完了，明天再来',
    aiNoKey: '服务器还没配 GLM key',
    aiUpstream: '模型没回应，稍后再试',
    notLoggedIn: '请先登录',
    badRequest: '请求格式错误',
    netErr: '网络出错，再试一次',
    customUiResetDone: '已恢复默认主题',
    customUiExport: '导出 CSS',
    customUiExported: 'CSS 已导出，可在下载文件夹里找到',
    customUiImport: '导入 CSS',
    customUiImported: 'CSS 已导入预览，保存后生效',
    customUiImportBad: '这个 CSS 里没有找到可用的主题变量',
    customUiImportTooBig: 'CSS 文件太大了'
  };

  var ui = {
    prompt: null, genRow: null, generate: null, bar: null, name: null, desc: null,
    regenerate: null, cancel: null, setDefault: null, save: null, exportBtn: null, importBtn: null, fileInput: null, status: null, reset: null
  };
  var previewTheme = null;
  var previewActive = false;
  var previewSource = '';
  var generating = false;
  var abortCtrl = null;
  var lastPrompt = '';
  var serverSynced = false;

  function callApi(path, opts) {
    if (window.SNAKE && typeof window.SNAKE.api === 'function') return window.SNAKE.api(path, opts);
    return fetch(path, Object.assign({ credentials: 'include', headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (r) { return r.json(); });
  }
  function localPrefs() {
    var s = loadSettings();
    return {
      theme: s.theme || s.defaultTheme || 'dark',
      defaultTheme: s.defaultTheme || 'dark',
      customTheme: s.customTheme || null
    };
  }
  function pushPrefs() {
    try {
      var p = localPrefs();
      if (!p.customTheme && p.theme === 'dark' && p.defaultTheme === 'dark' && !serverSynced) return;
      callApi('/api/ui/theme/prefs', { method: 'POST', body: JSON.stringify(p) }).catch(function () {});
      serverSynced = true;
    } catch (e) {}
  }
  function pullPrefs() {
    try {
      callApi('/api/ui/theme/prefs').then(function (r) {
        if (!r || !r.ok) return;
        var prefs = r.prefs;
        if (prefs && (prefs.customTheme || (prefs.theme && prefs.theme !== 'dark') || (prefs.defaultTheme && prefs.defaultTheme !== 'dark'))) {
          var patch = {};
          if (prefs.theme) patch.theme = prefs.theme;
          if (prefs.defaultTheme) patch.defaultTheme = prefs.defaultTheme;
          if (prefs.customTheme) patch.customTheme = prefs.customTheme;
          var s = loadSettings();
          if (JSON.stringify(patch.customTheme || null) !== JSON.stringify(s.customTheme || null) ||
              patch.theme !== s.theme || patch.defaultTheme !== s.defaultTheme) {
            saveSettings(patch);
            applySavedTheme();
          }
          serverSynced = true;
        } else {
          var lp = localPrefs();
          if (lp.customTheme || lp.theme !== 'dark' || lp.defaultTheme !== 'dark') pushPrefs();
        }
      }).catch(function () {});
    } catch (e) {}
  }

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveSettings(patch) {
    var s = loadSettings();
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s[k] = patch[k];
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  function rgb(hex) {
    var h = String(hex || '#5b8cff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function rgba(hex, a) {
    var c = rgb(hex);
    var alpha = Math.round(a * 1000) / 1000;
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  }
  function luminance(hex) {
    var c = rgb(hex).map(function (v) {
      var s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function onAccentColor(c) {
    var dark = '#07101f', white = '#ffffff';
    var scoreDark = Math.min(contrast(c.accent, dark), contrast(c.accent2, dark));
    var scoreWhite = Math.min(contrast(c.accent, white), contrast(c.accent2, white));
    return scoreDark > scoreWhite ? dark : white;
  }
  function themeMode(theme) {
    if (theme && (theme.mode === 'light' || theme.mode === 'dark')) return theme.mode;
    return 'dark';
  }

  function parseCssColor(v) {
    v = String(v || '').trim();
    var m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) {
      var h = m[1].toLowerCase();
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return '#' + h;
    }
    m = v.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
    if (m) {
      function hx(x) {
        var n = Math.max(0, Math.min(255, Math.round(Number(x) || 0))).toString(16);
        return n.length < 2 ? '0' + n : n;
      }
      return '#' + hx(m[1]) + hx(m[2]) + hx(m[3]);
    }
    return '';
  }
  function parseThemeCss(text, fileName) {
    text = String(text || '');
    if (!text || text.length > 256 * 1024) return null;
    var nameM = text.match(/\/\*\s*主题[：:]\s*([^\n*]*?)\s*\*\//);
    var descM = text.match(/\/\*\s*描述[：:]\s*([^\n*]*?)\s*\*\//);
    var name = nameM ? nameM[1] : '';
    var desc = descM ? descM[1] : '';
    if (!name && fileName) name = String(fileName).replace(/^snake-theme-/i, '').replace(/\.css$/i, '');
    name = String(name || '导入的主题').replace(/[\r\n]+/g, ' ').slice(0, 40).trim() || '导入的主题';
    desc = String(desc || '').replace(/[\r\n]+/g, ' ').slice(0, 120).trim();
    var raw = text.replace(/\/\*[\s\S]*?\*\//g, '');
    var vars = {};
    var re = /(?:^|[;{\s])--([a-z0-9-]+)\s*:\s*([^;{}]+);/gi;
    var m;
    while ((m = re.exec(raw))) vars[m[1].toLowerCase()] = m[2].trim();
    var bg = parseCssColor(vars['bg']);
    var textColor = parseCssColor(vars['text']);
    var accent = parseCssColor(vars['accent']);
    if (!bg || !textColor || !accent) return null;
    var light = luminance(bg) > 0.4;
    var panel = parseCssColor(vars['panel-solid']) || parseCssColor(vars['panel']) || (light ? '#ffffff' : '#161f33');
    var panel2 = parseCssColor(vars['panel2']) || panel;
    var line = parseCssColor(vars['line']) || accent;
    var muted = parseCssColor(vars['muted']) || textColor;
    var accent2Raw = parseCssColor(vars['accent-grad-2']) || parseCssColor(vars['accent2']) || parseCssColor(vars['accent-2']) || accent;
    var accent2Text = parseCssColor(vars['accent-2']) || parseCssColor(vars['accent2']) || accent2Raw;
    var accentText = parseCssColor(vars['accent-text']) || accent;
    var purple = parseCssColor(vars['purple']) || accent;
    var gold = parseCssColor(vars['gold']) || accent2Raw;
    var danger = parseCssColor(vars['danger']) || '#dc2626';
    var radius = parseFloat(vars['radius']);
    if (isNaN(radius)) radius = 16;
    radius = Math.max(0, Math.min(28, Math.round(radius)));
    var glow = 0.22;
    var ga = String(vars['glow'] || '').match(/rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\s*\)/i);
    if (ga) glow = Math.max(0, Math.min(0.5, (parseFloat(ga[1]) - 0.1) / 0.3));
    glow = Math.round(glow * 100) / 100;
    var fontRaw = String(vars['font-ui'] || '').replace(/\s+/g, '').toLowerCase();
    var font = 'system';
    for (var fk in FONTS) {
      if (FONTS[fk].replace(/\s+/g, '').toLowerCase() === fontRaw) { font = fk; break; }
    }
    if (font === 'system' && fontRaw) {
      if (/mono|menlo|consolas/.test(fontRaw)) font = 'mono';
      else if (/georgia|songti|simsun|stsong/.test(fontRaw)) font = 'serif';
      else if (/rounded|nunito/.test(fontRaw)) font = 'rounded';
    }
    var pattern = 'grid';
    var after = raw.match(/body::after\s*\{([^}]*)\}/i);
    if (after) {
      if (/background-image\s*:\s*none/i.test(after[1])) pattern = 'none';
      else if (/radial-gradient/i.test(after[1])) pattern = 'dots';
    }
    return {
      name: name,
      description: desc,
      mode: light ? 'light' : 'dark',
      colors: {
        bg: bg, panel: panel, panel2: panel2, line: line, text: textColor, muted: muted,
        accent: accent, accentText: accentText, accent2: accent2Raw, accent2Text: accent2Text,
        purple: purple, gold: gold, danger: danger
      },
      radius: radius, glow: glow, font: font, pattern: pattern
    };
  }
  function clearCustomVars() {
    for (var i = 0; i < VARS.length; i++) root.style.removeProperty(VARS[i]);
    root.removeAttribute('data-ui-pattern');
    root.removeAttribute('data-ui-custom');
  }
  function setVar(k, v) { root.style.setProperty(k, v); }

  function buildVarList(theme) {
    var c = theme.colors;
    var mode = themeMode(theme);
    var glow = Math.max(0, Math.min(0.5, Number(theme.glow) || 0));
    var radius = Math.max(0, Math.min(28, Number(theme.radius) || 0));
    var font = FONTS[theme.font] || FONTS.system;
    var light = mode === 'light';
    var accent2Text = c.accent2Text || c.accent2;
    var accentText = c.accentText || c.accent;
    return [
      ['--bg', c.bg],
      ['--panel', rgba(c.panel, light ? 0.9 : 0.84)],
      ['--panel-solid', c.panel],
      ['--panel2', c.panel2],
      ['--line', rgba(c.line, 0.3)],
      ['--text', c.text],
      ['--muted', c.muted],
      ['--accent', c.accent],
      ['--accent-text', accentText],
      ['--accent-2', accent2Text],
      ['--accent-grad-2', c.accent2],
      ['--accent2', accent2Text],
      ['--on-accent', onAccentColor(c)],
      ['--purple', c.purple],
      ['--gold', c.gold],
      ['--danger', c.danger],
      ['--radius', radius + 'px'],
      ['--shadow', '0 20px 56px ' + (light ? rgba(c.text, 0.16) : rgba(c.bg, 0.6))],
      ['--glow', '0 0 0 3px ' + rgba(c.accent, 0.1 + glow * 0.3)],
      ['--bg-glow-1', rgba(c.accent, 0.14 + glow * 0.45)],
      ['--bg-glow-2', rgba(c.purple, 0.1 + glow * 0.35)],
      ['--bg-glow-3', rgba(c.accent2, 0.07 + glow * 0.25)],
      ['--grid-line', rgba(c.line, 0.045 + glow * 0.12)],
      ['--font-ui', font],
      ['--card-bg', 'linear-gradient(180deg, ' + rgba(c.panel2, light ? 0.96 : 0.94) + ' 0%, ' + rgba(c.panel, light ? 0.97 : 0.95) + ' 100%)'],
      ['--card-border', rgba(c.line, 0.28)]
    ];
  }

  function applyCustom(theme) {
    if (!theme || !theme.colors) return;
    var light = themeMode(theme) === 'light';
    clearCustomVars();
    var vars = buildVarList(theme);
    for (var i = 0; i < vars.length; i++) setVar(vars[i][0], vars[i][1]);
    root.setAttribute('data-ui-pattern', theme.pattern || 'grid');
    root.setAttribute('data-ui-custom', '1');
    if (light) {
      root.setAttribute('data-theme', 'light');
      if (typeof window.fixGeetestLightTheme === 'function') {
        try { window.fixGeetestLightTheme(); } catch (e) {}
      }
    } else {
      root.removeAttribute('data-theme');
    }
  }

  function cssComment(v) {
    return String(v == null ? '' : v).replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ').slice(0, 120);
  }
  function buildCss(theme) {
    var vars = buildVarList(theme);
    var pattern = theme.pattern || 'grid';
    var out = [];
    out.push('/* Snake Online · AI 自定义主题 */');
    out.push('/* 主题：' + cssComment(theme.name || 'AI 自定义主题') + ' */');
    if (theme.description) out.push('/* 描述：' + cssComment(theme.description) + ' */');
    out.push('/* 导出时间：' + new Date().toISOString() + ' */');
    out.push(':root {');
    for (var i = 0; i < vars.length; i++) out.push('  ' + vars[i][0] + ': ' + vars[i][1] + ';');
    out.push('}');
    out.push('');
    out.push('/* 直接套用时，以下规则让字体、背景光斑和图案跟随主题；接入本站时可省略（本站已内置） */');
    out.push('html, body {');
    out.push('  background: var(--bg);');
    out.push('  color: var(--text);');
    out.push('  font-family: var(--font-ui);');
    out.push('}');
    out.push('body::before {');
    out.push('  background:');
    out.push('    radial-gradient(680px 460px at 10% -8%, var(--bg-glow-1), transparent 62%),');
    out.push('    radial-gradient(620px 460px at 96% 4%, var(--bg-glow-2), transparent 62%),');
    out.push('    radial-gradient(760px 520px at 50% 112%, var(--bg-glow-3), transparent 64%);');
    out.push('}');
    if (pattern === 'none') {
      out.push('body::after { background-image: none; }');
    } else if (pattern === 'dots') {
      out.push('body::after {');
      out.push('  background-image: radial-gradient(var(--grid-line) 1.3px, transparent 1.3px);');
      out.push('  background-size: 28px 28px;');
      out.push('}');
    } else {
      out.push('body::after {');
      out.push('  background-image:');
      out.push('    linear-gradient(var(--grid-line) 1px, transparent 1px),');
      out.push('    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px);');
      out.push('  background-size: 46px 46px;');
      out.push('}');
    }
    return out.join('\n') + '\n';
  }

  function exportThemeCss(theme) {
    if (!theme || !theme.colors) return;
    var css = buildCss(theme);
    var safeName = String(theme.name || 'theme')
      .replace(/[\\/:*?"<>|{};\s]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'theme';
    try {
      var blob = new Blob([css], { type: 'text/css;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'snake-theme-' + safeName + '.css';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      if (a.parentNode) a.parentNode.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      say('customUiExported', 'ok');
    } catch (e) {
      say('netErr', 'err');
    }
  }

  function onExportClick() {
    var theme = (previewActive && previewTheme) ? previewTheme : loadSettings().customTheme;
    exportThemeCss(theme);
  }

  function clearCustomTheme() {
    clearCustomVars();
  }

  function applyBase(mode) {
    clearCustomTheme();
    if (mode === 'light') {
      root.setAttribute('data-theme', 'light');
      if (typeof window.fixGeetestLightTheme === 'function') {
        try { window.fixGeetestLightTheme(); } catch (e) {}
      }
    } else {
      root.removeAttribute('data-theme');
    }
  }

  function applySavedTheme() {
    var s = loadSettings();
    var mode = s.theme || s.defaultTheme || 'dark';
    if (mode === 'custom' && !s.customTheme) mode = 'dark';
    if (mode === 'custom') applyCustom(s.customTheme);
    else applyBase(mode === 'light' ? 'light' : 'dark');
    syncThemeButtons();
    syncPreviewUI();
  }

  function currentSavedMode() {
    var s = loadSettings();
    var mode = s.theme || s.defaultTheme || 'dark';
    if (mode === 'custom' && !s.customTheme) mode = 'dark';
    return (mode === 'light' || mode === 'custom') ? mode : 'dark';
  }

  function syncThemeButtons() {
    var active = previewActive || generating ? 'custom' : currentSavedMode();
    document.querySelectorAll('.theme-btn[data-theme]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.theme === active);
    });
  }

  function msgText(key) {
    var s = '';
    if (window.t) {
      try {
        var tr = window.t(key);
        if (tr && tr !== key) s = tr;
      } catch (e) {}
    }
    if (!s) s = FALLBACK[key] || key;
    return s;
  }
  function say(key, kind) {
    if (!ui.status) return;
    ui.status.textContent = key ? msgText(key) : '';
    ui.status.className = 'set-tip custom-ui-status' + (kind ? ' ' + kind : '');
  }

  function syncPreviewUI() {
    if (!ui.bar) return;
    if (previewActive) {
      if (ui.genRow) ui.genRow.classList.add('hidden');
      ui.bar.classList.remove('hidden');
      if (ui.name) ui.name.textContent = (previewTheme && previewTheme.name) || '';
      if (ui.desc) ui.desc.textContent = (previewTheme && previewTheme.description) || '';
    } else {
      if (ui.genRow) ui.genRow.classList.remove('hidden');
      ui.bar.classList.add('hidden');
    }
    var busy = generating;
    [ui.generate, ui.regenerate, ui.setDefault, ui.save].forEach(function (b) {
      if (b) b.disabled = busy;
    });
    if (ui.regenerate) ui.regenerate.classList.toggle('hidden', previewSource === 'import');
    if (ui.cancel) ui.cancel.disabled = false;
    if (ui.exportBtn) ui.exportBtn.classList.toggle('hidden', !(previewActive || !!loadSettings().customTheme));
  }

  function setTheme(mode) {
    if (mode === 'custom') {
      var s = loadSettings();
      if (!s.customTheme) {
        say('customUiNeedTheme', 'err');
        syncThemeButtons();
        if (ui.prompt) {
          ui.prompt.scrollIntoView({ block: 'center', behavior: 'smooth' });
          try { ui.prompt.focus(); } catch (e) {}
        }
        return;
      }
      if (previewActive || generating) cancelPreview(true);
      saveSettings({ theme: 'custom' });
      applyCustom(s.customTheme);
      pushPrefs();
    } else {
      mode = mode === 'light' ? 'light' : 'dark';
      if (previewActive || generating) cancelPreview(true);
      saveSettings({ theme: mode });
      applyBase(mode);
      pushPrefs();
    }
    syncThemeButtons();
    syncPreviewUI();
  }

  function resetDefaultTheme() {
    var s = loadSettings();
    var d = s.defaultTheme || 'dark';
    if (d === 'custom' && !s.customTheme) d = 'dark';
    if (d !== 'light' && d !== 'custom') d = 'dark';
    setTheme(d);
    say('customUiResetDone', 'ok');
  }

  function cancelPreview(quiet) {
    if (generating && abortCtrl) {
      try { abortCtrl.abort(); } catch (e) {}
    }
    generating = false;
    abortCtrl = null;
    previewActive = false;
    previewTheme = null;
    previewSource = '';
    applySavedTheme();
    syncPreviewUI();
    say(quiet ? '' : 'customUiCanceled', '');
  }

  function onSettingsShow() {
    var s = loadSettings();
    if (ui.prompt && !ui.prompt.value && s.uiPrompt) ui.prompt.value = s.uiPrompt;
    syncThemeButtons();
    syncPreviewUI();
  }
  function onSettingsHide() {
    // 关闭设置时还没保存的预览直接取消，避免留下一个"没保存却生效"的主题
    if (previewActive || generating) cancelPreview(true);
  }

  function getLang() {
    try { if (typeof window.getLang === 'function') return window.getLang(); } catch (e) {}
    return 'zh-CN';
  }

  function generate(regenerate) {
    if (generating) return;
    var prompt = ui.prompt ? String(ui.prompt.value || '').trim() : '';
    if (!prompt) {
      say('customUiNeedPrompt', 'err');
      if (ui.prompt) try { ui.prompt.focus(); } catch (e) {}
      return;
    }
    var s = loadSettings();
    var base = (previewActive && previewTheme) ? previewTheme : (s.theme === 'custom' ? s.customTheme : null);
    generating = true;
    abortCtrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    syncThemeButtons();
    syncPreviewUI();
    say(regenerate ? 'customUiRegenerating' : 'customUiGenerating', '');
    fetch('/api/ui/theme', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: abortCtrl ? abortCtrl.signal : undefined,
      body: JSON.stringify({ prompt: prompt, lang: getLang(), regenerate: !!regenerate, baseTheme: base || undefined })
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        return { ok: r.ok, j: j };
      });
    }).then(function (res) {
      if (!generating) return;
      var j = res.j || {};
      if (!res.ok || !j.ok || !j.theme) {
        var key = j.key || 'aiUpstream';
        if (FALLBACK[key] == null && key !== 'aiUpstream') key = 'aiUpstream';
        throw { _key: key };
      }
      previewTheme = j.theme;
      previewActive = true;
      previewSource = 'ai';
      lastPrompt = prompt;
      generating = false;
      abortCtrl = null;
      applyCustom(previewTheme);
      syncThemeButtons();
      syncPreviewUI();
      say('customUiPreviewHint', '');
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      if (!generating) return;
      generating = false;
      abortCtrl = null;
      var key = (e && e._key) || 'netErr';
      if (!previewActive) applySavedTheme();
      syncThemeButtons();
      syncPreviewUI();
      say(key, 'err');
    });
  }

  function finishPreview(mode) {
    if (!previewActive || !previewTheme) return;
    var prompt = ui.prompt ? String(ui.prompt.value || '').trim() : '';
    var patch = { customTheme: previewTheme, theme: 'custom' };
    if (previewSource !== 'import') patch.uiPrompt = prompt;
    if (mode === 'default') patch.defaultTheme = 'custom';
    saveSettings(patch);
    pushPrefs();
    previewActive = false;
    previewTheme = null;
    previewSource = '';
    applyCustom(patch.customTheme);
    syncThemeButtons();
    syncPreviewUI();
    say(mode === 'default' ? 'customUiSavedDefault' : 'customUiSaved', 'ok');
  }

  function importCssText(text, fileName) {
    var theme = parseThemeCss(text, fileName);
    if (!theme) { say('customUiImportBad', 'err'); return false; }
    if (generating && abortCtrl) {
      try { abortCtrl.abort(); } catch (e) {}
    }
    generating = false;
    abortCtrl = null;
    previewTheme = theme;
    previewActive = true;
    previewSource = 'import';
    applyCustom(theme);
    syncThemeButtons();
    syncPreviewUI();
    say('customUiImported', 'ok');
    return true;
  }

  function onImportClick() {
    if (!ui.fileInput) return;
    try { ui.fileInput.value = ''; } catch (e) {}
    ui.fileInput.click();
  }

  function onImportFile() {
    var f = ui.fileInput && ui.fileInput.files && ui.fileInput.files[0];
    if (!f) return;
    if (f.size > 256 * 1024) {
      say('customUiImportTooBig', 'err');
      try { ui.fileInput.value = ''; } catch (e) {}
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      importCssText(String(reader.result || ''), f.name || '');
      try { ui.fileInput.value = ''; } catch (e) {}
    };
    reader.onerror = function () {
      say('customUiImportBad', 'err');
      try { ui.fileInput.value = ''; } catch (e) {}
    };
    reader.readAsText(f);
  }

  function bind() {
    ui.prompt = document.getElementById('customUiPrompt');
    ui.genRow = document.getElementById('customUiGenerateRow');
    ui.generate = document.getElementById('customUiGenerate');
    ui.bar = document.getElementById('customUiPreviewBar');
    ui.name = document.getElementById('customUiPreviewName');
    ui.desc = document.getElementById('customUiPreviewDesc');
    ui.regenerate = document.getElementById('customUiRegenerate');
    ui.cancel = document.getElementById('customUiCancel');
    ui.setDefault = document.getElementById('customUiSetDefault');
    ui.save = document.getElementById('customUiSave');
    ui.exportBtn = document.getElementById('customUiExport');
    ui.importBtn = document.getElementById('customUiImport');
    ui.fileInput = document.getElementById('customUiImportFile');
    ui.status = document.getElementById('customUiStatus');
    ui.reset = document.getElementById('themeResetBtn');

    document.querySelectorAll('.theme-btn[data-theme]').forEach(function (b) {
      if (b._uiThemeBound) return;
      b._uiThemeBound = true;
      b.addEventListener('click', function () { setTheme(b.dataset.theme || 'dark'); });
    });
    if (ui.reset && !ui.reset._uiThemeBound) {
      ui.reset._uiThemeBound = true;
      ui.reset.addEventListener('click', resetDefaultTheme);
    }
    if (ui.generate) ui.generate.addEventListener('click', function () { generate(false); });
    if (ui.regenerate) ui.regenerate.addEventListener('click', function () {
      var p = ui.prompt ? String(ui.prompt.value || '').trim() : '';
      // 描述没改 = 让模型换一个明显不同的方案；改了描述 = 在原方案上继续微调
      generate(p === lastPrompt);
    });
    if (ui.cancel) ui.cancel.addEventListener('click', function () { cancelPreview(false); });
    if (ui.save) ui.save.addEventListener('click', function () { finishPreview('save'); });
    if (ui.setDefault) ui.setDefault.addEventListener('click', function () { finishPreview('default'); });
    if (ui.exportBtn) ui.exportBtn.addEventListener('click', onExportClick);
    if (ui.importBtn) ui.importBtn.addEventListener('click', onImportClick);
    if (ui.fileInput) ui.fileInput.addEventListener('change', onImportFile);
    syncThemeButtons();
    syncPreviewUI();
  }

  // 尽早应用已保存的主题，减少刷新时的闪烁（此时 body 还没解析，只操作 html 变量）
  applySavedTheme();

  function startSync() {
    if (window.SNAKE && typeof window.SNAKE.api === 'function') { pullPrefs(); return; }
    if (/^https?:$/.test(location.protocol)) { pullPrefs(); return; }
    setTimeout(startSync, 300);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bind(); onSettingsShow(); startSync(); });
  } else {
    bind();
    onSettingsShow();
    startSync();
  }

  window.UiTheme = {
    applySaved: applySavedTheme,
    syncFromServer: pullPrefs,
    applyCustom: applyCustom,
    clearCustom: clearCustomTheme,
    setTheme: setTheme,
    resetDefault: resetDefaultTheme,
    cancelPreview: cancelPreview,
    onSettingsShow: onSettingsShow,
    onSettingsHide: onSettingsHide,
    currentMode: function () { return previewActive || generating ? 'custom' : currentSavedMode(); },
    previewing: function () { return previewActive || generating; },
    exportCss: function (theme) { exportThemeCss(theme || previewTheme || loadSettings().customTheme); },
    parseCss: parseThemeCss,
    importCss: importCssText
  };
})();