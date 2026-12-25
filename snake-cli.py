#!/usr/bin/env python3
"""Snake Online CLI — 终端里的贪吃蛇（离线单人，只依赖 Python 标准库）。

用法：
    python3 snake-cli.py
    python3 snake-cli.py --speed hard
    python3 snake-cli.py --width 42 --height 28
    python3 snake-cli.py --self-test

按键：
    方向键 / WASD  移动
    P / 空格       暂停 / 继续
    R              重新开始
    Q              退出
"""
from __future__ import annotations

import argparse
import curses
import json
import locale
import os
import random
import sys
import tempfile
import time
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional, Tuple

VERSION = "1.0.0"
DEFAULT_WIDTH = 40
DEFAULT_HEIGHT = 24
BEST_FILE = Path.home() / ".snake-online-cli.json"

SPEEDS = {
    "easy": ("简单", 0.18),
    "normal": ("普通", 0.13),
    "hard": ("困难", 0.095),
    "nightmare": ("噩梦", 0.065),
}

UP = (0, -1)
DOWN = (0, 1)
LEFT = (-1, 0)
RIGHT = (1, 0)
OPPOSITE = {UP: DOWN, DOWN: UP, LEFT: RIGHT, RIGHT: LEFT}
DIR_KEYS = {
    "up": UP, "down": DOWN, "left": LEFT, "right": RIGHT,
}


def cell_key(cell: Tuple[int, int]) -> str:
    return f"{cell[0]},{cell[1]}"


def text_width(text: str) -> int:
    width = 0
    for ch in text:
        if unicodedata.combining(ch):
            continue
        width += 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
    return width


def fit_text(text: str, width: int) -> str:
    """按终端显示宽度截断文本。"""
    out = []
    used = 0
    for ch in text:
        w = 0 if unicodedata.combining(ch) else (2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1)
        if used + w > width:
            break
        out.append(ch)
        used += w
    return "".join(out)


