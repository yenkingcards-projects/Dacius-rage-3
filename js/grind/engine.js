// Golden Grind engine: a counter of coffee things. Drag one onto its twin and they merge into
// the next thing up. The grinder drops new Beans and costs one grind. Burnt beans block a spot
// until a merge happens right next to them.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const W = 5, H = 6, BURNT = -1;
export const ITEMS = [null,
  { name: 'Bean', c: '#d9b384' }, { name: 'Grounds', c: '#b07a4a' }, { name: 'Espresso', c: '#7a4424' },
  { name: 'Cappuccino', c: '#e8c89a' }, { name: 'Iced Latte', c: '#9ad0f0' }, { name: 'Mocha', c: '#8a4a3a' },
  { name: 'Coffee Pot', c: '#d84a80' }, { name: 'Espresso Machine', c: '#a0a8b0' }, { name: 'Coffee Cart', c: '#2ab0a0' },
  { name: 'Golden Cafe', c: '#ffd23a' }, { name: 'Golden Rage Statue', c: '#ffb000' },
];
export const MAX = ITEMS.length - 1;
const CFG = {
  decaf: { t: 5, slack: 1.9, burnt: 0, start: 3 },
  drip: { t: 6, slack: 1.6, burnt: 2, start: 4 },
  double: { t: 6, slack: 1.45, burnt: 4, start: 5 },
  rage: { t: 7, slack: 1.35, burnt: 6, start: 6 },
};
// The grinder drops a Bean, sometimes Grounds, now and then an Espresso.
export const drop = (rand = Math.random) => { const x = rand(); return x < 0.6 ? 1 : x < 0.9 ? 2 : 3; };
const AVG = 0.6 + 0.3 * 2 + 0.1 * 4;
export const worth = t => (t > 0 ? 2 ** (t - 1) : 0);
const near = i => { const r = (i / W) | 0, c = i % W, o = []; if (r) o.push(i - W); if (r < H - 1) o.push(i + W); if (c) o.push(i - 1); if (c < W - 1) o.push(i + 1); return o; };

const HARD = { decaf: { slack: 1.6, burnt: 4 }, drip: { slack: 1.4, burnt: 6 }, double: { slack: 1.28, burnt: 8 }, rage: { slack: 1.18, burnt: 10 } };
export function makeLevel(d, lv) {
  const C = tune(CFG, HARD, d, lv), r = rng(hash(`grind:${d}:${lv}`));
  const target = C.t; // later levels get more burnt beans and fewer spare grinds, not longer grinds
  const grid = new Array(W * H).fill(0);
  const spot = () => { let i; do i = (r() * W * H) | 0; while (grid[i]); return i; };
  for (let k = 0; k < C.burnt; k++) grid[spot()] = BURNT;
  // a few starting things, never a ready-made pair of the top tier
  for (let k = 0; k < C.start; k++) grid[spot()] = 1 + ((r() * Math.min(3, target - 2)) | 0);
  const need = worth(target) - grid.reduce((a, t) => a + worth(t), 0);
  const grinds = Math.max(4, Math.ceil(need / AVG * C.slack));
  return { grid, target, grinds };
}
// Move a thing from a to b: merge with its twin, slide into an empty spot, or swap.
// Returns { ok, merged, made, cleared: [burnt spots cleared] }.
export function act(grid, a, b) {
  const ta = grid[a], tb = grid[b];
  if (a === b || ta <= 0 || tb === BURNT) return { ok: false };
  if (tb === ta && ta < MAX) {
    grid[a] = 0; grid[b] = ta + 1;
    const cleared = near(b).filter(i => grid[i] === BURNT);
    cleared.forEach(i => { grid[i] = 0; });
    return { ok: true, merged: true, made: ta + 1, cleared };
  }
  grid[a] = tb; grid[b] = ta;
  return { ok: true, merged: false };
}
export const hasPair = grid => { const s = new Set(); for (const t of grid) { if (t > 0 && t < MAX) { if (s.has(t)) return true; s.add(t); } } return false; };
export const best = grid => Math.max(0, ...grid);
export const empties = grid => grid.map((t, i) => (t ? -1 : i)).filter(i => i >= 0);
// Greedy play used by the tests: merge any pair, else grind. Returns grinds left when the target is made, or -1.
export function autoplay(L, rand = Math.random) {
  const g = L.grid.slice(); let left = L.grinds;
  for (let n = 0; n < 5000; n++) {
    if (best(g) >= L.target) return left;
    let did = false;
    for (let t = MAX - 1; t >= 1 && !did; t--) { const at = g.map((v, i) => (v === t ? i : -1)).filter(i => i >= 0); if (at.length >= 2) { act(g, at[0], at[1]); did = true; } }
    if (did) continue;
    const e = empties(g);
    if (!left || !e.length) return -1;
    g[e[(rand() * e.length) | 0]] = drop(rand); left--;
  }
  return -1;
}
