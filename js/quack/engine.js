// Quackdown engine: swap two neighbouring ducks to line up 3 or more of a colour.
// 4 in a line makes a Rage Duck that clears its row or column; 5 makes a Golden Duck that
// clears every duck of the colour it is swapped with. Latte foam sits under some ducks and
// goes away when a duck on it is cleared.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const W = 7, H = 8;
export const COLS = ['true', 'false', 'pink', 'green', 'purple', 'red']; // duck colour keys in art.js
export const NAMES = ['Gold', 'Blue', 'Pink', 'Green', 'Purple', 'Red'];
const CFG = {
  decaf: { k: 4, moves: 18, need: 24, goals: 1, foam: 0 },
  drip: { k: 5, moves: 20, need: 18, goals: 2, foam: 0 },
  double: { k: 5, moves: 22, need: 15, goals: 2, foam: 8 },
  rage: { k: 6, moves: 26, need: 10, goals: 3, foam: 8 },
};
let nextId = 1;
const duck = (c, sp = null) => ({ c, sp, id: nextId++ });
export const setIds = n => { nextId = Math.max(nextId, n); };

const HARD = { decaf: { k: 5, moves: 15, need: 30 }, drip: { moves: 16, need: 26, foam: 5 }, double: { k: 6, moves: 18, need: 23, foam: 13 }, rage: { moves: 22, need: 18, foam: 13 } };
export function makeLevel(d, lv) {
  const C = tune(CFG, HARD, d, lv), r = rng(hash(`quack:${d}:${lv}`));
  const k = C.k, grid = new Array(W * H);
  for (let i = 0; i < W * H; i++) {
    let c;
    do c = (r() * k) | 0; while (makesRun(grid, i, c));
    grid[i] = duck(c);
  }
  const foam = new Array(W * H).fill(false);
  const nf = C.foam;
  if (C.foam) for (let n = 0; n < nf;) { const i = (r() * W * H) | 0; if (!foam[i] && i >= W * 2) { foam[i] = true; n++; } }
  const cols = [0, 1, 2, 3, 4, 5].slice(0, k).sort(() => r() - 0.5).slice(0, C.goals);
  const goals = cols.map(c => ({ c, n: C.need }));
  const moves = C.moves + (C.foam ? 4 : 0);
  return { grid, foam, goals, moves, k, seed: hash(`quackfill:${d}:${lv}`) };
}
function makesRun(g, i, c) {
  const x = i % W;
  if (x >= 2 && g[i - 1] && g[i - 2] && g[i - 1].c === c && g[i - 2].c === c) return true;
  if (i >= 2 * W && g[i - W] && g[i - 2 * W] && g[i - W].c === c && g[i - 2 * W].c === c) return true;
  return false;
}
export const adjacent = (a, b) => (Math.abs(a - b) === 1 && ((a / W) | 0) === ((b / W) | 0)) || Math.abs(a - b) === W;
// runs of 3+: [{ cells: [...], dir: 'h'|'v' }]
export function runs(g) {
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
    const i = y * W + x, c = g[i] && g[i].sp !== 'gold' ? g[i].c : -1; let n = 1;
    while (c >= 0 && x + n < W && g[i + n] && g[i + n].sp !== 'gold' && g[i + n].c === c) n++;
    if (c >= 0 && n >= 3) out.push({ cells: Array.from({ length: n }, (_, k) => i + k), dir: 'h' });
    x += n;
  }
  for (let x = 0; x < W; x++) for (let y = 0; y < H;) {
    const i = y * W + x, c = g[i] && g[i].sp !== 'gold' ? g[i].c : -1; let n = 1;
    while (c >= 0 && y + n < H && g[i + n * W] && g[i + n * W].sp !== 'gold' && g[i + n * W].c === c) n++;
    if (c >= 0 && n >= 3) out.push({ cells: Array.from({ length: n }, (_, k) => i + k * W), dir: 'v' });
    y += n;
  }
  return out;
}
const swapIn = (g, a, b) => { const t = g[a]; g[a] = g[b]; g[b] = t; };
// would swapping a and b do anything?
export function goodSwap(g, a, b) {
  if (!adjacent(a, b) || !g[a] || !g[b]) return false;
  if (g[a].sp === 'gold' || g[b].sp === 'gold') return true;
  swapIn(g, a, b); const ok = runs(g).length > 0; swapIn(g, a, b);
  return ok;
}
export function anyMove(g) {
  for (let i = 0; i < W * H; i++) { if (i % W < W - 1 && goodSwap(g, i, i + 1)) return [i, i + 1]; if (i + W < W * H && goodSwap(g, i, i + W)) return [i, i + W]; }
  return null;
}
// Clear a set of cells, setting off any Rage or Golden Ducks inside it. Adds to got[colour] and foam.
function blast(g, foam, cells, got, out) {
  const todo = [...cells], seen = new Set();
  while (todo.length) {
    const i = todo.pop();
    if (seen.has(i) || !g[i]) continue;
    seen.add(i);
    const t = g[i];
    if (t.sp === 'row') for (let x = 0; x < W; x++) todo.push(((i / W) | 0) * W + x);
    if (t.sp === 'col') for (let y = 0; y < H; y++) todo.push(y * W + (i % W));
    if (t.sp === 'gold') { const c = mostCommon(g); g.forEach((u, j) => { if (u && u.c === c) todo.push(j); }); }
  }
  for (const i of seen) { got[g[i].c] = (got[g[i].c] || 0) + 1; if (foam[i]) { foam[i] = false; out.foam++; } g[i] = null; out.cleared.push(i); }
}
const mostCommon = g => { const n = {}; g.forEach(u => { if (u && u.sp !== 'gold') n[u.c] = (n[u.c] || 0) + 1; }); return +Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 0; };
function fall(g, k, rand) {
  const moved = [];
  for (let x = 0; x < W; x++) {
    let w = H - 1;
    for (let y = H - 1; y >= 0; y--) { const i = y * W + x; if (g[i]) { if (y !== w) { g[w * W + x] = g[i]; g[i] = null; moved.push(w * W + x); } w--; } }
    for (; w >= 0; w--) { g[w * W + x] = duck((rand() * k) | 0); moved.push(w * W + x); }
  }
  return moved;
}
// Do a swap and everything it sets off. Returns null for a swap that does nothing, else
// { steps: [{ cleared, grid (copy), made }], got: {colour: n}, foam }.
export function play(g, foam, a, b, k, rand = Math.random) {
  if (!goodSwap(g, a, b)) return null;
  const got = {}, steps = []; let foamGone = 0;
  swapIn(g, a, b);
  // Golden Duck swaps clear one colour (two Golden Ducks clear the whole board)
  if (g[a].sp === 'gold' || g[b].sp === 'gold') {
    const out = { cleared: [], foam: 0 };
    const gold = g[a].sp === 'gold' ? a : b, other = gold === a ? b : a;
    const cells = g[other].sp === 'gold' ? g.map((_, i) => i) : g.map((u, i) => (u && u.c === g[other].c ? i : -1)).filter(i => i >= 0);
    blast(g, foam, [gold, ...cells], got, out); foamGone += out.foam;
    fall(g, k, rand); steps.push({ cleared: out.cleared, grid: g.slice(), made: [] });
  }
  foamGone += settle(g, foam, k, rand, steps, got, a, b);
  delete got[-1];
  return { steps, got, foam: foamGone };
}
// Clear lines until none are left. Adds steps and collected ducks; returns foam cleared.
export function settle(g, foam, k, rand, steps, got, a = -1, b = -1) {
  let first = true, foamGone = 0;
  for (let guard = 0; guard < 50; guard++) {
    const rs = runs(g); if (!rs.length) break;
    const out = { cleared: [], foam: 0 }, made = [], keep = [];
    // a run of 4 or 5 leaves a special duck behind, on the swapped spot when it was part of it
    for (const r of rs) if (r.cells.length >= 4) {
      const at = first && r.cells.includes(b) ? b : first && r.cells.includes(a) ? a : r.cells[(r.cells.length / 2) | 0];
      if (!keep.some(q => q.at === at)) keep.push({ at, d: duck(g[at].c, r.cells.length >= 5 ? 'gold' : r.dir === 'h' ? 'row' : 'col') });
    }
    blast(g, foam, rs.flatMap(r => r.cells), got, out); foamGone += out.foam;
    for (const kp of keep) { const col = kp.d.c; got[col] = Math.max(0, (got[col] || 0) - 1); if (kp.d.sp === 'gold') kp.d.c = -1; g[kp.at] = kp.d; made.push(kp.at); }
    fall(g, k, rand);
    steps.push({ cleared: out.cleared, grid: g.slice(), made });
    first = false;
  }
  delete got[-1];
  return foamGone;
}
// No moves left: mix the ducks until there is one and no ready-made lines.
export function shuffleBoard(g, rand = Math.random) {
  for (let t = 0; t < 200; t++) {
    for (let i = g.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; swapIn(g, i, j); }
    if (!runs(g).length && anyMove(g)) return true;
  }
  return false;
}
// Rage: every duck of the colour the goals still need most gets cleared.
export function rageClear(g, foam, colour, k, rand = Math.random) {
  const got = {}, out = { cleared: [], foam: 0 }, steps = [];
  blast(g, foam, g.map((u, i) => (u && u.c === colour ? i : -1)).filter(i => i >= 0), got, out);
  fall(g, k, rand); steps.push({ cleared: out.cleared, grid: g.slice(), made: [] });
  const more = settle(g, foam, k, rand, steps, got);
  delete got[-1];
  return { steps, got, foam: out.foam + more };
}
export { fall };
