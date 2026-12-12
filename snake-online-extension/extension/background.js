// 兼容层先就位：Chromium 的 service worker 走 importScripts，
// Firefox 的 MV2 由 manifest 的 background.scripts 顺序加载，不用再 import。
if (typeof globalThis.SNK === 'undefined' && typeof importScripts === 'function') {
  try { importScripts('compat.js'); } catch (e) {}
}
const SNK = globalThis.SNK;

// 联机贪吃蛇 · 浮窗 —— 后台逻辑
// 点图标 / 按快捷键：在当前标签页上显示或收起浮窗面板。
// 面板本身由 content.js（shadow DOM）画在页面里，不开系统窗口。

async function setBadge(tabId, visible) {
  if (tabId == null) return;
  try {
    await SNK.action.setBadgeBackgroundColor({ tabId, color: '#7c5cff' });
    await SNK.action.setBadgeText({ tabId, text: visible ? 'ON' : '' });
  } catch (e) {}
}

async function toggleInTab(tab) {
  if (!tab || tab.id == null) return;
  const url = tab.url || '';
  if (!/^(https?|file):/i.test(url)) return; // chrome://、扩展页、新标签页里注入不了

  try {
    const res = await SNK.sendMessage(tab.id, { type: 'snake-float-toggle' });
    if (res && res.ok) return setBadge(tab.id, res.visible);
  } catch (e) {
    // 页面是老页面（装扩展之前就开着的），还没注入过 content.js
  }

  try {
    await SNK.executeFiles(tab.id, SNK.INJECT_FILES);
    await new Promise((r) => setTimeout(r, 120));
    const res = await SNK.sendMessage(tab.id, { type: 'snake-float-toggle' });
    setBadge(tab.id, !!(res && res.visible));
  } catch (e) {
    // 这个页面不允许注入，安静失败
  }
}

SNK.action.onClicked.addListener((tab) => {
  toggleInTab(tab);
});

SNK.api.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'toggle-window') return;
  const [tab] = await SNK.api.tabs.query({ active: true, currentWindow: true });
  toggleInTab(tab);
});

// 面板里点 × 自己关掉时，把图标角标同步清空（不然还亮着 ON）
SNK.api.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'snake-float-closed' && sender && sender.tab) {
    setBadge(sender.tab.id, false);
  }
});
