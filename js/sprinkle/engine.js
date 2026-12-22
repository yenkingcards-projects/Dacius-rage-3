// Sprinkle Shot engine: a picture made of sprinkles sits in a frame, with a conveyor belt
// around it. Syrup bottles wait in lines below. Tap the front bottle of a line to put it on the
// belt; it rides once around and squirts at the first sprinkle it can see from each spot, if
// that sprinkle is its colour. A bottle that comes back with syrup left waits on the shelf
// (tap it to send it round again). If the shelf is full when a bottle comes back, you're stuck.
// Every bottle's syrup adds up to exactly the sprinkles of its colour. Levels are played by an
// autopilot before she sees them, so every one can be won.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const COLORS = { r: '#ff5a4a', o: '#ffa03a', y: '#ffd23a', g: '#5ad06a', b: '#4ab0ff', p: '#ff8ad0', u: '#b48aff', w: '#fff1d6', k: '#d0884a' };
export const KEYS = Object.keys(COLORS);
export const PICS = [
  { name: 'Mug', rows: ['.y..y..y..', '..y..y..y.', '..........', '.rrrrrrr..', '.rwwwwwrrr', '.rwwwwwr.r', '.rwwwwwr.r', '.rwwwwwrrr', '.rrrrrrr..', 'kkkkkkkkk.'] },
  { name: 'Heart', rows: ['..........', '.rr....rr.', 'rppr..rppr', 'rppprrpppr', 'rpwppppppr', 'rpppppppr.', '.rppppppr.', '..rppppr..', '...rppr...', '....rr....'] },
  { name: 'Duck', rows: ['...yyy....', '..yyyyy...', '..yybyyoo.', '..yyyyyoo.', '...yyy....', '.yyyyyyy..', 'yyyyyyyyy.', 'yyyywyyyy.', '.yyyyyyy..', 'bbbbbbbbbb'] },
  { name: 'Flame', rows: ['....r.....', '...rr.....', '...rrr.r..', '..rrorrr..', '..rroorr..', '.rrooyorr.', '.rroyyyorr', '.rroyyyor.', '..rroyorr.', '...rrrrr..'] },
  { name: 'Plant', rows: ['....g.....', '...ggg....', '.g.ggg.g..', '.ggggggg..', '...ggg....', '...ggg....', '.kkkkkkk..', '..kkkkk...', '..kkkkk...', '...kkk....'] },
  { name: 'Cupcake', rows: ['....r.....', '...ppp....', '..ppwpp...', '.ppppppp..', '.pwpppwp..', '.ppppppp..', '..ooooo...', '..okoko...', '..ooooo...', '...ooo....'] },
  { name: 'Sun', rows: ['....y.....', '.y..y..y..', '..yyyyy...', '..yoooy...', 'yyyoooyyy.', '..yoooy...', '..yyyyy...', '.y..y..y..', '....y.....', '..........'] },
  { name: 'Donut', rows: ['..kkkkkk..', '.kppppppk.', 'kpypppbppk', 'kppkkkkppk', 'kpk....kpk', 'kpk....kpk', 'kppkkkkppk', 'kppgppuppk', '.kppppppk.', '..kkkkkk..'] },
  { name: 'Ice pop', rows: ['...uuuu...', '..uuuuuu..', '..ubuuuu..', '..uuuuuu..', '..bbbbbb..', '..bbbbbb..', '..bwbbbb..', '..bbbbbb..', '....kk....', '....kk....'] },
  { name: 'Mushroom', rows: ['...rrrr...', '..rrwrrr..', '.rrrrrwrr.', 'rwrrrrrrrr', 'rrrrwrrrwr', '..wwwwww..', '...wkww...', '...wwww...', '...wwkw...', 'gggggggggg'] },
];
const CFG = {
  decaf: { lines: 3, shelf: 6, belt: 3, chunk: [18, 26] },
  drip: { lines: 3, shelf: 5, belt: 4, chunk: [14, 22] },
  double: { lines: 4, shelf: 4, belt: 4, chunk: [12, 20] },
  rage: { lines: 4, shelf: 4, belt: 5, chunk: [10, 22] },
};
// Level 30: a smaller shelf to park on and more cups on the belt, so the order you shoot matters.
const HARD = { decaf: { shelf: 5, belt: 4 }, drip: { shelf: 4, belt: 5, lines: 4 }, double: { shelf: 4, belt: 5, chunk: [10, 18] }, rage: { shelf: 3, belt: 6, chunk: [8, 20] } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);

