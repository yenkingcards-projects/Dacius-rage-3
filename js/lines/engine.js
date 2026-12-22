// Latte Lines engine: pairs of syrup pumps on a grid. Draw a line of steamed milk between each
// pair; lines can't cross. Fill every square for the third bean.
// Levels come from one snaking path that visits every square (randomised by backbite moves),
// cut into pieces of 3 or more squares; each piece's two ends become a pair. So every level has
// a full-board answer, kept in L.sol for Rage.
import { rng, hash } from '../rng.js';
import { ramp, step } from '../ramp.js';

export const COLORS = ['#ff6a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0', '#b48aff', '#ffa03a', '#5ae0d0', '#f4f0e6', '#c8e05a'];
// The tray grows with the level, and the syrups get fewer for its size, so the ribbons run long
// and wind round each other. That is where the puzzle is: short ribbons are easy, long ones aren't.
const BASE = { decaf: [5, 7], drip: [6, 8], double: [7, 9], rage: [8, 10] };
export function cfg(d, lv = 1) {
  const [a, b] = BASE[d] || BASE.decaf, t = Math.min(1, ramp(lv)), n = step(a, b, t);
  const hi = Math.min(COLORS.length, Math.round(n * (1 - 0.15 * t))), lo = Math.max(3, Math.min(hi, Math.round(n * (0.85 - 0.2 * t))));
  return { n, pairs: [lo, hi] };
}
export const nbrs = (n, i) => {
  const r = (i / n) | 0, c = i % n, out = [];
  if (r > 0) out.push(i - n); if (r < n - 1) out.push(i + n); if (c > 0) out.push(i - 1); if (c < n - 1) out.push(i + 1);
  return out;
};
export const adj = (n, a, b) => nbrs(n, a).includes(b);

// A random path through every square: start as a snake, then backbite many times.
function hamilton(n, r) {
  let p = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.push(y * n + (y % 2 ? n - 1 - x : x));
  const pos = new Array(n * n);
  const index = () => p.forEach((v, i) => { pos[v] = i; });
  index();
  for (let t = 0; t < n * n * 30; t++) {
    if (r() < 0.5) { p.reverse(); index(); }
    const end = p[p.length - 1], nb = nbrs(n, end).filter(v => v !== p[p.length - 2]);
    const v = nb[(r() * nb.length) | 0], i = pos[v];
    const tail = p.slice(i + 1).reverse();
    p = p.slice(0, i + 1).concat(tail);
    for (let k = i + 1; k < p.length; k++) pos[p[k]] = k;
  }
  return p;
}
export function makeLevel(d, lv) {
  const C = cfg(d, lv), n = C.n;
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`lines:${d}:${lv}:${tryN}`)), p = hamilton(n, r);
    const k = C.pairs[0] + ((r() * (C.pairs[1] - C.pairs[0] + 1)) | 0);
    // cut points: k pieces, each at least 3 long
    const N = p.length, lens = new Array(k).fill(3);
    let left = N - 3 * k;
    while (left > 0) { lens[(r() * k) | 0]++; left--; }
    const sol = []; let at = 0;
    for (const len of lens) { sol.push(p.slice(at, at + len)); at += len; }
    // a pair whose ends touch is too easy (and looks odd): try again
    if (sol.some(s => adj(n, s[0], s[s.length - 1])) && tryN < 30) continue;
    const dots = sol.map((s, c) => ({ c, a: s[0], b: s[s.length - 1] }));
    return { n, dots, sol };
  }
}
// What a square holds: a dot's colour, or -1.
export function dotAt(L, i) { const d = L.dots.find(d => d.a === i || d.b === i); return d ? d.c : -1; }
// A line is done when it runs from one of its dots to the other.
export function joined(L, c, path) {
  if (!path || path.length < 2) return false;
  const d = L.dots[c], a = path[0], b = path[path.length - 1];
  return (a === d.a && b === d.b) || (a === d.b && b === d.a);
}
export const allJoined = (L, paths) => L.dots.every(d => joined(L, d.c, paths[d.c]));
export function filled(L, paths) {
  const seen = new Set(); for (const p of paths) for (const i of p || []) seen.add(i);
  return seen.size;
}
// Check: the answer is legal (each piece walks square to square, joins its pair, and the pieces
// cover the board once).
export function check(L) {
  const seen = new Set();
  for (const d of L.dots) {
    const s = L.sol[d.c];
    if (!joined(L, d.c, s)) return false;
    for (let k = 0; k < s.length; k++) { if (seen.has(s[k])) return false; seen.add(s[k]); if (k && !adj(L.n, s[k - 1], s[k])) return false; }
  }
  return seen.size === L.n * L.n;
}
