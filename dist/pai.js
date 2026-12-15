/* 派派 AI（浏览器版）——从 bot/qagent.js 抄过来的决策部分
 * 只保留「上场」用得到的：状态编码、空地数、三方向打分、四个难度。
 * 账本在 pai-table.js（window.PAI_TABLE），由 tools/pack-qtable.js 生成。
 * 单人模式离线跑，所以这里不训练、不联网、不读文件。
 */
(function () {
  const IDX = { up: 0, right: 1, down: 2, left: 3 };
  const VEC = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const NAMES = ['up', 'right', 'down', 'left'];

  const turn = (dirIdx, act) => (act === 0 ? dirIdx : act === 1 ? (dirIdx - 1 + 4) % 4 : (dirIdx + 1) % 4);

  // —— 空地数量：从某格出发能连成一片的空格，数到 cap 提前收工 ——
  function areaFrom(start, blocked, cap, COLS, ROWS) {
    if (blocked.has(start)) return 0;
    const seen = new Set([start]);
    const q = [start];
    for (let qi = 0; qi < q.length; qi++) {
      const k = q[qi], x = k % COLS, y = (k / COLS) | 0;
      for (let i = 0; i < 4; i++) {
        const nx = x + VEC[i].x, ny = y + VEC[i].y;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const nk = ny * COLS + nx;
        if (seen.has(nk) || blocked.has(nk)) continue;
        seen.add(nk);
        q.push(nk);
        if (seen.size >= cap) return seen.size;
      }
    }
    return seen.size;
  }

  // —— 状态编码 v2（必须和 bot/qagent.js 完全一致，否则查不到账本）——
  // danger(3) | dir(2) | 苹果象限(4) | 苹果距离档(3) | 头四周(4) | 转身空间(3) | 身长档(2)
  function distBin(d) {
    if (d <= 2) return 0;
    if (d <= 4) return 1;
    if (d <= 7) return 2;
    if (d <= 11) return 3;
    if (d <= 16) return 4;
    if (d <= 24) return 5;
    if (d <= 40) return 6;
    return 7;
  }
  function lenBin(n) {
    if (n <= 4) return 0;
    if (n <= 8) return 1;
    if (n <= 16) return 2;
    return 3;
  }
  function encode(head, dirIdx, foods, blocked, bodyLen, COLS, ROWS) {
    let danger = 0;
    let space = 0;
    for (let act = 0; act < 3; act++) {
      const d = turn(dirIdx, act);
      const nx = head.x + VEC[d].x, ny = head.y + VEC[d].y;
      let isDanger = 1;
      if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !blocked.has(ny * COLS + nx)) {
        isDanger = 0;
        if (areaFrom(ny * COLS + nx, blocked, bodyLen + 2, COLS, ROWS) >= bodyLen + 1) space |= 1 << act;
      }
      danger |= isDanger << act;
    }
    let around = 0;
    for (let i = 0; i < 4; i++) {
      const nx = head.x + VEC[i].x, ny = head.y + VEC[i].y;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || blocked.has(ny * COLS + nx)) around |= 1 << i;
    }
    let fx = head.x, fy = head.y, best = Infinity;
    for (const f of foods) {
      const dd = Math.abs(f.x - head.x) + Math.abs(f.y - head.y);
      if (dd < best) { best = dd; fx = f.x; fy = f.y; }
    }
    let food = 0;
    if (best < Infinity) {
      food = (fy < head.y ? 1 : 0) | (fx > head.x ? 2 : 0) | (fy > head.y ? 4 : 0) | (fx < head.x ? 8 : 0);
    }
    const fdist = best < Infinity ? distBin(best) : 7;
    return ((danger & 7) << 18) | ((dirIdx & 3) << 16) | ((food & 15) << 12) |
           ((fdist & 7) << 9) | ((around & 15) << 5) | ((space & 7) << 2) | (lenBin(bodyLen) & 3);
  }

  const DIFFS = {
    easy: { slack: 0.32, chase: 6, hesitate: 0.25, hunt: null },
    normal: { slack: 0.14, chase: 12, hesitate: 0.10, hunt: null },
    hard: { slack: 0.04, chase: 99, hesitate: 0.03, hunt: { range: 6, wExit: 20, wCross: 45, wChase: 7 } },
    nightmare: { slack: 0, chase: 99, hesitate: 0, hunt: { range: 8, wExit: 26, wCross: 60, wChase: 7 } }
  };
  function profileOf(diff) {
    const d = DIFFS[String(diff || '')] || DIFFS.normal;
    return Object.assign({}, d);
  }

  let table = null;
  function getTable() {
    if (table) return table;
    table = Object.create(null);
    const raw = window.PAI_TABLE;
    if (raw && raw.keys) for (let i = 0; i < raw.keys.length; i++) table[raw.keys[i]] = raw.vals[i];
    return table;
  }

  // —— 上场：算好三个方向，再照账本挑最值的（和服务器上的派派同一套脑子）——
  function decide(room, p, COLS, ROWS, tbl, profile) {
    if (!p || !p.body || !p.body.length) return null;
    const pf = Object.assign({ slack: 0.08, chase: 99, hesitate: 0, hunt: null }, profile || {});
    const head = p.body[0];
    const dirIdx = IDX[p.dir] != null ? IDX[p.dir] : 1;

    const blocked = new Set();
    for (const q of room.players.values()) {
      if (!q.alive || !q.body || !q.body.length) continue;
      for (const s of q.body) blocked.add(s.y * COLS + s.x);
    }

    let foods = room.foods && room.foods.length ? room.foods : [];
    if (pf.chase < 90 && foods.length) {
      const near = foods.filter((f) => Math.abs(f.x - head.x) + Math.abs(f.y - head.y) <= pf.chase);
      if (near.length) foods = near;
    }

    const len = p.body.length;
    const key = encode(head, dirIdx, foods, blocked, len, COLS, ROWS);
    const qv = tbl[key] || null;

    let hunt = null;
    if (pf.hunt) {
      let target = null, best = Infinity;
      for (const q of room.players.values()) {
        if (q === p || !q.alive || !q.body || !q.body.length) continue;
        const d = Math.abs(q.body[0].x - head.x) + Math.abs(q.body[0].y - head.y);
        const bias = q.isBot ? 2 : 0;
        if (d + bias < best) { best = d + bias; target = q; }
      }
      if (target && best <= pf.hunt.range) {
        const v = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[target.dir] || { x: 1, y: 0 };
        const eHead = target.body[0];
        hunt = {
          next1: { x: eHead.x + v.x, y: eHead.y + v.y },
          next2: { x: eHead.x + v.x * 2, y: eHead.y + v.y * 2 },
          wExit: pf.hunt.wExit, wCross: pf.hunt.wCross, wChase: pf.hunt.wChase || 0
        };
      }
    }

    const exitsOf = (cell, blk) => {
      let n = 0;
      for (let i = 0; i < 4; i++) {
        const nx = cell.x + VEC[i].x, ny = cell.y + VEC[i].y;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (blk.has(ny * COLS + nx)) continue;
        n++;
      }
      return n;
    };

    const candidates = [];
    for (let act = 0; act < 3; act++) {
      const d = turn(dirIdx, act);
      if (NAMES[d] === OPPOSITE[p.dir]) continue;
      const nx = head.x + VEC[d].x, ny = head.y + VEC[d].y;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const nk = ny * COLS + nx;
      if (blocked.has(nk)) continue;
      const area = areaFrom(nk, blocked, len + 60, COLS, ROWS);
      let score = qv ? qv[act] * 10 : 0;
      if (area < len + 1) score -= 500;
      else if (area < len + 6) score -= 30;
      if (act === 0) score += 0.5;

      if (hunt) {
        if (nx === hunt.next2.x && ny === hunt.next2.y) score += hunt.wCross;
        if (nx === hunt.next1.x && ny === hunt.next1.y) score -= 220;
        score -= hunt.wChase * (Math.abs(nx - hunt.next1.x) + Math.abs(ny - hunt.next1.y));
        const blk2 = new Set(blocked);
        blk2.delete(head.y * COLS + head.x);
        blk2.delete(p.body[len - 1].y * COLS + p.body[len - 1].x);
        blk2.add(nk);
        const exits = exitsOf(hunt.next1, blk2);
        score += (4 - exits) * hunt.wExit;
        if (exits <= 1) score += 45;
      }
      candidates.push({ dir: NAMES[d], score, area });
    }
    if (!candidates.length) return null;

    if (pf.hesitate > 0 && Math.random() < pf.hesitate) {
      const straight = candidates.find((c) => c.dir === p.dir);
      if (straight) return straight.dir;
    }
    if (pf.slack > 0 && candidates.length > 1 && Math.random() < pf.slack) {
      const safe = candidates.filter((c) => c.area >= len + 1);
      const pool = safe.length > 1 ? safe : candidates;
      return pool[(Math.random() * pool.length) | 0].dir;
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].dir;
  }

  window.PaiAI = { decide, encode, areaFrom, DIFFS, profileOf, getTable, COLS: 42, ROWS: 30 };
})();
