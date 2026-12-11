// 联机贪吃蛇 · 浮窗 —— 浏览器兼容层
// 一个目录同时给 Chrome / Edge / Opera / Firefox / Safari 用：
// 1) 自动识别当前跑在哪个浏览器里；
// 2) 把 chrome.* / browser.* 的差异（回调 vs Promise、action vs browserAction、
//    scripting vs tabs.executeScript）抹平成一套 SNK.* 接口。
(() => {
  const g = globalThis;
  if (g.SNK) return;

  // —— 1. 识别浏览器 ——
  // UA 只能认出大多数情况；扩展里还有更硬的证据：Firefox 有 runtime.getBrowserInfo，
  // Safari 的 safari-web-extension 会在 navigator.vendor 里留 "Apple Computer"。
  let id = 'unknown';
  let name = '未知浏览器';
  const ua = (g.navigator && g.navigator.userAgent) || '';
  const has = (s) => ua.indexOf(s) > -1;

  if (has('Edg/') || has('EdgA/') || has('EdgiOS/')) { id = 'edge'; name = 'Edge'; }
  else if (has('OPR/') || has('Opera') || has('OPiOS/')) { id = 'opera'; name = 'Opera'; }
  else if (has('Firefox/') || has('FxiOS/')) { id = 'firefox'; name = 'Firefox'; }
  else if (has('Safari/') && !has('Chrome/') && !has('Chromium/') && !has('CriOS/')) { id = 'safari'; name = 'Safari'; }
  else if (has('Chrome/') || has('Chromium/') || has('CriOS/')) { id = 'chrome'; name = 'Chrome'; }

  // —— 2. 选 API 命名空间 ——
  // Firefox / Safari 提供标准 Promise 版 browser.*；Chromium 系只有 chrome.*
  const isPromiseApi = !!(g.browser && g.browser.runtime && g.browser.runtime.id);
  const api = isPromiseApi ? g.browser : (g.chrome || g.browser);

  // 兜底纠正：UA 被改过时用 API 特征再判一次
  try {
    if (isPromiseApi && api.runtime.getBrowserInfo && id === 'unknown') { id = 'firefox'; name = 'Firefox'; }
  } catch (e) {}

  // —— 3. 抹平常用接口 ——
  // 图标点击：MV3 叫 action，MV2（Firefox）叫 browserAction
  const action = (api && (api.action || api.browserAction)) || null;

  // Firefox / Safari 的 browser.* 只吃 Promise，多塞一个回调会报参数错误；
  // Chromium 的 chrome.* 只吃回调。所以按 API 版本分两条路走，别混着传。
  function storageGet(key) {
    if (isPromiseApi) {
      return Promise.resolve(api.storage.local.get(key)).then((v) => v || {}, () => ({}));
    }
    return new Promise((resolve) => {
      try {
        api.storage.local.get(key, (v) => resolve(v || {}));
      } catch (e) { resolve({}); }
    });
  }

  function storageSet(obj) {
    if (isPromiseApi) {
      return Promise.resolve(api.storage.local.set(obj)).then(() => {}, () => {});
    }
    return new Promise((resolve) => {
      try {
        api.storage.local.set(obj, () => resolve());
      } catch (e) { resolve(); }
    });
  }

  // 给"装扩展之前就开着的老页面"补注入脚本。
  // MV3 用 scripting.executeScript；Firefox 的 MV2 只有 tabs.executeScript（一次一个文件）
  async function executeFiles(tabId, files) {
    if (api.scripting && api.scripting.executeScript) {
      await api.scripting.executeScript({ target: { tabId }, files });
      return;
    }
    for (const file of files) {
      if (isPromiseApi) {
        await api.tabs.executeScript(tabId, { file });
        continue;
      }
      await new Promise((resolve, reject) => {
        try {
          api.tabs.executeScript(tabId, { file }, () => resolve());
        } catch (e) { reject(e); }
      });
    }
  }

  function sendMessage(tabId, msg) {
    if (isPromiseApi) {
      return Promise.resolve(api.tabs.sendMessage(tabId, msg));
    }
    return new Promise((resolve, reject) => {
      try {
        api.tabs.sendMessage(tabId, msg, (res) => resolve(res));
      } catch (e) { reject(e); }
    });
  }

  g.SNK = {
    id,
    name,
    isFirefox: id === 'firefox',
    isSafari: id === 'safari',
    isEdge: id === 'edge',
    isOpera: id === 'opera',
    isChrome: id === 'chrome',
    api,
    action,
    storageGet,
    storageSet,
    executeFiles,
    sendMessage,
    // 注入时要按顺序带上兼容层
    INJECT_FILES: ['compat.js', 'content.js']
  };
})();
