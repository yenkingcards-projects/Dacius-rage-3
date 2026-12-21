// Mug Memory engine: café coasters face down on the table. Flip two; a matching pair stays up.
// Faces are the Dacius Rage 1 champions and café things. The deal is seeded by the level.
import { rng, hash, shuffle } from '../rng.js';

export const FACES = ['dacius', 'twobeard', 'wheresscuba', 'barnold', 'thrillhouse', 'bbear', 'queenl', 'duck', 'king', 'bean', 'cup', 'flame', 'gold'];
export const HERO = new Set(['dacius', 'twobeard', 'wheresscuba', 'barnold', 'thrillhouse', 'bbear', 'queenl']);
const CFG = {
  decaf: { cols: 3, rows: 4, slack: 6 },
  drip: { cols: 4, rows: 4, slack: 8 },
  double: { cols: 4, rows: 5, slack: 10 },
  rage: { cols: 4, rows: 6, slack: 11 },
};
export const cfg = d => CFG[d] || CFG.decaf;
export function makeLevel(d, lv) {
  const C = cfg(d), r = rng(hash(`memo:${d}:${lv}`)), pairs = (C.cols * C.rows) / 2;
  const faces = shuffle(FACES.slice(), r).slice(0, pairs);
  const cards = shuffle([...faces, ...faces], r);
  // par: a fair number of misses for a good memory (the second bean)
  return { cols: C.cols, rows: C.rows, cards, pairs, par: C.slack };
}
// Tests: the pairs in the deal, as [i, j] lists.
export function pairsOf(L) {
  const at = {}; L.cards.forEach((f, i) => { (at[f] = at[f] || []).push(i); });
  return Object.values(at);
}