// Where the belt goes: up the bottom, along the right, across the top and down the left.
// For spot p it gives the line of sprinkles a bottle there looks along, nearest first.
export function sight(n, p) {
  const out = [], s = (p / n) | 0, k = p % n;
  if (s === 0) for (let y = n - 1; y >= 0; y--) out.push(y * n + k);
  else if (s === 1) { const y = n - 1 - k; for (let x = n - 1; x >= 0; x--) out.push(y * n + x); }
  else if (s === 2) { const x = n - 1 - k; for (let y = 0; y < n; y++) out.push(y * n + x); }
  else { const y = k; for (let x = 0; x < n; x++) out.push(y * n + x); }
  return out;
}
// Where spot p sits around the frame, in cells (-1 and n are just outside it).
export function spotXY(n, p) {
  const s = (p / n) | 0, k = p % n;
  if (s === 0) return [k, n]; if (s === 1) return [n, n - 1 - k]; if (s === 2) return [n - 1 - k, -1]; return [-1, k];
}
export function target(g, n, p) { for (const i of sight(n, p)) if (g[i] >= 0) return i; return -1; }
export const left = g => g.filter(v => v >= 0).length;

export function newState(L) {
  return { g: L.grid.slice(), lines: L.lines.map(q => q.map(b => ({ ...b }))), belt: [], shelf: [], shots: 0, taps: 0 };
}
// Can a bottle go on the belt now? (room on the belt, and the start spot is clear)
export const canLoad = (L, s) => s.belt.length < L.belt && !s.belt.some(b => b.p < 2);
export function load(L, s, from, i) {
  if (!canLoad(L, s)) return null;
  let b;
  if (from === 'shelf') { b = s.shelf[i]; if (!b) return null; s.shelf.splice(i, 1); }
  else { const q = s.lines[i]; if (!q || !q.length) return null; b = q.shift(); }
  b.p = 0; s.belt.push(b); s.taps++;
  return b;
}
// One tick of the belt: each bottle squirts (if its colour is in sight) and moves one spot on.
// Returns { shots: [{ b, i }], done: [bottles emptied], back: [bottles back to the shelf], stuck }.
export function tick(L, s) {
  const n = L.n, P = 4 * n, out = { shots: [], done: [], back: [], stuck: false };
  for (const b of s.belt) {
    if (b.a > 0) { const t = target(s.g, n, b.p); if (t >= 0 && s.g[t] === b.c) { s.g[t] = -1; b.a--; s.shots++; out.shots.push({ b, i: t }); } }
    b.p++;
  }
  for (const b of s.belt.slice()) {
    if (b.a <= 0) { s.belt.splice(s.belt.indexOf(b), 1); out.done.push(b); }
    else if (b.p >= P) {
      if (s.shelf.length >= L.shelf + (s.extra || 0)) { out.stuck = true; b.p = P - 1; continue; }
      s.belt.splice(s.belt.indexOf(b), 1); delete b.p; s.shelf.push(b); out.back.push(b);
    }
  }
  return out;
}
// How many spots around the frame see colour c first right now.
export function seen(g, n, c) { let k = 0; for (let p = 0; p < 4 * n; p++) { const t = target(g, n, p); if (t >= 0 && g[t] === c) k++; } return k; }
// The autopilot's pick: the bottle whose colour shows the most (shelf bottles win ties).
export function bestLoad(L, s) {
  let best = -1, pick = null;
  const onBelt = new Set(s.belt.map(b => b.c));
  s.shelf.forEach((b, i) => { const v = seen(s.g, L.n, b.c) * 2 - (onBelt.has(b.c) ? 20 : 0) + 1; if (v > best) { best = v; pick = ['shelf', i]; } });
  s.lines.forEach((q, i) => { if (!q.length) return; const v = seen(s.g, L.n, q[0].c) * 2 - (onBelt.has(q[0].c) ? 20 : 0); if (v > best) { best = v; pick = ['line', i]; } });
  return pick;
}
// Play the level by itself. Returns { won, taps, ticks }.
export function simulate(L) {
  const s = newState(L);
  for (let t = 0; t < 20000; t++) {
    if (!left(s.g)) return { won: true, taps: s.taps, ticks: t };
    if (canLoad(L, s) && (s.belt.length === 0 || t % 3 === 0)) { const p = bestLoad(L, s); if (p && (seen(s.g, L.n, (p[0] === 'shelf' ? s.shelf[p[1]] : s.lines[p[1]][0]).c) > 0 || s.belt.length === 0)) load(L, s, p[0], p[1]); }
    const r = tick(L, s);
    if (r.stuck) return { won: false, taps: s.taps, ticks: t };
  }
  return { won: false, taps: s.taps, ticks: 20000 };
}
// Rage: every bottle on the shelf (or, with none there, the front of each line) squirts all its
// syrup at its colour anywhere on the picture, hidden sprinkles too. Returns the cells cleared.
export function storm(s, n, wide) {
  const pool = s.shelf.length ? s.shelf : s.lines.filter(q => q.length).map(q => q[0]);
  const hit = [];
  for (const b of pool) {
    // outside-in: the sprinkles nearest the frame go first
    const cells = s.g.map((v, i) => v === b.c ? i : -1).filter(i => i >= 0)
      .sort((a, z) => edge(n, a) - edge(n, z));
    while (b.a > 0 && cells.length) { const i = cells.shift(); s.g[i] = -1; b.a--; hit.push(i); }
  }
  s.shelf = s.shelf.filter(b => b.a > 0);
  for (const q of s.lines) while (q.length && q[0].a <= 0) q.shift();
  if (wide) s.extra = (s.extra || 0) + 2;
  return hit;
}
const edge = (n, i) => { const x = i % n, y = (i / n) | 0; return Math.min(x, y, n - 1 - x, n - 1 - y); };

