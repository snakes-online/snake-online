// 联机贪吃蛇 · 浮窗 —— 注入到任意网页上的小面板
// 面板用 shadow DOM 隔开页面样式；里面按 420×880 的"设计尺寸"渲染游戏页，
// 再整体缩放塞进面板，所以不管面板拉多大拉多小，页面都是完整的一屏、不会被裁掉。
(() => {
  if (window.__snakeFloatBooted) return;
  // 兼容层（compat.js）负责识别浏览器、抹平 chrome.* / browser.* 差异
  const SNK = globalThis.SNK;
  if (!SNK || !SNK.api) return;
  window.__snakeFloatBooted = true;

  const SITE = 'https://snake-online.us.ci';
  const HOST_ID = '__snake_float_host';

  // 自动识别运行环境：手机/平板浏览器 → 手机版（/mobile），电脑浏览器 → 电脑版（/play）
  function detectMobile() {
    try {
      const d = navigator.userAgentData;
      if (d && typeof d.mobile === 'boolean') {
        if (d.mobile) return true;
        // 有些 Android 平板会报 mobile=false，用触屏 + 短边尺寸兜底
        if (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 768) return true;
        return false;
      }
    } catch (e) {}
    const ua = navigator.userAgent || '';
    if (/Android|iPhone|iPod|HarmonyOS|Mobile|Tablet/i.test(ua)) return true;
    if (/iPad/.test(ua)) return true;
    // iPadOS 13+ 默认伪装成 Macintosh，只能靠触屏判断
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;
    return false;
  }

  const IS_MOBILE = detectMobile();
  const GAME_URL = SITE + (IS_MOBILE ? '/mobile' : '/play');

  // 两套"设计尺寸"：手机版按竖屏一屏排，电脑版按桌面双栏排，再整体缩放塞进面板
  const BASE_W = IS_MOBILE ? 420 : 1100;
  const BASE_H = IS_MOBILE ? 880 : 760;
  // x/y 为 null 表示贴右下角
  const DEFAULT_RECT = IS_MOBILE ? { w: 380, h: 800, x: null, y: null } : { w: 720, h: 520, x: null, y: null };
  const MIN_W = IS_MOBILE ? 300 : 420;
  const MIN_H = IS_MOBILE ? 300 : 320;
  // 电脑版/手机版各记各的位置尺寸，别让手机那边的 380×800 长条跑到电脑上
  const RECT_KEY = IS_MOBILE ? 'floatRect' : 'floatRectDesktop';

  let host = null;
  let panel = null;
  let stage = null;
  let frame = null;
  let rect = { ...DEFAULT_RECT };

  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  function fit() {
    if (!stage) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    if (!sw || !sh) return;
    const scale = Math.min(sw / BASE_W, sh / BASE_H, 1);
    frame.style.transform = `scale(${scale})`;
    frame.style.left = Math.max(0, (sw - BASE_W * scale) / 2) + 'px';
    frame.style.top = Math.max(0, (sh - BASE_H * scale) / 2) + 'px';
  }

  function place() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    rect.w = clamp(rect.w, MIN_W, Math.max(MIN_W, vw - 16));
    rect.h = clamp(rect.h, MIN_H, Math.max(MIN_H, vh - 16));
    if (rect.x === null || rect.y === null) {
      rect.x = vw - rect.w - 24;
      rect.y = vh - rect.h - 24;
    }
    rect.x = clamp(rect.x, 8, Math.max(8, vw - rect.w - 8));
    rect.y = clamp(rect.y, 8, Math.max(8, vh - rect.h - 8));
    panel.style.left = rect.x + 'px';
    panel.style.top = rect.y + 'px';
    panel.style.width = rect.w + 'px';
    panel.style.height = rect.h + 'px';
    fit();
  }

  function saveRect() {
    try {
      SNK.storageSet({ [RECT_KEY]: { ...rect } });
    } catch (e) {}
  }

  function build() {
    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('style', [
      'all: initial',
      'position: fixed',
      'z-index: 2147483647',
      'pointer-events: auto',
      'color-scheme: dark'
    ].join(';'));

    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { all: initial }
        .panel {
          position: fixed;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: 16px;
          background: #0b0e15;
          border: 1px solid rgba(255,255,255,.14);
          box-shadow: 0 18px 48px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.4);
          font: 500 12px/1 -apple-system, "PingFang SC", system-ui, sans-serif;
          color: #e8ecf5;
        }
        .bar {
          display: flex;
          align-items: center;
          gap: 8px;
          height: 34px;
          padding: 0 6px 0 10px;
          flex: 0 0 auto;
          background: linear-gradient(180deg, #191e2b, #12161f);
          border-bottom: 1px solid rgba(255,255,255,.08);
          cursor: grab;
          user-select: none;
        }
        .bar:active { cursor: grabbing }
        .dot { width: 7px; height: 7px; border-radius: 50%; background: #7cf59a; box-shadow: 0 0 8px #7cf59a99; flex: 0 0 auto }
        .title { font-size: 12px; letter-spacing: .02em; color: #cfd6e6; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
        .btn {
          all: unset;
          width: 22px; height: 22px;
          display: grid; place-items: center;
          border-radius: 6px;
          color: #9aa4bb;
          font-size: 13px;
          line-height: 1;
          cursor: pointer;
        }
        .btn:hover { background: rgba(255,255,255,.1); color: #fff }
        .btn[data-act="close"]:hover { background: #e5484d; color: #fff }
        .stage {
          position: relative;
          flex: 1 1 auto;
          overflow: hidden;
          background: #0b0e15;
        }
        iframe {
          position: absolute;
          left: 0; top: 0;
          width: ${BASE_W}px;
          height: ${BASE_H}px;
          border: 0;
          transform-origin: top left;
          background: #0b0e15;
          display: block;
        }
        .grip {
          position: absolute;
          right: 0; bottom: 0;
          width: 16px; height: 16px;
          cursor: nwse-resize;
          background: linear-gradient(135deg, transparent 50%, rgba(255,255,255,.3) 50%, rgba(255,255,255,.3) 62%, transparent 62%, transparent 75%, rgba(255,255,255,.3) 75%, rgba(255,255,255,.3) 87%, transparent 87%);
          border-bottom-right-radius: 16px;
        }
        .panel.mini { height: 34px !important }
        .panel.mini .stage, .panel.mini .grip { display: none }
        .panel.hidden { display: none }
      </style>
      <div class="panel">
        <div class="bar">
          <span class="dot"></span>
          <span class="title">贪吃蛇 · 小窗（${IS_MOBILE ? '手机版' : '电脑版'} · ${SNK.name}）</span>
          <button class="btn" data-act="tab" title="在新标签页打开">⧉</button>
          <button class="btn" data-act="min" title="收起 / 展开">–</button>
          <button class="btn" data-act="close" title="关掉（点图标可再叫出来）">×</button>
        </div>
        <div class="stage"><iframe allow="clipboard-write; fullscreen; microphone; camera; autoplay" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
        <div class="grip"></div>
      </div>`;

    panel = root.querySelector('.panel');
    stage = root.querySelector('.stage');
    frame = root.querySelector('iframe');
    frame.src = GAME_URL;
    // 浮窗里页面是第三方 iframe，浏览器不会带本站 Cookie，登录态就断了。
    // 扩展有 cookies 权限，读出来直接递给 iframe，站内接住就当已登录。
    frame.addEventListener('load', pushToken);

    (document.documentElement || document.body).appendChild(host);

    root.querySelector('.bar').addEventListener('click', (e) => {
      const act = e.target?.dataset?.act;
      if (!act) return;
      e.stopPropagation();
      if (act === 'close') return destroy();
      if (act === 'min') {
        panel.classList.toggle('mini');
        if (panel.classList.contains('mini')) tellFrame('snakePauseAudio');
        else { setTimeout(fit, 0); tellFrame('snakeResumeAudio'); }
        return;
      }
      if (act === 'tab') window.open(GAME_URL, '_blank', 'noopener');
    });

    // 拖动
    const bar = root.querySelector('.bar');
    let drag = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.target.dataset.act) return;
      drag = { dx: e.clientX - rect.x, dy: e.clientY - rect.y };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e) => {
      if (!drag) return;
      rect.x = clamp(e.clientX - drag.dx, 0, window.innerWidth - rect.w);
      rect.y = clamp(e.clientY - drag.dy, 0, window.innerHeight - 40);
      panel.style.left = rect.x + 'px';
      panel.style.top = rect.y + 'px';
    });
    bar.addEventListener('pointerup', (e) => {
      if (!drag) return;
      drag = null;
      bar.releasePointerCapture(e.pointerId);
      saveRect();
    });

    // 缩放
    const grip = root.querySelector('.grip');
    let rz = null;
    grip.addEventListener('pointerdown', (e) => {
      rz = { sx: e.clientX, sy: e.clientY, w: rect.w, h: rect.h };
      grip.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    grip.addEventListener('pointermove', (e) => {
      if (!rz) return;
      rect.w = clamp(rz.w + e.clientX - rz.sx, MIN_W, window.innerWidth - rect.x - 8);
      rect.h = clamp(rz.h + e.clientY - rz.sy, MIN_H, window.innerHeight - rect.y - 8);
      panel.classList.remove('mini');
      panel.style.width = rect.w + 'px';
      panel.style.height = rect.h + 'px';
      fit();
    });
    grip.addEventListener('pointerup', (e) => {
      if (!rz) return;
      rz = null;
      grip.releasePointerCapture(e.pointerId);
      saveRect();
    });

    // 面板尺寸一变就重算缩放
    new ResizeObserver(() => fit()).observe(stage);

    place();
  }

  async function pushToken() {
    try {
      const c = await SNK.api.cookies.get({ url: 'https://snake-online.us.ci', name: 'snakeToken' });
      if (!c || !c.value) return;
      frame?.contentWindow?.postMessage(
        { type: 'snakeToken', token: decodeURIComponent(c.value) },
        'https://snake-online.us.ci'
      );
    } catch (e) {}
  }

  function destroy() {
    // 直接 remove 的话，Chrome 会把"正在放媒体"的文档留着继续出声（背景音乐会一直放到这句播完）。
    // 先让页面自己停掉，再把 iframe 指向 about:blank —— 文档被真正卸载，声音立刻断。
    if (frame) {
      try { frame.contentWindow?.postMessage({ type: 'snakeStopAudio' }, SITE); } catch (e) {}
      try { frame.src = 'about:blank'; } catch (e) {}
    }
    host?.remove();
    host = panel = stage = frame = null;
    window.__snakeFloatBooted = false;
    // 面板是自己关的，后台不知道，得主动说一声把图标上的 ON 灭掉
    try { SNK.api.runtime.sendMessage({ type: 'snake-float-closed' }); } catch (e) {}
  }

  function isVisible() {
    return !!host && host.isConnected && !panel.classList.contains('hidden');
  }

  function tellFrame(type) {
    try { frame?.contentWindow?.postMessage({ type }, SITE); } catch (e) {}
  }

  function toggle(force) {
    const want = typeof force === 'boolean' ? force : !isVisible();
    if (want) {
      if (!host || !host.isConnected) build();
      panel.classList.remove('hidden');
      place();
      pushToken();
      tellFrame('snakeResumeAudio');
    } else if (host) {
      panel.classList.add('hidden');
      // 收起来就先把声音停掉，别在后台偷偷放
      tellFrame('snakePauseAudio');
    }
    return want;
  }

  // 用户在别的标签页登录/退出，浮窗这边跟着换令牌
  try {
    SNK.api.cookies.onChanged.addListener((info) => {
      if (info.cookie && info.cookie.name === 'snakeToken') pushToken();
    });
  } catch (e) {}

  SNK.api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'snake-float-toggle') {
      sendResponse({ ok: true, visible: toggle() });
    }
    return false;
  });

  window.addEventListener('resize', () => {
    if (host && host.isConnected) place();
  });

  // 只记住上次的位置和大小，不自动弹出来抢页面；点了图标才建面板
  try {
    SNK.storageGet(RECT_KEY).then((v) => {
      if (v && v[RECT_KEY]) rect = { ...DEFAULT_RECT, ...v[RECT_KEY] };
    });
  } catch (e) {}
})();
