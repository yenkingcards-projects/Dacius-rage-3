// Sugar Sand engine: drop blocks of coloured sugar into a jar. They break into grains that pour
// and pile up like sand. When one colour reaches from the left wall to the right wall in one
// connected patch, that whole patch sparkles away. Clear enough patches before the pile reaches
// the line at the top. Rage Sugar (from Rage) is a rainbow that joins any colour.
// Grains move the same way every time (no random numbers), so a test can replay a jar exactly.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const GW = 36, GH = 54, CELL = 10, BLOCK = 4, TOP = 12;
export const COLORS = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0'];
export const WILD = 9;
// block shapes (in 4 x 4 grain blocks)
export const SHAPES = [
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]], [[1, 0], [1, 1], [1, 2], [0, 2]], [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]],
];
const CFG = {
  decaf: { colors: 3, goal: 4 },
  drip: { colors: 4, goal: 5 },
  double: { colors: 4, goal: 7 },
  rage: { colors: 5, goal: 7 },
};
// Level 30: more colours to sort and more rows to clear.
const HARD = { decaf: { colors: 4, goal: 7 }, drip: { colors: 5, goal: 8 }, double: { colors: 4, goal: 10 }, rage: { colors: 5, goal: 12 } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);
export const size = s => [Math.max(...s.map(b => b[0])) + 1, Math.max(...s.map(b => b[1])) + 1];

export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  return { d, lv, seed: hash(`sand:${d}:${lv}`), colors: C.colors, goal: C.goal, par: C.goal * 5 + 2 };
}
// The n-th piece of a level: a shape and a colour.
export function piece(L, n) {
  const r = rng(hash(`${L.seed}:p${n}`));
  return { s: (r() * SHAPES.length) | 0, c: (r() * L.colors) | 0 };
}
export const newJar = () => new Array(GW * GH).fill(-1);

// Pour a piece in at grain column gx (its left edge). Returns false if the top is too full.
export function pour(g, p, gx) {
  const sh = SHAPES[p.s], [bw] = size(sh);
  gx = Math.max(0, Math.min(GW - bw * BLOCK, gx));
  const cells = [];
  for (const [bx, by] of sh) for (let dy = 0; dy < BLOCK; dy++) for (let dx = 0; dx < BLOCK; dx++) cells.push((by * BLOCK + dy) * GW + gx + bx * BLOCK + dx);
  if (cells.some(i => g[i] >= 0)) return false;
  for (const i of cells) g[i] = p.c;
  return true;
}
// One step of falling sand. Returns how many grains moved.
export function step(g, t) {
  let moved = 0;
  for (let y = GH - 2; y >= 0; y--) {
    const rev = (y + t) & 1;
    for (let k = 0; k < GW; k++) {
      const x = rev ? GW - 1 - k : k, i = y * GW + x, v = g[i];
      if (v < 0) continue;
      const b = i + GW;
      if (g[b] < 0) { g[b] = v; g[i] = -1; moved++; continue; }
      const first = (x + y + t) & 1 ? 1 : -1;
      for (const dx of [first, -first]) {
        const nx = x + dx; if (nx < 0 || nx >= GW) continue;
        if (g[b + dx] < 0 && g[i + dx] < 0) { g[b + dx] = v; g[i] = -1; moved++; break; }
      }
    }
  }
  return moved;
}
export function settle(g, t0 = 0) { let t = t0; while (step(g, t++) && t - t0 < 400); return t; }

// A colour patch that touches both walls. Rainbow grains count as every colour.
// Returns the cells of every such patch (empty if none).
export function spans(g) {
  const hit = new Set();
  for (let c = 0; c < COLORS.length; c++) {
    const seen = new Uint8Array(GW * GH);
    for (let y = 0; y < GH; y++) {
      const s = y * GW;
      if (seen[s] || (g[s] !== c && g[s] !== WILD)) continue;
      const out = [s], q = [s]; seen[s] = 1; let right = false;
      while (q.length) {
        const i = q.pop(), x = i % GW;
        if (x === GW - 1) right = true;
        for (const j of [x > 0 ? i - 1 : -1, x < GW - 1 ? i + 1 : -1, i - GW, i + GW]) {
          if (j < 0 || j >= GW * GH || seen[j]) continue;
          if (g[j] === c || g[j] === WILD) { seen[j] = 1; q.push(j); out.push(j); }
        }
      }
      // a patch of only rainbow grains doesn't count
      if (right && out.some(i => g[i] === c)) for (const i of out) hit.add(i);
    }
  }
  return [...hit];
}
export function clear(g, cells) { for (const i of cells) g[i] = -1; }
// The pile's top row (GH if empty), and whether it went over the line.
export function topRow(g) { for (let i = 0; i < g.length; i++) if (g[i] >= 0) return (i / GW) | 0; return GH; }
export const over = g => topRow(g) < TOP;
export const count = g => g.reduce((a, v) => a + (v >= 0 ? 1 : 0), 0);

// Rage: the top of the pile is scooped out (rows rows deep, from the highest grain down).
export function scoop(g, rows) {
  const top = topRow(g), cells = [];
  for (let y = top; y < Math.min(GH, top + rows); y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; if (g[i] >= 0) { cells.push(i); g[i] = -1; } }
  return cells;
}

// The autopilot (for tests): try each piece in the tray at a few spots, keep the drop that
// clears the most, or else keeps the pile lowest.
export function bestDrop(g, tray, t) {
  let best = -Infinity, pick = null;
  tray.forEach((p, ti) => {
    const [bw] = size(SHAPES[p.s]);
    for (let gx = 0; gx <= GW - bw * BLOCK; gx += 2) {
      const h = g.slice();
      if (!pour(h, p, gx)) continue;
      settle(h, t);
      const sp = spans(h).length;
      // reward grains next to their own colour, so patches grow toward the walls
      let near = 0;
      for (let i = 0; i < h.length; i++) if (h[i] === p.c && h[i] !== g[i]) { const x = i % GW; if (x > 0 && h[i - 1] === p.c && g[i - 1] === p.c) near++; if (x < GW - 1 && h[i + 1] === p.c && g[i + 1] === p.c) near++; if (h[i + GW] === p.c && g[i + GW] === p.c) near++; }
      const sc = sp * 50 + near - (GH - topRow(h)) * 3;
      if (sc > best) { best = sc; pick = [ti, gx]; }
    }
  });
  return pick;
}
