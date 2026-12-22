// Pour Decisions engine: mugs of stacked coffee layers. Make levels, check moves, solve.
// A mug is an array of flavour numbers, bottom first. Every mug holds CAP layers.
import { rng, hash, shuffle } from '../rng.js';
import { ramp, step } from '../ramp.js';

export const CAP = 4;
export const FLAVOURS = [
  { name: 'Espresso', c: '#3a2014' }, { name: 'Cherry', c: '#c41e3a' }, { name: 'Caramel', c: '#e89a12' },
  { name: 'Matcha', c: '#7cbf4a' }, { name: 'Berry', c: '#d84a80' }, { name: 'Blue syrup', c: '#4a8ae0' },
  { name: 'Lavender', c: '#a07ad8' }, { name: 'Mint', c: '#2ab8a8' }, { name: 'Chai', c: '#c0602e' },
];
// colours and empty mugs for each difficulty; colours grow along the shared level curve, and
// later levels hide the lower layers (you only see a layer once it's on top)
export const DIFF_SET = {
  decaf: lv => ({ n: step(3, 6, Math.min(1, ramp(lv))), e: 2 }),
  drip: lv => ({ n: step(5, 8, Math.min(1, ramp(lv))), e: 2, hidden: ramp(lv) >= 0.7 }),
  double: lv => ({ n: step(7, 9, Math.min(1, ramp(lv))), e: 2, hidden: ramp(lv) >= 0.35 }),
  rage: lv => ({ n: 8 + (ramp(lv) >= 0.2 ? 1 : 0), e: 2, hidden: true }),
};

const top = m => m[m.length - 1];
export function topRun(m) { let k = m.length - 1; while (k > 0 && m[k - 1] === m[k]) k--; return m.length - k; }
export function canPour(mugs, a, b) {
  const A = mugs[a], B = mugs[b];
  return a !== b && A.length > 0 && B.length < CAP && (B.length === 0 || top(B) === top(A));
}
export function pour(mugs, a, b) {
  const n = Math.min(topRun(mugs[a]), CAP - mugs[b].length);
  for (let k = 0; k < n; k++) mugs[b].push(mugs[a].pop());
  return n;
}
export const mugDone = m => m.length === 0 || (m.length === CAP && m.every(v => v === m[0]));
export const solved = mugs => mugs.every(mugDone);
// pours worth making (skips moving a finished stack into an empty mug, and empty to empty)
export function moves(mugs) {
  const out = [];
  for (let a = 0; a < mugs.length; a++) {
    const A = mugs[a]; if (!A.length || mugDone(A)) continue;
    const allSame = topRun(A) === A.length;
    for (let b = 0; b < mugs.length; b++) {
      if (!canPour(mugs, a, b)) continue;
      if (!mugs[b].length && allSame) continue;
      out.push([a, b]);
    }
  }
  return out;
}
const key = mugs => mugs.map(m => m.join('')).sort().join('|');

// Depth-first search with a seen set. Returns the list of pours, or null.
export function solve(start, limit = 80000) {
  const mugs = start.map(m => m.slice()), seen = new Set([key(mugs)]), path = [];
  let nodes = 0;
  function go() {
    if (solved(mugs)) return true;
    if (++nodes > limit) return false;
    // try pours that land on the same colour first, then into empty mugs
    const list = moves(mugs).sort((x, y) => (mugs[y[1]].length ? 1 : 0) - (mugs[x[1]].length ? 1 : 0));
    for (const [a, b] of list) {
      const n = pour(mugs, a, b), k = key(mugs);
      if (!seen.has(k)) { seen.add(k); path.push([a, b]); if (go()) return true; path.pop(); }
      for (let i = 0; i < n; i++) mugs[a].push(mugs[b].pop());
      if (nodes > limit) return false;
    }
    return false;
  }
  return go() ? path : null;
}

// Same level number and difficulty always make the same level.
export function makeLevel(diff, lv) {
  const set = DIFF_SET[diff](lv);
  for (let t = 0; t < 40; t++) {
    const r = rng(hash(`dr3-pour-${diff}-${lv}-${t}`));
    const layers = [];
    for (let c = 0; c < set.n; c++) for (let k = 0; k < CAP; k++) layers.push(c);
    shuffle(layers, r);
    const mugs = [];
    for (let i = 0; i < set.n; i++) mugs.push(layers.slice(i * CAP, i * CAP + CAP));
    for (let i = 0; i < set.e; i++) mugs.push([]);
    if (mugs.some(m => m.length && m.every(v => v === m[0])) || mugs.some(m => topRun(m) >= 3)) continue;
    const path = solve(mugs);
    if (path && path.length >= set.n) return { mugs, par: path.length, hidden: !!set.hidden, n: set.n };
  }
  throw new Error('no level for ' + diff + ' ' + lv);
}
