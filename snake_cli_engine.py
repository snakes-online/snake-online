#!/usr/bin/env python3
"""终端版贪吃蛇的离线游戏引擎：单人 vs 派派、道具、闯关模式、最高分。"""
from __future__ import annotations

import json
import random
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

COLS, ROWS = 42, 30
START_LEN = 3
FOOD_TARGET = 7
FOOD_MAX = 60
START_LEN_BY_DIFF = {"easy": 3, "normal": 3, "hard": 5, "nightmare": 8}
DIFF_NAMES = {"easy": "简单", "normal": "普通", "hard": "困难", "nightmare": "噩梦"}
D = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}
OPP = {"up": "down", "down": "up", "left": "right", "right": "left"}
BEST_FILE = Path.home() / ".snake-online-cli.json"

CAMPAIGN_LEVELS = [
    {"name": "青苔回廊", "rows": [
        "#####################",
        "#S..#...............#",
        "#.#.#########.#####.#",
        "#.#...#.......#.....#",
        "#.###.#.#######.#####",
        "#.......#....*#.#...#",
        "#.#######.###*#.#.#.#",
        "#.......#...#.#.#.#*#",
        "#.###.#.###.#.#.#.#.#",
        "#...#.#...#.#...#.#P#",
        "###.#.###.#.#####.###",
        "#.#.#.....#.....#...#",
        "#.#.#.#########.###.#",
        "#...#...............#",
        "#####################"]},
    {"name": "折光岔路", "rows": [
        "#####################",
        "#S....#.............#",
        "#.###.#.###.###.###.#",
        "#...........#*#.....#",
        "#.###########.#####.#",
        "#.........#.........#",
        "#.#######.#.#########",
        "#.#.......#...#P#...#",
        "#.#.#####.###.#.#.#.#",
        "#*#.#...#..*#.#...#.#",
        "###.#.#.#####.#####.#",
        "#...#.#.......#...#.#",
        "#.###.#########.#.#.#",
        "#...............#...#",
        "#####################"]},
    {"name": "回音长廊", "rows": [
        "#####################",
        "#S..#...#...#*....#*#",
        "#.#.#.#.#.#.###.#.#.#",
        "#.#.#.#...#.#...#...#",
        "#.#.#.#####.#.#####.#",
        "#.#.#...#...#.....#.#",
        "#.#.###.#.#######.#.#",
        "#.#.....#.#.....#.#.#",
        "#.#######.#.###.#.#.#",
        "#.......#.#.#*....#.#",
        "#.#####.#.#.#######.#",
        "#.....#...#...#.....#",
        "#.###.#######.#.#####",
        "#.............#....P#",
        "#####################"]},
    {"name": "藤蔓深处", "rows": [
        "#####################",
        "#S#.......#.........#",
        "#.###.###.#.#.#######",
        "#...#..*#...#.......#",
        "###.#.#############.#",
        "#.#.#.#...#.......#.#",
        "#.#.###.#.#.#####.#.#",
        "#.#.....#...#.....#.#",
        "#.###########.#####.#",
        "#...........#...#...#",
        "#.###.#####.###.#.#.#",
        "#...#.....#..*#...#.#",
        "###.#####.#########.#",
        "#*.....P#...........#",
        "#####################"]},
    {"name": "镜面迷阵", "rows": [
        "#####################",
        "#S#.....#...........#",
        "#.###.#.#.#######.#.#",
        "#.....#.#...#.....#.#",
        "#######.#.#.#.#####.#",
        "#.....#...#.#...#...#",
        "#.###.#####.###.#.###",
        "#.#*.....P#.....#...#",
        "#.#################.#",
        "#.#.......#.........#",
        "#.#.#####.#.#.#####.#",
        "#.#...#*#...#.#...#.#",
        "#.###.#.#####.#.#.#.#",
        "#..........*#...#...#",
        "#####################"]},
    {"name": "终焉之门", "rows": [
        "#####################",
        "#S#.........#.....#*#",
        "#.#.#####.#.#.###.#.#",
        "#.#.......#.#.#*....#",
        "#.#.###.###.#.#####.#",
        "#.#.#...#.#.#...#*#.#",
        "#.###.###.#.###.#.#.#",
        "#...#...#.......#...#",
        "###.###.###########.#",
        "#.#...#...........#.#",
        "#.###.#####.#####.#.#",
        "#.#...#...#.....#.#.#",
        "#.#.###.#.#######.#.#",
        "#.......#.........#P#",
        "#####################"]},
]


