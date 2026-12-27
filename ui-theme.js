'use strict';
/*
 * AI 自定义界面主题（GLM 解析自然语言 → 受限制的 JSON 主题）
 *
 * 接口：
 *   POST /api/ui/theme  { prompt, lang?, regenerate?, baseTheme? }
 *
 * 安全边界：
 *   - 不接收、不执行模型返回的任何 CSS / HTML / JS；
 *   - 模型只负责给出一组固定字段（12 个十六进制颜色 + 圆角/字体/图案/发光强度）；
 *   - 服务端统一校验、裁剪并修正文字对比度，前端只把这组字段映射成 CSS 变量。
 */
module.exports = function createUiTheme(ctx) {
  const { sendJSON, readBody, authFromReq } = ctx;
  const ai = ctx.ai || {};

  const COLOR_KEYS = ['bg', 'panel', 'panel2', 'line', 'text', 'muted', 'accent', 'accent2', 'purple', 'gold', 'danger'];
  const FONTS = ['system', 'rounded', 'serif', 'mono'];
  const PATTERNS = ['grid', 'dots', 'none'];
  const DEFAULT_COLORS = {
    bg: '#0b1020', panel: '#151b30', panel2: '#1b2340', line: '#5b8cff',
    text: '#e9eeff', muted: '#9aa3c7', accent: '#5b8cff', accent2: '#22d3ee',
    purple: '#a78bfa', gold: '#fbbf24', danger: '#ff6b6b'
  };

  // 每个账号每分钟 8 次、每天 100 次
  const hits = new Map();
  function allow(user) {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    let r = hits.get(user);
    if (!r) { r = { min: 0, minAt: now, day, dayN: 0 }; hits.set(user, r); }
    if (now - r.minAt > 60000) { r.min = 0; r.minAt = now; }
    if (r.day !== day) { r.day = day; r.dayN = 0; }
    if (r.min >= 8) return { ok: false, key: 'customUiTooFast', msg: '生成得太快了，等一分钟再试' };
    if (r.dayN >= 100) return { ok: false, key: 'customUiDailyCap', msg: '今天生成自定义界面的次数用完了，明天再来' };
    r.min++; r.dayN++;
    return { ok: true };
  }

  function parseHex(v) {
    if (typeof v !== 'string') return null;
    let s = v.trim().toLowerCase();
    if (!s.startsWith('#')) s = '#' + s;
    if (/^#[0-9a-f]{3}$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (!/^#[0-9a-f]{6}$/.test(s)) return null;
    return s;
  }
  function rgb(hex) {
    const h = hex.slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function toHex(r, g, b) {
    return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  }
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function luminance(hex) {
    const c = rgb(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function colorDist(a, b) {
    const A = rgb(a), B = rgb(b);
    return Math.sqrt(Math.pow(A[0] - B[0], 2) + Math.pow(A[1] - B[1], 2) + Math.pow(A[2] - B[2], 2));
  }
  function readable(fg, bg, min, target) {
    if (contrast(fg, bg) >= min) return fg;
    const preferred = target || (luminance(bg) > 0.42 ? '#0b1020' : '#ffffff');
    for (let t = 0.2; t < 1; t += 0.2) {
      const c = mix(fg, preferred, t);
      if (contrast(c, bg) >= min) return c;
    }
    if (contrast(preferred, bg) >= min) return preferred;
    const other = preferred === '#ffffff' ? '#000000' : '#ffffff';
    return contrast(other, bg) > contrast(preferred, bg) ? other : preferred;
  }
  function cleanText(v, max) {
    return String(v == null ? '' : v)
      .replace(/[\u0000-\u001f\u007f<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }
  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeTheme(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const src = (raw.theme && typeof raw.theme === 'object') ? raw.theme : raw;
    const cs = (src.colors && typeof src.colors === 'object') ? src.colors : src;
    const c = {};
    for (const k of COLOR_KEYS) c[k] = parseHex(cs[k]) || DEFAULT_COLORS[k];
    const accentRaw = c.accent;
    const accentText = readable(accentRaw, c.bg, 3.2);
    const accent2Raw = c.accent2;

    // 修正可读性：正文、次要文字在背景上能看清
    c.text = readable(c.text, c.bg, 4.5);
    c.muted = readable(c.muted, c.bg, 3.2);
    // accent2 保留模型给的鲜艳色用于渐变/光斑，另派生一个适合当文字色的可读版本
    const accent2Text = readable(accent2Raw, c.bg, 3.0);
    c.gold = readable(c.gold, c.bg, 3.0);
    c.danger = readable(c.danger, c.bg, 3.0);
    // 主强调色同样保留鲜艳色用于按钮/边框/光斑，另行派生可读文字色
    // GLM 有时会把 panel/panel2/line 返回成和 bg 一样的颜色，导致面板、边框、网格完全看不见；这里补出层次
    const lightBg = luminance(c.bg) > 0.42;
    if (colorDist(c.panel, c.bg) < 22) {
      c.panel = lightBg ? mix(c.bg, '#ffffff', 0.65) : mix(c.bg, '#ffffff', 0.085);
    }
    if (colorDist(c.panel2, c.bg) < 22 || colorDist(c.panel2, c.panel) < 16) {
      c.panel2 = lightBg ? mix(c.panel, '#000000', 0.06) : mix(c.panel, '#ffffff', 0.075);
    }
    if (colorDist(c.line, c.bg) < 24) {
      c.line = mix(c.bg, c.accent, 0.55);
    }
    c.accent = accentRaw;
    c.accentText = accentText;
    c.accent2 = accent2Raw;
    c.accent2Text = accent2Text;
    const mode = lightBg ? 'light' : 'dark';
    const theme = {
      name: cleanText(src.name, 24) || 'AI 自定义主题',
      description: cleanText(src.description, 80) || '由 GLM 根据描述生成的界面主题',
      mode,
      colors: c,
      radius: Math.round(clampNum(src.radius, 0, 28, 16)),
      glow: Math.round(clampNum(src.glow, 0, 0.5, 0.22) * 100) / 100,
      font: FONTS.includes(src.font) ? src.font : 'system',
      pattern: PATTERNS.includes(src.pattern) ? src.pattern : 'grid'
    };
    return theme;
  }

  function extractJson(text) {
    let s = String(text || '').trim();
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const first = s.indexOf('{'), last = s.lastIndexOf('}');
    if (first < 0 || last <= first) return null;
    try { return JSON.parse(s.slice(first, last + 1)); } catch { return null; }
  }

  function systemPrompt(baseTheme, regenerate) {
    const base = baseTheme
      ? '\n当前主题（如果用户想调整它，请在此基础上修改，不要丢掉没说改的部分）：\n' + JSON.stringify(baseTheme)
      : '';
    return [
      '你是「多人联机贪吃蛇」的界面主题设计师。把用户对界面的描述解析成一个严格 JSON 对象，只输出 JSON 本身，不要 Markdown 代码块、不要解释。',
      '你只能调整视觉主题：配色、圆角、字体风格、背景网格图案、发光强度；不能改变页面布局，不能删减或新增按钮，不能输出 CSS/HTML/JS。',
      '输出格式固定如下：',
      '{"name":"主题名","description":"一句话说明","colors":{"bg":"#RRGGBB","panel":"#RRGGBB","panel2":"#RRGGBB","line":"#RRGGBB","text":"#RRGGBB","muted":"#RRGGBB","accent":"#RRGGBB","accent2":"#RRGGBB","purple":"#RRGGBB","gold":"#RRGGBB","danger":"#RRGGBB"},"radius":16,"glow":0.22,"font":"system","pattern":"grid"}',
      '规则：',
      '- 所有颜色必须是 6 位十六进制 #RRGGBB；bg 是页面背景，panel/panel2 是面板背景，line 是边框线，text 是正文，muted 是次要文字，accent 是主按钮渐变的起始色，accent2 是渐变第二色和点缀色；两者都可以用鲜艳明亮的颜色，按钮/文字会自动适配深浅；purple/gold/danger 分别是紫/金/警示色。',
      '- text 对 bg 对比度至少 4.5，muted 对 bg 至少 3.2；accent 和 accent2 可以用鲜艳的亮色，按钮文字和强调文字的颜色会自动适配深浅。',
      '- panel、panel2 必须比 bg 更亮或更暗，三者不能是同一个颜色；line 是可见的边框线颜色，不能和 bg 相同；grid-line 会由 line 自动派生。',
      '- font 只能是 system、rounded、serif、mono 之一；pattern 只能是 grid、dots、none 之一；radius 是 0 到 28 的整数；glow 是 0 到 0.5 的数字。',
      '- name 不超过 12 个汉字（或 24 个字符），description 不超过 40 个字。',
      '- 用户描述是中文就用中文起名，是英文就用英文起名。',
      regenerate ? '- 这是重新生成：请给出与上一版明显不同的配色和整体氛围（比如上一版是暗色霓虹，这次可以换浅色、森林、复古、单色等）。' : '',
      base
    ].filter(Boolean).join('\n');
  }

  async function callModel(messages, maxTokens) {
    if (!ai.key) return { ok: false, key: 'aiNoKey', msg: '服务器还没配 AI key' };
    const base = String(ai.base || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
    const models = [ai.uiModel, ai.chatModel, 'glm-4-flash', 'glm-4.6-flash'].filter(Boolean)
      .filter((m, i, a) => a.indexOf(m) === i);
    let lastErr = '';
    for (const model of models) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 25000);
      try {
        const r = await fetch(base + '/chat/completions', {
          method: 'POST', signal: ctrl.signal,
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + ai.key },
          body: JSON.stringify({ model, messages, temperature: 0.85, max_tokens: maxTokens || 520, stream: false })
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

  async function generate(user, body) {
    const prompt = String(body.prompt || '').trim().slice(0, 300);
    if (!prompt) return { ok: false, key: 'customUiNeedPrompt', msg: '先写一句你想要的界面风格', status: 400 };
    const gate = allow(user);
    if (!gate.ok) return { ok: false, key: gate.key, msg: gate.msg, status: 429 };
    const baseTheme = body.baseTheme ? normalizeTheme({ theme: body.baseTheme }) : null;
    const regenerate = !!body.regenerate;
    const messages = [
      { role: 'system', content: systemPrompt(baseTheme, regenerate) },
      { role: 'user', content: prompt }
    ];
    const r = await callModel(messages, 520);
    if (!r.ok) return r;
    const raw = extractJson(r.reply);
    const theme = normalizeTheme(raw);
    if (!theme) return { ok: false, key: 'customUiBadJson', msg: '模型返回的主题格式不对，请重新生成一次' };
    return { ok: true, theme, model: r.model };
  }

  async function handle(req, res, urlPath) {
    const user = authFromReq(req);
    if (!user) return sendJSON(res, 401, { ok: false, msg: '未登录', key: 'notLoggedIn' });
    if (urlPath === '/api/ui/theme/prefs') {
      const getPrefs = ctx.getThemePrefs || (() => null);
      const setPrefs = ctx.saveThemePrefs || (() => false);
      if (req.method === 'GET') {
        return sendJSON(res, 200, { ok: true, prefs: getPrefs(user) || null }, { 'Cache-Control': 'no-store' });
      }
      if (req.method === 'POST') {
        const body = await readBody(req);
        if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
        const rawTheme = body.customTheme;
        let customTheme = null;
        if (rawTheme && typeof rawTheme === 'object') {
          customTheme = normalizeTheme({ theme: rawTheme });
          if (!customTheme) return sendJSON(res, 400, { ok: false, msg: '主题格式不对', key: 'customUiBadJson' });
        }
        const allowed = ['custom', 'light', 'dark'];
        let theme = allowed.includes(body.theme) ? body.theme : (customTheme ? 'custom' : 'dark');
        if (theme === 'custom' && !customTheme) theme = 'dark';
        let defaultTheme = allowed.includes(body.defaultTheme) ? body.defaultTheme : 'dark';
        if (defaultTheme === 'custom' && !customTheme) defaultTheme = 'dark';
        const prefs = { theme, defaultTheme, customTheme };
        if (!setPrefs(user, prefs)) return sendJSON(res, 404, { ok: false, msg: '账号不存在', key: 'noAccount' });
        return sendJSON(res, 200, { ok: true, prefs }, { 'Cache-Control': 'no-store' });
      }
      return sendJSON(res, 405, { ok: false, msg: '请求方法不支持' });
    }
    if (req.method === 'POST' && urlPath === '/api/ui/theme') {
      const body = await readBody(req);
      if (!body) return sendJSON(res, 400, { ok: false, msg: '请求格式错误', key: 'badRequest' });
      const r = await generate(user, body);
      if (!r.ok) return sendJSON(res, r.status || 502, r);
      return sendJSON(res, 200, r, { 'Cache-Control': 'no-store' });
    }
    return sendJSON(res, 404, { ok: false, msg: '接口不存在', key: 'notFound' });
  }

  return { handle, ready: () => !!ai.key, normalizeTheme };
};