@dataclass
class Game:
    width: int = DEFAULT_WIDTH
    height: int = DEFAULT_HEIGHT
    speed: str = "normal"
    rng: random.Random = field(default_factory=random.Random)

    snake: List[Tuple[int, int]] = field(default_factory=list)
    direction: Tuple[int, int] = RIGHT
    pending: List[Tuple[int, int]] = field(default_factory=list)
    food: Optional[Tuple[int, int]] = None
    score: int = 0
    alive: bool = True
    paused: bool = False

    def __post_init__(self) -> None:
        self.step_ms = int(SPEEDS[self.speed][1] * 1000)
        self.reset()

    @property
    def speed_name(self) -> str:
        return SPEEDS.get(self.speed, ("普通", 0.13))[0]

    def reset(self) -> None:
        cx = max(3, self.width // 2)
        cy = self.height // 2
        self.snake = [(cx, cy), (cx - 1, cy), (cx - 2, cy)]
        self.direction = RIGHT
        self.pending = []
        self.score = 0
        self.alive = True
        self.paused = False
        self.food = None
        self.spawn_food()

    def free_cells(self) -> List[Tuple[int, int]]:
        occupied = set(self.snake)
        return [(x, y) for y in range(self.height) for x in range(self.width)
                if (x, y) not in occupied]

    def spawn_food(self) -> None:
        free = self.free_cells()
        self.food = self.rng.choice(free) if free else None

    def turn(self, direction: Tuple[int, int]) -> None:
        if direction not in OPPOSITE or not self.alive or self.paused:
            return
        last = self.pending[-1] if self.pending else self.direction
        if direction == last or direction == OPPOSITE[last]:
            return
        self.pending.append(direction)
        if len(self.pending) > 2:
            self.pending.pop(0)

    def toggle_pause(self) -> None:
        if self.alive:
            self.paused = not self.paused

    def step(self) -> bool:
        """走一拍；返回是否发生了移动。"""
        if not self.alive or self.paused:
            return False
        while self.pending:
            d = self.pending.pop(0)
            if d != OPPOSITE.get(self.direction):
                self.direction = d
                break
        hx, hy = self.snake[0]
        dx, dy = self.direction
        head = (hx + dx, hy + dy)

        eating = head == self.food
        body = self.snake if eating else self.snake[:-1]
        if (head[0] < 0 or head[1] < 0 or head[0] >= self.width or head[1] >= self.height
                or head in body):
            self.alive = False
            self.paused = False
            return False

        self.snake.insert(0, head)
        if eating:
            self.score += 10
            self.food = None
            self.spawn_food()
        else:
            self.snake.pop()
        return True


class Scores:
    def __init__(self, path: Optional[Path] = None) -> None:
        self.path = path or BEST_FILE
        self.data = {}
        try:
            self.data = json.loads(self.path.read_text(encoding="utf-8"))
            if not isinstance(self.data, dict):
                self.data = {}
        except (OSError, ValueError):
            self.data = {}

    @staticmethod
    def key(speed: str, width: int, height: int) -> str:
        return f"{speed}:{width}x{height}"

    def get(self, speed: str, width: int, height: int) -> int:
        try:
            return max(0, int(self.data.get(self.key(speed, width, height), 0)))
        except (ValueError, TypeError):
            return 0

    def update(self, speed: str, width: int, height: int, score: int) -> int:
        key = self.key(speed, width, height)
        old = self.get(speed, width, height)
        if score > old:
            self.data[key] = score
            try:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                self.path.write_text(json.dumps(self.data, ensure_ascii=False, indent=2), encoding="utf-8")
            except OSError:
                pass
            return score
        return old


class Palette:
    def __init__(self, screen, enabled: bool) -> None:
        self.map = {}
        if not enabled:
            return
        try:
            if not curses.has_colors():
                return
            curses.start_color()
            try:
                curses.use_default_colors()
                bg = -1
            except curses.error:
                bg = curses.COLOR_BLACK
            for n, fg in [(1, curses.COLOR_GREEN), (2, curses.COLOR_CYAN),
                          (3, curses.COLOR_RED), (4, curses.COLOR_YELLOW),
                          (5, curses.COLOR_WHITE)]:
                pair = n
                curses.init_pair(pair, fg, bg)
                self.map[n] = curses.color_pair(pair)
            self.map[0] = 0
            self.map[6] = (curses.color_pair(1) | curses.A_BOLD) if curses.has_colors() else curses.A_BOLD
        except curses.error:
            self.map = {}

    def get(self, n: int, fallback: int = 0) -> int:
        return self.map.get(n, fallback)


def put(screen, y: int, x: int, text: str, attr: int = 0) -> None:
    if y < 0 or x < 0:
        return
    max_y, max_x = screen.getmaxyx()
    if y >= max_y or x >= max_x:
        return
    try:
        screen.addstr(y, x, text[: max(0, max_x - x)], attr)
    except curses.error:
        pass


def draw_center(screen, y: int, text: str, attr: int = 0) -> None:
    max_y, max_x = screen.getmaxyx()
    if y < 0 or y >= max_y:
        return
    text = fit_text(text, max(0, max_x - 2))
    x = max(0, (max_x - text_width(text)) // 2)
    put(screen, y, x, text, attr)


def draw_game(screen, game: Game, scores: Scores, palette: Palette) -> None:
    max_y, max_x = screen.getmaxyx()
    screen.erase()

    if max_y < 12 or max_x < 24:
        draw_center(screen, max_y // 2, "终端窗口太小，请放大后重试", palette.get(4))
        screen.refresh()
        return

    # 游戏区尺寸适配当前终端
    box_w = game.width + 2
    box_h = game.height + 2
    if box_w > max_x - 2 or box_h > max_y - 5:
        draw_center(screen, max_y // 2, "终端窗口太小，请放大后按 R 重开", palette.get(4))
        draw_center(screen, max_y // 2 + 1, f"当前需要至少 {box_w + 2}×{box_h + 5} 个字符", palette.get(5))
        screen.refresh()
        return

    left = (max_x - box_w) // 2
    top = (max_y - box_h - 2) // 2 + 2
    top = max(2, top)

    best = scores.get(game.speed, game.width, game.height)
    hud = f"得分 {game.score}   最高 {best}   速度 {game.speed_name}   长度 {len(game.snake)}"
    put(screen, 0, max(1, left), fit_text(hud, max_x - 2), palette.get(2))

    # 边框
    border_attr = palette.get(2)
    put(screen, top, left, "+" + "-" * game.width + "+", border_attr)
    put(screen, top + game.height + 1, left, "+" + "-" * game.width + "+", border_attr)
    for row in range(game.height):
        put(screen, top + 1 + row, left, "|", border_attr)
        put(screen, top + 1 + row, left + game.width + 1, "|", border_attr)
        put(screen, top + 1 + row, left + 1, " " * game.width)

    # 蛇
    body_attr = palette.get(1)
    head_attr = palette.get(6, palette.get(1))
    for i in range(len(game.snake) - 1, -1, -1):
        x, y = game.snake[i]
        if 0 <= x < game.width and 0 <= y < game.height:
            put(screen, top + 1 + y, left + 1 + x, "@" if i == 0 else "o",
                head_attr if i == 0 else body_attr)

    # 食物
    if game.food:
        fx, fy = game.food
        if 0 <= fx < game.width and 0 <= fy < game.height:
            put(screen, top + 1 + fy, left + 1 + fx, "*", palette.get(3, curses.A_BOLD))

    footer = "方向键/WASD 移动   P/空格 暂停   R 重开   Q 退出"
    put(screen, min(max_y - 1, top + box_h + 1), max(1, left), fit_text(footer, max_x - 2), palette.get(5))

    if game.paused and game.alive:
        overlay = ["已暂停", "", "按 P 或 空格 继续", "按 Q 退出"]
        cy = top + 1 + game.height // 2 - len(overlay) // 2
        for i, line in enumerate(overlay):
            draw_center(screen, cy + i, line, palette.get(4, curses.A_BOLD))

    if not game.alive:
        overlay = ["游戏结束", f"得分 {game.score}", "", "按 R 重新开始", "按 Q 退出"]
        cy = top + 1 + game.height // 2 - len(overlay) // 2
        for i, line in enumerate(overlay):
            draw_center(screen, cy + i, line, palette.get(4, curses.A_BOLD))

    screen.refresh()


def run_curses(stdscr, args) -> int:
    try:
        curses.curs_set(0)
    except curses.error:
        pass
    stdscr.keypad(True)
    try:
        stdscr.timeout(50)
    except curses.error:
        pass

    palette = Palette(stdscr, not args.no_color)
    width = args.width or DEFAULT_WIDTH
    height = args.height or DEFAULT_HEIGHT
    game = Game(width=width, height=height, speed=args.speed)
    scores = Scores(Path(args.best_file) if args.best_file else None)
    scores.update(game.speed, game.width, game.height, game.score)  # 确保最高分有记录

    next_tick = time.monotonic() + game.step_ms / 1000.0
    was_alive = True

    while True:
        draw_game(stdscr, game, scores, palette)

        now = time.monotonic()
        if game.alive and not game.paused:
            wait_ms = max(10, min(500, int((next_tick - now) * 1000)))
        else:
            wait_ms = 80
        stdscr.timeout(wait_ms)
        ch = stdscr.getch()

        if ch == curses.ERR:
            if game.alive and not game.paused and time.monotonic() >= next_tick:
                game.step()
                if not game.alive and was_alive:
                    scores.update(game.speed, game.width, game.height, game.score)
                was_alive = game.alive
                next_tick = time.monotonic() + game.step_ms / 1000.0
            continue

        if ch in (ord("q"), ord("Q")):
            return 0
        if ch in (ord("r"), ord("R")):
            game.reset()
            was_alive = True
            next_tick = time.monotonic() + game.step_ms / 1000.0
            continue

        if game.paused:
            if ch in (ord("p"), ord("P"), ord(" ")):
                game.paused = False
                next_tick = time.monotonic() + game.step_ms / 1000.0
            continue

        if not game.alive:
            continue

        if ch in (ord("p"), ord("P"), ord(" ")):
            game.paused = True
            continue

        direction = None
        if ch == curses.KEY_UP or ch in (ord("w"), ord("W")):
            direction = UP
        elif ch == curses.KEY_DOWN or ch in (ord("s"), ord("S")):
            direction = DOWN
        elif ch == curses.KEY_LEFT or ch in (ord("a"), ord("A")):
            direction = LEFT
        elif ch == curses.KEY_RIGHT or ch in (ord("d"), ord("D")):
            direction = RIGHT
        elif ch == 27:  # Esc：暂停，避免误退出
            game.paused = True
            continue
        if direction:
            game.turn(direction)


def self_test() -> int:
    rng = random.Random(12345)
    game = Game(width=20, height=12, speed="normal", rng=rng)
    assert game.alive and len(game.snake) == 3
    head = game.snake[0]
    game.food = (head[0] + 1, head[1])
    assert game.step()
    assert game.score == 10 and len(game.snake) == 4
    assert game.snake[0] == (head[0] + 1, head[1])

    # 暂停时不能移动或转向
    pos = list(game.snake)
    game.toggle_pause()
    assert game.paused and not game.step()
    game.turn(DOWN)
    assert game.pending == []
    game.paused = False
    game.turn(DOWN)
    assert game.step() and game.snake[0] == (pos[0][0], pos[0][1] + 1)

    # 不能直接反向
    game2 = Game(width=20, height=12, speed="normal", rng=random.Random(2))
    game2.turn(LEFT)
    assert game2.pending == []

    # 撞墙
    wall = Game(width=8, height=8, speed="easy", rng=random.Random(3))
    wall.snake = [(7, 3), (6, 3), (5, 3)]
    wall.direction = RIGHT
    wall.food = (0, 0)
    assert not wall.step() and not wall.alive

    # 撞自己
    me = Game(width=10, height=10, speed="easy", rng=random.Random(4))
    me.snake = [(4, 4), (4, 3), (4, 2), (3, 2), (3, 3), (3, 4), (3, 5), (4, 5), (5, 5), (5, 4)]
    me.direction = DOWN
    me.food = (9, 9)
    assert not me.step() and not me.alive

    # 最高分读写
    with tempfile.TemporaryDirectory() as td:
        sc = Scores(Path(td) / "best.json")
        assert sc.get("normal", 20, 12) == 0
        assert sc.update("normal", 20, 12, 30) == 30
        assert Scores(Path(td) / "best.json").get("normal", 20, 12) == 30

    print(f"snake-cli {VERSION}: self-test passed")
    return 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        prog="snake-cli",
        description="Snake Online 终端版（离线单人贪吃蛇，只依赖 Python 标准库）",
    )
    parser.add_argument("--speed", choices=list(SPEEDS), default="normal",
                        help="速度：easy / normal / hard / nightmare（默认 normal）")
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH,
                        help=f"地图宽度（默认 {DEFAULT_WIDTH}）")
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT,
                        help=f"地图高度（默认 {DEFAULT_HEIGHT}）")
    parser.add_argument("--no-color", action="store_true", help="关闭颜色")
    parser.add_argument("--best-file", default=None, help="最高分文件路径（默认 ~/.snake-online-cli.json）")
    parser.add_argument("--self-test", action="store_true", help="运行内置自检后退出")
    parser.add_argument("--version", action="version", version=f"snake-cli {VERSION}")
    args = parser.parse_args(argv)

    if args.self_test:
        return self_test()

    if args.width < 12 or args.height < 8:
        parser.error("地图太小：宽度至少 12，高度至少 8")
    if args.width > 200 or args.height > 100:
        parser.error("地图太大：宽度最多 200，高度最多 100")

    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print("这个 CLI 需要交互式终端（stdin/stdout 都必须是终端）。", file=sys.stderr)
        print("请在 Terminal.app / iTerm2 里进入项目目录运行：", file=sys.stderr)
        print("  cd /Users/niemac13/snake-online && python3 snake-cli.py", file=sys.stderr)
        print("如果你是在编辑器的“运行/输出”面板里点的按钮，那里没有终端输入，请改用系统终端。", file=sys.stderr)
        return 2

    term = os.environ.get("TERM", "")
    if not term or term == "dumb":
        print(f"当前终端类型 TERM={term!r} 不支持交互控制，请换用 Terminal.app / iTerm2。", file=sys.stderr)
        return 2

    try:
        locale.setlocale(locale.LC_ALL, "")
    except locale.Error:
        pass
    os.environ.setdefault("ESCDELAY", "25")

    try:
        return curses.wrapper(run_curses, args)
    except KeyboardInterrupt:
        return 130
    except curses.error as exc:
        print(f"终端初始化失败：{exc}", file=sys.stderr)
        print("请在 Terminal.app / iTerm2 中直接运行：python3 snake-cli.py", file=sys.stderr)
        return 2
    except OSError as exc:
        print(f"终端读写失败：{exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
