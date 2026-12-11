# 联机贪吃蛇 · 纯 Python 客户端

一个单文件的桌面客户端，用 **Python 标准库**（`tkinter` + 手写 WebSocket）直接连线上服务器
`snake-online.us.ci`，和网页版、手机版、浏览器扩展进的是**同一批房间**。

- 依赖：无。不需要 `websocket-client`、不需要 `requests`、不需要 `pip install` 任何东西。
- 文件：`snakepy.py`（约 900 行，node 与浏览器都不需要）。

## 跑起来

```bash
python3 snakepy.py            # 打开登录界面
python3 snakepy.py --guest    # 直接用游客身份进大厅
python3 snakepy.py --token <从网页版复制的 token>
```

macOS 自带的 `python3` 就带 tkinter；如果提示没有 tkinter，装一个带 tk 的 Python
（python.org 的安装包、或者 `brew install python-tk`）即可。

## 单人模式（离线，0 延迟）

「单人模式」不再让服务器开房，规则跑在本机：**不联网、0 延迟、不用登录、游客也能玩**。

- 登录界面就有「单人模式（离线，不联网）」按钮，断网、没账号也能直接进
- 大厅里的「单人 vs 派派」也是同一套本地局
- 42×30 地图、150ms 一拍、派派有 easy / normal / hard / nightmare 四档
- 分数只在本局，不写服务器排行榜（离线本来也没得写）

## 三种登录方式

| 方式 | 能做什么 | 说明 |
| --- | --- | --- |
| 游客 | 进别人的房间对战、聊天 | 服务端不允许游客开房 / 单人练习 |
| 账号密码 | 全部功能 | 线上服务器的人机验证开着，纯客户端过不去，会提示 `authHcaptcha` |
| 粘贴 token | 全部功能 | 先在网页版登录，再从浏览器里把 token 复制过来，最稳 |

token 存在 `~/.snake-online-py.json`，下次启动自动续上；服务端说过期就退回登录界面。

## 操作

- 方向：方向键 或 `W A S D`
- 复活：`空格`（死了之后）
- 道具：`1` 加速、`2` 穿墙、`3` 复活（在房间里、每人每条命一次）
- 调速度：`[` 慢一点、`]` 快一点（只有房主能调，5 秒一次，50–500ms）
- 大厅：刷新房间、加入房间、新建房间（要密码可以设）、单人 vs 派派、排行榜、大厅聊天
- 游戏内：房间聊天、玩家榜（分数 / 是否存活）、`Esc`/按钮离开房间

## 调试用环境变量

```bash
SNAKEPY_HOST=127.0.0.1 SNAKEPY_PORT=8399 SNAKEPY_TLS=0 \
SNAKEPY_BASE=http://127.0.0.1:8399 python3 snakepy.py --guest
```

- `SNAKEPY_DEBUG=1`：把收到的每条 WS 消息打到 stdout
- `SNAKEPY_TAG=xxx`：窗口标题加后缀，方便多开时区分
- `SNAKEPY_TOPMOST=1`：窗口置顶（截图 / 边玩边看文档时用）

## 没有做的部分

语音（mic/rtc）、皮肤与头像框、通行密钥、好友 / 群组、注册（需要 hCaptcha + 邮箱验证码）。
这些都是网页版特有的，协议里留着位置，但这个客户端先不接。
