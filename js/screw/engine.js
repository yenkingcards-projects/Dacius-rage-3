// Screw Loose engine: Dacius's espresso machine is a pile of panels held on by coloured screws.
// A screw can come out when no higher panel covers it. Each screw goes into a matching mug
// (3 to a mug), or waits on the tray. A panel with no screws left falls away.
import { rng, hash, shuffle } from '../rng.js';
import { tune } from '../ramp.js';

export const W = 6, H = 8, MUG = 3, ACTIVE = 2;
export const COLS = [
  { name: 'Red', c: '#e8402a' }, { name: 'Blue', c: '#3a7ae0' }, { name: 'Yellow', c: '#f2c03a' },
  { name: 'Green', c: '#4ab040' }, { name: 'Purple', c: '#9a5ad8' }, { name: 'Pink', c: '#f07ab0' }, { name: 'Orange', c: '#f08a1a' },
];
const CFG = {
  decaf: { panels: 5, cols: 3, tray: 6 },
  drip: { panels: 8, cols: 4, tray: 5 },
  double: { panels: 11, cols: 5, tray: 5 },
  rage: { panels: 14, cols: 6, tray: 5 },
};
const covers = (p, x, y) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
// How many screws still hold panel p on.
export const held = (L, gone, p) => L.screws.reduce((n, t, i) => n + (t.p === p && !gone.screws[i] ? 1 : 0), 0);
// A panel hanging by its last screw swings out of the way (gravity), so it no longer covers.
export const loose = (L, gone, p) => !gone.panels[p] && held(L, gone, p) <= 1;
// screw s is free when its panel is on and no panel above it covers the hole.
// strict (used to build levels) ignores swinging: a level built that way only gets easier in play.
export function free(L, gone, s, strict = false) {
  const sc = L.screws[s]; if (gone.screws[s]) return false;
  for (let q = sc.p + 1; q < L.panels.length; q++) if (!gone.panels[q] && covers(L.panels[q], sc.x, sc.y) && (strict || !loose(L, gone, q))) return false;
  return true;
}
// The mug rules, shared by the game and the level checker.
// st = { mugs: [{ col, n }], queue: [col...], tray: [col...] }. Returns { to: 'mug'|'tray', done: [cols of filled mugs] }.
export function drop(st, col) {
  const done = [];
  let m = st.mugs.filter(m => m && m.col === col && m.n < MUG).sort((a, b) => b.n - a.n)[0], to = 'mug';
  if (m) m.n++; else { st.tray.push(col); to = 'tray'; }
  // full mugs leave, the next mug slides in and takes what waits on the tray
  let again = true;
  while (again) {
    again = false;
    st.mugs.forEach((m, i) => {
      if (m && m.n >= MUG) {
        done.push(m.col);
        const next = st.queue.shift();
        st.mugs[i] = next === undefined ? null : { col: next, n: 0 };
        const nm = st.mugs[i];
        if (nm) while (nm.n < MUG) { const k = st.tray.indexOf(nm.col); if (k < 0) break; st.tray.splice(k, 1); nm.n++; }
        again = true;
      }
    });
  }
  return { to, done };
}
export const startState = L => { const q = L.mugs.slice(); return { mugs: q.splice(0, ACTIVE).map(col => ({ col, n: 0 })), queue: q, tray: [] }; };

const HARD = { decaf: { panels: 10, cols: 4 }, drip: { panels: 13, cols: 5 }, double: { panels: 16 }, rage: { panels: 19, tray: 4 } };
export function makeLevel(d, lv) {
  const C = tune(CFG, HARD, d, lv);
  for (let attempt = 0; ; attempt++) {
    const r = rng(hash(`screw:${d}:${lv}:${attempt}`));
    const nPanels = C.panels;
    const panels = [], screws = [];
    for (let k = 0; k < nPanels; k++) {
      const len = 2 + ((r() * 3) | 0), horiz = r() < 0.5;
      const w = horiz ? len : 1 + (r() < 0.25 ? 1 : 0), h = horiz ? 1 + (r() < 0.25 ? 1 : 0) : len;
      const x = (r() * (W - w + 1)) | 0, y = (r() * (H - h + 1)) | 0;
      panels.push({ x, y, w, h, tone: (r() * 5) | 0 });
      // screws near the two ends, sometimes one more in the middle
      const ends = horiz ? [[x, y], [x + w - 1, y + h - 1]] : [[x, y], [x + w - 1, y + h - 1]];
      ends.forEach(([sx, sy]) => screws.push({ p: k, x: sx, y: sy }));
      if (len >= 4 && r() < 0.5) screws.push({ p: k, x: horiz ? x + 1 + ((r() * (w - 2)) | 0) : x, y: horiz ? y : y + 1 + ((r() * (h - 2)) | 0) });
    }
    // make the screw count a multiple of 3 by dropping extra middle or end screws from long panels
    while (screws.length % MUG) {
      const k = screws.findIndex((s, i) => screws.filter(t => t.p === s.p).length > 1 && i === screws.map(t => t.p).lastIndexOf(s.p));
      screws.splice(k < 0 ? screws.length - 1 : k, 1);
    }
    const L = { panels, screws, tray: C.tray };
    // a removal order: always take a free screw at random
    const gone = { screws: [], panels: [] }, order = [];
    while (order.length < screws.length) {
      const f = screws.map((_, s) => s).filter(s => free(L, gone, s, true));
      const s = f[(r() * f.length) | 0];
      order.push(s); gone.screws[s] = true;
      const p = screws[s].p; if (screws.every((t, i) => t.p !== p || gone.screws[i])) gone.panels[p] = true;
    }
    // colour the order mug by mug, then shuffle inside blocks of 6 so it is not too tidy
    const nMugs = screws.length / MUG, palette = shuffle(COLS.map((_, i) => i).slice(0, C.cols), r);
    const mugs = Array.from({ length: nMugs }, (_, i) => palette[i % C.cols]);
    shuffle(mugs, r);
    const seq = order.map((_, i) => mugs[(i / MUG) | 0]);
    for (let b = 0; b < seq.length; b += 6) { const part = shuffle(seq.slice(b, b + 6), r); part.forEach((c, k) => { seq[b + k] = c; }); }
    order.forEach((s, i) => { screws[s].col = seq[i]; });
    L.mugs = mugs; L.order = order;
    const peak = check(L);
    if ((peak >= 0 && peak <= C.tray - 2) || attempt > 40) { L.peak = peak; return L; }
  }
}
// Play the level's own order with the mug rules. Returns the most screws ever on the tray, or -1.
export function check(L) {
  const st = startState(L); let peak = 0;
  for (const s of L.order) { drop(st, L.screws[s].col); peak = Math.max(peak, st.tray.length); if (st.tray.length > L.tray) return -1; }
  return st.tray.length || st.mugs.some(Boolean) ? -1 : peak;
}
