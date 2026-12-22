// Macaron Mayhem engine: a tray of coloured macarons. Tap a group of 2 or more touching
// macarons of one colour to pop them; the rest fall and new ones drop in from the top.
// 5+ leaves a Steam Rocket (clears its row or column), 7+ leaves a Grump Bomb (a big blast).
// Sugar crates break when a pop lands next to them. Collect the order before the moves run out.
// New macarons come from a counter (k) in the save, so a level and its refills are the same
// every time and Undo can roll the counter back.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const W = 7, H = 8;
export const COLORS = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0', '#b48aff'];
export const NAMES = ['Raspberry', 'Lemon', 'Pistachio', 'Blueberry', 'Rose', 'Lavender'];
// cell values: 0..5 a macaron, ROCKH/ROCKV a Steam Rocket, BOMB a Grump Bomb, CRATE/CRATE2 a sugar crate (1 or 2 hits)
export const ROCKH = 10, ROCKV = 11, BOMB = 12, CRATE = 20, CRATE2 = 21;
export const isMac = v => v >= 0 && v < 10;
export const isSpecial = v => v === ROCKH || v === ROCKV || v === BOMB;
export const isCrate = v => v === CRATE || v === CRATE2;
const CFG = {
  decaf: { k: 4, goals: 2, need: [14, 18], crates: 0, max: 22 },
  drip: { k: 5, goals: 2, need: [12, 16], crates: 4, max: 26 },
  double: { k: 5, goals: 3, need: [12, 16], crates: 6, max: 30 },
  rage: { k: 6, goals: 3, need: [12, 16], crates: 8, max: 34 },
};
// Level 30: more colours, more crates in the way, bigger orders for not many more moves.
const HARD = {
  decaf: { k: 5, goals: 2, need: [16, 20], crates: 4, max: 24 },
  drip: { k: 5, goals: 3, need: [14, 18], crates: 8, max: 27 },
  double: { k: 6, goals: 3, need: [14, 18], crates: 10, max: 30 },
  rage: { k: 6, goals: 3, need: [16, 20], crates: 12, max: 32 },
};
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);
export const at = (x, y) => y * W + x;

// The colour of the n-th macaron to drop into this level.
export const drop = (seed, k, n) => hash(`blast:${seed}:${n}`) % k;

export function group(g, i) {
  const c = g[i]; if (!isMac(c)) return [i];
  const out = [i], seen = new Set(out);
  for (let q = 0; q < out.length; q++) {
    const j = out[q], x = j % W, y = (j / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = at(nx, ny); if (!seen.has(n) && g[n] === c) { seen.add(n); out.push(n); }
    }
  }
  return out;
}
export function canTap(g, i) { const v = g[i]; return isSpecial(v) || (isMac(v) && group(g, i).length >= 2); }
export const anyMove = g => g.some((_, i) => canTap(g, i));

// Cells a special clears (it chains: specials it hits go off too).
function blastOf(g, i, out) {
  if (out.has(i)) return; out.add(i);
  const v = g[i], x = i % W, y = (i / W) | 0, hit = [];
  if (v === ROCKH) for (let c = 0; c < W; c++) hit.push(at(c, y));
  else if (v === ROCKV) for (let r = 0; r < H; r++) hit.push(at(x, r));
  else if (v === BOMB) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.abs(dx) + Math.abs(dy) > 3) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) hit.push(at(nx, ny)); }
  for (const j of hit) { if (isSpecial(g[j])) blastOf(g, j, out); else out.add(j); }
}
// Pop cells: macarons and specials go, crates take a hit. Returns the counts popped per kind.
function clear(g, cells, near) {
  const got = {}, hitCrate = new Set();
  for (const j of cells) {
    const v = g[j];
    if (isCrate(v)) { hitCrate.add(j); continue; }
    if (isMac(v)) got[v] = (got[v] || 0) + 1;
    g[j] = -1;
  }
  // a pop next to a crate knocks it too (once per tap)
  for (const j of near) { const x = j % W, y = (j / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && isCrate(g[at(nx, ny)])) hitCrate.add(at(nx, ny)); } }
  for (const j of hitCrate) { if (g[j] === CRATE2) g[j] = CRATE; else if (g[j] === CRATE) { g[j] = -1; got.crate = (got.crate || 0) + 1; } }
  return got;
}
// Gravity and refill. Returns the falls { from, to } and the new cells, for the animation.
export function fall(g, st) {
  const moves = [], fresh = [];
  for (let x = 0; x < W; x++) {
    let w = H - 1;
    for (let y = H - 1; y >= 0; y--) { const i = at(x, y); if (g[i] !== -1) { if (y !== w) { g[at(x, w)] = g[i]; g[i] = -1; moves.push({ from: i, to: at(x, w) }); } w--; } }
    for (let y = w; y >= 0; y--) { g[at(x, y)] = drop(st.seed, st.k, st.n++); fresh.push({ i: at(x, y), dy: w + 1 }); }
  }
  return { moves, fresh };
}
// A stuck tray gets stirred: the macarons swap places (the same way every time).
export function stir(g, st) {
  const idx = g.map((v, i) => isMac(v) ? i : -1).filter(i => i >= 0), vals = idx.map(i => g[i]);
  for (let t = 0; t < 20 && !anyMove(g); t++) {
    const r = rng(hash(`stir:${st.seed}:${st.n}:${t}`));
    for (let a = vals.length - 1; a > 0; a--) { const b = (r() * (a + 1)) | 0; [vals[a], vals[b]] = [vals[b], vals[a]]; }
    idx.forEach((i, q) => { g[i] = vals[q]; });
  }
  if (!anyMove(g) && idx.length >= 2) { g[idx[0]] = g[idx[1]] = g[idx[0]]; } // never stuck
}
// Tap cell i. Changes g and st; returns { popped: [cells], got, made, falls } or null.
export function tap(g, st, i) {
  if (!canTap(g, i)) return null;
  const v = g[i];
  let cells, made = -1;
  if (isSpecial(v)) { const s = new Set(); blastOf(g, i, s); cells = [...s]; }
  else {
    cells = group(g, i);
    if (cells.length >= 7) made = BOMB; else if (cells.length >= 5) made = cells.length % 2 ? ROCKV : ROCKH;
  }
  const got = clear(g, cells, isSpecial(v) ? [] : cells);
  if (made >= 0) g[i] = made;
  const mid = g.slice(), falls = fall(g, st);
  if (!anyMove(g)) stir(g, st);
  return { popped: cells, got, made, falls, kind: v, mid };
}
// The Rage quake: a whole row and a whole column through cell i (FULL RAGE: three of each).
export function quake(g, st, i, wide) {
  const x = i % W, y = (i / W) | 0, s = new Set();
  for (let d = -(wide ? 1 : 0); d <= (wide ? 1 : 0); d++) {
    if (y + d >= 0 && y + d < H) for (let c = 0; c < W; c++) s.add(at(c, y + d));
    if (x + d >= 0 && x + d < W) for (let r = 0; r < H; r++) s.add(at(x + d, r));
  }
  const cells = [...s];
  // crates in the quake break outright
  const got = {};
  for (const j of cells) { const v = g[j]; if (isCrate(v)) got.crate = (got.crate || 0) + 1; else if (isMac(v)) got[v] = (got[v] || 0) + 1; g[j] = -1; }
  const mid = g.slice(), falls = fall(g, st);
  if (!anyMove(g)) stir(g, st);
  return { popped: cells, got, falls, mid };
}
// Where the quake helps the order most.
export function bestQuake(g, goals, wide) {
  let best = 0, bi = at(3, 4);
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0; let sc = 0;
    for (let j = 0; j < W * H; j++) {
      const jx = j % W, jy = (j / W) | 0;
      if (Math.abs(jx - x) > (wide ? 1 : 0) && Math.abs(jy - y) > (wide ? 1 : 0)) continue;
      const v = g[j], gl = goals.find(q => q.n > 0 && (q.k === 'crate' ? isCrate(v) : q.k === v));
      sc += gl ? 3 : 1;
    }
    if (sc > best) { best = sc; bi = i; }
  }
  return bi;
}
export function take(goals, got) { for (const q of goals) { const n = got[q.k] || 0; q.n = Math.max(0, q.n - n); } }
export const goalsDone = goals => goals.every(q => q.n <= 0);

