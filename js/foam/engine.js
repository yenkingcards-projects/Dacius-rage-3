// Foam Pop engine: coloured foam bubbles hang from the top of the cup. Aim the frother and shoot a
// bubble; it bounces off the sides and sticks where it lands. Three or more of a colour that touch
// pop, and anything left hanging by nothing falls off. On harder cups the foam creeps down every
// few shots. Clear the foam before it reaches the line.
// Everything is in a 360 x 540 box. Rows of bubbles sit in a honeycomb: every other row is set
// in by half a bubble (which rows depends on how often the foam has crept down).
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const FW = 360, FH = 540, R = 16, COLS = 11, TOP = 6, RH = R * Math.sqrt(3), SX = FW / 2, SY = FH - 44;
export const LINE = FH - 100;           // foam past this line spills the cup
export const MAXR = Math.floor((LINE - TOP - R) / RH) + 1;
export const COLORS = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0', '#b48aff'];
const CFG = {
  decaf: { rows: 5, colors: 4, drop: 0 },
  drip: { rows: 6, colors: 5, drop: 10 },
  double: { rows: 7, colors: 5, drop: 8 },
  rage: { rows: 8, colors: 6, drop: 7 },
};
const HARD = { decaf: { rows: 7, colors: 5 }, drip: { rows: 8, drop: 8 }, double: { rows: 9, colors: 6, drop: 6 }, rage: { rows: 9, drop: 5 } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);

export const inset = (g, r) => (r + g.shift) % 2 === 1;
export const rowLen = (g, r) => inset(g, r) ? COLS - 1 : COLS;
export const xy = (g, r, c) => ({ x: 4 + R + c * 2 * R + (inset(g, r) ? R : 0), y: TOP + R + r * RH });
export function nbrs(g, r, c) {
  const o = inset(g, r) ? 0 : -1, out = [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]];
  return out.filter(([y, x]) => y >= 0 && y < g.grid.length && x >= 0 && x < rowLen(g, y));
}
export const count = g => g.grid.reduce((a, row) => a + row.filter(v => v >= 0).length, 0);
export const colorsLeft = g => [...new Set(g.grid.flat().filter(v => v >= 0))];

