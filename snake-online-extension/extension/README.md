# 联机贪吃蛇 · 浮窗（五浏览器扩展）

点一下工具栏图标，就在**当前网页**上浮出一个小面板玩游戏 —— 不开系统窗口，不占一块屏幕，
可以拖到任意位置、拉大拉小，位置和尺寸会被记住。快捷键 `Alt+Shift+G` 开 / 关，图标上的 `ON` 表示开着。

**同一份源码，跑在 Chrome / Edge / Opera / Firefox / Safari 五个浏览器里**，运行时会自动识别浏览器，
面板标题直接写出来：`🐍 贪吃蛇 · 小窗（电脑版 · Edge）`。

## 它长什么样

- 720×520 的圆角面板（手机上是 380×800 的长条），默认贴屏幕右下角，带柔和阴影。
- 顶上一条拖动条（绿点 + 名字），右边三个按钮：`⧉` 新标签页打开、`–` 收起到只剩标题条、`×` 关掉。
- 右下角有斜纹手柄，拖着就是缩放。
- **自动识别运行环境**：手机 / 平板浏览器（UA 里带 Mobile、Android、iPhone，或 iPadOS 的触屏 Mac）
  加载手机版 `/mobile`，按 420×880 的设计尺寸渲染；电脑浏览器加载电脑版 `/play`，按 1100×760 渲染。
  两套都整体缩放塞进面板，所以面板拉多大拉多小，页面永远是完整一屏。

## 五个浏览器的安装方式

先跑一次 `node build-ext.js`，产物在 `dist/ext/`；也可以在站点的 `/ext` 页面按浏览器自动下对应的包。

| 浏览器 | 包 | Manifest | 安装 |
| --- | --- | --- | --- |
| Chrome | `SnakeOnline-ext-chrome.zip` | MV3 | `chrome://extensions` → 开发者模式 → 加载已解压的扩展程序 |
| Edge | `SnakeOnline-ext-edge.zip` | MV3 | `edge://extensions` → 开发人员模式 → 加载解压缩的扩展 |
| Opera | `SnakeOnline-ext-opera.zip` | MV3 | `opera://extensions` → 开发者模式 → 加载已解压的扩展程序 |
| Firefox | `SnakeOnline-ext-firefox.xpi` | MV2 | `about:debugging#/runtime/this-firefox` → 临时载入附加组件 |
| Safari | `SnakeOnline-ext-safari-xcode.zip` | Xcode 工程 | 用 Xcode 打开 → 选自己的 Apple ID 团队 → Run → Safari 设置里勾上 |

> Chrome / Edge / Opera 的新版都不许双击装 .crx/.zip，只能"加载已解压"。Firefox 的临时载入重启就失效，
> 要长期用得走 AMO 签名。Safari 必须用 Xcode 签名（网页扩展本质是宿主 app 里嵌的 appex），
> 免费 Apple ID 也能签，只是证书 7 天过期、要重跑。
>
> `SnakeOnline-ext-safari-xcode.zip` 里有两层：`safari-proj/`（Xcode 工程）和 `safari/`（扩展源文件）。
> 转换器不复制源文件，工程是按 `../../../safari/xxx` 引用的，所以**解压后两个目录必须留在同一层，别把工程单独拖出来**，
> 否则 Xcode 左侧会一片红（"couldn't be opened because there is no such file"）。
> 工程里 bundle id 已设成 app `us.ci.snake-online.float`、扩展 `us.ci.snake-online.float.Extension`；
> 若你的 Apple ID 那边提示标识符冲突，改这两个值、保持"扩展 id = app id + `.Extension`"这条关系就行。

## 兼容层是怎么做到一份代码五处跑的

`compat.js` 在 content script 和后台各加载一次，做完两件事就交给业务代码：

1. **认浏览器**：UA 里有 `Edg/` → Edge，`OPR/` → Opera，`Firefox/` → Firefox，
   有 `Safari/` 却没有 `Chrome/` → Safari，否则 `Chrome/` → Chrome；
   再拿 `runtime.getBrowserInfo`（只有 Firefox 有）纠正被改过的 UA。
   结果挂在 `SNK.id` / `SNK.name`，面板标题与角标都用它。
2. **抹平接口**：有标准 Promise 版 `browser.*` 就用它（Firefox / Safari），否则用 `chrome.*`（Chromium 系）；
   图标点击 `action` / `browserAction` 二选一；补注入老页面用 `scripting.executeScript`，
   Firefox 的 MV2 没有这个 API，退回 `tabs.executeScript` 逐文件执行。

业务代码里的 `chrome.` 一个都不留（只剩注释），全走 `SNK.api.*` / `SNK.action.*` / `SNK.sendMessage()` 这些
两套 API 都能用的封装，所以同一份 `content.js` / `background.js` 不用为浏览器分叉。

## 已知限制

- 少数站点自己写了严格 CSP（`frame-src` 白名单），会拒绝嵌入我们站点的 iframe。
  这时面板里是空白，点 `⧉` 改在新标签页玩即可。（Gandi / ccw.site 就属于这种。）
- `chrome://`、`about:`、扩展商店页里无法注入，图标点了没反应是正常的。
- 面板里的游戏是"第三方上下文"，浏览器若开了"阻止第三方 Cookie"，登录状态可能存不住；
  建议先用 `⧉` 在标签页里登录一次，或直接用「游客试玩」。
- Firefox 的 MV2 后台是 background page（非 service worker），`importScripts` 那条分支不会走，
  由 manifest 的 `background.scripts` 顺序加载 `compat.js` → `background.js`。

## 打包

```bash
cd ~/snake-online
node build-ext.js              # 全部五个
node build-ext.js firefox      # 只打某一个：chrome|edge|opera|firefox|safari
```

`build-ext.js` 会从 `extension/` 复制一份到 `dist-ext/<浏览器>/`，只改 manifest（MV3 + `action` 给 Chromium 三兄弟，
MV2 + `browser_action` + gecko id 给 Firefox），再 zip 到 `dist/ext/`；Safari 额外调用
`xcrun safari-web-extension-converter` 生成 `dist-ext/safari-proj/` 的 Xcode 工程。

## 文件

- `manifest.json` —— 基础版 MV3，`build-ext.js` 以它为模板改各浏览器差异。
- `compat.js` —— 浏览器识别 + API 兼容层，导出 `globalThis.SNK`。
- `background.js` —— 点图标 / 快捷键时给当前标签页发消息 toggle；顺手点亮 `ON` 徽标。
- `content.js` —— shadow DOM 画面板，负责拖动、缩放、记忆尺寸。
- `icons/` —— 16/32/48/128，来自站点 `dist/favicon.png`。

`extension.crx` + `extension.pem` 是 1.2.x 时期的 Chrome 签名产物，`.pem` 是签名私钥，**别外传**。