class ScoreStore:
    """本地最高分：保存到 ~/.snake-online-cli.json。"""

    def __init__(self, path: Optional[Path] = None) -> None:
        self.path = path or BEST_FILE
        self.data: Dict[str, int] = {}
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                for k, v in raw.items():
                    try:
                        self.data[str(k)] = int(v)
                    except (ValueError, TypeError):
                        pass
        except (OSError, ValueError):
            pass

    def get(self, key: str) -> int:
        return max(0, int(self.data.get(key, 0)))

    def update(self, key: str, score: int) -> int:
        old = self.get(key)
        if score > old:
            self.data[key] = int(score)
            try:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                self.path.write_text(json.dumps(self.data, ensure_ascii=False, indent=2), encoding="utf-8")
            except OSError:
                pass
            return score
        return old


class SoloClassic:
    """离线单人 vs 派派（规则与网页版 solo-local.js 对齐）。"""

    def __init__(self, diff: str = "normal", name: str = "我", rng: Optional[random.Random] = None):
        self.cols, self.rows = COLS, ROWS
        self.tick_ms = 150
        self.tick = 0
        self.diff = diff if diff in DIFF_NAMES else "normal"
        self.rng = rng or random.Random()
        self.foods: List[List[int]] = []
        self.paused = False
        self.me = {
            "id": 1, "name": name or "我", "color": "mine", "score": 0,
            "body": [], "queue": [], "dir": "right", "alive": False,
            "deathReason": "", "isBot": False, "startLen": START_LEN,
            "burst": 0, "ghost": 0,
        }
        self.bot = {
            "id": 2, "name": "派派", "color": "bot", "score": 0,
            "body": [], "queue": [], "dir": "right", "alive": False,
            "deathReason": "", "isBot": True, "botDiff": self.diff,
            "startLen": START_LEN_BY_DIFF.get(self.diff, START_LEN),
            "botRespawnAt": 0.0, "burst": 0, "ghost": 0,
        }
        self.players = [self.me, self.bot]
        self.inv = {"revive": 1, "speed": 2, "through": 2}
        self.used = set()
        self.new_best = False
        self.reset_player(self.me)
        self.reset_player(self.bot)
        while len(self.foods) < FOOD_TARGET:
            self.spawn_food()

    def occupied(self, x: int, y: int, skip=None) -> bool:
        for p in self.players:
            if not p["alive"] or p is skip:
                continue
            if any(s[0] == x and s[1] == y for s in p["body"]):
                return True
        return False

    def find_spawn(self, min_len: int) -> Tuple[int, int]:
        need = max(START_LEN, min_len or 0) + 2
        for _ in range(300):
            x = 6 + self.rng.randrange(self.cols - 12)
            y = 2 + self.rng.randrange(self.rows - 4)
            if all(x - k >= 0 and not self.occupied(x - k, y) for k in range(need)):
                return x, y
        return 8, 2 + self.rng.randrange(self.rows - 4)

    def reset_player(self, p: dict) -> None:
        x, y = self.find_spawn(p.get("startLen") or START_LEN)
        length = p.get("startLen") or START_LEN
        p["body"] = [[x - i, y] for i in range(length)]
        p["dir"] = "right"
        p["queue"] = []
        p["alive"] = True
        p["score"] = 0
        p["deathReason"] = ""
        p["burst"] = 0
        p["ghost"] = 0
        if p.get("isBot"):
            p["botRespawnAt"] = 0.0

    def spawn_food(self) -> None:
        for _ in range(300):
            x = self.rng.randrange(self.cols)
            y = self.rng.randrange(self.rows)
            if not self.occupied(x, y) and [x, y] not in self.foods:
                self.foods.append([x, y])
                return

    def drop_food_from_body(self, p: dict) -> None:
        for i in range(0, len(p["body"]), 2):
            if len(self.foods) >= FOOD_MAX:
                break
            cell = p["body"][i]
            if cell not in self.foods:
                self.foods.append([cell[0], cell[1]])

    # ---- 派派 AI ----
    def _free(self, x: int, y: int, blocked) -> bool:
        return 0 <= x < self.cols and 0 <= y < self.rows and (x, y) not in blocked

    def _area(self, start, blocked, cap: int) -> int:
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

    def _dist_to_food(self, start, foods, blocked) -> int:
        seen = {start}
        q = [(start, 0)]
        targets = {(f[0], f[1]) for f in foods}
        for cell, dist in q:
            if cell in targets and cell != start:
                return dist
            if dist > 24:
                break
            for dx, dy in D.values():
                n = (cell[0] + dx, cell[1] + dy)
                if n in seen or not self._free(n[0], n[1], blocked):
                    continue
                seen.add(n)
                q.append((n, dist + 1))
        return 99

    def ai_dir(self, p: dict) -> Optional[str]:
        cfg = {"easy": (0.30, 0.55), "normal": (0.14, 0.8),
               "hard": (0.04, 0.95), "nightmare": (0.0, 1.0)}[p.get("botDiff") or self.diff]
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
            if name == OPP[p["dir"]]:
                continue
            dx, dy = D[name]
            n = (head[0] + dx, head[1] + dy)
            if not self._free(n[0], n[1], blocked):
                continue
            area = self._area(n, blocked, length + 80)
            if area < length + 1:
                continue
            dist = self._dist_to_food(n, self.foods, blocked)
            score = -dist * greed - max(0, (length + 6) - area) * 1.5
            if name == p["dir"]:
                score += 0.6
            options.append((name, score))
            if score > best_score:
                best, best_score = name, score
        if not options:
            return None
        if self.rng.random() < slack:
            return self.rng.choice(options)[0]
        return best

    def die(self, p: dict, reason: str) -> None:
        p["alive"] = False
        p["deathReason"] = reason
        p["burst"] = 0
        p["ghost"] = 0
        self.drop_food_from_body(p)

    def step(self) -> bool:
        if self.paused:
            return False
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
                    self.reset_player(p)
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
            if p.get("ghost"):
                p["ghost"] = 0
                continue
            owner = body_cells.get(new_heads[p["id"]])
            if owner is not None:
                dead[p["id"]] = "deadSelf" if owner == p["id"] else "deadOther"
        for p in self.players:
            if not p["alive"]:
                continue
            if p["id"] in dead:
                self.die(p, dead[p["id"]])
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
        # 加速卡：这一拍多爬一格
        for p in self.players:
            if not p["alive"] or not p.get("burst"):
                continue
            p["burst"] = 0
            dx, dy = D[p["dir"]]
            hx, hy = p["body"][0][0] + dx, p["body"][0][1] + dy
            if not (0 <= hx < self.cols and 0 <= hy < self.rows):
                self.die(p, "deadWall")
                continue
            hit = None
            for q in self.players:
                if q is p or not q["alive"]:
                    continue
                if any(s[0] == hx and s[1] == hy for s in q["body"]):
                    hit = "deadOther"
                    break
            if not hit and any(s[0] == hx and s[1] == hy for s in p["body"][:-1]):
                hit = "deadSelf"
            if hit:
                self.die(p, hit)
                continue
            fi = next((i for i, f in enumerate(self.foods) if f[0] == hx and f[1] == hy), -1)
            p["body"].insert(0, [hx, hy])
            if fi >= 0:
                p["score"] += 1
                self.foods.pop(fi)
                while len(self.foods) < FOOD_TARGET:
                    self.spawn_food()
            else:
                p["body"].pop()
        return True

    def dir(self, d: str) -> None:
        p = self.me
        if self.paused or not p["alive"] or d not in D:
            return
        last = p["queue"][-1] if p["queue"] else p["dir"]
        if d == last or d == OPP[last]:
            return
        p["queue"].append(d)
        if len(p["queue"]) > 2:
            p["queue"].pop(0)

    def respawn(self) -> bool:
        if self.paused or self.me["alive"]:
            return False
        self.reset_player(self.me)
        self.used.clear()
        return True

    def use_item(self, sku: str) -> Tuple[bool, str]:
        if self.paused:
            return False, "已暂停"
        if sku not in self.inv:
            return False, "没有这个道具"
        p = self.me
        if (self.inv.get(sku) or 0) < 1:
            return False, "这个道具用完了"
        if sku in self.used:
            return False, "这一条命已经用过这个道具"
        if sku == "revive":
            if p["alive"]:
                return False, "还活着，不用复活"
            self.inv[sku] -= 1
            self.used.add(sku)
            x, y = self.find_spawn(START_LEN)
            p["body"] = [[x - i, y] for i in range(START_LEN)]
            p["dir"] = "right"
            p["queue"] = []
            p["alive"] = True
            p["deathReason"] = ""
            p["burst"] = 0
            p["ghost"] = 0
            return True, "复活卡：原地复活，分数保留"
        if not p["alive"]:
            return False, "先复活再用"
        if sku == "speed":
            self.inv[sku] -= 1
            self.used.add(sku)
            p["burst"] = 1
            return True, "加速卡：下一拍多爬一格"
        if sku == "through":
            self.inv[sku] -= 1
            self.used.add(sku)
            p["ghost"] = 1
            return True, "穿墙卡：下一拍可穿过身体"
        return False, "没有这个道具"

    def set_speed_ms(self, ms: int) -> int:
        self.tick_ms = max(50, min(500, int(ms)))
        return self.tick_ms

    def snapshot(self) -> dict:
        return {
            "t": "state", "tick": self.tick, "tickMs": self.tick_ms,
            "players": [{
                "id": p["id"], "name": p["name"], "color": p["color"],
                "score": p["score"], "alive": p["alive"], "dir": p["dir"],
                "deathReason": p["deathReason"], "body": p["body"],
            } for p in self.players],
            "foods": self.foods,
        }


