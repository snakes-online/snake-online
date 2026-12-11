#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
联机贪吃蛇 · Python 版（纯标准库，无第三方依赖）

连的是线上同一台服务器 https://snake-online.us.ci：
账号、房间、聊天、排行榜都是同一份，和网页版、手机版的人能进同一个房间对战。

网络层全部手写：
  · HTTPS 用 urllib（登录、游客、排行榜）
  · WSS 用 socket + ssl + 自己拼 RFC 6455 帧（服务端也是手写的，协议很规整）
界面用 tkinter，42×30 的格子地图，方向键 / WASD，空格复活。

用法：
  python3 snakepy.py                 # 直接开
  python3 snakepy.py --guest         # 跳过登录界面，先用游客身份进大厅
  python3 snakepy.py --token XXX     # 用网页版复制出来的 token 登录
"""

import base64
import json
import os
import queue
import random
import socket
import ssl
import struct
import sys
import threading
import time
import urllib.error
import urllib.request

try:
    import tkinter as tk
    from tkinter import font as tkfont
    from tkinter import messagebox
except ImportError:  # 没装 tk 的 Python（比如某些精简发行版）
    print("这个 Python 没有 tkinter，装一个带 tk 的 Python 再跑（macOS 上 brew install python-tk）")
    raise SystemExit(1)

# 默认连线上；调试时可以用环境变量指到本机（python3 server.js 起在 8399）
HOST = os.environ.get("SNAKEPY_HOST", "snake-online.us.ci")
PORT = int(os.environ.get("SNAKEPY_PORT", "443"))
TLS = os.environ.get("SNAKEPY_TLS", "1") != "0"
BASE = os.environ.get("SNAKEPY_BASE", ("https://" if TLS else "http://") + HOST)
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")
CONF_PATH = os.path.expanduser("~/.snake-online-py.json")
CELL = 20                      # 每格像素
COLS, ROWS = 42, 30            # 服务端写死的尺寸，joined_room 里也会再报一次
DIR_KEY = {
    "Up": "up", "Down": "down", "Left": "left", "Right": "right",
    "w": "up", "s": "down", "a": "left", "d": "right",
    "W": "up", "S": "down", "A": "left", "D": "right",
}
ITEM_KEYS = {"1": "speed", "2": "ghost", "3": "revive"}
ITEM_NAMES = {"speed": "加速卡", "ghost": "穿身卡", "revive": "复活卡"}


# ============================================================
#  HTTP
# ============================================================
def api(path, data=None, timeout=15):
    """打一个 JSON 接口。data 为 None 时发 GET，否则 POST。"""
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(BASE + path, data=body, headers={
        "content-type": "application/json",
        "user-agent": UA,
        "origin": BASE,
        "referer": BASE + "/play",
        "accept": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read().decode() or "{}")
        except Exception:
            return {"ok": False, "msg": "HTTP " + str(e.code)}
    except Exception as e:
        return {"ok": False, "msg": "连不上服务器：" + str(e)}


# ============================================================
#  WebSocket（客户端这一侧，RFC 6455 子集）
# ============================================================
class WSClosed(Exception):
    pass


class WS:
    """够用的 WebSocket 客户端：文本帧 + 掩码 + ping/pong + 分片拼接。"""

    def __init__(self, host=HOST, path="/", timeout=15, port=None, tls=None):
        port = PORT if port is None else port
        tls = TLS if tls is None else tls
        raw = socket.create_connection((host, port), timeout=timeout)
        if tls:
            ctx = ssl.create_default_context()
            self.sock = ctx.wrap_socket(raw, server_hostname=host)
        else:
            self.sock = raw
        self.sock.settimeout(timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            "GET %s HTTP/1.1\r\n"
            "Host: %s\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            "Sec-WebSocket-Key: %s\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            "Origin: %s\r\n"
            "User-Agent: %s\r\n"
            "\r\n"
        ) % (path, host, key, BASE, UA)
        self.sock.sendall(req.encode())
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise WSClosed("握手时连接被关闭")
            head += chunk
        line = head.split(b"\r\n", 1)[0].decode(errors="replace")
        if " 101 " not in line + " ":
            raise WSClosed("握手失败：" + line)
        self.buf = head.split(b"\r\n\r\n", 1)[1]
        self.sock.settimeout(None)
        self.lock = threading.Lock()
        self.closed = False

    # —— 发 ——
    def _frame(self, payload: bytes, opcode=0x1):
        n = len(payload)
        head = bytearray([0x80 | opcode])
        if n < 126:
            head.append(0x80 | n)
        elif n < 65536:
            head.append(0x80 | 126)
            head += struct.pack("!H", n)
        else:
            head.append(0x80 | 127)
            head += struct.pack("!Q", n)
        mask = os.urandom(4)
        head += mask
        masked = bytearray(payload)
        for i in range(n):
            masked[i] ^= mask[i & 3]
        return bytes(head) + bytes(masked)

    def send(self, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        with self.lock:
            if self.closed:
                raise WSClosed("连接已关闭")
            self.sock.sendall(self._frame(data, 0x1))

    # —— 收 ——
    def _need(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise WSClosed("连接被服务器关闭")
            self.buf += chunk

    def recv(self):
        """返回一条文本消息；控制帧内部处理掉。"""
        frag = b""
        while True:
            self._need(2)
            b0, b1 = self.buf[0], self.buf[1]
            opcode = b0 & 0x0F
            fin = b0 & 0x80
            masked = b1 & 0x80
            ln = b1 & 0x7F
            off = 2
            if ln == 126:
                self._need(4)
                ln = struct.unpack("!H", self.buf[2:4])[0]
                off = 4
            elif ln == 127:
                self._need(10)
                ln = struct.unpack("!Q", self.buf[2:10])[0]
                off = 10
            mask = b""
            if masked:
                self._need(off + 4)
                mask = self.buf[off:off + 4]
                off += 4
            self._need(off + ln)
            payload = self.buf[off:off + ln]
            self.buf = self.buf[off + ln:]
            if masked:
                payload = bytes(payload[i] ^ mask[i & 3] for i in range(ln))

            if opcode == 0x8:
                raise WSClosed("服务器关闭了连接")
            if opcode == 0x9:                      # ping → pong
                with self.lock:
                    self.sock.sendall(self._frame(payload, 0xA))
                continue
            if opcode == 0xA:
                continue
            if opcode in (0x1, 0x2, 0x0):
                frag += payload
                if fin:
                    text = frag.decode(errors="replace")
                    frag = b""
                    return text
                continue

    def close(self):
        if self.closed:
            return
        self.closed = True
        try:
            self.sock.sendall(self._frame(b"", 0x8))
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


# ============================================================
#  网络会话：WS + 收包线程 + 消息队列
# ============================================================
class Net:
    def __init__(self):
        self.ws = None
        self.inbox = queue.Queue()
        self.token = None
        self.user = None
        self.alive = False
        self._stop = threading.Event()

    def connect(self, token, user=None):
        self.close()
        self.ws = WS()
        self.token = token
        self.user = user
        self.alive = True
        self._stop.clear()
        threading.Thread(target=self._read_loop, daemon=True).start()
        self.send({"t": "auth", "token": token})

    def _read_loop(self):
        try:
            while not self._stop.is_set():
                text = self.ws.recv()
                try:
                    self.inbox.put(json.loads(text))
                except Exception:
                    pass
        except Exception as e:
            self.alive = False
            if not self._stop.is_set():
                self.inbox.put({"t": "__closed", "msg": str(e)})

    def send(self, obj):
        try:
            if self.ws:
                self.ws.send(obj)
                return True
        except Exception as e:
            self.alive = False
            self.inbox.put({"t": "__closed", "msg": str(e)})
        return False

    def close(self):
        self._stop.set()
        self.alive = False
        if self.ws:
            try:
                self.ws.close()
            except Exception:
                pass
            self.ws = None



# ============================================================
#  单人模式（离线）：不连服务器，本地跑一份和服务端一样的规则
#  为什么：以前是让服务器开私密房，游客开不了，而且每一拍都要等 150ms 回包。
#  现在本机自己走时钟：0 延迟、断网也能玩，游客/未登录都能进。
# ============================================================
START_LEN, FOOD_TARGET, FOOD_MAX = 3, 7, 60
START_LEN_BY_DIFF = {"easy": 3, "normal": 3, "hard": 5, "nightmare": 8}
SOLO_COLORS = ["#5b8cff", "#f8b26a", "#4ade80", "#f472b6", "#a78bfa", "#38bdf8"]
D = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}
OPP = {"up": "down", "down": "up", "left": "right", "right": "left"}


class OfflineSolo:
    """和 server.js 的 Room.step 逻辑对齐：撞墙 / 咬自己 / 撞别人 / 迎头相撞 / 尸体变食物。"""

    def __init__(self, diff="normal", name="我"):
        self.cols, self.rows = COLS, ROWS
        self.tick_ms = 150
        self.tick = 0
        self.foods = []          # [x, y]
        self.diff = diff if diff in START_LEN_BY_DIFF else "normal"
        self.me = {"id": 1, "name": name, "color": SOLO_COLORS[0], "skin": "classic",
                   "body": [], "queue": [], "dir": "right", "alive": False, "score": 0,
                   "deathReason": "", "isBot": False, "startLen": START_LEN}
        self.bot = {"id": 2, "name": "派派", "color": SOLO_COLORS[1], "skin": "classic",
                    "body": [], "queue": [], "dir": "right", "alive": False, "score": 0,
                    "deathReason": "", "isBot": True,
                    "startLen": START_LEN_BY_DIFF.get(self.diff, START_LEN), "botRespawnAt": 0}
        self.players = [self.me, self.bot]
        self.reset(self.me)
        self.reset(self.bot)
        while len(self.foods) < FOOD_TARGET:
            self.spawn_food()

    # ---- 小工具 ----
    def occupied(self, x, y, skip=None):
        for p in self.players:
            if not p["alive"] or p is skip:
                continue
            for s in p["body"]:
                if s[0] == x and s[1] == y:
                    return True
        return False

    def find_spawn(self, min_len):
        need = max(START_LEN, min_len or 0) + 2
        for _ in range(300):
            x = 6 + random.randrange(self.cols - 12)
            y = 2 + random.randrange(self.rows - 4)
            if all(x - k >= 0 and not self.occupied(x - k, y) for k in range(need)):
                return x, y
        return 8, 2 + random.randrange(self.rows - 4)

    def reset(self, p):
        x, y = self.find_spawn(p.get("startLen"))
        p["body"] = [[x - i, y] for i in range(p.get("startLen") or START_LEN)]
        p["dir"] = "right"
        p["queue"] = []
        p["alive"] = True
        p["score"] = 0
        p["deathReason"] = ""

    def spawn_food(self):
        for _ in range(200):
            x, y = random.randrange(self.cols), random.randrange(self.rows)
            if not self.occupied(x, y) and [x, y] not in self.foods:
                self.foods.append([x, y])
                return

    def drop_food_from_body(self, p):
        for i in range(0, len(p["body"]), 2):
            if len(self.foods) >= FOOD_MAX:
                break
            s = p["body"][i]
            if s not in self.foods:
                self.foods.append([s[0], s[1]])

    # ---- 派派：本地版脑子（找食物 + 留活路，难度只改走神和贪心） ----
    def _free(self, x, y, blocked):
        return 0 <= x < self.cols and 0 <= y < self.rows and (x, y) not in blocked

    def _area(self, start, blocked, cap):
        if start in blocked:
            return 0
        seen = {start}
        q = [start]
        for cell in q:
            for dx, dy in D.values():
                n = (cell[0] + dx, cell[1] + dy)
                if n in seen or not self._free(n[0], n[1], blocked):
                    continue
                seen.add(n)
                q.append(n)
                if len(seen) >= cap:
                    return len(seen)
        return len(seen)

    def _dist_to_food(self, start, foods, blocked):
        seen = {start}
        q = [(start, 0)]
        targets = {(f[0], f[1]) for f in foods}
        for cell, d in q:
            if cell in targets and cell != start:
                return d
            if d > 24:
                break
            for dx, dy in D.values():
                n = (cell[0] + dx, cell[1] + dy)
                if n in seen or not self._free(n[0], n[1], blocked):
                    continue
                seen.add(n)
                q.append((n, d + 1))
        return 99

    def ai_dir(self, p):
        cfg = {"easy": (0.30, 0.55), "normal": (0.14, 0.8), "hard": (0.04, 0.95),
               "nightmare": (0.0, 1.0)}[p.get("botDiff") or self.diff]
        slack, greed = cfg
        head = p["body"][0]
        blocked = set()
        for q in self.players:
            if q["alive"]:
                for s in q["body"]:
                    blocked.add((s[0], s[1]))
        length = len(p["body"])
        best, best_score = None, -1e9
        options = []
        for name in ("up", "down", "left", "right"):
            if name == OPP.get(p["dir"]):
                continue
            dx, dy = D[name]
            n = (head[0] + dx, head[1] + dy)
            if not self._free(n[0], n[1], blocked):
                continue
            area = self._area(n, blocked, length + 80)
            if area < length + 1:
                continue
            dist = self._dist_to_food(n, self.foods, blocked)
            # 吃得到 + 空间大 + 别贴着别人脑袋
            score = -dist * greed - max(0, (length + 6) - area) * 1.5
            if name == p["dir"]:
                score += 0.6
            options.append((name, score))
            if score > best_score:
                best, best_score = name, score
        if not options:
            return None
        if random.random() < slack:
            return random.choice(options)[0]
        return best

    def step(self):
        self.tick += 1
        now = time.time()
        for p in self.players:
            if not p["isBot"]:
                continue
            if not p["alive"]:
                if not p.get("botRespawnAt"):
                    p["botRespawnAt"] = now + 2.0
                elif now >= p["botRespawnAt"]:
                    p["botRespawnAt"] = 0
                    self.reset(p)
                continue
            d = self.ai_dir(p)
            if d:
                p["dir"] = d

        for p in self.players:
            if not p["alive"]:
                continue
            while p["queue"]:
                d = p["queue"].pop(0)
                if d in D and d != OPP[p["dir"]]:
                    p["dir"] = d
                    break

        new_heads = {}
        for p in self.players:
            if not p["alive"]:
                continue
            dx, dy = D[p["dir"]]
            new_heads[p["id"]] = (p["body"][0][0] + dx, p["body"][0][1] + dy)

        dead = {}
        for p in self.players:
            if p["id"] in new_heads:
                x, y = new_heads[p["id"]]
                if not (0 <= x < self.cols and 0 <= y < self.rows):
                    dead[p["id"]] = "deadWall"
        heads = {}
        for p in self.players:
            if p["id"] in new_heads and p["id"] not in dead:
                heads.setdefault(new_heads[p["id"]], []).append(p)
        for group in heads.values():
            if len(group) > 1:
                for p in group:
                    dead[p["id"]] = "deadOther"

        eats = {}
        for p in self.players:
            if p["id"] not in new_heads or p["id"] in dead:
                continue
            cell = list(new_heads[p["id"]])
            if cell in self.foods:
                eats[p["id"]] = cell

        body_cells = {}
        for p in self.players:
            if p["id"] not in new_heads or p["id"] in dead:
                continue
            keep = len(p["body"]) if p["id"] in eats else len(p["body"]) - 1
            for i in range(keep):
                body_cells[(p["body"][i][0], p["body"][i][1])] = p["id"]
        for p in self.players:
            if p["id"] not in new_heads or p["id"] in dead:
                continue
            owner = body_cells.get(new_heads[p["id"]])
            if owner is not None:
                dead[p["id"]] = "deadSelf" if owner == p["id"] else "deadOther"

        for p in self.players:
            if not p["alive"]:
                continue
            if p["id"] in dead:
                p["alive"] = False
                p["deathReason"] = dead[p["id"]]
                self.drop_food_from_body(p)
            else:
                p["body"].insert(0, list(new_heads[p["id"]]))
                if p["id"] in eats:
                    p["score"] += 1
                else:
                    p["body"].pop()

        for cell in eats.values():
            if cell in self.foods:
                self.foods.remove(cell)
        while len(self.foods) < FOOD_TARGET:
            self.spawn_food()
        return self.state()

    def state(self):
        return {
            "t": "state", "tick": self.tick, "tickMs": self.tick_ms,
            "players": [{"id": p["id"], "name": p["name"], "color": p["color"],
                         "skin": p["skin"], "score": p["score"], "mic": False,
                         "alive": p["alive"], "dir": p["dir"],
                         "deathReason": p["deathReason"], "body": p["body"]}
                        for p in self.players],
            "foods": self.foods,
        }

    def dir(self, d):
        p = self.me
        if not p["alive"] or d not in D:
            return
        last = p["queue"][-1] if p["queue"] else p["dir"]
        if d == last or d == OPP[last]:
            return
        p["queue"].append(d)
        if len(p["queue"]) > 2:
            p["queue"].pop(0)

    def respawn(self):
        if not self.me["alive"]:
            self.reset(self.me)
            return self.state()
        return None

    def set_speed(self, ms):
        self.tick_ms = max(50, min(500, int(ms)))


# ============================================================
#  界面
# ============================================================
DEBUG = bool(os.environ.get("SNAKEPY_DEBUG"))
BG = "#0b0e18"
CARD = "#151a2b"
LINE = "#29304c"
TX = "#e6ebf5"
MUTED = "#8f9ab8"
ACC = "#5b8cff"
OK = "#7cf59a"
WARN = "#fbbf24"
FOOD_COLORS = ["#ff6b6b", "#ffd166", "#8ce99a", "#74c0fc", "#c084fc", "#ffa94d"]


def button(parent, text, cmd, primary=False, font=None, padx=12, pady=6):
    """macOS 上 ttk/tk.Button 的颜色会被系统主题吃掉，所以自己拿 Frame+Label 画一个。"""
    bg = ACC if primary else "#1a2036"
    fg = "#ffffff" if primary else TX
    f = tk.Frame(parent, bg=bg, cursor="hand2")
    lab = tk.Label(f, text=text, bg=bg, fg=fg, font=font or ("PingFang SC", 11),
                   padx=padx, pady=pady)
    lab.pack(fill="both", expand=True)
    for w in (f, lab):
        w.bind("<Button-1>", lambda _e: cmd())
        w.bind("<Enter>", lambda _e: (f.config(bg=_hover(bg)), lab.config(bg=_hover(bg))))
        w.bind("<Leave>", lambda _e: (f.config(bg=bg), lab.config(bg=bg)))
    return f


def _hover(hexcol):
    try:
        r, g, b = (int(hexcol[i:i + 2], 16) for i in (1, 3, 5))
        return "#%02x%02x%02x" % (min(255, r + 26), min(255, g + 26), min(255, b + 26))
    except Exception:
        return hexcol


class App:
    def __init__(self, root):
        self.root = root
        self.root.title("联机贪吃蛇 · Python 版" + ("[" + os.environ["SNAKEPY_TAG"] + "]" if os.environ.get("SNAKEPY_TAG") else ""))
        self.root.configure(bg=BG)
        self.root.geometry("1180x740+40+60")
        if os.environ.get("SNAKEPY_TOPMOST"):
            self.root.attributes("-topmost", True)
        self.root.minsize(1000, 660)

        self.net = Net()
        self.token = None
        self.user = None
        self.rooms = []
        self.state = None
        self.my_id = None
        self.room_name = ""
        self.cols, self.rows = COLS, ROWS
        self.ping_ms = None
        self.inventory = {}
        self.tick_ms = 120
        self.last_ping_at = 0
        self.screen = None
        self.offline = None        # 本地单人局（不连服务器）
        self.offline_job = None

        self._mk_login()
        self._mk_lobby()
        self._mk_game()
        self.show_login()
        self.root.after(30, self._pump)
        self.root.protocol("WM_DELETE_WINDOW", self._on_quit)

    # ---------- 登录 ----------
    def _mk_login(self):
        f = tk.Frame(self.root, bg=BG)
        self.f_login = f
        box = tk.Frame(f, bg=CARD, highlightbackground=LINE, highlightthickness=1)
        box.place(relx=0.5, rely=0.5, anchor="center", width=420, height=540)

        tk.Label(box, text="🐍", bg=CARD, fg=TX, font=("Helvetica", 34)).pack(pady=(26, 0))
        tk.Label(box, text="联机贪吃蛇 · Python 版", bg=CARD, fg=TX,
                 font=("PingFang SC", 20, "bold")).pack(pady=(2, 2))
        tk.Label(box, text="和网页版同一个服务器、同一批房间", bg=CARD, fg=MUTED,
                 font=("PingFang SC", 11)).pack(pady=(0, 16))

        wrap = tk.Frame(box, bg=CARD)
        wrap.pack(fill="x", padx=34)

        tk.Label(wrap, text="用户名", bg=CARD, fg=MUTED, font=("PingFang SC", 11), anchor="w").pack(fill="x")
        self.e_user = tk.Entry(wrap, bg="#0f1421", fg=TX, insertbackground=TX, relief="flat",
                               highlightbackground=LINE, highlightthickness=1, font=("PingFang SC", 12))
        self.e_user.pack(fill="x", ipady=6, pady=(3, 10))

        tk.Label(wrap, text="密码", bg=CARD, fg=MUTED, font=("PingFang SC", 11), anchor="w").pack(fill="x")
        self.e_pass = tk.Entry(wrap, show="•", bg="#0f1421", fg=TX, insertbackground=TX, relief="flat",
                               highlightbackground=LINE, highlightthickness=1, font=("PingFang SC", 12))
        self.e_pass.pack(fill="x", ipady=6, pady=(3, 12))
        self.e_pass.bind("<Return>", lambda _e: self.do_login())

        self.b_login = button(wrap, "登录", self.do_login, primary=True, font=("PingFang SC", 12, "bold"))
        self.b_login.pack(fill="x")

        self.b_guest = button(wrap, "游客进入（能进房对战、不能开房）", self.do_guest)
        self.b_guest.pack(fill="x", pady=(8, 0))

        # 离线单人：完全不碰网络，没登录、断网都能玩
        self.b_solo = button(wrap, "单人模式（离线，不联网）", self.do_solo_offline, primary=False)
        self.b_solo.pack(fill="x", pady=(8, 0))

        tk.Label(wrap, text="账号登录需要服务器的人机验证；纯 Python 里过不去就先用游客，\n"
                            "或者把网页版登录后的 token 粘到下面那行。",
                 bg=CARD, fg="#6b7488", font=("PingFang SC", 10), justify="left").pack(fill="x", pady=(12, 6))

        self.e_token = tk.Entry(wrap, bg="#0f1421", fg=TX, insertbackground=TX, relief="flat",
                                highlightbackground=LINE, highlightthickness=1, font=("Menlo", 10))
        self.e_token.pack(fill="x", ipady=5)
        self.e_token.insert(0, "粘贴网页版的 token（可选）")
        self.e_token.bind("<FocusIn>", self._clear_token_ph)

        button(wrap, "用 token 登录", self.do_token).pack(fill="x", pady=(8, 0))

        self.lbl_login = tk.Label(box, text="", bg=CARD, fg=WARN, font=("PingFang SC", 11), wraplength=350)
        self.lbl_login.pack(pady=(10, 0))

    def _clear_token_ph(self, _e=None):
        if self.e_token.get().startswith("粘贴网页版"):
            self.e_token.delete(0, "end")

    def show_login(self):
        for w in (self.f_lobby, self.f_game):
            w.pack_forget()
        self.f_login.pack(fill="both", expand=True)
        self.screen = "login"

    def do_login(self):
        u, p = self.e_user.get().strip(), self.e_pass.get()
        if not u or not p:
            self.lbl_login.config(text="用户名和密码都填一下")
            return
        self.lbl_login.config(text="登录中…")
        self.root.update_idletasks()
        r = api("/api/login", {"u": u, "p": p})
        if not r.get("ok"):
            self.lbl_login.config(text=r.get("msg") or "登录失败")
            return
        self._enter(r["token"], r.get("user") or u, guest=bool(r.get("guest")))

    def do_guest(self):
        self.lbl_login.config(text="创建游客身份…")
        self.root.update_idletasks()
        r = api("/api/guest", {})
        if DEBUG:
            print(">> guest:", str(r)[:200], flush=True)
        if not r.get("ok"):
            self.lbl_login.config(text=r.get("msg") or "游客登录失败")
            return
        self._enter(r["token"], r.get("user") or "游客", guest=True)

    def do_token(self):
        t = self.e_token.get().strip()
        if not t or t.startswith("粘贴网页版"):
            self.lbl_login.config(text="先把网页版的 token 粘进来")
            return
        self._enter(t, "（token 登录）", guest=False)

    def _enter(self, token, user, guest=False):
        self.token, self.user = token, user
        try:
            cfg = {"token": token, "user": user}
            with open(CONF_PATH, "w") as fp:
                json.dump(cfg, fp)
        except Exception:
            pass
        try:
            self.net.connect(token, user)
            if DEBUG:
                print(">> ws connect ok", HOST, TS, flush=True)
        except Exception as e:
            self.lbl_login.config(text="连不上实时服务器：" + str(e))
            return
        self.show_lobby()
        self.append_lobby("[系统] 已连接 " + HOST + "，身份：" + user + ("（游客）" if guest else ""))

    # ---------- 大厅 ----------
    def _mk_lobby(self):
        f = tk.Frame(self.root, bg=BG)
        self.f_lobby = f

        top = tk.Frame(f, bg=BG)
        top.pack(fill="x", padx=18, pady=(14, 6))
        tk.Label(top, text="🏠 大厅", bg=BG, fg=TX, font=("PingFang SC", 18, "bold")).pack(side="left")
        self.lbl_who = tk.Label(top, text="", bg=BG, fg=MUTED, font=("PingFang SC", 11))
        self.lbl_who.pack(side="left", padx=10)
        button(top, "退出登录", self._logout).pack(side="right")
        button(top, "🏆 排行榜", self.show_scores).pack(side="right", padx=8)

        body = tk.Frame(f, bg=BG)
        body.pack(fill="both", expand=True, padx=18, pady=(0, 12))

        left = tk.Frame(body, bg=CARD, highlightbackground=LINE, highlightthickness=1)
        left.pack(side="left", fill="both", expand=True, padx=(0, 12))
        head = tk.Frame(left, bg=CARD)
        head.pack(fill="x", padx=12, pady=(10, 4))
        tk.Label(head, text="房间", bg=CARD, fg=TX, font=("PingFang SC", 13, "bold")).pack(side="left")
        button(head, "刷新", lambda: self.net.send({"t": "list_rooms"}), font=("PingFang SC", 10),
               padx=10, pady=4).pack(side="right")

        self.lb_rooms = tk.Listbox(left, bg="#0f1421", fg=TX, selectbackground=ACC, selectforeground="white",
                                   relief="flat", highlightthickness=0, font=("PingFang SC", 12),
                                   activestyle="none")
        self.lb_rooms.pack(fill="both", expand=True, padx=12, pady=(4, 8))
        self.lb_rooms.bind("<Double-Button-1>", lambda _e: self.join_selected())

        btns = tk.Frame(left, bg=CARD)
        btns.pack(fill="x", padx=12, pady=(0, 12))
        self.b_join = button(btns, "加入房间", self.join_selected, primary=True,
                             font=("PingFang SC", 11, "bold"), padx=16)
        self.b_join.pack(side="left")
        button(btns, "新建房间", self.create_room).pack(side="left", padx=8)
        button(btns, "单人 vs 派派", self.start_solo).pack(side="left")

        right = tk.Frame(body, bg=CARD, highlightbackground=LINE, highlightthickness=1, width=380)
        right.pack(side="right", fill="both")
        right.pack_propagate(False)
        tk.Label(right, text="大厅聊天", bg=CARD, fg=TX, font=("PingFang SC", 13, "bold")).pack(
            anchor="w", padx=12, pady=(10, 4))
        self.txt_lobby = tk.Text(right, bg="#0f1421", fg=TX, relief="flat", wrap="word",
                                 font=("PingFang SC", 11), state="disabled", padx=8, pady=6)
        self.txt_lobby.pack(fill="both", expand=True, padx=12, pady=(0, 8))
        row = tk.Frame(right, bg=CARD)
        row.pack(fill="x", padx=12, pady=(0, 12))
        self.e_lobby = tk.Entry(row, bg="#0f1421", fg=TX, insertbackground=TX, relief="flat",
                                highlightbackground=LINE, highlightthickness=1, font=("PingFang SC", 11))
        self.e_lobby.pack(side="left", fill="x", expand=True, ipady=5)
        self.e_lobby.bind("<Return>", lambda _e: self.send_lobby_chat())
        button(row, "发送", self.send_lobby_chat, primary=True).pack(side="left", padx=(8, 0))

    def show_lobby(self):
        self.stop_solo_offline()
        for w in (self.f_login, self.f_game):
            w.pack_forget()
        self.f_lobby.pack(fill="both", expand=True)
        self.screen = "lobby"
        self.lbl_who.config(text="已登录：" + (self.user or ""))
        self.my_id = None
        self.state = None
        self.net.send({"t": "list_rooms"})

    def append_lobby(self, line):
        self.txt_lobby.config(state="normal")
        self.txt_lobby.insert("end", line + "\n")
        self.txt_lobby.see("end")
        self.txt_lobby.config(state="disabled")

    def send_lobby_chat(self):
        text = self.e_lobby.get().strip()
        if not text:
            return
        self.e_lobby.delete(0, "end")
        self.net.send({"t": "chat", "text": text})

    def _selected_room(self):
        sel = self.lb_rooms.curselection()
        if not sel:
            return None
        idx = sel[0]
        return self.rooms[idx] if 0 <= idx < len(self.rooms) else None

    def join_selected(self):
        room = self._selected_room()
        if not room:
            messagebox.showinfo("提示", "先在左边选一个房间")
            return
        pwd = ""
        if room.get("hasPwd"):
            pwd = self._ask("房间密码", "这个房间要密码：")
            if pwd is None:
                return
        self.net.send({"t": "join_room", "id": room["id"], "pass": pwd})
        self.append_lobby("[系统] 正在加入 " + str(room.get("name")))

    def create_room(self):
        name = self._ask("新建房间", "房间名（最多 20 字）：")
        if not name:
            return
        pwd = self._ask("房间密码", "密码（留空就是公开房间）：", allow_empty=True)
        self.net.send({"t": "create_room", "name": name, "pass": pwd or ""})

    def start_solo(self):
        diff = self._ask("单人模式（离线）", "派派难度：easy / normal / hard / nightmare", initial="normal")
        if diff is None:
            return
        self.start_solo_offline((diff or "normal").strip().lower())

    def do_solo_offline(self):
        self.start_solo_offline("normal")

    def start_solo_offline(self, diff="normal"):
        """本地单人局：不连服务器，本机 150ms 一拍，0 延迟。"""
        self.stop_solo_offline()
        name = self.user or "我"
        self.offline = OfflineSolo(diff=diff, name=name)
        self.my_id = self.offline.me["id"]
        self.cols, self.rows = self.offline.cols, self.offline.rows
        self.tick_ms = self.offline.tick_ms
        self.ping_ms = 0
        self.inventory = {}
        self.room_name = "%s 的单人房（离线）" % name
        self.state = self.offline.state()
        self.show_game()
        self.lbl_room.config(text="🤖 " + self.room_name)
        self.append_room("[系统] 本地单人局，没连服务器 · 派派难度 %s" % self.offline.diff)
        self._solo_loop()

    def _solo_loop(self):
        if not self.offline:
            return
        self.state = self.offline.step()
        self.draw()
        self._update_players_panel()
        self.offline_job = self.root.after(self.offline.tick_ms, self._solo_loop)

    def stop_solo_offline(self):
        self.offline = None
        if self.offline_job:
            try:
                self.root.after_cancel(self.offline_job)
            except Exception:
                pass
            self.offline_job = None

    def _ask(self, title, prompt, initial="", allow_empty=False):
        from tkinter import simpledialog
        v = simpledialog.askstring(title, prompt, initialvalue=initial, parent=self.root)
        if v is None:
            return None
        v = v.strip()
        if not v and not allow_empty:
            return None
        return v

    def show_scores(self):
        r = api("/api/scores")
        win = tk.Toplevel(self.root)
        win.title("排行榜")
        win.configure(bg=BG)
        win.geometry("420x520")
        txt = tk.Text(win, bg=CARD, fg=TX, relief="flat", font=("PingFang SC", 12), padx=12, pady=10)
        txt.pack(fill="both", expand=True, padx=12, pady=12)
        if not r.get("ok"):
            txt.insert("end", r.get("msg") or "拿不到排行榜")
        else:
            for i, it in enumerate(r.get("items") or [], 1):
                txt.insert("end", "%2d. %-14s %s\n" % (i, it.get("u", "?"), it.get("s", 0)))
        txt.config(state="disabled")

    def _logout(self):
        self.net.close()
        self.token = None
        self.show_login()

    # ---------- 游戏 ----------
    def _mk_game(self):
        f = tk.Frame(self.root, bg=BG)
        self.f_game = f

        bar = tk.Frame(f, bg=BG)
        bar.pack(fill="x", padx=14, pady=(10, 6))
        self.lbl_room = tk.Label(bar, text="房间", bg=BG, fg=TX, font=("PingFang SC", 15, "bold"))
        self.lbl_room.pack(side="left")
        self.lbl_hud = tk.Label(bar, text="", bg=BG, fg=MUTED, font=("PingFang SC", 11))
        self.lbl_hud.pack(side="left", padx=12)
        button(bar, "离开房间", self.leave_room).pack(side="right")

        body = tk.Frame(f, bg=BG)
        body.pack(fill="both", expand=True, padx=14, pady=(0, 12))

        self.canvas = tk.Canvas(body, width=COLS * CELL, height=ROWS * CELL, bg="#0a0d16",
                                highlightthickness=1, highlightbackground=LINE)
        self.canvas.pack(side="left")

        side = tk.Frame(body, bg=CARD, highlightbackground=LINE, highlightthickness=1, width=330)
        side.pack(side="right", fill="y", padx=(12, 0))
        side.pack_propagate(False)

        tk.Label(side, text="玩家", bg=CARD, fg=TX, font=("PingFang SC", 12, "bold")).pack(anchor="w", padx=10, pady=(8, 2))
        self.txt_players = tk.Text(side, bg=CARD, fg=TX, relief="flat", font=("PingFang SC", 11),
                                   height=6, state="disabled", padx=10, pady=2)
        self.txt_players.pack(fill="x")

        tk.Label(side, text="房间聊天", bg=CARD, fg=TX, font=("PingFang SC", 12, "bold")).pack(anchor="w", padx=10, pady=(8, 2))
        self.txt_room = tk.Text(side, bg="#0f1421", fg=TX, relief="flat", wrap="word",
                                font=("PingFang SC", 11), state="disabled", padx=8, pady=6)
        self.txt_room.pack(fill="both", expand=True, padx=10, pady=(0, 6))
        row = tk.Frame(side, bg=CARD)
        row.pack(fill="x", padx=10, pady=(0, 10))
        self.e_room = tk.Entry(row, bg="#0f1421", fg=TX, insertbackground=TX, relief="flat",
                               highlightbackground=LINE, highlightthickness=1, font=("PingFang SC", 11))
        self.e_room.pack(side="left", fill="x", expand=True, ipady=4)
        self.e_room.bind("<Return>", lambda _e: self.send_room_chat())
        button(row, "发送", self.send_room_chat, primary=True, font=("PingFang SC", 10)).pack(side="left", padx=(6, 0))

        tip = tk.Label(side, text="方向键 / WASD 转向 · 空格复活\n1 加速卡 · 2 穿身卡 · 3 复活卡 · [ ] 调速度（房主）",
                       bg=CARD, fg="#6b7488", font=("PingFang SC", 10), justify="left")
        tip.pack(anchor="w", padx=10, pady=(0, 8))

        self.root.bind("<Key>", self._on_key)

    def show_game(self):
        for w in (self.f_login, self.f_lobby):
            w.pack_forget()
        self.f_game.pack(fill="both", expand=True)
        self.screen = "game"

    def leave_room(self):
        if self.offline:
            self.stop_solo_offline()
            self.state = None
            if self.net.alive:
                self.show_lobby()
            else:
                self.show_login()
            return
        self.net.send({"t": "leave_room"})
        self.show_lobby()

    def send_room_chat(self):
        text = self.e_room.get().strip()
        if not text:
            return
        self.e_room.delete(0, "end")
        if self.offline:
            self.append_room("%s：%s" % (self.user or "我", text))
            return
        self.net.send({"t": "chat", "text": text})

    def append_room(self, line):
        self.txt_room.config(state="normal")
        self.txt_room.insert("end", line + "\n")
        self.txt_room.see("end")
        self.txt_room.config(state="disabled")

    def _on_key(self, e):
        if self.screen != "game":
            return
        # 在输入框里打字时别抢键
        if isinstance(self.root.focus_get(), tk.Entry):
            return
        d = DIR_KEY.get(e.keysym)
        if d:
            if self.offline:
                self.offline.dir(d)
            else:
                self.net.send({"t": "dir", "dir": d, "seq": int(time.time() * 1000) % 100000})
            return "break"
        if e.keysym == "space":
            if self.offline:
                st = self.offline.respawn()
                if st:
                    self.state = st
                    self.draw()
                    self._update_players_panel()
            else:
                self.net.send({"t": "respawn"})
            return "break"
        if e.char in ITEM_KEYS:
            if not self.offline:
                self.net.send({"t": "use_item", "sku": ITEM_KEYS[e.char]})
            return "break"
        if e.char in ("[", "]", "-", "="):
            step = -20 if e.char in ("[", "-") else 20
            self.tick_ms = max(50, min(500, self.tick_ms + step))
            if self.offline:
                self.offline.set_speed(self.tick_ms)
            else:
                self.net.send({"t": "speed", "ms": self.tick_ms})
            return "break"

    # ---------- 画地图 ----------
    def draw(self):
        c = self.canvas
        c.delete("all")
        st = self.state
        if not st:
            return
        w, h = self.cols * CELL, self.rows * CELL
        # 网格
        for x in range(0, self.cols + 1):
            c.create_line(x * CELL, 0, x * CELL, h, fill="#131a28")
        for y in range(0, self.rows + 1):
            c.create_line(0, y * CELL, w, y * CELL, fill="#131a28")

        # 食物
        for i, f in enumerate(st.get("foods") or []):
            fx, fy = f[0] * CELL + CELL // 2, f[1] * CELL + CELL // 2
            r = CELL // 2 - 3
            c.create_oval(fx - r, fy - r, fx + r, fy + r,
                          fill=FOOD_COLORS[i % len(FOOD_COLORS)], outline="")

        # 蛇
        for p in st.get("players") or []:
            body = p.get("body") or []
            if not body:
                continue
            col = p.get("color") or "#5b8cff"
            me = p.get("id") == self.my_id
            for i, seg in enumerate(body):
                x, y = seg[0] * CELL, seg[1] * CELL
                pad = 1 if i else 0
                c.create_rectangle(x + pad, y + pad, x + CELL - pad, y + CELL - pad,
                                   fill=col, outline=("#ffffff" if me else col),
                                   width=2 if (me and i == 0) else 0)
            hx, hy = body[0][0] * CELL, body[0][1] * CELL
            c.create_text(hx + CELL // 2, hy - 7, text=p.get("name", ""), fill=("#cfe0ff" if me else MUTED),
                          font=("PingFang SC", 9))

        # 自己死了
        for p in st.get("players") or []:
            if p.get("id") == self.my_id and not p.get("alive"):
                reason = {"deadWall": "撞墙了", "deadSelf": "咬到自己了", "deadOther": "被别人撞了"}.get(
                    p.get("deathReason") or "", "")
                c.create_text(w // 2, h // 2 - 12, text="你死了" + (" · " + reason if reason else ""),
                              fill="#ff8f8f", font=("PingFang SC", 22, "bold"))
                c.create_text(w // 2, h // 2 + 20, text="按空格复活", fill=MUTED, font=("PingFang SC", 13))

    def _update_players_panel(self):
        st = self.state or {}
        ps = sorted(st.get("players") or [], key=lambda p: -(p.get("score") or 0))
        lines = []
        for p in ps:
            mark = "▶" if p.get("id") == self.my_id else " "
            dead = "" if p.get("alive") else "（死）"
            mic = " 🎤" if p.get("mic") else ""
            lines.append("%s %-10s %4s%s%s" % (mark, p.get("name", "?"), p.get("score", 0), dead, mic))
        self.txt_players.config(state="normal")
        self.txt_players.delete("1.0", "end")
        self.txt_players.insert("end", "\n".join(lines) or "（房间里还没人）")
        self.txt_players.config(state="disabled")

        bits = []
        if self.room_name:
            bits.append("房间：" + self.room_name)
        bits.append("ping %s" % (("%dms" % self.ping_ms) if self.ping_ms is not None else "—"))
        bits.append("速度 %dms/步" % self.tick_ms)
        if self.inventory:
            bits.append("道具 " + " ".join("%s×%d" % (ITEM_NAMES.get(k, k), v)
                                           for k, v in self.inventory.items() if v))
        self.lbl_hud.config(text="  ·  ".join(bits))

    # ---------- 消息泵 ----------
    def _pump(self):
        try:
            for _ in range(60):
                msg = self.net.inbox.get_nowait()
                self._handle(msg)
        except queue.Empty:
            pass

        # 心跳：服务端的 ping 只在房间内处理，大厅里发会被回 need_room
        now = time.time()
        if self.net.alive and not self.offline and self.screen == "game" and now - self.last_ping_at > 3:
            self.last_ping_at = now
            self.net.send({"t": "ping", "ts": int(now * 1000)})

        self.root.after(30, self._pump)

    def _handle(self, m):
        t = m.get("t")
        if DEBUG:
            print("<<", t, str(m)[:300], flush=True)
        if t == "__closed":
            if self.screen == "game":
                self.append_room("[系统] 连接断了：" + str(m.get("msg")))
            elif self.screen == "lobby":
                self.append_lobby("[系统] 连接断了：" + str(m.get("msg")))
            return

        if t == "auth_ok":
            self.user = m.get("user") or self.user
            self.lbl_who.config(text="已登录：" + (self.user or ""))
            return
        if t == "auth_fail":
            self.lbl_login.config(text=m.get("msg") or "登录已过期，请重新登录")
            self.show_login()
            return
        if t == "need_auth":
            return
        if t == "need_room":
            return   # 大厅里发了房间内才认的消息，正常忽略
        if t == "rooms":
            self.rooms = m.get("items") or []
            self.lb_rooms.delete(0, "end")
            for r in self.rooms:
                lock = "🔒" if r.get("hasPwd") else "  "
                self.lb_rooms.insert("end", "%s %s   %s/%s   房主 %s" % (
                    lock, r.get("name", "?"), r.get("count", 0), r.get("max", 0), r.get("owner", "?")))
            return
        if t == "room_created":
            self.room_name = m.get("name") or ""
            return
        if t == "joined_room":
            self.room_name = m.get("roomName") or self.room_name
            self.my_id = m.get("id")
            self.cols = m.get("cols") or COLS
            self.rows = m.get("rows") or ROWS
            self.tick_ms = m.get("tickMs") or 120
            self.state = None
            self.txt_room.config(state="normal")
            self.txt_room.delete("1.0", "end")
            self.txt_room.config(state="disabled")
            self.lbl_room.config(text="🐍 " + self.room_name + ("（单人）" if m.get("solo") else ""))
            self.show_game()
            self.net.send({"t": "inventory"})
            return
        if t == "left_room":
            self.show_lobby()
            return
        if t == "room_full":
            self.append_lobby("[系统] 房间满了")
            return
        if t == "state":
            self.state = m
            if m.get("tickMs"):
                self.tick_ms = m["tickMs"]
            self.draw()
            self._update_players_panel()
            return
        if t == "chat":
            who = m.get("from") or "?"
            if m.get("sys"):
                line = "[系统] " + (m.get("text") or "")
            else:
                line = who + "：" + (m.get("text") or "")
            if self.screen == "game":
                self.append_room(line)
            else:
                self.append_lobby(line)
            return
        if t == "sys":
            msg = m.get("msg") or ""
            if self.screen == "game":
                self.append_room("[系统] " + msg)
            else:
                self.append_lobby("[系统] " + msg)
            return
        if t == "inventory":
            self.inventory = m.get("items") or {}
            self._update_players_panel()
            return
        if t == "pong":
            ts = m.get("ts")
            if isinstance(ts, (int, float)):
                self.ping_ms = max(0, int(time.time() * 1000 - ts))
            return
        # mic / rtc / need_room 等：纯 Python 版先不处理语音

    # ---------- 退出 ----------
    def _on_quit(self):
        try:
            self.net.close()
        finally:
            self.root.destroy()


def main(argv):
    root = tk.Tk()
    app = App(root)

    token = None
    user = None
    for i, a in enumerate(argv):
        if a == "--token" and i + 1 < len(argv):
            token = argv[i + 1]
        if a == "--user" and i + 1 < len(argv):
            user = argv[i + 1]

    if token:
        app._enter(token, user or "（token 登录）")
    elif "--guest" in argv:
        app.do_guest()
    else:
        # 上次登录过就直接续上，失败会自己回到登录界面
        try:
            with open(CONF_PATH) as fp:
                cfg = json.load(fp)
            if cfg.get("token"):
                app._enter(cfg["token"], cfg.get("user") or "")
        except Exception:
            pass

    root.mainloop()


if __name__ == "__main__":
    main(sys.argv[1:])