export function makeLevel(d, lv) {
  const C = cfg(d, lv), r = rng(hash(`foam:${d}:${lv}`)), colors = Math.min(COLORS.length, C.colors);
  const rows = Math.min(MAXR - 4, C.rows);
  const g = { shift: 0, grid: [] };
  for (let y = 0; y < MAXR; y++) {
    const row = new Array(rowLen(g, y)).fill(-1);
    if (y < rows) for (let x = 0; x < row.length; x++) {
      // clumps: often copy the bubble to the left or above, so there are groups to aim at
      const up = y > 0 ? g.grid[y - 1][Math.min(x, g.grid[y - 1].length - 1)] : -1;
      row[x] = x > 0 && r() < 0.4 ? row[x - 1] : up >= 0 && r() < 0.3 ? up : (r() * colors) | 0;
    }
    g.grid.push(row);
  }
  const n = count(g);
  return { rows: g.grid, colors, drop: C.drop, par: Math.ceil(n / 2.6) + 4, n, seed: hash(`foamq:${d}:${lv}`) };
}
export function newGame(L) { return { shift: 0, grid: L.rows.map(row => row.slice()), shots: 0, misses: 0, drops: 0, run: 0 }; }
// The k-th bubble in the frother: a colour still on the board, the same every time for this level.
export function nextColor(L, g, k) {
  const left = colorsLeft(g), pool = left.length ? left : [...Array(L.colors).keys()];
  return pool[(rng(L.seed + k * 7919)() * pool.length) | 0];
}
// Follow a shot from the frother at angle a (radians, 0 = right, up is negative) until it touches
// foam or the top. Returns the path (for the animation) and the empty spot it sticks in.
export function trace(g, a, max = 3000) {
  let x = SX, y = SY, dx = Math.cos(a), dy = Math.sin(a);
  const path = [[x, y]], st = 3;
  for (let t = 0; t < max; t += st) {
    x += dx * st; y += dy * st;
    if (x < 4 + R) { x = 4 + R; dx = -dx; path.push([x, y]); }
    if (x > FW - 4 - R) { x = FW - 4 - R; dx = -dx; path.push([x, y]); }
    if (y <= TOP + R) { path.push([x, y]); return { path, cell: snap(g, x, y) }; }
    for (let r = 0; r < g.grid.length; r++) {
      const cy = TOP + R + r * RH; if (Math.abs(cy - y) > 2 * R) continue;
      for (let c = 0; c < g.grid[r].length; c++) {
        if (g.grid[r][c] < 0) continue;
        const p = xy(g, r, c);
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < (2 * R - 5) ** 2) { path.push([x, y]); return { path, cell: snap(g, x, y) }; }
      }
    }
    if (y > FH) break;
  }
  path.push([x, y]);
  return { path, cell: snap(g, x, y) };
}
// The empty spot nearest (x, y) that touches foam or the top.
export function snap(g, x, y) {
  let best = null, bd = Infinity;
  for (let r = 0; r < g.grid.length; r++) for (let c = 0; c < g.grid[r].length; c++) {
    if (g.grid[r][c] >= 0) continue;
    if (r > 0 && !nbrs(g, r, c).some(([y2, x2]) => g.grid[y2][x2] >= 0)) continue;
    const p = xy(g, r, c), d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = [r, c]; }
  }
  return best;
}
// Remove bubbles not hanging from the top row. Returns their spots and colours.
function drop(g) {
  const hold = new Set(), q = [];
  g.grid[0].forEach((v, c) => { if (v >= 0) { hold.add(`0,${c}`); q.push([0, c]); } });
  while (q.length) { const [r, c] = q.pop(); for (const [y, x] of nbrs(g, r, c)) { const k = `${y},${x}`; if (!hold.has(k) && g.grid[y][x] >= 0) { hold.add(k); q.push([y, x]); } } }
  const out = [];
  g.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0 && !hold.has(`${r},${c}`)) { out.push([r, c, v]); row[c] = -1; } }));
  return out;
}
// Stick a bubble of colour col at (r, c). fire: a Rage bubble that bursts everything within that
// many pixels. Returns { popped, dropped } as [r, c, colour] lists.
export function place(g, r, c, col, fire = 0) {
  g.shots++;
  let popped = [];
  if (fire) {
    const p = xy(g, r, c);
    g.grid.forEach((row, y) => row.forEach((v, x) => { if (v < 0) return; const q = xy(g, y, x); if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= fire * fire) { popped.push([y, x, v]); row[x] = -1; } }));
  } else {
    g.grid[r][c] = col;
    const seen = new Set([`${r},${c}`]), q = [[r, c]], grp = [];
    while (q.length) { const [y, x] = q.pop(); grp.push([y, x]); for (const [y2, x2] of nbrs(g, y, x)) { const k = `${y2},${x2}`; if (!seen.has(k) && g.grid[y2][x2] === col) { seen.add(k); q.push([y2, x2]); } } }
    if (grp.length >= 3) for (const [y, x] of grp) { popped.push([y, x, col]); g.grid[y][x] = -1; }
  }
  const dropped = popped.length ? drop(g) : [];
  if (!popped.length) { g.misses++; g.run = (g.run || 0) + 1; }
  return { popped, dropped };
}
// After a shot: on harder cups the foam creeps down after every few shots that pop nothing.
export function settle(L, g) {
  if (!L.drop || (g.run || 0) < L.drop) return false;
  g.run = 0; creep(L, g); return true;
}
// The foam creeps down one row: a fresh row on top, every row moves down.
export function creep(L, g) {
  g.drops++; g.shift++;
  const r = rng(L.seed ^ (g.drops * 104729)), row = [];
  const pool = colorsLeft(g).length ? colorsLeft(g) : [0, 1, 2];
  for (let x = 0; x < rowLen(g, 0); x++) row.push(x > 0 && r() < 0.35 ? row[x - 1] : pool[(r() * pool.length) | 0]);
  g.grid.unshift(row); g.grid.pop();
  // rows keep their own lengths when the honeycomb flips: trim or pad
  g.grid.forEach((rw, y) => { const n = rowLen(g, y); while (rw.length > n) rw.pop(); while (rw.length < n) rw.push(-1); });
}
// Has the foam reached the line?
export const spilled = g => g.grid.some((row, r) => row.some(v => v >= 0) && xy(g, r, 0).y + R > LINE);
// Autopilot for tests: the angle whose shot pops the most (ties: the one landing highest).
export function bestAim(g, col) {
  let best = -Math.PI / 2, bs = -Infinity;
  for (let k = 0; k <= 60; k++) {
    const a = -Math.PI + 0.18 + k * (Math.PI - 0.36) / 60, t = trace(g, a);
    if (!t.cell) continue;
    const copy = { ...g, grid: g.grid.map(row => row.slice()), shots: 0, misses: 0 };
    const res = place(copy, t.cell[0], t.cell[1], col);
    const near = nbrs(copy, t.cell[0], t.cell[1]).filter(([y, x]) => g.grid[y][x] === col).length;
    const sc = (res.popped.length + res.dropped.length * 1.5) * 100 + near * 20 - t.cell[0];
    if (sc > bs) { bs = sc; best = a; }
  }
  return best;
}
// Rage: burst the lowest k rows that still have foam, then drop anything left hanging.
export function blast(g, k) {
  const popped = [];
  const rows = g.grid.map((row, r) => row.some(v => v >= 0) ? r : -1).filter(r => r >= 0).slice(-k);
  for (const r of rows) g.grid[r].forEach((v, c) => { if (v >= 0) { popped.push([r, c, v]); g.grid[r][c] = -1; } });
  return { popped, dropped: popped.length ? drop(g) : [] };
}