export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`sprinkle:${d}:${lv}:${tryN}`));
    const pic = PICS[(hash(`sprinkle-pic:${d}:${lv}`) + tryN * 3) % PICS.length], n = pic.rows.length * 2;
    // each square of the picture is drawn with 2 x 2 sprinkles
    const grid = []; const counts = {};
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = KEYS.indexOf(pic.rows[y >> 1][x >> 1]); grid.push(c); if (c >= 0) counts[c] = (counts[c] || 0) + 1; }
    // split each colour into bottles
    const bottles = [];
    for (const [c, N] of Object.entries(counts)) {
      let left = N;
      while (left > 0) {
        let a = C.chunk[0] + ((r() * (C.chunk[1] - C.chunk[0] + 1)) | 0);
        if (left - a < C.chunk[0] - 2) a = left; // no tiny leftover bottle
        a = Math.min(a, left); bottles.push({ c: +c, a }); left -= a;
      }
    }
    for (let a = bottles.length - 1; a > 0; a--) { const b = (r() * (a + 1)) | 0; [bottles[a], bottles[b]] = [bottles[b], bottles[a]]; }
    const lines = [...Array(C.lines)].map(() => []);
    bottles.forEach((b, i) => lines[i % C.lines].push(b));
    const L = { n, name: pic.name, grid, lines, shelf: C.shelf, belt: C.belt };
    const sim = simulate(L);
    if (!sim.won && tryN < 60) continue;
    L.par = sim.taps + 2;
    return L;
  }
}
