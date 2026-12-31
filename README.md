# 🐍 Snake Online

**English** | [简体中文](#简体中文)

Real-time multiplayer Snake with a **Node.js** server — the WebSocket protocol is implemented by hand. The core single-instance server uses only Node's standard library; the optional Redis multi-instance mode uses `ioredis`. Clients cover web, mobile and desktop.

- 🌐 Web: open and play, nothing to install
- 👥 Rooms: create or join a room, every room runs its own match
- 💀 Death drops: when a snake crashes, its body turns into food piece by piece for others to grab
- 🏆 Accounts + leaderboard: sign up, log in, all-time high scores
- 💬 In-match chat
- 🎵 Background music with a one-click toggle
- 🧩 Scratch extension: drive the multiplayer API from Scratch 3 / TurboWarp blocks

Live site: <https://snake-online.pc.ci>

---

## Quick start

Requires **Node.js 18+** (see `engines` in `package.json`) and the packages declared there. Install them first:

```bash
npm install
node server.js
```

Without `REDIS_URL`, the server runs as a single instance using only Node's standard library. With `REDIS_URL` set, multi-instance mode uses `ioredis` to coordinate through Redis.

Listens on port `8180` by default; open <http://localhost:8180>. Override with `PORT=8000 node server.js`.

Players on the same Wi-Fi can use `http://<your-lan-ip>:8180`.

### Terminal CLI

A full terminal client (macOS / Linux, Python 3.10+, standard library only):

```bash
python3 snake-cli.py                  # login menu
python3 snake-cli.py --guest          # guest lobby
python3 snake-cli.py --token <token>  # web login token
python3 snake-cli.py --solo hard      # offline solo vs PaiPai
python3 snake-cli.py --campaign       # offline 6-level campaign
python3 snake-cli.py --lang en        # interface language (75 codes, or SNAKECLI_LANG)
python3 snake-cli.py --self-test
```

- Online: guest / account + TOTP / token login, room list, create/join/leave rooms, real-time multiplayer, room chat, lobby chat, leaderboard.
- Offline: solo vs PaiPai with 4 AI difficulties, items (speed / ghost / revive), pause, speed control and local high scores; 6-level campaign with walls, apples and portals.
- Controls: arrows / WASD, `Space` respawn or pause, `P` pause, `1/2/3` items, `[`/`]` speed, `T` chat, `R` restart, `Q` leave/quit. Local high scores live in `~/.snake-online-cli.json`.
- UI language: 75 interface languages matching the web version, via `--lang <code>` (e.g. `en`, `ja`, `ar`) or `SNAKECLI_LANG`; falls back to the terminal locale (`LANG` / `LC_MESSAGES`).
- Requires an interactive terminal (Terminal.app / iTerm2), at least 78×22. Large online rooms use a camera window that follows your snake.
- Online play probes all DNS IPs and caches the fastest route for 1h (`~/.snake-online-cli-route.json`); force one with `SNAKECLI_WS_IP=<ip>`, or disable probing with `SNAKECLI_NO_PROBE=1`.

Status page: `/status` (alias `/verify-status`). Scheduled maintenance runs every 6 hours for 10 minutes by default. While maintenance is active, every newly opened page entry returns the maintenance page with HTTP 503, normal APIs return a 503 maintenance JSON response, and new WebSocket connections are refused. Matches already in progress stay uninterrupted: existing room WebSocket connections continue running, and the gameplay-only result/item APIs remain available for them. The status API, status page, and admin console remain accessible so maintenance can be stopped at any time. In the admin console's **Maintenance** tab, an admin can start a one-off 10-minute maintenance window at any time or stop any active maintenance immediately. The status page supports all 75 languages from `dist/i18n.js` (via `dist/status-i18n.js`), detects the language from `/xx/status`, `?lang=`, `snakeLang` or the browser, and shows a second language (English/Chinese) below the primary one. Configure with `MAINTENANCE_ENABLED=0`, `MAINTENANCE_EVERY_MIN`, `MAINTENANCE_LAST_SEC`, `MAINTENANCE_OFFSET_MIN`.

> For public access, [Tailscale Funnel](https://tailscale.com/kb/1223/funnel) works well: `tailscale funnel --bg 8180`

---

## Downloads

Grab your platform's package from [Releases](https://github.com/snakes-online/snake-online/releases) or the [download hub](https://snake-online.pc.ci/):

| Platform | File | Notes |
|---|---|---|
| macOS | `SnakeOnline.dmg` | Drag Snake Online.app to Applications; includes a repair script (`xattr -cr`) |
| Windows | `SnakeOnline-Setup.exe` | Setup installer (no admin required); includes WebView2 app files. Windows XP and earlier open the browser; Windows 7+ use a WebView2 window (requires the WebView2 Runtime, bundled with Windows 11, falls back to the browser if missing) |
| Linux | `SnakeOnline.deb` | Debian / Ubuntu / Deepin |
| Android | `SnakeOnline.apk` | Android 5.0+ |
| iOS | `SnakeOnline-unsigned.ipa` | Unsigned, self-sign with Sideloadly / AltStore |
| Scratch | `SnakeOnline.sb3` | Import into TurboWarp / Scratch |

---

## Repository layout

```
snake-online/
├── server.js              # Server: static hosting + hand-written WebSocket + REST API
├── dist/                  # Published static assets (served as-is)
│   ├── index.html         #   Download hub
│   ├── play.html          #   Desktop game page
│   ├── mobile.html        #   Mobile game page
│   ├── game.js            #   Desktop logic (render / input / rooms / chat / BGM)
│   ├── mobile.js          #   Mobile logic (on-screen d-pad)
│   ├── bgm.mp3            #   Background music (28 s seamless loop)
│   ├── style.css
│   ├── mobile.css
│   ├── snake-ext.js       #   Scratch extension (multiplayer blocks)
│   └── scratch-in-scratch.js
├── public/                # Client sources (pre-packaging)
├── pack/                  # Packaging projects per platform (ui2 desktop, ui2-phone mobile)
├── data/                  # Runtime data: users.json / scores.json (gitignored)
└── sync-site.sh           # One-shot sync: dist/ → GitHub Pages repo
```

`data/` is **not** committed — the server creates it on first launch. It holds accounts and leaderboard data and must never be pushed to a public repository.

---

## Server design

The core single-instance server is built on Node's standard library — no web frameworks (Redis multi-instance mode additionally uses `ioredis`):

| Concern | Implementation |
|---|---|
| HTTP static serving | `http` module + hand-written MIME map |
| WebSocket | Hand-rolled RFC 6455 handshake (`Sec-WebSocket-Accept`, frame parsing, masking) |
| Password storage | `crypto.scryptSync` (cost 16384) verified with `timingSafeEqual` |
| Persistence | JSON files with atomic writes (write `.new`, then `renameSync`) |
| Sessions | In-memory `Map<token, username>` + `Authorization: Bearer` |
| Rooms | Each room owns its own `players` / `foods` / timers, fully isolated |
| Human check | GeeTest v4 (preferred) or hCaptcha; server-side re-verification, one-time tickets |

### Feel and responsiveness

- **Local input prediction**: direction commands carry a sequence number and the server echoes `lastSeq` back for correction; prediction disables itself above 80 ms latency to avoid jitter
- **Extrapolated rendering**: positions are extrapolated as `(now - curAt) / tick`, so motion stays smooth at low frame rates

### Human check (CAPTCHA)

Two providers are supported. The server picks one by which pair of env vars is present:

| Env vars | Provider |
|---|---|
| `GEETEST_ID` + `GEETEST_KEY` | GeeTest v4 (`product: float`, button rendered inline in the login form) |
| `HCAPTCHA_SITE_KEY` + `HCAPTCHA_SECRET` | hCaptcha |
| none | No CAPTCHA at all |

- `/api/config` tells the page which one to use (`captchaProvider`, `geetestId`, `siteKey`).
- Client sends either `geetest: {lot_number, captcha_output, pass_token, gen_time}` or `hcaptcha: <token>` with `/api/login` and `/api/register`.
- Server re-verifies: GeeTest via `gcaptcha4.geetest.com/validate` with `sign_token = HMAC-SHA256(captcha_key, lot_number)`. Tickets are one-time use.
- Degradation: network error or 5xx from GeeTest → let the request through (fail-open); a 4xx (wrong `captcha_id`, forged ticket) still blocks, so a misconfiguration never silently disables the check.

### Main endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/register` | Sign up |
| POST | `/api/login` | Log in, returns a token |
| GET | `/api/scores` | Leaderboard |
| POST | `/api/delete-account` | Delete an account (token + password required) |
| WS | `/ws` | Game connection (join room, direction, chat) |
| GET | `/api/ai/state` | AI coach: your game history + stats (account-scoped) |
| POST | `/api/ai/record` | AI coach: record a finished game |
| POST | `/api/ai/chat` | AI coach: chat (proxied to GLM, key stays server-side) |
| POST | `/api/ai/review` | AI coach: review the last game |

---

## Scratch extension

`dist/snake-ext.js` is the multiplayer extension for Scratch 3 / TurboWarp:

1. TurboWarp Desktop → add extension → "Load local extension file" → pick `snake-ext.js`
2. Use the block `start multiplayer server address [ ] username [ ] password [ ]` to connect
3. Then read player positions, send directions and chat through blocks

---

## Supported platforms

macOS · Windows · Linux · Android · iOS · Web · Scratch

Packaging uses each platform's toolchain (Xcode / Android SDK / dpkg); artifacts land in Releases.

---

## License

[MIT License](LICENSE) — free to use, modify and distribute.

---
---

# 简体中文

实时多人贪吃蛇，后端是 Node.js 服务（WebSocket 协议手写实现）；单实例核心只使用 Node 标准库，设置 `REDIS_URL` 后的 Redis 多实例模式会用到 `ioredis`。客户端覆盖网页、手机和桌面。

- 🌐 网页版：打开即玩，不用安装
- 👥 房间：创建或加入房间，每个房间各打各的
- 💀 死亡掉落：蛇一撞，身体就一段段变成食物，别人可以捡
- 🏆 账号 + 排行榜：注册、登录、历史最高分
- 💬 局内聊天
- 🎵 背景音乐，一个开关就能关
- 🧩 Scratch 扩展：在 Scratch 3 / TurboWarp 里用积木调用联机接口

线上地址：<https://snake-online.pc.ci>

---

## 快速开始

需要 **Node.js 18 以上**（见 `package.json` 的 `engines`），并先安装 `package.json` 里声明的依赖：

```bash
npm install
node server.js
```

不设置 `REDIS_URL` 时是单实例模式，核心只用 Node 标准库；设置后通过 Redis 和 `ioredis` 启用多实例模式。

默认监听 `8180` 端口，浏览器打开 <http://localhost:8180>。想换端口：`PORT=8000 node server.js`。

同一个 Wi-Fi 下的手机可以用 `http://<你的内网IP>:8180`。

状态页：`/status`（别名 `/verify-status`）。默认每 6 小时自动维护 10 分钟。维护期间属于真正维护：所有新打开的页面入口都会返回 HTTP 503 维护页，普通接口统一返回 503 维护 JSON，新的 WebSocket 连接也会被拒绝；但已经在房间内进行的对局不受影响，原有 WebSocket 连接继续运行，对局收尾和局内道具接口保持可用。状态接口、状态页和后台管理页始终可访问，方便随时停止维护。后台的「维护」标签页可以随时手动开启一次 10 分钟维护，也可以随时停止当前维护（包括正在进行的定期维护）。状态页支持 `dist/i18n.js` 里的全部 75 种语言（文案在 `dist/status-i18n.js`），会按 `/语言代码/status`、`?lang=`、`snakeLang` 或浏览器语言自动选择，并同时显示第二语言（英文/中文）。可用 `MAINTENANCE_ENABLED=0`、`MAINTENANCE_EVERY_MIN`、`MAINTENANCE_LAST_SEC`、`MAINTENANCE_OFFSET_MIN` 调整。

> 想让外网也能访问，可以用 [Tailscale Funnel](https://tailscale.com/kb/1223/funnel)：`tailscale funnel --bg 8180`

---

## 下载

到 [Releases](https://github.com/snakes-online/snake-online/releases) 或 [下载中心](https://snake-online.pc.ci/) 拿对应平台的包：

| 平台 | 文件 | 说明 |
|---|---|---|
| macOS | `SnakeOnline.dmg` | 把 Snake Online.app 拖到应用程序；附打不开修复程序（`xattr -cr`） |
| Windows | `SnakeOnline-Setup.exe` | Setup 安装程序（无需管理员权限），安装包内自带 WebView2 应用文件；Windows XP 及以下用浏览器打开，Windows 7 及以上用 WebView2 窗口（需要系统 WebView2 Runtime，Win11 自带，缺失时自动回退浏览器） |
| Linux | `SnakeOnline.deb` | Debian / Ubuntu / Deepin |
| Android | `SnakeOnline.apk` | 安卓 5.0 以上 |
| iOS | `SnakeOnline-unsigned.ipa` | 未签名，用 Sideloadly / AltStore 自签 |
| Scratch | `SnakeOnline.sb3` | 拖进 TurboWarp / Scratch 就能用 |

---

## 目录结构

```
snake-online/
├── server.js              # 服务端：静态托管 + 手写 WebSocket + REST 接口
├── dist/                  # 发布用的静态资源（服务端原样下发）
│   ├── index.html         #   下载中心
│   ├── play.html          #   电脑版游戏页
│   ├── mobile.html        #   手机版游戏页
│   ├── game.js            #   电脑版逻辑（渲染/输入/房间/聊天/背景音乐）
│   ├── mobile.js          #   手机版逻辑（屏幕方向键）
│   ├── bgm.mp3            #   背景音乐（28 秒无缝循环）
│   ├── style.css
│   ├── mobile.css
│   ├── snake-ext.js       #   Scratch 扩展（联机积木）
│   └── scratch-in-scratch.js
├── public/                # 客户端源文件（打包前）
├── pack/                  # 各平台打包工程（ui2 桌面版，ui2-phone 手机版）
├── data/                  # 运行时数据：users.json / scores.json（已被 git 忽略）
└── sync-site.sh           # 一条命令把 dist/ 同步到 GitHub Pages 仓库
```

`data/` **不纳入版本管理**，服务端第一次启动时自动创建。里面存账号和排行榜数据，绝对不能推到公开仓库。

---

## 服务端设计

单实例核心全部基于 Node 标准库，没有用任何 Web 框架；Redis 多实例模式额外使用 `ioredis`：

| 关注点 | 实现方式 |
|---|---|
| HTTP 静态托管 | `http` 模块 + 手写 MIME 表 |
| WebSocket | 手写 RFC 6455 握手（`Sec-WebSocket-Accept`、分帧解析、掩码） |
| 密码存储 | `crypto.scryptSync`（cost 16384），用 `timingSafeEqual` 比对 |
| 持久化 | JSON 文件原子写入（先写 `.new`，再 `renameSync`） |
| 会话 | 内存 `Map<token, 用户名>` + `Authorization: Bearer` |
| 房间 | 每个房间自带 `players` / `foods` / 定时器，互相隔离 |
| 人机验证 | 服务端校验 hCaptcha，票据有效期 2 分钟 |

### 操作手感

- **本地输入预测**：转向指令带序号，服务端回传 `lastSeq` 做纠正；延迟超过 80 毫秒时自动关闭预测，避免抖动
- **插值渲染**：位置按 `(now - curAt) / tick` 外推，低帧率下也不卡顿

### 主要接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/register` | 注册 |
| POST | `/api/login` | 登录，返回令牌 |
| GET | `/api/scores` | 排行榜 |
| POST | `/api/delete-account` | 注销账号（需要令牌 + 密码） |
| WS | `/ws` | 游戏连接（进房间、转向、聊天） |
| GET | `/api/ai/state` | AI 陪玩：本账号的对局历史与统计 |
| POST | `/api/ai/record` | AI 陪玩：上报一局结果 |
| POST | `/api/ai/chat` | AI 陪玩：聊天（代理到 GLM，key 不落地前端） |
| POST | `/api/ai/review` | AI 陪玩：复盘上一局 |
| GET / POST | `/api/ai/best` | AI 陪玩：读/合并单人最高分（按账号，跨设备） |

---

## AI 陪玩（小蛇）

右下角的 🤖 打开，内置三件事：

- **教练提示**：纯本地规则，沿当前方向提前 3 格判断墙 / 自己的身体 / 对手，命中就在棋盘上方提示往哪拐。不联网、0 延迟、单人联机都生效。
- **副驾（仅离线单人局）**：勾上以后，只在你这一步必死时替你改方向，平时不插手；开关跨局记住。
- **聊天与复盘**：走 `/api/ai/*`，模型用智谱 GLM（`AI_PROVIDER=zhipu` + `AI_KEY`，可选 `AI_CHAT_MODEL`，默认 `glm-4-flash`）。对局历史与对话按账号存在 `data/ai_memory.json`，换设备登录还在；每个账号每分钟 8 条、每天 200 条。

- **它能动手**：直接说「帮我打开单人模式 / 来局困难单人 / 开副驾 / 关副驾 / 复活 / 退出」就行。常见说法前端本地直接执行（不耗模型额度），其它说法由模型在回复末尾给 `[[act:…]]` 指令，前端剥掉标记后执行。能做的只有这五件事，按方向键、改分数这类它做不了。

单人最高分也跟着账号同步：登录后本机和服务端取两边大的，换设备登录能接上，仍然不进排行榜。

游客也能用，历史记在该游客账号上；注册后才是长期档案。

---

## Scratch 扩展

`dist/snake-ext.js` 是给 Scratch 3 / TurboWarp 用的联机扩展：

1. TurboWarp Desktop → 添加扩展 → 选「加载本地扩展文件」→ 挑 `snake-ext.js`
2. 用积木 `启动联机 服务器地址 [ ] 用户名 [ ] 密码 [ ]` 连上去
3. 之后就能用积木读玩家坐标、发转向、发聊天

---

## 支持的平台

macOS · Windows · Linux · 安卓 · iOS · 网页 · Scratch

打包依赖各平台工具链（Xcode / Android SDK / dpkg），产物在 Releases 里。

---

## 许可证

[MIT License](LICENSE) —— 可自由使用、修改和分发。

## 头像框 / 头像审核

- 头像框 10 个：`无框 / 蓝环 / 苔绿 / 虚线` 免费，`金环 30 / 烈焰 45 / 霓虹 60 / 彩虹 80 / 星光 120 / 极光 160` 用金币买。价格与目录只在服务端 `FRAMES` 里定义，前端拿到的是权威数据。
- 接口：`GET /api/frames`（目录 + 已拥有 + 当前框 + 金币）、`POST /api/frame {id}`（换框，必须先拥有）、`POST /api/frame/buy {id}`（花金币解锁并立即换上）。
- 头像**先审后展示**：上传后不会立刻换上，先进后台「头像审核」队列（`data/avatar-review.json`，重启不丢）；管理员点「通过」才真正显示给所有人，点「下架」直接清掉。本人这边能看到「待审」图，别人看不到。
- 想接自动审核（可选）：`AI_PROVIDER=zhipu` + `AI_KEY=你的key`。优先调智谱**内容安全**接口 `POST /paas/v4/moderations`（`model=moderation`，直接返回 `PASS / REVIEW / BLOCK / REJECT / HIGH`）：`BLOCK/REJECT/HIGH` 直接拒绝，`REVIEW` 放行但标「可疑」进人工队列，`PASS` 放行进队列等点通过；该接口不可用时自动退到视觉模型 `glm-4.6v-flash`（失败再退 `glm-4v-flash`）。
- 另一个可选项：`AI_PROVIDER=siliconflow` + `AI_KEY`，用 Qwen2-VL 看图回答 `{safe,nsfw,why}`。
- 也支持任意自建接口：`MODERATION_URL`（POST JSON `{image}`，回 `{ok:true|false}` 或 `{nsfw:0..1}`），可选 `MODERATION_KEY`。
- 其它旋钮：`AI_MODEL` 换模型、`NSFW_BLOCK`（默认 0.6）、`AI_TIMEOUT_MS`（默认 9000）、`NSFW_FAIL_CLOSED=1`（审核服务连不上就拒绝上传，默认放行进队列）。
- 自检：浏览器打开 `/api/ai-status` 能看到当前用的哪个审核服务、服务器这一侧能不能连上。
