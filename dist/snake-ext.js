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
 * 电脑 / 手机自动分流：电脑开 /play/home，手机开 /mobile/home。
 * 扩展跑在 snak 站上（本地调试 / 自建部署）时自动用当前站点。
 */
(function (Scratch) {
  'use strict';

  // TurboWarp 的沙盒是没有 DOM 的 iframe，开不了全屏窗口，
  // 所以这个扩展必须在「沙盒外」加载：工程文件里加载时会弹勾选框，勾上即可

  const PROD_ORIGIN = 'https://snake-online.us.ci';

  function siteOrigin() {
    try {
      const o = String(location.origin || '');
      if (/snake-online|localhost|127\.0\.0\.1|hostless/i.test(o)) return o;
    } catch (e) {}
    return '';
  }

  // 手机/平板判定：TurboWarp 在手机上 UA 带 Mobile/Android/iPhone，
  // iPadOS 会伪装成 Mac，但 maxTouchPoints 是 5，靠触摸点数兜住
  function isMobile() {
    try {
      const ua = String(navigator.userAgent || '');
      if (/Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(ua)) return true;
      if ((navigator.maxTouchPoints || 0) > 1) return true;
      if (window.matchMedia && matchMedia('(pointer: coarse)').matches) return true;
    } catch (e) {}
    return false;
  }

  const ORIGIN = siteOrigin() || PROD_ORIGIN;
  const PAGE_DESKTOP = ORIGIN + '/play/login';
  const PAGE_MOBILE = ORIGIN + '/mobile/home';

  let overlay = null;

  // 顶部两个按钮跟随 TurboWarp / Scratch 当前界面语言
  const BAR_TEXT = {
    'zh-CN': { openTab: '新标签页打开', close: '✕ 退出（Esc）' },
    'zh-TW': { openTab: '新分頁開啟', close: '✕ 結束（Esc）' },
    'en': { openTab: 'Open in new tab', close: '✕ Exit (Esc)' },
    'ja': { openTab: '新しいタブで開く', close: '✕ 終了（Esc）' },
    'ko': { openTab: '새 탭에서 열기', close: '✕ 종료 (Esc)' }
  };
  function barLang() {
    let list = [];
    try { if (Scratch && Scratch.translate && Scratch.translate.language) list.push(Scratch.translate.language); } catch (e) {}
    try {
      if (typeof vm !== 'undefined' && vm && vm.runtime && vm.runtime.getLocale) list.push(vm.runtime.getLocale());
    } catch (e) {}
    try { if (document.documentElement && document.documentElement.lang) list.push(document.documentElement.lang); } catch (e) {}
    try { if (navigator.languages && navigator.languages.length) list = list.concat(Array.prototype.slice.call(navigator.languages)); } catch (e) {}
    try { if (navigator.language) list.push(navigator.language); } catch (e) {}
    for (let i = 0; i < list.length; i++) {
      const code = String(list[i] || '').toLowerCase().replace(/_/g, '-');
      if (!code) continue;
      if (code === 'zh-tw' || code === 'zh-hk' || code === 'zh-mo' || code.indexOf('zh-hant') === 0) return 'zh-TW';
      if (code.indexOf('zh') === 0) return 'zh-CN';
      if (code.indexOf('ja') === 0) return 'ja';
      if (code.indexOf('ko') === 0) return 'ko';
      if (code.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }

  // UI 参数：auto / desktop / mobile
  function pageFor(ui) {
    if (ui === 'desktop') return PAGE_DESKTOP;
    if (ui === 'mobile') return PAGE_MOBILE;
    return isMobile() ? PAGE_MOBILE : PAGE_DESKTOP;
  }

  function normalizePage(raw, ui) {
    let page = String(raw == null ? '' : raw).trim();
    if (!page || !/^https?:\/\//i.test(page)) page = pageFor(ui);
    // 老工程里存的是 /mobile/login
    page = page.replace(/\/mobile\/login(\?|#|$)/, '/mobile/home$1');
    return page;
  }

  function withSolo(page, diff) {
    const hash = page.indexOf('#');
    const head = hash >= 0 ? page.slice(0, hash) : page;
    const tail = hash >= 0 ? page.slice(hash) : '';
    return head + (head.indexOf('?') >= 0 ? '&' : '?') + 'solo=' + diff + tail;
  }

  function open(page) {
    if (overlay) return;
    // 沙盒里没有 document：直接报清楚，别让积木静默无反应
    if (typeof document === 'undefined' || !document.body) {
      throw new Error('这个扩展要开全屏窗口，必须在沙盒外运行：添加扩展时勾选「在不安全/沙盒外模式下运行」，或用工程文件打开后允许');
    }

    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0f172a;';

    const frame = document.createElement('iframe');
    frame.src = page;
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
    frame.setAttribute('allow', 'fullscreen; clipboard-write');

    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:10px;right:12px;z-index:2;display:flex;gap:8px;';

    const T = BAR_TEXT[barLang()] || BAR_TEXT.en;
    const openTab = document.createElement('a');
    openTab.textContent = T.openTab;
    openTab.href = page;
    openTab.target = '_blank';
    openTab.rel = 'noopener';
    openTab.style.cssText =
      'padding:6px 12px;border-radius:8px;background:rgba(15,23,42,.78);color:#cbd5e1;' +
      'font:13px -apple-system,system-ui,"PingFang SC",sans-serif;text-decoration:none;';

    const close = document.createElement('button');
    close.textContent = T.close;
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

  const DIFFS = ['easy', 'normal', 'hard', 'nightmare'];
  const UIS = ['auto', 'desktop', 'mobile'];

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
              URL: { type: Scratch.ArgumentType.STRING, defaultValue: pageFor('auto') }
            }
          },
          {
            blockType: Scratch.BlockType.COMMAND,
            opcode: 'startGameAs',
            text: '全屏打开贪吃蛇 界面 [UI] 页面 [URL]',
            arguments: {
              UI: { type: Scratch.ArgumentType.STRING, menu: 'uis', defaultValue: 'auto' },
              URL: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            blockType: Scratch.BlockType.COMMAND,
            opcode: 'startSolo',
            text: '全屏打开单人局 难度 [DIFF] 界面 [UI]',
            arguments: {
              DIFF: { type: Scratch.ArgumentType.STRING, menu: 'diffs', defaultValue: 'normal' },
              UI: { type: Scratch.ArgumentType.STRING, menu: 'uis', defaultValue: 'auto' }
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
          },
          {
            blockType: Scratch.BlockType.BOOLEAN,
            opcode: 'isMobileDevice',
            text: '现在是手机界面吗'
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
          },
          uis: {
            acceptReporters: false,
            items: [
              { text: '自动', value: 'auto' },
              { text: '电脑', value: 'desktop' },
              { text: '手机', value: 'mobile' }
            ]
          }
        }
      };
    }

    startGame(args) {
      open(normalizePage(args && args.URL, 'auto'));
    }

    startGameAs(args) {
      const rawUi = String((args && args.UI) || 'auto');
      const ui = UIS.indexOf(rawUi) >= 0 ? rawUi : 'auto';
      open(normalizePage(args && args.URL, ui));
    }

    startSolo(args) {
      const rawDiff = String((args && args.DIFF) || 'normal');
      const diff = DIFFS.indexOf(rawDiff) >= 0 ? rawDiff : 'normal';
      const rawUi = String((args && args.UI) || 'auto');
      const ui = UIS.indexOf(rawUi) >= 0 ? rawUi : 'auto';
      open(withSolo(normalizePage('', ui), diff));
    }

    closeGame() {
      quit();
    }

    isOpen() {
      return !!overlay;
    }

    isMobileDevice() {
      return isMobile();
    }
  }

  Scratch.extensions.register(new SnakeNet());
})(Scratch);
