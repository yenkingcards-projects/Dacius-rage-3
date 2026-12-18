// Pin Panic engine. A level is a little grid: walls, pins (digits), gold beans, hot coffee,
// cold cream, a raccoon and King Quackers' royal tub at the bottom. Pull pins in the right
// order so the gold pours into the tub and nothing hot or sneaky gets near the king.
// Cream touching hot coffee turns both into harmless latte foam.
import { rng, hash } from '../rng.js';

// '.' empty  '#' wall  'K' royal tub  'g' gold  'c' hot coffee  'm' cream  'r' raccoon  1-9 pins
export const LEVELS = [
  { name: 'Royal Allowance', sol: '1', map: [
    '#########',
    '#.ggggg.#',
    '#.ggggg.#',
    '#1111111#',
    '#.......#',
    '#.......#',
    '#.......#',
    '##.....##',
    '###...###',
    '###KKK###',
    '#########'] },
  { name: 'Hot Bath', sol: '1', map: [
    '#########',
    '#ggg#...#',
    '#ggg#ccc#',
    '#111#ccc#',
    '#...2ccc#',
    '#...2ccc#',
    '#...#####',
    '#...#####',
    '#...#####',
    '##..#####',
    '###K#####',
    '#########'] },
  { name: 'Cream Rescue', sol: '12', map: [
    '#########',
    '#.mmmmm.#',
    '#.mmmmm.#',
    '#1111111#',
    '#.......#',
    '#.ccccc.#',
    '#.ccccc.#',
    '#ggggggg#',
    '#ggggggg#',
    '#2222222#',
    '#.......#',
    '##.....##',
    '###KKK###',
    '#########'] },
  { name: 'Trash Panda', sol: '12', map: [
    '#########',
    '#ccc#ggg#',
    '#ccc#ggg#',
    '#111#ggg#',
    '#...#222#',
    '#.r.#...#',
    '#333#...#',
    '#...#...#',
    '#...#...#',
    '#.......#',
    '##.....##',
    '###KKK###',
    '#########'] },
  { name: 'Coffee Detour', sol: '132', map: [
    '#########',
    '#ggg#####',
    '#ggg#####',
    '#333#####',
    '#....####',
    '#cccc#..#',
    '#cccc1..#',
    '#2222#..#',
    '#....#..#',
    '#....#..#',
    '##..##..#',
    '###K##..#',
    '#########'] },
  { name: 'Sneaky Snack', sol: '123', map: [
    '#########',
    '#ccc#mmm#',
    '#ccc#mmm#',
    '#111#222#',
    '#.......#',
    '#.......#',
    '#...r...#',
    '#ggggggg#',
    '#ggggggg#',
    '#3333333#',
    '#.......#',
    '##.....##',
    '###KKK###',
    '#########'] },
  { name: 'Pour Over', sol: '123', map: [
    '#########',
    '#ggg#mmm#',
    '#ggg#mmm#',
    '#111#222#',
    '#.......#',
    '#.ccccc.#',
    '#3333333#',
    '#.......#',
    '##.....##',
    '###KKK###',
    '#########'] },
  { name: 'Royal Pit Stop', sol: '123', map: [
    '#########',
    '#ccc#####',
    '#ccc#####',
    '#111#####',
    '#....2..#',
    '#..r.2..#',
    '#gggg#..#',
    '#gggg#..#',
    '#3333#..#',
    '#....#..#',
    '##..##..#',
    '###K##..#',
    '#########'] },
  { name: 'Grand Pour', sol: '1234', map: [
    '#########',
    '#mmm#ccc#',
    '#mmm#ccc#',
    '#mmm#222#',
    '#111#...#',
    '#...#.r.#',
    '#...#333#',
    '#.ccc...#',
    '#ggggggg#',
    '#ggggggg#',
    '#4444444#',
    '#.......#',
    '##.....##',
    '###KKK###',
    '#########'] },
];

export const W = 9;
const SOLID = new Set(['#', 'K']);
const LIQ = new Set(['c', 'm', 'f']);
export const isPin = v => v >= '1' && v <= '9';

