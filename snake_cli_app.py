#!/usr/bin/env python3
"""终端版贪吃蛇完整界面：登录、大厅、房间、多人对战、离线单人、闯关、聊天、排行榜。"""
from __future__ import annotations

import curses
import json
import locale
import os
import queue
import re
import sys
import time
import unicodedata
import webbrowser
from collections import deque
from pathlib import Path
from typing import Callable, Deque, List, Optional, Tuple

from snake_cli_engine import (
    Campaign, DIFF_NAMES, ScoreStore, SoloClassic, CAMPAIGN_LEVELS, COLS, ROWS,
)
from snake_cli_net import BASE, HOST, Net, api

VERSION = "2.0.0"
AUTH_FILE = Path.home() / ".snake-online-cli-auth.json"
DEBUG = bool(os.environ.get("SNAKECLI_DEBUG"))

# ---------------------------------------------------------------------------
# 多语言（75 种语言，词典在 snake_cli_i18n.json）
# ---------------------------------------------------------------------------
I18N_FILE = Path(__file__).with_name("snake_cli_i18n.json")
I18N = None
LANG = "zh-CN"
_CJK_RE = re.compile(r"[\u3400-\u9fff]")
_LANG_STATE = {}


def _load_i18n():
    global I18N
    if I18N is not None:
        return I18N
    try:
        data = json.loads(I18N_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {"messages": [], "langs": [{"code": "zh-CN", "name": "简体中文", "t": []}, {"code": "en", "name": "English", "t": []}]}
    idx = {x["code"]: j for j, x in enumerate(data.get("langs") or [])}
    data["_idx"] = idx
    I18N = data
    return data


def lang_list():
    d = _load_i18n()
    return [(x["code"], x.get("name") or x["code"]) for x in d.get("langs") or []]


def lang_codes():
    return [c for c, _ in lang_list()]


def normalize_lang(code):
    if not code:
        return "zh-CN"
    raw = str(code).strip().replace("_", "-")
    low = raw.lower()
    d = _load_i18n()
    codes = [x["code"] for x in d.get("langs") or []]
    lookup = {c.lower(): c for c in codes}
    if low in lookup:
        return lookup[low]
    if low in ("zh", "zh-cn", "zh-hans", "zh-sg"):
        return "zh-CN" if "zh-CN" in codes else "zh-CN"
    if low in ("zh-tw", "zh-hant", "zh-hk", "zh-mo"):
        return "zh-TW" if "zh-TW" in codes else "zh-CN"
    if low == "no":
        return "no" if "no" in codes else ("nb" if "nb" in codes else "en")
    prim = low.split("-")[0]
    if prim in lookup:
        return lookup[prim]
    if prim == "nb":
        return "nb" if "nb" in codes else "no"
    return "en" if "en" in codes else (codes[0] if codes else "zh-CN")


def initial_lang(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    for i, a in enumerate(args):
        if a == "--lang" and i + 1 < len(args):
            return normalize_lang(args[i + 1])
        if a.startswith("--lang="):
            return normalize_lang(a.split("=", 1)[1])
    env_lang = os.environ.get("SNAKECLI_LANG")
    if env_lang:
        return normalize_lang(env_lang)
    loc = os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or ""
    loc = loc.split("@")[0].split(".")[0]
    if not loc or loc in ("C", "POSIX"):
        return "en" if os.environ.get("SNAKECLI_LANG", "").lower().startswith("en") else "zh-CN"
    return normalize_lang(loc)


def set_lang(code):
    global LANG
    LANG = normalize_lang(code)


def lang_state():
    code = LANG
    st = _LANG_STATE.get(code)
    if st is not None:
        return st
    d = _load_i18n()
    j = d["_idx"].get(code)
    if j is None or code == "zh-CN":
        st = (None, None, [])
        _LANG_STATE[code] = st
        return st
    msgs = d.get("messages") or []
    trs = (d.get("langs") or [])[j].get("t") or []
    exact = {}
    templates = []
    for k, zh in enumerate(msgs):
        en = trs[k] if k < len(trs) and trs[k] else zh
        if "{" in zh:
            # 把 {0} 占位符变成捕获组；非贪婪匹配
            parts = re.split(r"(\{\d+\})", zh)
            pat = ""
            for part in parts:
                m = re.fullmatch(r"\{(\d+)\}", part)
                if m:
                    pat += "(.+?)"
                else:
                    pat += re.escape(part)
            try:
                cre = re.compile("^" + pat + "$", re.DOTALL)
            except re.error:
                continue
            templates.append((cre, en, len(re.sub(r"\{\d+\}", "", zh))))
        else:
            exact[zh] = en
    # 长模板优先，通用模板最后
    templates.sort(key=lambda x: (-x[2], -len(x[0].pattern)))
    st = (exact, templates, msgs)
    _LANG_STATE[code] = st
    return st


def tr(text):
    """把内部中文界面文案翻译成当前语言；未知文本原样返回。"""
    if text is None:
        return ""
    s = str(text)
    if LANG == "zh-CN" or not s or not _CJK_RE.search(s):
        return s
    exact, templates, _ = lang_state()
    if exact is None:
        return s
    hit = exact.get(s)
    if hit is not None:
        return hit
    for cre, tpl, _lit in templates:
        m = cre.fullmatch(s)
        if m:
            args = [tr(g) for g in m.groups()]
            try:
                return tpl.format(*args)
            except Exception:
                return s
    return s

DIR_KEY = {
    "w": "up", "s": "down", "a": "left", "d": "right",
    "W": "up", "S": "down", "A": "left", "D": "right",
}
KEY_DIR = {
    "KEY_UP": "up", "KEY_DOWN": "down", "KEY_LEFT": "left", "KEY_RIGHT": "right",
}
ITEM_KEYS = {"1": "speed", "2": "ghost", "3": "revive"}
ITEM_NAMES = {"speed": "加速卡", "ghost": "穿墙卡", "through": "穿墙卡", "revive": "复活卡"}
DEATH_TEXT = {"deadWall": "撞墙了", "deadSelf": "咬到自己了", "deadOther": "撞到别人了"}


# ---------------------------------------------------------------------------
# 文本 / 颜色工具
# ---------------------------------------------------------------------------
def text_width(text: str) -> int:
    width = 0
    for ch in text:
        if unicodedata.combining(ch):
            continue
        width += 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
    return width


def fit_text(text: str, width: int) -> str:
    out, used = [], 0
    for ch in text:
        w = 0 if unicodedata.combining(ch) else (2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1)
        if used + w > width:
            break
        out.append(ch)
        used += w
    return "".join(out)


def wrap_text(text: str, width: int) -> List[str]:
    if width <= 0:
        return []
    lines, cur, used = [], [], 0
    for ch in text:
        if ch == "\n":
            lines.append("".join(cur))
            cur, used = [], 0
            continue
        w = 0 if unicodedata.combining(ch) else (2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1)
        if used + w > width and cur:
            lines.append("".join(cur))
            cur, used = [], 0
        cur.append(ch)
        used += w
    if cur:
        lines.append("".join(cur))
    return lines or [""]


class Palette:
    def __init__(self, screen) -> None:
        self.enabled = False
        self.pairs = {}
        self.next_pair = 1
        try:
            if curses.has_colors():
                curses.start_color()
                try:
                    curses.use_default_colors()
                except curses.error:
                    pass
                self.enabled = True
        except curses.error:
            self.enabled = False

    def attr(self, fg: int, bg: int = curses.COLOR_BLACK,
             bold: bool = False, reverse: bool = False, dim: bool = False) -> int:
        if not self.enabled:
            a = 0
            if bold:
                a |= curses.A_BOLD
            if reverse:
                a |= curses.A_REVERSE
            if dim:
                a |= curses.A_DIM
            return a
        key = (fg, bg)
        pair = self.pairs.get(key)
        if pair is None and self.next_pair < min(60, getattr(curses, "COLOR_PAIRS", 64) - 1):
            try:
                curses.init_pair(self.next_pair, fg, bg)
                pair = self.next_pair
                self.pairs[key] = pair
                self.next_pair += 1
            except curses.error:
                pair = None
        a = curses.color_pair(pair) if pair else 0
        if bold:
            a |= curses.A_BOLD
        if reverse:
            a |= curses.A_REVERSE
        if dim:
            a |= curses.A_DIM
        return a


def put(screen, y: int, x: int, text: str, attr: int = 0, width: Optional[int] = None) -> None:
    if y < 0 or x < 0:
        return
    text = tr(text)
    max_y, max_x = screen.getmaxyx()
    if y >= max_y or x >= max_x:
        return
    avail = max(0, max_x - x)
    if width is not None:
        avail = min(avail, width)
    text = fit_text(str(text), avail)
    try:
        screen.addstr(y, x, text, attr)
    except curses.error:
        pass


def put_center(screen, y: int, text: str, attr: int = 0) -> None:
    max_y, max_x = screen.getmaxyx()
    if not (0 <= y < max_y):
        return
    text = tr(text)
    text = fit_text(text, max(0, max_x - 2))
    x = max(0, (max_x - text_width(text)) // 2)
    put(screen, y, x, text, attr)


# ---------------------------------------------------------------------------
# 主应用
# ---------------------------------------------------------------------------
class App:
    def __init__(self, args) -> None:
        self.args = args
        self.screen = "login"
        self.prev_screen = "login"
        self.login_sel = 0
        self.login_error = ""
        self.modal = None
        self.choice = None
        self.list_title = ""
        self.list_lines: List[str] = []
        self.list_scroll = 0

        self.scores = ScoreStore()
        self.net: Optional[Net] = None
        self.token: Optional[str] = None
        self.user: Optional[str] = None
        self.guest = False

        self.rooms: List[dict] = []
        self.room_sel = 0
        self.room_scroll = 0
        self.lobby_chat: Deque[str] = deque(maxlen=300)
        self.game_chat: Deque[str] = deque(maxlen=300)

        self.game_kind: Optional[str] = None   # solo / campaign / online
        self.offline: Optional[SoloClassic] = None
        self.campaign: Optional[Campaign] = None
        self.online_state: Optional[dict] = None
        self.my_id = None
        self.room_name = ""
        self.inventory: dict = {}
        self.tick_ms = 150
        self.room_cols = COLS
        self.room_rows = ROWS
        self.ping_ms: Optional[int] = None
        self.last_ping_at = 0.0
        self.last_pong_at = 0.0
        self.ping_pending: dict = {}
        self.next_tick = 0.0
        self.prev_me_alive = True
        self.prev_won = False
        self.message = ""
        self._quit = False
        self.cli_pending: Optional[dict] = None

    # ---------------------------- 生命周期 ----------------------------
    def run(self) -> int:
        try:
            return curses.wrapper(self._run_curses)
        except KeyboardInterrupt:
            return 130

    def _run_curses(self, stdscr) -> int:
        try:
            curses.curs_set(0)
        except curses.error:
            pass
        stdscr.keypad(True)
        self.palette = Palette(stdscr)
        self.stdscr = stdscr

        if self.args.guest:
            self.do_guest()
        elif self.args.token:
            self.enter_online(self.args.token, self.args.user or "（token 登录）")
        elif self.args.solo:
            diff = self.args.solo if isinstance(self.args.solo, str) else None
            self.start_solo(diff if diff in DIFF_NAMES else "normal")
        elif self.args.campaign:
            self.start_campaign()
        else:
            self.try_saved_login()

        while not self._quit:
            self.pump_cli_login()
            self.pump_net()
            self.tick_offline()
            self.draw()
            wait = self.next_wait_ms()
            stdscr.timeout(wait)
            try:
                ch = stdscr.get_wch()
            except curses.error:
                ch = None
            except KeyboardInterrupt:
                break
            if ch is not None:
                self.handle_key(ch)
        return 0

    def close(self) -> None:
        if self.net:
            self.net.close()

    def next_wait_ms(self) -> int:
        if self.screen == "game" and self.game_kind == "solo" and self.offline and not self.offline.paused and self.offline.me["alive"]:
            now = time.monotonic()
            return max(10, min(200, int((self.next_tick - now) * 1000)))
        if self.screen == "game" and self.game_kind == "campaign" and self.campaign and self.campaign.warp_at:
            return 40
        return 60

    def tick_offline(self) -> None:
        now = time.monotonic()
        if self.screen == "game" and self.game_kind == "solo" and self.offline:
            g = self.offline
            me_alive = g.me["alive"]
            if not me_alive and self.prev_me_alive:
                best = self.scores.update("classic:" + g.diff, g.me["score"])
                if g.me["score"] > 0 and best == g.me["score"]:
                    self.append_game(f"本地新纪录 {g.me['score']} 分（{DIFF_NAMES[g.diff]}）")
            self.prev_me_alive = me_alive
            if not g.paused and me_alive and now >= self.next_tick:
                g.step()
                self.next_tick += max(0.05, g.tick_ms / 1000.0)
                if self.next_tick < now - 0.5:
                    self.next_tick = now + g.tick_ms / 1000.0
        if self.screen == "game" and self.game_kind == "campaign" and self.campaign:
            c = self.campaign
            if not c.paused:
                res = c.tick()
                if res == "next":
                    self.append_game(f"进入第 {c.level + 1} 关 · {c.name_level}")
                if c.won and not self.prev_won:
                    self.scores.update("campaign", c.score)
                    self.append_game(f"全部通关！总分 {c.score}")
                self.prev_won = c.won

    # ---------------------------- 网络 ----------------------------
    def pump_net(self) -> None:
        if not self.net:
            return
        for _ in range(80):
            try:
                msg = self.net.inbox.get_nowait()
            except queue.Empty:
                break
            self.handle_net(msg)
        if self.screen == "game" and self.game_kind == "online" and self.net.alive:
            now = time.time()
            if now - self.last_ping_at > 1.0:
                self.last_ping_at = now
                ts = int(now * 1000)
                self.ping_pending[ts] = time.monotonic()
                for old_ts in [x for x in self.ping_pending if now - x / 1000 > 12]:
                    self.ping_pending.pop(old_ts, None)
                self.net.send({"t": "ping", "ts": ts})

    def append_lobby(self, line: str) -> None:
        self.lobby_chat.append(line)

    def append_game(self, line: str) -> None:
        self.game_chat.append(line)

    def handle_net(self, m: dict) -> None:
        t = m.get("t")
        if DEBUG:
            try:
                print("<<", t, str(m)[:300], file=sys.stderr, flush=True)
            except Exception:
                pass
        if t == "__closed":
            text = "连接断了：" + str(m.get("msg") or "")
            self.append_lobby("[系统] " + text)
            if self.screen == "game" and self.game_kind == "online":
                self.append_game("[系统] " + text)
            return
        if t == "auth_ok":
            self.user = m.get("user") or self.user
            self.save_auth()
            return
        if t == "auth_fail":
            self.login_error = m.get("msg") or "登录已过期，请重新登录"
            self.logout(silent=True)
            return
        if t in ("need_auth", "need_room"):
            return
        if t == "rooms":
            self.rooms = m.get("items") or []
            self.room_sel = max(0, min(self.room_sel, len(self.rooms) - 1)) if self.rooms else 0
            return
        if t == "room_created":
            self.room_name = m.get("name") or ""
            return
        if t == "joined_room":
            self.room_name = m.get("roomName") or self.room_name
            self.my_id = m.get("id")
            self.room_cols = int(m.get("cols") or COLS)
            self.room_rows = int(m.get("rows") or ROWS)
            self.tick_ms = int(m.get("tickMs") or 120)
            self.online_state = None
            self.inventory = {}
            self.ping_ms = None
            self.last_ping_at = 0.0
            self.last_pong_at = 0.0
            self.ping_pending.clear()
            self.game_kind = "online"
            self.offline = None
            self.campaign = None
            self.game_chat.clear()
            self.append_game(f"加入房间：{self.room_name}")
            self.screen = "game"
            self.net.send({"t": "inventory"}) if self.net else None
            return
        if t == "left_room":
            if self.screen == "game" and self.game_kind == "online":
                self.screen = "lobby"
            self.online_state = None
            if self.net and self.net.alive:
                self.net.send({"t": "list_rooms"})
            return
        if t == "room_full":
            self.append_lobby("[系统] 房间满了")
            return
        if t == "state":
            self.online_state = m
            if m.get("tickMs"):
                self.tick_ms = int(m["tickMs"])
            return
        if t == "chat":
            who = m.get("from") or "?"
            text = m.get("text") or ""
            line = "[系统] " + text if m.get("sys") else f"{who}：{text}"
            if self.screen == "game" and self.game_kind == "online":
                self.append_game(line)
            else:
                self.append_lobby(line)
            return
        if t == "sys":
            line = "[系统] " + (m.get("msg") or "")
            if self.screen == "game" and self.game_kind == "online":
                self.append_game(line)
            else:
                self.append_lobby(line)
            return
        if t == "inventory":
            self.inventory = m.get("items") or {}
            return
        if t == "pong":
            ts = m.get("ts")
            if isinstance(ts, (int, float)):
                sent = self.ping_pending.pop(int(ts), None)
                if sent is not None:
                    self.ping_ms = max(0, int((time.monotonic() - sent) * 1000))
                else:
                    self.ping_ms = max(0, int(time.time() * 1000 - ts))
                self.last_pong_at = time.monotonic()
            return

    def save_auth(self) -> None:
        if not self.token:
            return
        try:
            AUTH_FILE.write_text(json.dumps({"token": self.token, "user": self.user or ""}), encoding="utf-8")
        except OSError:
            pass

    def clear_auth_file(self) -> None:
        try:
            AUTH_FILE.unlink()
        except OSError:
            pass

    def try_saved_login(self) -> None:
        try:
            cfg = json.loads(AUTH_FILE.read_text(encoding="utf-8"))
            token = cfg.get("token")
            if token:
                self.enter_online(token, cfg.get("user") or "")
        except (OSError, ValueError):
            pass

    def enter_online(self, token: str, user: str = "", guest: bool = False) -> None:
        self.close_net_only()
        self.token, self.user, self.guest = token, user, guest
        net = Net()
        try:
            net.connect(token, user)
        except Exception as e:
            self.login_error = f"连不上 {HOST}：{e}"
            self.screen = "login"
            self.net = None
            return
        self.net = net
        self.save_auth()
        self.screen = "lobby"
        self.lobby_chat.clear()
        self.append_lobby(f"[系统] 已连接 {HOST}，身份：{user or '...'}" + ("（游客）" if guest else ""))
        net.send({"t": "list_rooms"})

    def close_net_only(self) -> None:
        if self.net:
            self.net.close()
            self.net = None

    def logout(self, silent: bool = False) -> None:
        self.close_net_only()
        self.clear_auth_file()
        self.token = None
        self.user = None
        self.guest = False
        self.rooms = []
        self.online_state = None
        self.game_kind = None
        self.offline = None
        self.campaign = None
        self.screen = "login"
        if not silent:
            self.login_error = ""

    # ---------------------------- 登录 ----------------------------
    def open_login_modal(self) -> None:
        self.open_modal("账号密码登录", [
            {"label": "用户名", "value": "", "mask": False},
            {"label": "密码", "value": "", "mask": True},
        ], self.submit_login, "登录成功后会进入大厅；开启两步验证的账号会继续要求 TOTP。")

    def submit_login(self, values: List[str]) -> None:
        u, p = values[0].strip(), values[1]
        if not u or not p:
            self.login_error = "用户名和密码都要填"
            return
        self.login_error = "登录中…"
        self.draw()
        r = api("/api/login", {"u": u, "p": p})
        self.handle_auth_response(r)

    def handle_auth_response(self, r: dict) -> None:
        if r.get("ok"):
            self.cli_pending = None
            self.login_error = ""
            self.enter_online(r["token"], r.get("user") or "", guest=bool(r.get("guest")))
            return
        if r.get("needTotp"):
            ticket = r.get("ticket")
            self.open_modal("两步验证（TOTP）", [
                {"label": "验证器 6 位动态码", "value": "", "mask": False},
            ], lambda vals: self.submit_totp(ticket, vals[0]), r.get("msg") or "请输入验证器里的动态码")
            return
        if r.get("needOfficialCode"):
            ticket = r.get("ticket")
            self.open_modal("官方邮箱验证码", [
                {"label": "邮箱收到的验证码", "value": "", "mask": False},
            ], lambda vals: self.submit_official_code(ticket, vals[0]), r.get("msg") or "官方账号需要邮箱验证码")
            return
        self.login_error = r.get("msg") or "登录失败"

    def submit_totp(self, ticket: str, code: str) -> None:
        code = code.strip()
        if not code:
            self.login_error = "请输入 6 位动态码"
            return
        r = api("/api/totp/verify", {"ticket": ticket, "code": code})
        self.handle_auth_response(r)

    def submit_official_code(self, ticket: str, code: str) -> None:
        code = code.strip()
        if not code:
            self.login_error = "请输入邮箱验证码"
            return
        r = api("/api/official/code", {"ticket": ticket, "code": code})
        self.handle_auth_response(r)

    def do_browser_login(self) -> None:
        self.cli_pending = None
        self.login_error = "正在准备网页登录…"
        self.draw()
        r = api("/api/cli/start", {})
        if not r.get("ok"):
            self.login_error = r.get("msg") or "网页登录暂时不可用，请用游客或 Token 登录"
            return
        url = r.get("url") or (BASE + "/play/login?cli=" + str(r.get("id", "")))
        now = time.monotonic()
        self.cli_pending = {
            "id": r.get("id", ""),
            "secret": r.get("secret", ""),
            "deadline": now + float(r.get("expiresIn") or 300),
            "next_poll": now + 0.6,
        }
        opened = False
        try:
            opened = bool(webbrowser.open(url))
        except Exception:
            opened = False
        if opened:
            self.login_error = "已打开浏览器，请完成登录和人机验证…"
        else:
            self.login_error = "请手动打开网页版登录：" + BASE + "/play/login"

    def pump_cli_login(self) -> None:
        p = self.cli_pending
        if not p:
            return
        if self.screen != "login":
            self.cli_pending = None
            return
        now = time.monotonic()
        if now >= p["deadline"]:
            self.cli_pending = None
            self.login_error = "网页登录超时了，请重试或用 Token 登录"
            return
        if now < p["next_poll"]:
            return
        p["next_poll"] = now + 1.2
        r = api("/api/cli/poll", {"id": p["id"], "secret": p["secret"]}, timeout=4)
        if r.get("ok"):
            if r.get("waiting"):
                self.login_error = "等待网页登录…请在浏览器里完成登录"
                return
            self.cli_pending = None
            self.login_error = ""
            self.enter_online(r["token"], r.get("user") or "", guest=bool(r.get("guest")))
            return
        if r.get("expired"):
            self.cli_pending = None
            self.login_error = r.get("msg") or "登录请求已过期，请重新开始"
            return
        msg = r.get("msg") or ""
        if msg:
            self.login_error = "等待网页登录…（" + msg + "）"

    def do_guest(self) -> None:
        self.cli_pending = None
        self.login_error = "游客登录中…"
        self.draw()
        r = api("/api/guest", {})
        if not r.get("ok"):
            self.login_error = r.get("msg") or "游客登录失败"
            return
        self.login_error = ""
        self.enter_online(r["token"], r.get("user") or "游客", guest=True)

    def open_token_modal(self) -> None:
        self.open_modal("Token 登录", [
            {"label": "网页版登录后复制的 token", "value": "", "mask": False},
        ], self.submit_token, "网页版：F12 → Application → Local Storage → snakeToken")

    def submit_token(self, values: List[str]) -> None:
        self.cli_pending = None
        token = values[0].strip()
        if not token:
            self.login_error = "先把网页版的 token 粘贴进来"
            return
        self.login_error = ""
        self.enter_online(token, "（token 登录）")

    # ---------------------------- 通用弹窗 ----------------------------
    def open_modal(self, title: str, fields: List[dict], submit: Callable[[List[str]], None], hint: str = "") -> None:
        self.modal = {"title": title, "fields": fields, "focus": 0, "submit": submit, "hint": hint}

    def open_choice(self, title: str, items: List[Tuple[str, str, Callable[[], None]]]) -> None:
        self.choice = {"title": title, "items": items, "sel": 0}

    def handle_modal_key(self, ch) -> None:
        m = self.modal
        if ch in ("\x1b",):
            self.modal = None
            return
        if ch in ("\n", "\r"):
            if m["focus"] < len(m["fields"]) - 1:
                m["focus"] += 1
            else:
                values = [f["value"] for f in m["fields"]]
                submit = m["submit"]
                self.modal = None
                submit(values)
            return
        if ch in ("\t", curses.KEY_DOWN):
            m["focus"] = (m["focus"] + 1) % len(m["fields"])
            return
        if ch in (curses.KEY_UP, curses.KEY_BTAB):
            m["focus"] = (m["focus"] - 1) % len(m["fields"])
            return
        if ch in (curses.KEY_BACKSPACE, "\x7f", "\b"):
            if m["fields"][m["focus"]]["value"]:
                m["fields"][m["focus"]]["value"] = m["fields"][m["focus"]]["value"][:-1]
            return
        if isinstance(ch, str) and ch.isprintable() and ch not in ("\t",):
            if len(m["fields"][m["focus"]]["value"]) < 200:
                m["fields"][m["focus"]]["value"] += ch

    def handle_choice_key(self, ch) -> None:
        c = self.choice
        n = len(c["items"])
        if ch == "\x1b":
            self.choice = None
            return
        if ch in (curses.KEY_UP, "k", "K"):
            c["sel"] = (c["sel"] - 1) % max(1, n)
        elif ch in (curses.KEY_DOWN, "j", "J"):
            c["sel"] = (c["sel"] + 1) % max(1, n)
        elif ch in ("\n", "\r"):
            idx = c["sel"]
            cb = c["items"][idx][2]
            self.choice = None
            cb()

    # ---------------------------- 快捷键与菜单 ----------------------------
    def handle_key(self, ch) -> None:
        if ch == curses.KEY_RESIZE:
            return
        if self.modal:
            self.handle_modal_key(ch)
            return
        if self.choice:
            self.handle_choice_key(ch)
            return
        key = ch if isinstance(ch, int) else ch
        if self.screen == "login":
            self.key_login(key)
        elif self.screen == "lobby":
            self.key_lobby(key)
        elif self.screen == "game":
            self.key_game(key)
        elif self.screen == "list":
            self.key_list(key)

    def key_login(self, k) -> None:
        items = self.login_items()
        n = len(items)
        if k in (curses.KEY_UP, "k", "K"):
            self.login_sel = (self.login_sel - 1) % n
        elif k in (curses.KEY_DOWN, "j", "J"):
            self.login_sel = (self.login_sel + 1) % n
        elif k in ("\n", "\r", " "):
            items[self.login_sel][2]()
        elif k in ("q", "Q"):
            self._quit = True
        elif k in ("b", "B"):
            self.do_browser_login()
        elif k in ("g", "G"):
            self.do_guest()
        elif k in ("t", "T"):
            self.open_token_modal()

    def login_items(self):
        return [
            ("网页登录（账号密码 / TOTP）", "在浏览器里完成人机验证，登录后自动回到 CLI", self.do_browser_login),
            ("游客进入", "不用注册，能进房对战、聊天", self.do_guest),
            ("Token 登录", "粘贴网页版登录后的 token，最稳", self.open_token_modal),
            ("单人模式 vs 派派", "离线四档 AI · 道具 · 暂停 · 不联网", self.open_solo_choice),
            ("闯关模式", "6 张迷宫 · 吃苹果找传送门", self.start_campaign),
            ("本地最高分", "查看这台电脑上的单人记录", self.show_local_best),
            ("在线排行榜", tr("连接 ") + HOST + tr(" 查看全服榜单"), self.show_leaderboard),
            ("帮助", "按键说明与玩法", self.show_help),
            ("退出", "关闭 CLI", self.quit_app),
        ]

    def quit_app(self) -> None:
        self._quit = True
        self.close()

    def open_solo_choice(self) -> None:
        items = []
        for d in ("easy", "normal", "hard", "nightmare"):
            best = self.scores.get("classic:" + d)
            items.append((DIFF_NAMES[d], f"派派难度 {d} · 本地最高分 {best}", lambda diff=d: self.start_solo(diff)))
        self.open_choice("单人模式 vs 派派", items)

    def start_solo(self, diff: str) -> None:
        if self.net and self.screen == "lobby":
            pass  # 保留大厅连接，退出单人后能直接回大厅
        self.game_kind = "solo"
        self.offline = SoloClassic(diff=diff, name=self.user or "我")
        self.campaign = None
        self.online_state = None
        self.inventory = self.offline.inv.copy()
        self.tick_ms = self.offline.tick_ms
        self.screen = "game"
        self.game_chat.clear()
        self.append_game(f"本地单人局 · 派派难度 {DIFF_NAMES.get(diff, diff)}")
        self.append_game("道具已发：1 加速卡×2 · 2 穿墙卡×2 · 3 复活卡×1")
        self.prev_me_alive = True
        self.next_tick = time.monotonic() + self.offline.tick_ms / 1000.0

    def start_campaign(self) -> None:
        self.game_kind = "campaign"
        self.campaign = Campaign(name=self.user or "我")
        self.offline = None
        self.online_state = None
        self.screen = "game"
        self.prev_won = False
        self.game_chat.clear()
        self.append_game(f"闯关模式：第 1 关 · {self.campaign.name_level}")
        self.append_game("吃苹果 +10 分，找到紫色传送门进入下一关")

    def show_local_best(self) -> None:
        lines = []
        for d in ("easy", "normal", "hard", "nightmare"):
            lines.append(f"单人 {DIFF_NAMES[d]}  {self.scores.get('classic:' + d)} 分（派派 {d}）")
        lines.append("")
        lines.append(f"闯关模式  {self.scores.get('campaign')} 分")
        lines.append("")
        lines.append("本地最高分只存在这台电脑，不进服务器排行榜。")
        self.open_list("本地最高分", lines)

    def show_leaderboard(self) -> None:
        r = api("/api/scores")
        lines = []
        if not r.get("ok"):
            lines.append(r.get("msg") or "拿不到排行榜")
        else:
            lines.append(f"来源：{HOST}")
            lines.append("")
            for i, it in enumerate(r.get("items") or [], 1):
                lines.append(f"{i:2d}.  {it.get('u', '?'):<16} {it.get('s', 0)}")
            if len(lines) == 2:
                lines.append("（还没有人上榜）")
        self.open_list("在线排行榜", lines)

    def show_help(self) -> None:
        lines = [
            "【操作】",
            "方向键 / WASD        移动或转向",
            "P / 空格             离线单人暂停 / 继续（活着时）",
            "空格                 死了之后复活",
            "1 / 2 / 3            加速卡 / 穿墙卡 / 复活卡",
            "[ / ]                调速度（50–500ms/拍）",
            "T                    房间 / 大厅聊天",
            "R                    离线单人或闯关重新开始",
            "Q                    退出当前游戏 / 页面",
            "Esc                  取消弹窗 / 暂停闯关",
            "",
            "【模式】",
            "单人 vs 派派：本地 AI，四档难度，带道具和暂停，不联网。",
            "闯关模式：6 张 21×15 迷宫，吃苹果 +10，进传送门下一关。",
            "联机：网页登录 / 游客 / token 登录，和网页版、手机版同一个房间。",
            "",
            "【说明】",
            "网页登录会在浏览器里完成人机验证和账号密码/TOTP，登录后自动授权 CLI；",
            "也可以先在网页版登录，再把 token 粘到 CLI。",
            "终端至少 78×22；建议 Terminal.app 或 iTerm2。",
            "界面语言：用 --lang 指定，共 75 种（例如 --lang en / ja / fr）或设置 SNAKECLI_LANG。",
        ]
        self.open_list("帮助", lines)

    def open_list(self, title: str, lines: List[str]) -> None:
        self.prev_screen = self.screen
        self.list_title = title
        self.list_lines = lines
        self.list_scroll = 0
        self.screen = "list"

    def key_list(self, k) -> None:
        max_rows = max(1, self.stdscr.getmaxyx()[0] - 6)
        total = len(getattr(self, "list_wrapped", self.list_lines))
        if k in (curses.KEY_UP, "k", "K"):
            self.list_scroll = max(0, self.list_scroll - 1)
        elif k in (curses.KEY_DOWN, "j", "J"):
            self.list_scroll = min(max(0, total - max_rows), self.list_scroll + 1)
        elif k in (curses.KEY_PPAGE,):
            self.list_scroll = max(0, self.list_scroll - max_rows)
        elif k in (curses.KEY_NPAGE,):
            self.list_scroll = min(max(0, total - max_rows), self.list_scroll + max_rows)
        elif k in ("\x1b", "q", "Q", "\n", "\r"):
            self.screen = self.prev_screen

    # ---------------------------- 大厅 ----------------------------
    def key_lobby(self, k) -> None:
        n = len(self.rooms)
        if k in (curses.KEY_UP, "k", "K"):
            self.room_sel = max(0, self.room_sel - 1)
        elif k in (curses.KEY_DOWN, "j", "J"):
            self.room_sel = min(max(0, n - 1), self.room_sel + 1) if n else 0
        elif k in (curses.KEY_PPAGE,):
            self.room_sel = max(0, self.room_sel - 8)
        elif k in (curses.KEY_NPAGE,):
            self.room_sel = min(max(0, n - 1), self.room_sel + 8) if n else 0
        elif k in ("\n", "\r"):
            self.join_selected()
        elif k in ("r", "R"):
            if self.net:
                self.net.send({"t": "list_rooms"})
                self.append_lobby("[系统] 刷新房间列表")
        elif k in ("n", "N"):
            self.open_modal("新建房间", [
                {"label": "房间名（最多 20 字）", "value": "", "mask": False},
                {"label": "密码（留空公开）", "value": "", "mask": False},
            ], self.submit_create_room, "游客不能开房间；需要登录账号。")
        elif k in ("t", "T"):
            self.open_modal("大厅聊天", [{"label": "消息", "value": "", "mask": False}],
                            self.submit_lobby_chat)
        elif k in ("s", "S"):
            self.open_solo_choice()
        elif k in ("c", "C"):
            self.start_campaign()
        elif k in ("b", "B"):
            self.show_leaderboard()
        elif k in ("o", "O"):
            self.logout()
        elif k in ("?", "h", "H"):
            self.show_help()
        elif k in ("q", "Q"):
            self.quit_app()

    def join_selected(self) -> None:
        if not self.rooms:
            self.append_lobby("[系统] 先在列表里选一个房间")
            return
        room = self.rooms[self.room_sel]
        self.room_name = room.get("name") or ""
        if room.get("hasPwd"):
            self.open_modal("房间密码", [{"label": f"进入「{self.room_name}」的密码", "value": "", "mask": False}],
                            lambda vals: self.send_join_room(room.get("id"), vals[0]))
        else:
            self.send_join_room(room.get("id"), "")

    def send_join_room(self, room_id, pwd: str) -> None:
        if self.net:
            self.net.send({"t": "join_room", "id": room_id, "pass": pwd or ""})
            self.append_lobby(f"[系统] 正在加入 {self.room_name}")

    def submit_create_room(self, values: List[str]) -> None:
        name = values[0].strip()
        if not name:
            self.append_lobby("[系统] 房间名不能为空")
            return
        if self.net:
            self.net.send({"t": "create_room", "name": name[:20], "pass": values[1].strip()[:32]})
            self.append_lobby(f"[系统] 正在创建房间 {name[:20]}")

    def submit_lobby_chat(self, values: List[str]) -> None:
        text = values[0].strip()
        if text and self.net:
            self.net.send({"t": "chat", "text": text[:200]})

    # ---------------------------- 游戏输入 ----------------------------
    def key_game(self, k) -> None:
        if k in (curses.KEY_UP, "w", "W", "k", "K"):
            self.game_dir("up")
        elif k in (curses.KEY_DOWN, "s", "S", "j", "J"):
            self.game_dir("down")
        elif k in (curses.KEY_LEFT, "a", "A"):
            self.game_dir("left")
        elif k in (curses.KEY_RIGHT, "d", "D"):
            self.game_dir("right")
        elif k in ("p", "P"):
            self.game_pause()
        elif k == " ":
            self.game_space()
        elif isinstance(k, str) and k in ITEM_KEYS:
            self.game_item(ITEM_KEYS[k])
        elif k in ("[", "-", "]", "="):
            self.game_speed(-20 if k in ("[", "-") else 20)
        elif k in ("t", "T"):
            if self.game_kind == "online":
                self.open_modal("房间聊天", [{"label": "消息", "value": "", "mask": False}],
                                lambda vals: self.send_room_chat(vals[0]))
            else:
                self.open_modal("本地记录", [{"label": "消息（只在本地显示）", "value": "", "mask": False}],
                                lambda vals: self.append_game(f"{self.user or '我'}：{vals[0][:200]}"))
        elif k in ("r", "R"):
            self.game_restart()
        elif k == "\x1b":
            if self.game_kind in ("solo", "campaign"):
                self.game_pause()
            else:
                self.game_leave()
        elif k in ("q", "Q"):
            self.game_leave()

    def game_dir(self, d: str) -> None:
        if self.game_kind == "solo" and self.offline:
            self.offline.dir(d)
        elif self.game_kind == "campaign" and self.campaign:
            c = self.campaign
            res = c.move(d)
            if res == "apple":
                self.append_game("吃到苹果 +10")
            elif res == "bump":
                self.append_game("前面是墙")
            elif res == "portal":
                self.append_game("进入传送门…")
            elif res == "win":
                self.prev_won = True
                self.scores.update("campaign", c.score)
                self.append_game(f"全部通关！总分 {c.score}")
        elif self.game_kind == "online" and self.net:
            self.net.send({"t": "dir", "dir": d, "seq": int(time.time() * 1000) % 100000})

    def game_pause(self) -> None:
        if self.game_kind == "solo" and self.offline:
            self.offline.paused = not self.offline.paused
            if not self.offline.paused:
                self.next_tick = time.monotonic() + self.offline.tick_ms / 1000.0
        elif self.game_kind == "campaign" and self.campaign:
            self.campaign.toggle_pause()

    def game_space(self) -> None:
        if self.game_kind == "solo" and self.offline:
            if self.offline.me["alive"]:
                self.game_pause()
            else:
                if self.offline.respawn():
                    self.prev_me_alive = True
                    self.next_tick = time.monotonic() + self.offline.tick_ms / 1000.0
                    self.append_game("重新出发")
        elif self.game_kind == "online" and self.net:
            self.net.send({"t": "respawn"})
        elif self.game_kind == "campaign" and self.campaign:
            self.campaign.toggle_pause()

    def game_item(self, sku: str) -> None:
        if self.game_kind == "solo" and self.offline:
            ok, msg = self.offline.use_item("through" if sku == "ghost" else sku)
            self.append_game(msg if ok else "道具：" + msg)
            self.inventory = self.offline.inv.copy()
        elif self.game_kind == "online" and self.net:
            self.net.send({"t": "use_item", "sku": sku})
        else:
            self.append_game("闯关模式没有道具")

    def game_speed(self, delta: int) -> None:
        self.tick_ms = max(50, min(500, self.tick_ms + delta))
        if self.game_kind == "solo" and self.offline:
            self.offline.set_speed_ms(self.tick_ms)
            self.next_tick = time.monotonic() + self.offline.tick_ms / 1000.0
            self.append_game(f"速度：{self.tick_ms}ms/拍")
        elif self.game_kind == "online" and self.net:
            self.net.send({"t": "speed", "ms": self.tick_ms})
            self.append_game(f"请求速度：{self.tick_ms}ms/拍（只有房主可调）")

    def game_restart(self) -> None:
        if self.game_kind == "solo" and self.offline:
            self.offline = SoloClassic(diff=self.offline.diff, name=self.user or "我")
            self.inventory = self.offline.inv.copy()
            self.tick_ms = self.offline.tick_ms
            self.prev_me_alive = True
            self.next_tick = time.monotonic() + self.offline.tick_ms / 1000.0
            self.append_game("新开一局")
        elif self.game_kind == "campaign" and self.campaign:
            if self.campaign.won:
                self.campaign.restart_run()
                self.prev_won = False
                self.append_game("重新开始闯关：第 1 关")
            else:
                self.campaign.restart_level()
                self.append_game(f"重开本关：第 {self.campaign.level + 1} 关")

    def game_leave(self) -> None:
        if self.game_kind == "online":
            if self.net:
                self.net.send({"t": "leave_room"})
                self.net.send({"t": "list_rooms"})
            self.online_state = None
            self.room_name = ""
            self.game_kind = None
            self.screen = "lobby" if self.net and self.net.alive else "login"
        else:
            self.offline = None
            self.campaign = None
            self.game_kind = None
            self.online_state = None
            if self.net and self.net.alive:
                self.screen = "lobby"
                self.net.send({"t": "list_rooms"})
            else:
                self.screen = "login"

    def send_room_chat(self, text: str) -> None:
        text = text.strip()
        if text and self.net:
            self.net.send({"t": "chat", "text": text[:200]})

    # ---------------------------- 绘制 ----------------------------
    def draw(self) -> None:
        s = self.stdscr
        s.erase()
        if self.screen == "login":
            self.draw_login()
        elif self.screen == "lobby":
            self.draw_lobby()
        elif self.screen == "game":
            self.draw_game()
        elif self.screen == "list":
            self.draw_list()
        if self.modal:
            self.draw_modal()
        elif self.choice:
            self.draw_choice()
        s.refresh()

    def draw_login(self) -> None:
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        title = "🐍 贪吃蛇 CLI"
        put_center(s, 1, title, p.attr(curses.COLOR_CYAN, bold=True))
        put_center(s, 2, "SNAKE ONLINE CLI · 离线和线上完整版", p.attr(curses.COLOR_WHITE))
        put_center(s, 3, f"服务器：{HOST}", p.attr(curses.COLOR_WHITE, dim=True))

        items = self.login_items()
        start_y = max(5, (max_y - len(items) * 2 - 2) // 2)
        for i, (label, desc, _) in enumerate(items):
            y = start_y + i * 2
            if y >= max_y - 3:
                break
            sel = (i == self.login_sel)
            prefix = "▶ " if sel else "  "
            attr = p.attr(curses.COLOR_BLACK, curses.COLOR_CYAN, bold=True) if sel else p.attr(curses.COLOR_WHITE)
            put_center(s, y, prefix + tr(label), attr)
            put_center(s, y + 1, tr(desc), p.attr(curses.COLOR_WHITE, dim=not sel))
        if self.login_error:
            put_center(s, max_y - 3, self.login_error[: max_x - 4], p.attr(curses.COLOR_YELLOW, bold=True))
        put_center(s, max_y - 1, "↑↓ 选择 · Enter 确认 · B 网页登录 · G 游客 · T Token · Q 退出",
                   p.attr(curses.COLOR_WHITE, dim=True))

    def _panel(self, y: int, x: int, h: int, w: int, title: str = "") -> None:
        s = self.stdscr
        p = self.palette
        if h < 2 or w < 4:
            return
        a = p.attr(curses.COLOR_CYAN, dim=True)
        put(s, y, x, "+" + "-" * (w - 2) + "+", a, width=w)
        for r in range(1, h - 1):
            put(s, y + r, x, "|", a)
            put(s, y + r, x + w - 1, "|", a)
        put(s, y + h - 1, x, "+" + "-" * (w - 2) + "+", a, width=w)
        if title:
            put(s, y, x + 2, f" {tr(title)} ", p.attr(curses.COLOR_CYAN, bold=True))

    def draw_lobby(self) -> None:
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        if max_y < 18 or max_x < 60:
            put_center(s, max_y // 2, "终端窗口太小，请放大到至少 78×22", p.attr(curses.COLOR_YELLOW, bold=True))
            return
        who = self.user or "连接中…"
        put(s, 0, 1, f"🏠 大厅   {who}" + ("（游客）" if self.guest else ""), p.attr(curses.COLOR_CYAN, bold=True))
        if self.net and not self.net.alive:
            put(s, 0, max_x - 20, "● 连接已断开", p.attr(curses.COLOR_RED))
        else:
            put(s, 0, max_x - 14, "● 在线", p.attr(curses.COLOR_GREEN))

        left_w = max(38, min(52, max_x - 34))
        chat_w = max_x - left_w - 4
        left_x = 1
        top = 2
        bottom = max_y - 3
        h = bottom - top + 1
        self._panel(top, left_x, h, left_w, f"房间 ({len(self.rooms)})")
        list_y = top + 2
        visible = max(1, h - 4)
        if self.room_sel < self.room_scroll:
            self.room_scroll = self.room_sel
        if self.room_sel >= self.room_scroll + visible:
            self.room_scroll = self.room_sel - visible + 1
        inner_w = left_w - 4
        if not self.rooms:
            put(s, list_y, left_x + 2, "还没有房间，按 N 新建，按 S 单人", p.attr(curses.COLOR_WHITE, dim=True))
        for idx in range(self.room_scroll, min(len(self.rooms), self.room_scroll + visible)):
            r = self.rooms[idx]
            y = list_y + idx - self.room_scroll
            lock = "🔒 " if r.get("hasPwd") else "   "
            line = f"{lock}{r.get('name', '?')}  {r.get('count', 0)}/{r.get('max', 0)}  " + tr("房主 ") + str(r.get('owner', '?'))
            if idx == self.room_sel:
                put(s, y, left_x + 2, " " * inner_w, p.attr(curses.COLOR_BLACK, curses.COLOR_CYAN))
                put(s, y, left_x + 2, line, p.attr(curses.COLOR_BLACK, curses.COLOR_CYAN, bold=True), width=inner_w)
            else:
                put(s, y, left_x + 2, line, p.attr(curses.COLOR_WHITE), width=inner_w)
        tip = "↑↓ 选择  Enter 加入  N 新建  R 刷新  S 单人 vs 派派  C 闯关"
        put(s, max_y - 2, 1, tip, p.attr(curses.COLOR_WHITE, dim=True), width=max_x - 2)
        put(s, max_y - 1, 1, "T 大厅聊天  B 排行榜  O 退出登录  ? 帮助  Q 退出程序",
            p.attr(curses.COLOR_WHITE, dim=True), width=max_x - 2)

        chat_x = left_x + left_w + 2
        self._panel(top, chat_x, h, chat_w, "大厅聊天")
        chat_lines = self._wrapped_chat(self.lobby_chat, chat_w - 4)
        max_chat = h - 3
        for i, line in enumerate(chat_lines[-max_chat:]):
            put(s, top + 1 + i, chat_x + 2, line, p.attr(curses.COLOR_WHITE), width=chat_w - 4)

    def _wrapped_chat(self, source, width: int) -> List[str]:
        out = []
        for line in source:
            out.extend(wrap_text(tr(line), width))
        return out

    def draw_list(self) -> None:
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        put_center(s, 1, self.list_title, p.attr(curses.COLOR_CYAN, bold=True))
        w = min(max_x - 4, 76)
        x = (max_x - w) // 2
        h = max_y - 5
        self._panel(2, x, h, w, self.list_title)
        rows = max(1, h - 2)
        wrapped = []
        for ln in self.list_lines:
            wrapped.extend(wrap_text(tr(ln), w - 4))
        self.list_wrapped = wrapped
        self.list_scroll = max(0, min(self.list_scroll, max(0, len(wrapped) - rows)))
        for i in range(rows):
            idx = self.list_scroll + i
            if idx >= len(wrapped):
                break
            put(s, 3 + i, x + 2, wrapped[idx], p.attr(curses.COLOR_WHITE))
        put_center(s, max_y - 2, "↑↓ / PgUp PgDn 滚动 · Esc / Enter 返回", p.attr(curses.COLOR_WHITE, dim=True))

    def draw_choice(self) -> None:
        c = self.choice
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        w = min(max_x - 6, 60)
        h = len(c["items"]) * 2 + 6
        x = max(1, (max_x - w) // 2)
        y = max(1, (max_y - h) // 2)
        for r in range(h):
            put(s, y + r, x, " " * w, p.attr(curses.COLOR_BLACK, curses.COLOR_BLUE))
        self._panel(y, x, h, w, c["title"])
        for i, (label, desc, _) in enumerate(c["items"]):
            yy = y + 2 + i * 2
            if yy >= y + h - 2:
                break
            sel = (i == c["sel"])
            attr = p.attr(curses.COLOR_BLACK, curses.COLOR_CYAN, bold=True) if sel else p.attr(curses.COLOR_WHITE)
            put(s, yy, x + 3, ("▶ " if sel else "  ") + tr(label), attr, width=w - 6)
            put(s, yy + 1, x + 5, tr(desc), p.attr(curses.COLOR_WHITE, dim=True), width=w - 8)
        put_center(s, y + h - 2, "↑↓ 选择 · Enter 确认 · Esc 取消", p.attr(curses.COLOR_WHITE, dim=True))

    def draw_modal(self) -> None:
        m = self.modal
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        w = min(max_x - 6, 66)
        h = 5 + len(m["fields"]) * 2 + (2 if m["hint"] else 0)
        x = max(1, (max_x - w) // 2)
        y = max(1, (max_y - h) // 2)
        for r in range(h):
            put(s, y + r, x, " " * w, p.attr(curses.COLOR_BLACK, curses.COLOR_BLUE))
        self._panel(y, x, h, w, m["title"])
        yy = y + 2
        for i, f in enumerate(m["fields"]):
            focused = (i == m["focus"])
            put(s, yy, x + 3, tr(f["label"]), p.attr(curses.COLOR_CYAN if focused else curses.COLOR_WHITE, bold=focused), width=w - 6)
            val = f["value"]
            show = ("●" * len(val)) if f["mask"] else val
            box_w = w - 8
            put(s, yy + 1, x + 3, " " * box_w, p.attr(curses.COLOR_WHITE, curses.COLOR_BLACK, reverse=focused))
            put(s, yy + 1, x + 3, fit_text(show, box_w - 1)[-(box_w - 2):] + ("_" if focused else ""),
                p.attr(curses.COLOR_WHITE, curses.COLOR_BLACK, reverse=focused), width=box_w)
            yy += 2
        if m["hint"]:
            put(s, y + h - 2, x + 3, fit_text(tr(m["hint"]), w - 6), p.attr(curses.COLOR_YELLOW), width=w - 6)
        put_center(s, y + h - 1, "Enter 下一项/确定 · Tab 切换 · Esc 取消", p.attr(curses.COLOR_WHITE, dim=True))

    # ---------------------------- 游戏画面 ----------------------------
    def current_state(self) -> Optional[dict]:
        if self.game_kind == "solo" and self.offline:
            return self.offline.snapshot()
        if self.game_kind == "campaign" and self.campaign:
            return self.campaign.snapshot()
        if self.game_kind == "online":
            return self.online_state
        return None

    def field_colors(self, st: dict) -> dict:
        """把画面元素转换成 (x,y)->颜色 的映射。"""
        cols = {}
        # 墙
        for wall in st.get("walls") or []:
            try:
                cols[(int(wall[0]), int(wall[1]))] = curses.COLOR_BLUE
            except Exception:
                pass
        # 食物
        for f in st.get("foods") or []:
            try:
                cols[(int(f[0]), int(f[1]))] = curses.COLOR_RED
            except Exception:
                pass
        # 传送门 / 机关
        portal = st.get("portal")
        if portal:
            cols[(int(portal[0]), int(portal[1]))] = curses.COLOR_MAGENTA
        # 玩家
        palette = [curses.COLOR_GREEN, curses.COLOR_YELLOW, curses.COLOR_MAGENTA, curses.COLOR_CYAN]
        for i, pl in enumerate(st.get("players") or []):
            pid = pl.get("id")
            mine = (pid == self.my_id) if self.game_kind == "online" else (pl.get("color") == "mine")
            if self.game_kind in ("solo",) and pl.get("color") == "bot":
                color = curses.COLOR_YELLOW
            elif mine:
                color = curses.COLOR_CYAN
            else:
                color = palette[i % len(palette)]
            head_color = curses.COLOR_WHITE if mine else color
            for j, seg in enumerate(pl.get("body") or []):
                try:
                    cols[(int(seg[0]), int(seg[1]))] = head_color if j == 0 else color
                except Exception:
                    pass
        return cols

    def draw_game(self) -> None:
        s = self.stdscr
        max_y, max_x = s.getmaxyx()
        p = self.palette
        st = self.current_state()
        if self.game_kind == "campaign" and self.campaign:
            cols_n, rows_n = self.campaign.w, self.campaign.h
        elif self.game_kind == "online":
            cols_n = int((st or {}).get("cols") or self.room_cols or COLS)
            rows_n = int((st or {}).get("rows") or self.room_rows or ROWS)
        else:
            cols_n, rows_n = COLS, ROWS

        if self.game_kind == "online" and not st:
            put_center(s, 2, f"正在进入房间：{self.room_name} …", p.attr(curses.COLOR_CYAN, bold=True))
            put_center(s, 4, "等待服务器状态", p.attr(curses.COLOR_WHITE, dim=True))
            put_center(s, max_y - 2, "Q / Esc 离开房间", p.attr(curses.COLOR_WHITE, dim=True))
            return

        map_top = 2
        map_left = 1
        if max_y < 16 or max_x < 70:
            put_center(s, max_y // 2, "终端窗口太小，请放大到至少 78×22", p.attr(curses.COLOR_YELLOW, bold=True))
            return

        # 大房间（84×60）在小终端上用跟随玩家的镜头窗口显示
        side_target = 28 if max_x >= 100 else 22
        view_cols = min(cols_n, max(20, max_x - map_left - 2 - 3 - side_target))
        if p.enabled:
            view_rows = min(rows_n, 2 * max(8, max_y - map_top - 4))
        else:
            view_rows = min(rows_n, max(8, max_y - map_top - 4))
        colors = self.field_colors(st) if st else {}
        # 镜头跟随自己的蛇头
        cam_x, cam_y = 0, 0
        if view_cols < cols_n or view_rows < rows_n:
            focus = None
            if st:
                for pl in st.get("players") or []:
                    if self.game_kind == "online":
                        if pl.get("id") == self.my_id:
                            focus = pl
                            break
                    elif pl.get("color") == "mine":
                        focus = pl
                        break
                if focus is None and (st.get("players") or []):
                    focus = st["players"][0]
            if focus and focus.get("body"):
                hx, hy = focus["body"][0]
                cam_x = max(0, min(cols_n - view_cols, int(hx) - view_cols // 2))
                cam_y = max(0, min(rows_n - view_rows, int(hy) - view_rows // 2))
        map_w = view_cols + 2
        half_h = view_rows if not p.enabled else (view_rows + 1) // 2
        map_h = half_h + 2

        # 顶栏
        if self.game_kind == "solo" and self.offline:
            g = self.offline
            title = tr(f"🤖 单人 vs 派派 · {DIFF_NAMES[g.diff]} · 你 {g.me['score']} : 派派 {g.bot['score']}")
        elif self.game_kind == "campaign" and self.campaign:
            c = self.campaign
            title = tr(f"🌀 闯关 {c.level + 1}/{len(CAMPAIGN_LEVELS)} · {c.name_level} · {c.score} 分 · 剩 {len(c.apples)} 苹果")
        else:
            title = "🐍 " + tr(self.room_name or "房间")
            if self.ping_ms is not None:
                if self.last_pong_at and time.monotonic() - self.last_pong_at > 5:
                    title += tr(" · 网络卡顿")
                else:
                    title += f" · ping {self.ping_ms}ms"
            title += f" · {self.tick_ms}" + tr("ms/拍")
        put(s, 0, 1, fit_text(title, max_x - 2), p.attr(curses.COLOR_CYAN, bold=True))

        # 地图边框
        border = p.attr(curses.COLOR_CYAN, dim=True)
        put(s, map_top, map_left, "+" + "-" * view_cols + "+", border)
        put(s, map_top + map_h - 1, map_left, "+" + "-" * view_cols + "+", border)
        for r in range(half_h):
            put(s, map_top + 1 + r, map_left, "|", border)
            put(s, map_top + 1 + r, map_left + view_cols + 1, "|", border)

        empty = curses.COLOR_BLACK
        if p.enabled:
            for ty in range(half_h):
                y0, y1 = cam_y + ty * 2, cam_y + ty * 2 + 1
                for x in range(view_cols):
                    gx = cam_x + x
                    top_c = colors.get((gx, y0), empty)
                    bottom_c = colors.get((gx, y1), empty) if y1 < cam_y + view_rows and y1 < rows_n else empty
                    if top_c == empty and bottom_c == empty:
                        put(s, map_top + 1 + ty, map_left + 1 + x, " ")
                    else:
                        attr = p.attr(top_c, bottom_c, bold=(top_c == curses.COLOR_WHITE or bottom_c == curses.COLOR_WHITE))
                        put(s, map_top + 1 + ty, map_left + 1 + x, "▀", attr)
        else:
            # 无色终端回退：字符画，一行一格
            for y in range(view_rows):
                gy = cam_y + y
                line = "".join(
                    "#" if colors.get((cam_x + x, gy)) == curses.COLOR_BLUE else
                    "*" if colors.get((cam_x + x, gy)) == curses.COLOR_RED else
                    "P" if colors.get((cam_x + x, gy)) == curses.COLOR_MAGENTA else
                    "@" if colors.get((cam_x + x, gy)) == curses.COLOR_WHITE else
                    "o" if colors.get((cam_x + x, gy)) != empty else " "
                    for x in range(view_cols)
                )
                put(s, map_top + 1 + y, map_left + 1, line, 0)

        # 侧栏
        side_x = map_left + map_w + 2
        side_w = max_x - side_x - 1
        if side_w >= 18:
            self.draw_side_panel(st, map_top, side_x, side_w, map_h + 2)
        # 底部操作栏
        footer_y = map_top + map_h + 1
        if footer_y < max_y:
            put(s, footer_y, 1, self.game_footer(), p.attr(curses.COLOR_WHITE, dim=True), width=max_x - 2)

        # 覆盖层
        if st:
            self.draw_game_overlay(st, map_top, map_left, view_cols, view_rows, half_h)

    def game_footer(self) -> str:
        if self.game_kind == "solo":
            return "方向键/WASD 移动 · P/空格 暂停 · 1加速 2穿墙 3复活 · [/] 速度 · R 重开 · Q 返回"
        if self.game_kind == "campaign":
            return "方向键/WASD 走一步 · P/空格 暂停 · R 重开本关 · Q 返回"
        return "方向键/WASD 移动 · 空格 复活 · 1加速 2穿墙 3复活 · [/] 速度 · T 聊天 · Q 离开"

    def draw_side_panel(self, st: dict, y: int, x: int, w: int, h: int) -> None:
        s = self.stdscr
        p = self.palette
        if h < 4:
            return
        max_y = s.getmaxyx()[0]
        end_y = min(max_y - 1, y + h)
        put(s, y, x, "─" * w, p.attr(curses.COLOR_CYAN, dim=True))
        row = y + 1

        def line(text: str, attr: Optional[int] = None, dim: bool = False) -> None:
            nonlocal row
            if row >= end_y:
                return
            put(s, row, x, fit_text(tr(text), w), attr if attr is not None else p.attr(curses.COLOR_WHITE, dim=dim), width=w)
            row += 1

        players = sorted(st.get("players") or [], key=lambda q: -(q.get("score") or 0))
        line("玩家", p.attr(curses.COLOR_CYAN, bold=True))
        for pl in players[:4]:
            mark = "▶" if ((pl.get("id") == self.my_id) if self.game_kind == "online" else pl.get("color") == "mine") else " "
            dead = "" if pl.get("alive") else "（死）"
            pname = tr(pl.get('name', '?'))
            line(f"{mark} {pname:<10.10} {pl.get('score', 0):>4}{dead}", p.attr(curses.COLOR_WHITE))

        if self.game_kind == "solo" and self.offline:
            g = self.offline
            line(f"速度 {g.tick_ms}ms/拍", p.attr(curses.COLOR_WHITE, dim=True))
            inv = g.inv
            line(f"道具 加速×{inv.get('speed', 0)} 穿墙×{inv.get('through', 0)} 复活×{inv.get('revive', 0)}",
                 p.attr(curses.COLOR_YELLOW))
            best = self.scores.get("classic:" + g.diff)
            line(f"本地最高 {best}", p.attr(curses.COLOR_WHITE, dim=True))
        elif self.game_kind == "campaign" and self.campaign:
            c = self.campaign
            line(f"步数 {c.moves} · 总步数 {c.total_moves}", p.attr(curses.COLOR_WHITE, dim=True))
            line(f"本关传送门已出现", p.attr(curses.COLOR_MAGENTA, dim=True))
            line(f"最高分 {self.scores.get('campaign')}", p.attr(curses.COLOR_WHITE, dim=True))
        else:
            line(f"速度 {self.tick_ms}ms/拍", p.attr(curses.COLOR_WHITE, dim=True))
            inv = self.inventory or {}
            inv_bits = " ".join(f"{tr(ITEM_NAMES.get(k, k))}×{v}" for k, v in inv.items() if v)
            line(tr("道具 ") + (inv_bits or tr("无")), p.attr(curses.COLOR_YELLOW))
            line(f"连接 {'在线' if self.net and self.net.alive else '已断开'} · 你 {self.user or ''}",
                 p.attr(curses.COLOR_WHITE, dim=True))

        row += 1
        if row < end_y:
            line("房间聊天 / 记录", p.attr(curses.COLOR_CYAN, bold=True))
            chat_lines = self._wrapped_chat(self.game_chat, w)
            available = end_y - row
            for text in chat_lines[-available:] if available > 0 else []:
                line(text, p.attr(curses.COLOR_WHITE, dim=True))

    def draw_game_overlay(self, st: dict, map_top: int, map_left: int,
                          cols_n: int, rows_n: int, half_h: int) -> None:
        s = self.stdscr
        p = self.palette
        center_y = map_top + 1 + half_h // 2
        center_x = map_left + 1 + cols_n // 2

        def overlay(lines: List[str], color: int = curses.COLOR_YELLOW) -> None:
            y = center_y - len(lines) // 2
            for i, txt in enumerate(lines):
                txt = fit_text(tr(txt), cols_n - 2)
                x = max(map_left + 1, center_x - text_width(txt) // 2)
                put(s, y + i, x, txt, p.attr(color, curses.COLOR_BLACK, bold=True), width=cols_n - 2)

        if self.game_kind == "solo" and self.offline:
            g = self.offline
            if g.paused:
                overlay(["已暂停", "", "P / 空格 继续"])
            elif not g.me["alive"]:
                reason = DEATH_TEXT.get(g.me.get("deathReason") or "", "")
                overlay(["你死了" + (" · " + reason if reason else ""), "", "空格 重生 · 3 复活卡（保留分数）"])
        elif self.game_kind == "campaign" and self.campaign:
            c = self.campaign
            if c.won:
                overlay(["🏆 全部通关！", f"总分 {c.score}", "", "R 再来一局 · Q 返回"], curses.COLOR_GREEN)
            elif c.paused:
                overlay(["已暂停", "", "P / 空格 继续"])
            elif c.warp_at:
                overlay(["🌀 传送中…"], curses.COLOR_MAGENTA)
        elif self.game_kind == "online" and st:
            for pl in st.get("players") or []:
                if pl.get("id") == self.my_id and not pl.get("alive"):
                    reason = DEATH_TEXT.get(pl.get("deathReason") or "", "")
                    overlay(["你死了" + (" · " + reason if reason else ""), "", "空格 复活"], curses.COLOR_YELLOW)
                    break


# ---------------------------------------------------------------------------
# 入口
# ---------------------------------------------------------------------------
def self_test() -> int:
    import random
    from snake_cli_engine import SoloClassic, Campaign

    g = SoloClassic("easy", rng=random.Random(7))
    assert g.me["alive"] and len(g.me["body"]) == 3
    ok, msg = g.use_item("speed")
    assert ok and g.me["burst"] == 1
    assert not g.use_item("speed")[0]  # 同一命只能用一次
    g.paused = True
    tick = g.tick
    g.step()
    assert g.tick == tick
    g.paused = False
    g.step()
    c = Campaign()
    assert c.level == 0 and c.w == 21 and c.h == 15
    before = len(c.apples)
    # 第一关起点右边是通路，能走
    assert c.move("right") in ("move", "apple", "bump")
    assert len(c.apples) <= before
    print(f"snake-cli {VERSION}: self-test passed")
    return 0


def main(argv=None) -> int:
    import argparse

    set_lang(initial_lang(argv))
    parser = argparse.ArgumentParser(
        prog="snake-cli",
        description=tr("Snake Online 终端完整版：在线房间对战 + 离线单人 + 闯关模式（Python 标准库）"),
    )
    parser.add_argument("--guest", action="store_true", help=tr("直接用游客身份进入大厅"))
    parser.add_argument("--token", help=tr("用网页版登录后复制的 token 登录"))
    parser.add_argument("--user", default=None, help=tr("配合 --token 指定显示用户名（可选）"))
    parser.add_argument("--solo", nargs="?", const="normal", choices=list(DIFF_NAMES),
                        help=tr("直接进入离线单人 vs 派派（easy/normal/hard/nightmare）"))
    parser.add_argument("--campaign", action="store_true", help=tr("直接进入离线闯关模式"))
    parser.add_argument("--lang", choices=lang_codes(), default=None, metavar="LANG",
                        help=tr("界面语言代码（默认跟随系统，共 75 种语言）"))
    parser.add_argument("--self-test", action="store_true", help=tr("运行内置自检后退出"))
    parser.add_argument("--version", action="version", version=f"snake-cli {VERSION}")
    args = parser.parse_args(argv)
    if args.lang:
        set_lang(args.lang)

    if args.self_test:
        return self_test()

    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print(tr("这个 CLI 需要交互式终端（stdin/stdout 都必须是终端）。"), file=sys.stderr)
        print(tr("请在 Terminal.app / iTerm2 里进入项目目录运行："), file=sys.stderr)
        print("  cd /Users/niemac13/snake-online && python3 snake-cli.py", file=sys.stderr)
        return 2
    term = os.environ.get("TERM", "")
    if not term or term == "dumb":
        print(tr("当前终端类型 TERM={0} 不支持交互控制，请换用 Terminal.app / iTerm2。").format(term), file=sys.stderr)
        return 2

    try:
        locale.setlocale(locale.LC_ALL, "")
    except locale.Error:
        pass
    os.environ.setdefault("ESCDELAY", "25")

    app = App(args)
    try:
        return app.run()
    except curses.error as exc:
        print(tr("终端初始化失败：{0}").format(exc), file=sys.stderr)
        print(tr("请在 Terminal.app / iTerm2 中直接运行：python3 snake-cli.py"), file=sys.stderr)
        return 2
    except OSError as exc:
        print(tr("终端读写失败：{0}").format(exc), file=sys.stderr)
        return 2
    finally:
        app.close()
