/*
 * 联机贪吃蛇 —— Scratch / TurboWarp 自定义扩展（全屏启动器版）
 *
 * 用法：TurboWarp → 添加扩展 → 自定义扩展 → 输入
 *   https://snake-online.us.ci/snake-ext.js
 *   ★ 必须勾选「在沙盒外运行」
 *
 * 积木只负责把网页版全屏打开，登录、房间、排行榜、AI 陪玩全在网页版里，
 * 网页版更新了这里不用改，积木永远不会过时。
 *
 * 页面默认 https://snake-online.us.ci/play/home；
 * 扩展本身跑在 snak 站上（本地调试 / 自建部署）时自动用当前站点。
 */
(function (Scratch) {
  'use strict';

  const PROD_ORIGIN = 'https://snake-online.us.ci';

  function siteOrigin() {
    try {
      const o = String(location.origin || '');
      if (/snake-online|localhost|127\.0\.0\.1|hostless/i.test(o)) return o;
    } catch (e) {}
    return '';
  }

  // TurboWarp 里 location.origin 是 turbowarp.org，不能无脑拿来用
  const DEFAULT_PAGE = (siteOrigin() || PROD_ORIGIN) + '/play/home';

  let overlay = null;

  function normalizePage(raw) {
    let page = String(raw == null ? '' : raw).trim();
    if (!page || !/^https?:\/\//i.test(page)) page = DEFAULT_PAGE;
    // 老工程里存的是 /play/login，现在入口叫 /play/home
    page = page.replace(/\/play\/login(\?|#|$)/, '/play/home$1');
    return page;
  }

  function open(page) {
    if (overlay) return;
    if (typeof document === 'undefined' || !document.body) return;

    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0f172a;';

    const frame = document.createElement('iframe');
    frame.src = page;
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
    frame.setAttribute('allow', 'fullscreen; clipboard-write');

    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:10px;right:12px;z-index:2;display:flex;gap:8px;';

    const openTab = document.createElement('a');
    openTab.textContent = '新标签页打开';
    openTab.href = page;
    openTab.target = '_blank';
    openTab.rel = 'noopener';
    openTab.style.cssText =
      'padding:6px 12px;border-radius:8px;background:rgba(15,23,42,.78);color:#cbd5e1;' +
      'font:13px -apple-system,system-ui,"PingFang SC",sans-serif;text-decoration:none;';

    const close = document.createElement('button');
    close.textContent = '✕ 退出（Esc）';
    close.style.cssText =
      'padding:6px 14px;border:0;border-radius:8px;background:rgba(15,23,42,.78);color:#e2e8f0;' +
      'font:13px -apple-system,system-ui,"PingFang SC",sans-serif;cursor:pointer;';
    close.onclick = quit;

    bar.appendChild(openTab);
    bar.appendChild(close);
    root.appendChild(frame);
    root.appendChild(bar);
    document.body.appendChild(root);
    overlay = root;

    window.addEventListener('keydown', onKey, true);
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      quit();
    }
  }

  function quit() {
    if (!overlay) return;
    try { window.removeEventListener('keydown', onKey, true); } catch (e) {}
    overlay.remove();
    overlay = null;
  }

  class SnakeNet {
    getInfo() {
      return {
        id: 'snakenet',
        name: '联机贪吃蛇',
        color1: '#3b82f6',
        color2: '#2f6bd6',
        color3: '#2454ab',
        blocks: [
          {
            blockType: Scratch.BlockType.COMMAND,
            opcode: 'startGame',
            text: '全屏打开贪吃蛇 页面 [URL]',
            arguments: {
              URL: { type: Scratch.ArgumentType.STRING, defaultValue: DEFAULT_PAGE }
            }
          },
          {
            blockType: Scratch.BlockType.COMMAND,
            opcode: 'startSolo',
            text: '全屏打开单人局 难度 [DIFF]',
            arguments: {
              DIFF: { type: Scratch.ArgumentType.STRING, menu: 'diffs', defaultValue: 'normal' }
            }
          },
          {
            blockType: Scratch.BlockType.COMMAND,
            opcode: 'closeGame',
            text: '关闭游戏窗口'
          },
          {
            blockType: Scratch.BlockType.BOOLEAN,
            opcode: 'isOpen',
            text: '游戏窗口开着吗'
          }
        ],
        menus: {
          diffs: {
            acceptReporters: false,
            items: [
              { text: '简单', value: 'easy' },
              { text: '普通', value: 'normal' },
              { text: '困难', value: 'hard' },
              { text: '噩梦', value: 'nightmare' }
            ]
          }
        }
      };
    }

    startGame(args) {
      open(normalizePage(args && args.URL));
    }

    startSolo(args) {
      const raw = String((args && args.DIFF) || 'normal');
      const diff = ['easy', 'normal', 'hard', 'nightmare'].indexOf(raw) >= 0 ? raw : 'normal';
      const base = normalizePage('');
      open(base + (base.indexOf('?') >= 0 ? '&' : '?') + 'solo=' + diff);
    }

    closeGame() {
      quit();
    }

    isOpen() {
      return !!overlay;
    }
  }

  Scratch.extensions.register(new SnakeNet());
})(Scratch);