// How much of the gold the king wants, by difficulty.
export const NEED = { decaf: 0.5, drip: 0.6, double: 0.75, rage: 0.9 };
// Level n (from 0) uses map n % count; every second lap is the mirror image.
export function load(i, d = 'drip') {
  const L = LEVELS[i % LEVELS.length], flip = Math.floor(i / LEVELS.length) % 2 === 1;
  const grid = L.map.map(r => flip ? [...r].reverse().join('') : r).join('').split('');
  const gold = grid.filter(v => v === 'g').length;
  return { i, d, name: L.name, w: W, h: L.map.length, grid, gold, need: Math.max(1, Math.ceil(gold * (NEED[d] || 0.6) - 1e-9)), got: 0, pins: [...new Set(grid.filter(isPin))].sort(), sol: L.sol, rand: rng(hash('pin:' + (i % LEVELS.length))), lost: null, quiet: 0, events: [] };
}
export function pull(st, p) {
  let n = 0;
  st.grid.forEach((v, k) => { if (v === p) { st.grid[k] = '.'; n++; } });
  st.pins = st.pins.filter(x => x !== p); st.quiet = 0;
  return n > 0;
}
const free = (st, k) => st.grid[k] === '.';
// One step of the little world. Returns true if anything moved.
export function tick(st) {
  const { grid: g, w, h, rand } = st;
  let moved = false;
  const done = new Uint8Array(g.length);
  const to = (a, b) => { const t = g[a]; g[a] = g[b]; g[b] = t; done[b] = 1; moved = true; };
  const sink = (a, b) => {
    // something reached the royal tub
    const v = g[a];
    if (v === 'g') { st.got++; st.events.push('gold'); }
    else if (v === 'c') { st.lost = st.lost || 'coffee'; }
    else if (v === 'r') { st.lost = st.lost || 'raccoon'; }
    else st.events.push('foam');
    g[a] = '.'; moved = true; done[b] = 1;
  };
  for (let y = h - 2; y >= 0; y--) {
    const dir = rand() < 0.5 ? 1 : -1;
    for (let xi = 0; xi < w; xi++) {
      const x = dir > 0 ? xi : w - 1 - xi, k = y * w + x, v = g[k];
      if (done[k] || (v !== 'g' && v !== 'r' && !LIQ.has(v))) continue;
      const dn = k + w;
      if (g[dn] === 'K') { sink(k, dn); continue; }
      if (free(st, dn)) { to(k, dn); continue; }
      // gold and raccoons sink through liquid
      if ((v === 'g' || v === 'r') && LIQ.has(g[dn])) { to(k, dn); continue; }
      // hot coffee and cream sink under the light latte foam
      if ((v === 'c' || v === 'm') && g[dn] === 'f') { to(k, dn); continue; }
      if (v === 'r') continue;
      const s = rand() < 0.5 ? 1 : -1;
      let went = false;
      for (const dx of [s, -s]) {
        const nx = x + dx; if (nx < 0 || nx >= w) continue;
        const side = k + dx, diag = dn + dx;
        if (g[diag] === 'K' && free(st, side)) { sink(k, diag); went = true; break; }
        if (free(st, side) && free(st, diag)) { to(k, diag); went = true; break; }
      }
      if (went || !LIQ.has(v)) continue;
      // flow toward the nearest drop; with no drop nearby just drift (that does not count as moving)
      let best = 0, bd = 99;
      for (const dx of [s, -s]) for (let j = 1; j < w; j++) {
        const nx = x + dx * j, n = k + dx * j;
        if (nx < 0 || nx >= w || !free(st, n)) break;
        if (free(st, n + w) || g[n + w] === 'K') { if (j < bd) { bd = j; best = dx; } break; }
      }
      if (best && free(st, k + best)) { to(k, k + best); continue; }
      for (const dx of [s, -s]) {
        const nx = x + dx; if (nx < 0 || nx >= w) continue;
        const n = k + dx;
        if (free(st, n) && rand() < 0.7) { g[n] = v; g[k] = '.'; done[n] = 1; break; }
        if (v !== 'f' && g[n] === 'f' && rand() < 0.5) { g[k] = 'f'; g[n] = v; done[n] = 1; break; }
      }
    }
  }
  // reactions: coffee + cream = foam; coffee scares the raccoon away
  for (let k = 0; k < g.length; k++) if (g[k] === 'c') { const m = creamNear(g, w, k); if (m >= 0) { g[k] = 'f'; g[m] = 'f'; moved = true; st.events.push('latte'); } }
  for (let k = 0; k < g.length; k++) {
    if (g[k] !== 'c') continue;
    for (const n of [k - 1, k + 1, k - w, k + w]) {
      if (n < 0 || n >= g.length || (n % w !== k % w && ((n / w) | 0) !== ((k / w) | 0))) continue;
      if (g[n] === 'm') { g[n] = 'f'; g[k] = 'f'; moved = true; st.events.push('latte'); break; }
      if (g[n] === 'r') { g[n] = '.'; moved = true; st.events.push('scared'); }
    }
  }
  st.quiet = moved ? 0 : st.quiet + 1;
  return moved;
}
// Cream anywhere in the same puddle as coffee at k (they swirl together into latte foam).
function creamNear(g, w, k) {
  const seen = new Set([k]), q = [k];
  while (q.length) {
    const a = q.shift();
    for (const n of [a - 1, a + 1, a - w, a + w]) {
      if (n < 0 || n >= g.length || seen.has(n) || (Math.abs(n - a) === 1 && ((n / w) | 0) !== ((a / w) | 0))) continue;
      seen.add(n);
      if (g[n] === 'm') return n;
      if (LIQ.has(g[n])) q.push(n);
    }
  }
  return -1;
}
export const raccoons = st => st.grid.filter(v => v === 'r').length;
export const settled = st => st.quiet >= 12;
// How it stands: 'lost', 'won', or 'going'. Won needs enough gold and no raccoon, once still.
export function result(st) {
  if (st.lost) return 'lost';
  if (!settled(st)) return 'going';
  if (st.got >= st.need && !raccoons(st)) return 'won';
  return st.pins.length ? 'going' : 'stuck';
}
// Rage: Dacius scares every raccoon off and blows all the hot coffee cool.
export function rageCool(st) { let n = 0; st.grid.forEach((v, k) => { if (v === 'r') { st.grid[k] = '.'; n++; } else if (v === 'c') { st.grid[k] = 'f'; n++; } }); st.quiet = 0; return n; }
// Play a pull order, letting things settle after each pull. Used by the tests.
export function run(i, order, d = 'drip') {
  const st = load(i, d);
  for (const p of order) {
    if (!pull(st, p)) return { res: 'bad', st };
    for (let t = 0; t < 400 && !settled(st) && !st.lost; t++) tick(st);
    if (st.lost) return { res: 'lost', st };
    if (result(st) === 'won') return { res: 'won', st };
  }
  for (let t = 0; t < 400 && !settled(st) && !st.lost; t++) tick(st);
  const r = result(st);
  return { res: r === 'going' ? 'stuck' : r, st };
}