class Campaign:
    """离线闯关：6 张 21×15 手绘迷宫，吃苹果、找传送门、下一关。"""

    def __init__(self, name: str = "我", level: int = 0, score: int = 0, rng: Optional[random.Random] = None):
        self.name = name or "我"
        self.level = max(0, min(len(CAMPAIGN_LEVELS) - 1, level))
        self.score = score
        self.won = False
        self.paused = False
        self.moves = 0
        self.total_moves = 0
        self.bump = 0.0
        self.warp_at = 0.0
        self._load_level(self.level)

    def _load_level(self, idx: int) -> None:
        self.level = idx
        data = CAMPAIGN_LEVELS[idx]
        self.name_level = data["name"]
        rows = data["rows"]
        self.w, self.h = len(rows[0]), len(rows)
        self.walls = set()
        self.apples = []
        self.start = (1, 1)
        self.portal = (self.w - 2, self.h - 2)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == "#":
                    self.walls.add((x, y))
                elif ch == "S":
                    self.start = (x, y)
                elif ch == "*":
                    self.apples.append([x, y])
                elif ch == "P":
                    self.portal = (x, y)
        self.apples_total = len(self.apples)
        self.body = [[self.start[0], self.start[1]]]
        self.dir = "right"
        self.moves = 0
        self.bump = 0.0
        self.warp_at = 0.0
        self.bumped_dir = None

    def toggle_pause(self) -> None:
        if not self.won:
            self.paused = not self.paused

    def move(self, d: str) -> str:
        """走一格。返回 'move' / 'apple' / 'bump' / 'portal' / 'win' / 'idle'。"""
        if self.won or self.paused or d not in D or time.time() < self.warp_at:
            return "idle"
        dx, dy = D[d]
        hx, hy = self.body[0]
        nx, ny = hx + dx, hy + dy
        if (nx, ny) in self.walls or not (0 <= nx < self.w and 0 <= ny < self.h):
            self.bump = time.time()
            self.bumped_dir = d
            return "bump"
        idx_apple = next((i for i, a in enumerate(self.apples) if a[0] == nx and a[1] == ny), -1)
        eating = idx_apple >= 0
        old_body = self.body
        self.dir = d
        self.moves += 1
        self.total_moves += 1
        if eating:
            self.body = [[nx, ny]] + old_body
            self.apples.pop(idx_apple)
            self.score += 10
        else:
            # 允许穿过自己的身体（单格窄路不会卡死）
            old_idx = next((i for i, s in enumerate(old_body) if s[0] == nx and s[1] == ny), -1)
            if old_idx >= 0:
                self.body = [[nx, ny]] + old_body[:old_idx]
            else:
                self.body = [[nx, ny]] + old_body[:-1]
        if (nx, ny) == tuple(self.portal):
            if self.level >= len(CAMPAIGN_LEVELS) - 1:
                self.won = True
                return "win"
            self.warp_at = time.time() + 0.35
            self._pending_next = self.level + 1
            return "portal"
        return "apple" if eating else "move"

    def tick(self) -> Optional[str]:
        """用于处理传送门延迟切关；返回 'next' 表示切到了下一关。"""
        if self.won or not self.warp_at:
            return None
        if time.time() >= self.warp_at:
            self.warp_at = 0.0
            self._load_level(self._pending_next)
            return "next"
        return None

    def restart_level(self) -> None:
        self._load_level(self.level)

    def restart_run(self) -> None:
        self.score = 0
        self.moves = 0
        self.total_moves = 0
        self.won = False
        self._load_level(0)

    def snapshot(self) -> dict:
        return {
            "t": "state", "mode": "campaign",
            "players": [{
                "id": 1, "name": self.name, "color": "mine",
                "score": self.score, "alive": True, "dir": self.dir,
                "deathReason": "", "body": self.body,
            }],
            "foods": self.apples,
            "level": self.level + 1, "levels": len(CAMPAIGN_LEVELS),
            "level_name": self.name_level, "won": self.won,
            "paused": self.paused, "moves": self.moves,
            "portal": list(self.portal), "w": self.w, "h": self.h,
            "walls": list(self.walls), "warp": bool(self.warp_at),
        }
