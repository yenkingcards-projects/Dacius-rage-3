// Sugar Cube Smash engine: an 8x8 tray. Drop sugar-cube pieces in; a full row or column
// dissolves. Clear enough lines to win. Cells hold 0 (empty) or a flavour number 1..6.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const N = 8, FLAVS = 6;
// shapes as [row, col] cells, smallest first
export const SHAPES = [
  [[0, 0]],
  [[0, 0], [0, 1]], [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 0]], [[0, 1], [1, 1], [2, 1], [2, 0]], [[0, 0], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 1]], [[0, 1], [1, 0], [1, 1], [2, 1]],
  [[0, 1], [0, 2], [1, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
];
const SMALL = 10, MID = 20; // SHAPES[0..9] small, [10..19] middle, the rest big
const CFG = {
  decaf: { goal: 6, big: 0, mid: 0.3, junk: 0, per: 3.6 },
  drip: { goal: 9, big: 0.05, mid: 0.45, junk: 4, per: 2.7 },
  double: { goal: 12, big: 0.08, mid: 0.5, junk: 7, per: 2.5 },
  rage: { goal: 14, big: 0.12, mid: 0.55, junk: 9, per: 2.4 },
};
const HARD = { decaf: { goal: 12, mid: 0.4, junk: 6, per: 3.0 }, drip: { goal: 15, big: 0.08, junk: 11, per: 2.5 }, double: { goal: 18, big: 0.11, junk: 14, per: 2.35 }, rage: { goal: 20, big: 0.15, junk: 16, per: 2.25 } };
export function makeLevel(d, lv) {
  const C = tune(CFG, HARD, d, lv), r = rng(hash(`cube:${d}:${lv}`));
  const board = new Array(N * N).fill(0);
  // a few stale cubes already in the tray, never a full line
  const junk = C.junk;
  for (let k = 0, tries = 0; k < junk && tries < 400; tries++) {
    const i = (r() * N * N) | 0;
    if (board[i]) continue;
    board[i] = 1 + ((r() * FLAVS) | 0);
    if (lines(board).length) board[i] = 0; else k++;
  }
  const goal = C.goal;
  return { board, goal, par: Math.ceil(goal * C.per) + 2, seed: hash(`cubeseed:${d}:${lv}`), cfg: { big: C.big, mid: C.mid } };
}
export const cellsOf = (s, r, c) => SHAPES[s].map(([dr, dc]) => [r + dr, c + dc]);
export function fits(board, s, r, c) {
  return cellsOf(s, r, c).every(([y, x]) => y >= 0 && y < N && x >= 0 && x < N && !board[y * N + x]);
}
export function fitsAnywhere(board, s) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(board, s, r, c)) return true;
  return false;
}
// rows and columns that are full: [{ row: k } | { col: k }]
export function lines(board) {
  const out = [];
  for (let k = 0; k < N; k++) {
    let row = true, col = true;
    for (let j = 0; j < N; j++) { if (!board[k * N + j]) row = false; if (!board[j * N + k]) col = false; }
    if (row) out.push({ row: k }); if (col) out.push({ col: k });
  }
  return out;
}
// Drop shape s at (r, c) with flavour f. Returns { cleared: [cell index], lines } or null if it does not fit.
export function place(board, s, r, c, f) {
  if (!fits(board, s, r, c)) return null;
  for (const [y, x] of cellsOf(s, r, c)) board[y * N + x] = f;
  const ls = lines(board), cleared = new Set();
  for (const l of ls) for (let j = 0; j < N; j++) cleared.add(l.row !== undefined ? l.row * N + j : j * N + l.col);
  cleared.forEach(i => { board[i] = 0; });
  return { cleared: [...cleared], lines: ls.length };
}
// Three new pieces. At least one always fits if any shape can.
export function deal(board, cfg, rand = Math.random) {
  const one = () => { const x = rand(); const lo = x < cfg.big ? MID : x < cfg.big + cfg.mid ? SMALL : 0, hi = lo === MID ? SHAPES.length : lo === SMALL ? MID : SMALL; return lo + ((rand() * (hi - lo)) | 0); };
  for (let t = 0; t < 30; t++) {
    const p = [one(), one(), one()].map(s => ({ s, f: 1 + ((rand() * FLAVS) | 0) }));
    if (p.some(q => fitsAnywhere(board, q.s)) || t === 29) return p;
  }
}
// Rage: the 3x3 square with the most cubes gets smashed. Returns the cleared cells.
export function smash(board) {
  let bestAt = 0, most = -1;
  for (let r = 0; r <= N - 3; r++) for (let c = 0; c <= N - 3; c++) {
    let n = 0; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (board[(r + y) * N + c + x]) n++;
    if (n > most) { most = n; bestAt = r * N + c; }
  }
  const out = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = bestAt + y * N + x; if (board[i]) out.push(i); board[i] = 0; }
  return out;
}
