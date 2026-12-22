// Rage Peaks engine: a three-mountain card game. 28 cards make three peaks; the rest are the
// stock. Play any face-up card one higher or one lower than the card on the pile. Clear all
// three peaks to win. Every deal is checked by a solver so it can be won.
import { rng, hash, shuffle } from '../rng.js';
import { tune } from '../ramp.js';

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
// Peak spots: row and x (in half-card steps). Rows 0..3 have 3, 6, 9, 10 cards.
export const SPOTS = [];
for (let k = 0; k < 3; k++) SPOTS.push({ row: 0, x: 3 * k + 1.5 });
for (let k = 0; k < 3; k++) SPOTS.push({ row: 1, x: 3 * k + 1 }, { row: 1, x: 3 * k + 2 });
for (let j = 0; j < 9; j++) SPOTS.push({ row: 2, x: j + 0.5 });
for (let j = 0; j < 10; j++) SPOTS.push({ row: 3, x: j });
// covers[i] = spots that sit on top of spot i
export const COVERS = SPOTS.map(a => SPOTS.map((b, j) => (b.row === a.row + 1 && Math.abs(b.x - a.x) === 0.5 ? j : -1)).filter(j => j >= 0));
const CFG = { decaf: { wrap: true, need: 0 }, drip: { wrap: true, need: 2 }, double: { wrap: false, need: 0 }, rage: { wrap: false, need: 3 } };
// Level 30: King and Ace stop joining up, and more cards have to be cleared to win.
const HARD = { decaf: { wrap: true, need: 2 }, drip: { wrap: false, need: 3 }, double: { wrap: false, need: 3 }, rage: { wrap: false, need: 5 } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);

export const near = (a, b, wrap) => { const d = Math.abs(a - b); return d === 1 || (wrap && d === 12); };
export const open = (gone, i) => !gone[i] && COVERS[i].every(j => gone[j]);

// Can this deal be won? Depth-first search over (cleared cards, stock used, pile card).
// Returns the winning moves (peak index, or 's' to draw), false, or null if it gave up.
export function solve(peaks, stock, wrap, limit = 60000) {
  const seen = new Set(), path = []; let nodes = 0;
  const go = (mask, si, top) => {
    if (mask === 0xFFFFFFF) return true;
    if (++nodes > limit) return false;
    const key = mask * 64 * 16 + si * 16 + top;
    if (seen.has(key)) return false;
    seen.add(key);
    for (let i = 27; i >= 0; i--) {
      if (mask & (1 << i)) continue;
      if (!COVERS[i].every(j => mask & (1 << j))) continue;
      if (near(peaks[i], top, wrap)) { path.push(i); if (go(mask | (1 << i), si, peaks[i])) return true; path.pop(); }
    }
    if (si < stock.length) { path.push('s'); if (go(mask, si + 1, stock[si])) return true; path.pop(); }
    return false;
  };
  return go(0, 1, stock[0]) ? path : nodes > limit ? null : false;
}
export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  for (let t = 0; t < 200; t++) {
    const r = rng(hash(`peaks:${d}:${lv}:${t}`));
    const deck = shuffle([...Array(52).keys()], r);
    const cards = deck.map(n => ({ rank: n % 13, suit: (n / 13) | 0 }));
    const peaks = cards.slice(0, 28), stock = cards.slice(28).slice(0, 24 - C.need);
    if (solve(peaks.map(c => c.rank), stock.map(c => c.rank), C.wrap)) return { peaks, stock, wrap: C.wrap };
  }
  throw new Error('no deal');
}
