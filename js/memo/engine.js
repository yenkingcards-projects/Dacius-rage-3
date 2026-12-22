// Mug Memory engine: café coasters face down on the table. Flip two; a matching pair stays up.
// Faces are the Dacius Rage 1 champions and café things. The deal is seeded by the level.
import { rng, hash, shuffle } from '../rng.js';
import { ramp } from '../ramp.js';

export const FACES = ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'thrillhouse', 'bbear', 'queenl', 'duck', 'king', 'bean', 'cup', 'flame', 'gold'];
export const HERO = new Set(['dacius', 'twobeard', 'wheresscuba', 'barnold', 'thrillhouse', 'bbear', 'queenl']);
const CFG = {
  decaf: { cols: 3, rows: 4, slack: 6 },
  drip: { cols: 4, rows: 4, slack: 8 },
  double: { cols: 4, rows: 5, slack: 10 },
  rage: { cols: 4, rows: 6, slack: 11 },
};
// The table grows with the level, then the coasters start to move: every few misses two face-down
// coasters swap places, so you have to keep track as well as remember.
const GROW = { decaf: [[0, 3, 4], [0.45, 4, 4]], drip: [[0, 4, 4], [0.35, 4, 5]], double: [[0, 4, 5], [0.3, 4, 6]], rage: [[0, 4, 6]] };
const SWAP = { decaf: [], drip: [[0.5, 4]], double: [[0.15, 4], [0.6, 3]], rage: [[0, 4], [0.4, 3], [0.8, 2]] };
export function cfg(d, lv = 1) {
  const t = ramp(lv), C = CFG[d] || CFG.decaf;
  const [, cols, rows] = (GROW[d] || GROW.decaf).filter(g => t >= g[0]).pop();
  const sw = (SWAP[d] || []).filter(g => t >= g[0]).pop(), swap = sw ? sw[1] : 0;
  const pairs = cols * rows / 2, base = CFG[d] ? C.cols * C.rows / 2 : 6;
  return { cols, rows, swap, slack: Math.round(C.slack * pairs / base) + (swap ? 3 : 0) };
}
export function makeLevel(d, lv) {
  const C = cfg(d, lv), r = rng(hash(`memo:${d}:${lv}`)), pairs = (C.cols * C.rows) / 2;
  const faces = shuffle(FACES.slice(), r).slice(0, pairs);
  const cards = shuffle([...faces, ...faces], r);
  // par: a fair number of misses for a good memory (the second bean)
  return { cols: C.cols, rows: C.rows, cards, pairs, par: C.slack, swap: C.swap };
}
// Tests: the pairs in the deal, as [i, j] lists.
export function pairsOf(L) {
  const at = {}; L.cards.forEach((f, i) => { (at[f] = at[f] || []).push(i); });
  return Object.values(at);
}
