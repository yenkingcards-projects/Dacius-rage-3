// Mug Shot engine: a lump of clay spins on the wheel. Carve it into the shape on the order
// slip. The clay is N rows from top to bottom, each a radius from 0 to 1. You can only take
// clay away, so go gently.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const N = 48;
export const NAMES = ['Rage Mug', 'Latte Bowl', 'Espresso Vase', 'Mocha Jar', 'Cold Brew Jug', 'Cappuccino Cup', 'Duck Pot', 'Bean Urn', 'Grumpy Goblet', 'Steam Flask', 'Foam Flute', 'Roast Pitcher'];
const CFG = {
  decaf: { k: 3, lo: 0.42, hi: 0.78, brush: 5, pass: [0.75, 0.86, 0.93] },
  drip: { k: 4, lo: 0.36, hi: 0.8, brush: 4.5, pass: [0.78, 0.88, 0.94] },
  double: { k: 5, lo: 0.3, hi: 0.82, brush: 4, pass: [0.8, 0.9, 0.95] },
  rage: { k: 7, lo: 0.26, hi: 0.84, brush: 3.5, pass: [0.82, 0.91, 0.96] },
};
// Level 30: more patches to paint, a thinner brush, and a closer match needed.
const HARD = {
  decaf: { k: 4, brush: 4.5, pass: [0.78, 0.88, 0.94] },
  drip: { k: 5, brush: 4, pass: [0.8, 0.9, 0.95] },
  double: { k: 6, brush: 3.6, pass: [0.82, 0.91, 0.96] },
  rage: { k: 8, brush: 3.2, pass: [0.84, 0.92, 0.965] },
};
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);
const ease = t => (1 - Math.cos(Math.PI * t)) / 2;

// The order slip: a smooth outline through k control points, with a flat foot at the bottom.
export function makeLevel(d, lv) {
  const C = cfg(d, lv), r = rng(hash(`mug:${d}:${lv}`));
  const pts = Array.from({ length: C.k }, () => C.lo + r() * (C.hi - C.lo));
  if (C.k >= 4) for (let i = 1; i < C.k; i += 2) pts[i] = Math.max(C.lo, pts[i] - 0.12); // some waists
  const target = Array.from({ length: N }, (_, j) => {
    const f = j / (N - 1) * (C.k - 1), i = Math.min(C.k - 2, Math.floor(f));
    return +(pts[i] + (pts[i + 1] - pts[i]) * ease(f - i)).toFixed(4);
  });
  const foot = Math.max(...target.slice(-6)) * 0.9;
  for (let j = N - 3; j < N; j++) target[j] = Math.min(target[j], foot);
  return { target, name: NAMES[(lv - 1 + Object.keys(CFG).indexOf(d) * 3) % NAMES.length], brush: C.brush, pass: C.pass };
}
export const fresh = () => new Array(N).fill(1);
// How well the clay matches the slip: overlap of the two outlines over their union.
export function score(clay, target) {
  let a = 0, b = 0;
  for (let j = 0; j < N; j++) { a += Math.min(clay[j], target[j]); b += Math.max(clay[j], target[j]); }
  return b ? a / b : 0;
}
// Press the rib against the clay at row `row`, `rad` from the middle. Rows near it are pushed
// in too, less the further away they are. step caps how much one touch can take.
export function carve(clay, row, rad, brush, step = 0.05) {
  let took = 0;
  const lo = Math.max(0, Math.floor(row - brush)), hi = Math.min(N - 1, Math.ceil(row + brush));
  for (let j = lo; j <= hi; j++) {
    const u = (j - row) / brush;
    if (Math.abs(u) > 1) continue;
    const want = Math.max(0.12, rad + u * u * 0.6);
    if (clay[j] > want) { const nv = Math.max(want, clay[j] - step); took += clay[j] - nv; clay[j] = nv; }
  }
  return took;
}
// For Rage: Dacius smooths every row halfway toward the slip, but only where there is extra.
export function rageTrim(clay, target) { for (let j = 0; j < N; j++) if (clay[j] > target[j]) clay[j] = target[j] + (clay[j] - target[j]) * 0.4; }
// The autopilot for the tests: carve every row down to the slip.
export function autoCarve(clay, target, brush) {
  for (let pass = 0; pass < 40; pass++) for (let j = 0; j < N; j++) carve(clay, j, target[j], Math.min(brush, 1.2), 0.08);
}
export const beansFor = (s, pass, used) => (s < pass[0] ? 0 : 1 + (s >= pass[1] ? 1 : 0) + (s >= pass[2] && !used ? 1 : 0));
