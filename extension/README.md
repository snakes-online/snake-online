# 联机贪吃蛇 · 浮窗（Chrome 扩展）

点一下工具栏图标，就在**当前网页**上浮出一个小面板玩游戏 —— 不开系统窗口，不占一块屏幕，
可以拖到任意位置、拉大拉小，位置和尺寸会被记住。快捷键 `Alt+Shift+G` 开 / 关，图标上的 `ON` 表示开着。

## 它长什么样

- 380×800 的圆角面板，默认贴屏幕右下角，带柔和阴影。
- 顶上一条拖动条（绿点 + 名字），右边三个按钮：`⧉` 新标签页打开、`–` 收起到只剩标题条、`×` 关掉。
- 右下角有斜纹手柄，拖着就是缩放。
- **自动识别运行环境**：手机 / 平板浏览器（UA 里带 Mobile、Android、iPhone，或 iPadOS 的触屏 Mac）
  加载手机版 `https://snake-online.us.ci/mobile`，按 420×880 的设计尺寸渲染；
  电脑浏览器加载电脑版 `https://snake-online.us.ci/play`，按 1100×760 的设计尺寸渲染。
  两套都整体缩放塞进面板，所以面板拉多大拉多小，页面永远是完整一屏，不会被裁掉半截。

## 安装（本机 Chrome）

macOS 上的新版 Chrome 不许双击装 .crx，只能用「加载已解压的扩展程序」：

1. `chrome://extensions/` → 右上角打开「开发者模式」
2. 「加载已解压的扩展程序」→ 选 `~/snake-online/extension` 这个文件夹
3. 想要图标常驻工具栏，点拼图按钮把它钉住

`snake-online-extension.zip` 是同一份代码；`extension.crx` + `extension.pem` 是打包产物，
`.pem` 是签名私钥，**别外传**，以后升级要用它重打包才能保持同一个扩展 ID。

## 已知限制

- 少数站点自己写了严格 CSP（`frame-src` 白名单），会拒绝嵌入我们站点的 iframe。
  这时面板里是空白，点 `⧉` 改在新标签页玩即可。（Gandi / ccw.site 就属于这种。）
- `chrome://` 页面、扩展商店页、新标签页里没法注入，图标点了没反应是正常的。
- 面板里的游戏是"第三方上下文"，如果你 Chrome 开了"阻止第三方 Cookie"，登录状态可能存不住；
  账号登录建议先用 `⧉` 在标签页里登录一次，或者直接用「游客试玩」。

## 打包

```bash
cd ~/snake-online
# 改完代码、改完 manifest.json 的 version 之后
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --pack-extension="$HOME/snake-online/extension" \
  --pack-extension-key="$HOME/snake-online/extension.pem" --no-message-box
zip -qr snake-online-extension.zip extension -x "*.DS_Store"
```

## 文件

- `manifest.json` —— MV3；`content_scripts` 注入到全部网页（排除站点自己）；
  权限：`storage`（记位置尺寸）、`scripting`（给装扩展前就开着的老页面补注入），`host_permissions: <all_urls>`。
- `background.js` —— 点图标 / 快捷键时给当前标签页发消息 toggle；顺手把 `ON` 徽标点亮。
- `content.js` —— 用 shadow DOM 画面板（页面自己的 CSS 干扰不到），负责拖动、缩放、记忆尺寸。
- `icons/` —— 16/32/48/128，来自站点 `dist/favicon.png`。