// The autopilot: the tap that collects the most of the order (specials count big). Used to set fair move limits.
export function bestTap(g, goals) {
  let best = -1, bi = -1;
  const seen = new Set();
  for (let i = 0; i < W * H; i++) {
    if (seen.has(i) || !canTap(g, i)) continue;
    let sc;
    if (isSpecial(g[i])) sc = 30;
    else {
      const grp = group(g, i); grp.forEach(j => seen.add(j));
      const want = goals.find(q => q.n > 0 && q.k === g[i]);
      sc = grp.length * (want ? 4 : 1) + (grp.length >= 5 ? 10 : 0);
      if (goals.some(q => q.k === 'crate' && q.n > 0)) for (const j of grp) { const x = j % W, y = (j / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && isCrate(g[at(nx, ny)])) sc += 3; } }
    }
    if (sc > best) { best = sc; bi = i; }
  }
  return bi;
}
export function simulate(L) {
  const g = L.grid.slice(), st = { seed: L.seed, k: L.k, n: L.n0 }, goals = L.goals.map(q => ({ ...q }));
  let m = 0;
  while (!goalsDone(goals) && m < 200) { const i = bestTap(g, goals); if (i < 0) break; take(goals, tap(g, st, i).got); m++; }
  return goalsDone(goals) ? m : 999;
}

export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  for (let tryN = 0; ; tryN++) {
    const seed = hash(`blast:${d}:${lv}:${tryN}`), r = rng(seed);
    const grid = []; let n0 = 0;
    for (let i = 0; i < W * H; i++) grid.push(drop(seed, C.k, n0++));
    // crates sit in the lower rows, in pairs that mirror left and right
    const crates = [];
    for (let k = 0; k < C.crates; k += 2) {
      const x = (r() * 3) | 0, y = H - 1 - ((r() * 4) | 0), two = d === 'rage' && r() < .5;
      for (const cx of [x, W - 1 - x]) { const i = at(cx, y); if (!isCrate(grid[i])) { grid[i] = two ? CRATE2 : CRATE; crates.push(i); } }
    }
    const st = { seed, k: C.k, n: n0 };
    if (!anyMove(grid)) stir(grid, st);
    const cols = [...Array(C.k).keys()];
    for (let a = cols.length - 1; a > 0; a--) { const b = (r() * (a + 1)) | 0; [cols[a], cols[b]] = [cols[b], cols[a]]; }
    const goals = [];
    if (crates.length) goals.push({ k: 'crate', n: crates.length });
    for (const c of cols.slice(0, C.goals - goals.length)) goals.push({ k: c, n: C.need[0] + ((r() * (C.need[1] - C.need[0] + 1)) | 0) });
    const L = { seed, k: C.k, n0: st.n, grid, goals };
    const sim = simulate(L);
    if (sim > C.max && tryN < 40) continue;
    L.par = sim;
    L.moves = Math.ceil(sim * 1.3) + 3;
    return L;
  }
}
