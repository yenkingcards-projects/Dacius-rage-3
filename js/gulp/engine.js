// Grinder Gulp engine: a coffee grinder hole slides around a big café block. Anything small
// enough that it slides over drops in, and the grinder grows. Ben (Dec 22 2026): a small floor was
// dull, so the floor is now a whole café block, many screens big, set out like a real place:
// tables with stools and treats, counters with machines and cups, lounges with sofas, a patio
// with plants and a street with delivery vans and a kiosk. The view follows the grinder and
// zooms out as it grows. Gulp enough of the block before the clock runs out: three bean marks.
// Levels grow with the difficulty and the level (ramp.js); an autopilot plays each one to set
// a fair clock.
import { rng, hash } from '../rng.js';
import { ramp, lerp } from '../ramp.js';

export const START = 16;
// What lies on the floor, smallest to biggest. r = radius in floor units (a phone screen shows
// about 340 units across at the start).
export const KINDS = [
  { id: 'bean', name: 'Bean', r: 6 },
  { id: 'sugar', name: 'Sugar cube', r: 8 },
  { id: 'cookie', name: 'Cookie', r: 11 },
  { id: 'cup', name: 'Cup', r: 14 },
  { id: 'donut', name: 'Donut', r: 17 },
  { id: 'croissant', name: 'Croissant', r: 20 },
  { id: 'plate', name: 'Plate', r: 24 },
  { id: 'chair', name: 'Stool', r: 29 },
  { id: 'table', name: 'Table', r: 36 },
  { id: 'plant', name: 'Plant', r: 44 },
  { id: 'sofa', name: 'Sofa', r: 54 },
  { id: 'machine', name: 'Espresso machine', r: 64 },
  { id: 'counter', name: 'Counter', r: 78 },
  { id: 'van', name: 'Delivery van', r: 96 },
  { id: 'kiosk', name: 'Coffee kiosk', r: 120 },
];
export const K = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
// The block, per difficulty: size in floor units at level 1 and at the top of the curve, how
// much of it must be gulped for each bean, and how roomy the clock is.
const BASE = {
  decaf: { w: [720, 960], h: [1080, 1400], marks: [[0.5, 0.75, 0.95], [0.6, 0.8, 0.97]], slack: [1.7, 1.45] },
  drip: { w: [860, 1140], h: [1260, 1680], marks: [[0.55, 0.78, 0.96], [0.65, 0.85, 0.98]], slack: [1.55, 1.35] },
  double: { w: [1000, 1320], h: [1480, 1960], marks: [[0.6, 0.82, 0.97], [0.7, 0.88, 0.99]], slack: [1.45, 1.28] },
  rage: { w: [1140, 1500], h: [1700, 2240], marks: [[0.65, 0.85, 0.98], [0.75, 0.9, 1]], slack: [1.35, 1.2] },
};
export function cfg(d, lv = 1) {
  const B = BASE[d] || BASE.decaf, t = Math.min(1, ramp(lv)), tt = ramp(lv);
  const snap = v => Math.round(v / 20) * 20;
  return { W: snap(lerp(...B.w, t)), H: snap(lerp(...B.h, t)), marks: B.marks[0].map((m, i) => +lerp(m, B.marks[1][i], t).toFixed(2)), slack: lerp(...B.slack, Math.min(1.15, tt)) };
}
// Can a grinder of radius R swallow item it right now?
export const fits = (R, it) => KINDS[it.k].r <= R * 0.86;
export function eats(h, it) {
  const r = KINDS[it.k].r;
  return fits(h.R, it) && Math.hypot(it.x - h.x, it.y - h.y) < h.R - r * 0.35;
}
// Gulping something grows the grinder by a share of its area.
export const GROW = 0.15;
export const grow = (R, it) => Math.sqrt(R * R + KINDS[it.k].r ** 2 * GROW);
// How much a thing counts toward the marks: its area, so a van is worth a lot of beans.
export const mass = it => KINDS[it.k].r ** 2;
// A bigger grinder moves faster, so crossing the block never drags.
export const speedOf = R => 200 + R * 2.2;
// How much floor the view shows across: zooms out as the grinder grows.
export const viewOf = (R, W) => Math.min(W, 300 + R * 6.5);

// One step for the grinder toward (tx, ty), kept on the floor.
export function steer(h, tx, ty, dt, speed, W, H) {
  const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy), m = speed * dt;
  if (d > m) { h.x += dx / d * m; h.y += dy / d * m; } else { h.x = tx; h.y = ty; }
  h.x = Math.max(h.R * 0.5, Math.min(W - h.R * 0.5, h.x)); h.y = Math.max(h.R * 0.5, Math.min(H - h.R * 0.5, h.y));
}
// Swallow everything the grinder covers. Returns the items eaten (by index).
export function gulp(h, items, gone, mul = 1) {
  const out = [], R = h.R * mul;
  for (let i = 0; i < items.length; i++) {
    if (gone[i]) continue;
    const it = items[i], r = KINDS[it.k].r;
    if (Math.abs(it.x - h.x) > R || Math.abs(it.y - h.y) > R) continue;
    if (r <= R * 0.86 && Math.hypot(it.x - h.x, it.y - h.y) < R - r * 0.35) { gone[i] = 1; h.R = grow(h.R, it); out.push(i); }
  }
  return out;
}
// The autopilot's next thing: the nearest one that fits, bigger things weighed as worth a detour.
export function nearest(h, items, gone) {
  let bi = -1, bd = Infinity;
  for (let i = 0; i < items.length; i++) if (!gone[i] && fits(h.R, items[i])) {
    const d = Math.hypot(items[i].x - h.x, items[i].y - h.y) / (1 + KINDS[items[i].k].r / 40);
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}
// Plays a floor with the autopilot. Returns { t, at: [seconds to reach each mark], share }.
export function simulate(L, limit = 400) {
  const h = { x: L.sx, y: L.sy, R: START }, gone = new Array(L.items.length).fill(0);
  const total = L.total, at = L.marks.map(() => Infinity);
  let t = 0, got = 0, left = L.items.length, tgt = -1;
  const dt = 1 / 20;
  while (left > 0 && t < limit) {
    if (tgt < 0 || gone[tgt]) tgt = nearest(h, L.items, gone);
    if (tgt < 0) break;
    steer(h, L.items[tgt].x, L.items[tgt].y, dt, speedOf(h.R), L.W, L.H);
    t += dt;
    for (const i of gulp(h, L.items, gone)) { got += mass(L.items[i]); left--; }
    L.marks.forEach((m, k) => { if (at[k] === Infinity && got >= m * total - 0.5) at[k] = t; });
  }
  return { t, at, share: got / total, R: h.R };
}

// ---- laying out the block ----
// Set pieces: each returns a list of things around (x, y). A tiny r() keeps each one different.
function tableSet(r, x, y, big) {
  const out = [[K.table, x, y]], n = 3 + ((r() * 2) | 0), a0 = r() * 6.28;
  for (let k = 0; k < n; k++) { const a = a0 + k * 6.28 / n; out.push([K.chair, x + Math.cos(a) * 68, y + Math.sin(a) * 68]); }
  // treats and cups around it, smaller things further out
  const small = [K.cup, K.plate, K.cookie, K.donut, K.croissant, K.sugar];
  for (let k = 0; k < 5 + (big ? 3 : 0); k++) { const a = r() * 6.28, d = 108 + r() * 34; out.push([small[(r() * small.length) | 0], x + Math.cos(a) * d, y + Math.sin(a) * d]); }
  return out;
}
function counterRow(r, x, y, w) {
  const out = [], n = Math.max(1, Math.floor(w / 170));
  for (let k = 0; k < n; k++) out.push([K.counter, x + (k + 0.5) * w / n, y]);
  for (let k = 0; k < n; k++) out.push([K.machine, x + (k + 0.5) * w / n + (r() - 0.5) * 30, y - 150]);
  // a line of cups and plates waiting on the near side
  for (let cx = x + 20; cx < x + w - 10; cx += 34) out.push([r() < 0.6 ? K.cup : K.plate, cx, y + 112 + (r() - 0.5) * 10]);
  return out;
}
function lounge(r, x, y) {
  const out = [[K.sofa, x - 70, y], [K.sofa, x + 70, y], [K.plant, x, y - 120]];
  for (let k = 0; k < 6; k++) out.push([[K.cookie, K.cup, K.donut][k % 3], x + (r() - 0.5) * 200, y + 95 + r() * 40]);
  return out;
}
function patio(r, x, y, w) {
  const out = [];
  for (let px = x; px < x + w; px += 120) out.push([K.plant, px + (r() - 0.5) * 20, y]);
  for (let px = x + 60; px < x + w - 40; px += 120) out.push([K.chair, px, y + (r() - 0.5) * 30]);
  return out;
}
// A winding trail of beans and sugar: a start that leads somewhere.
function trail(r, x, y, n) {
  const out = []; let a = r() * 6.28;
  for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 22; y += Math.sin(a) * 22; out.push([k % 4 === 3 ? K.sugar : K.bean, x, y]); }
  return out;
}

export function makeLevel(d, lv) {
  const C = cfg(d, lv), t = Math.min(1, ramp(lv));
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`gulp2:${d}:${lv}:${tryN}`)), W = C.W, H = C.H, sx = W / 2, sy = H / 2;
    const items = [], zones = [];
    // a spatial check so nothing overlaps
    const cell = 80, grid = new Map(), key = (gx, gy) => gx * 10007 + gy;
    const free = (k, x, y) => {
      const rr = KINDS[k].r;
      if (x < rr + 4 || y < rr + 4 || x > W - rr - 4 || y > H - rr - 4) return false;
      if (Math.hypot(x - sx, y - sy) < 46 + rr) return false; // the grinder starts in the clear
      const g0 = Math.floor((x - rr - 130) / cell), g1 = Math.floor((x + rr + 130) / cell), h0 = Math.floor((y - rr - 130) / cell), h1 = Math.floor((y + rr + 130) / cell);
      for (let gx = g0; gx <= g1; gx++) for (let gy = h0; gy <= h1; gy++) for (const o of grid.get(key(gx, gy)) || []) if (Math.hypot(o.x - x, o.y - y) < KINDS[o.k].r + rr + 3) return false;
      return true;
    };
    const put = (k, x, y) => {
      x = Math.round(x); y = Math.round(y);
      if (!free(k, x, y)) return false;
      const it = { k, x, y, a: Math.round(r() * 628) / 100 };
      items.push(it); const g = key(Math.floor(x / cell), Math.floor(y / cell));
      if (!grid.has(g)) grid.set(g, []); grid.get(g).push(it);
      return true;
    };
    const set = list => list.forEach(([k, x, y]) => put(k, x, y));
    // Rooms, top to bottom: the street (big things), the café counter, the dining room with
    // lounges, then the patio. Harder blocks get more of everything and the big pieces.
    const street = d !== 'decaf' || t > 0.45, kiosk = d === 'rage' || (d === 'double' && t > 0.4);
    let y0 = 30;
    if (street) {
      const sh = 280; zones.push({ kind: 'street', x: 0, y: 0, w: W, h: sh });
      const kx = W * (0.25 + r() * 0.5);
      if (kiosk) put(K.kiosk, kx, 145);
      const vans = Math.max(1, Math.round(W / 420 + t));
      for (let k = 0; k < vans; k++) { const vx = (k + 0.5) * W / vans + (r() - 0.5) * 60; if (!put(K.van, vx, 150) && kiosk) put(K.van, vx < kx ? vx - 60 : vx + 60, 150); }
      for (let px = 40; px < W; px += 90) put(K.sugar, px, 30 + r() * 10);
      y0 = sh + 20;
    }
    // the counter
    const ch = 330; zones.push({ kind: 'counter', x: 0, y: y0, w: W, h: ch });
    if (d !== 'decaf' || t > 0.2) set(counterRow(r, 60, y0 + 190, W - 120));
    else for (let cx = 60; cx < W - 40; cx += 36) put(K.cup, cx, y0 + 250);
    y0 += ch;
    // the dining room: a grid of table sets with lounges mixed in
    const pat = 210, dh = H - y0 - pat; zones.push({ kind: 'dining', x: 0, y: y0, w: W, h: dh });
    const cols = Math.max(2, Math.floor(W / 300)), rows = Math.max(2, Math.floor(dh / 300));
    for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
      const x = (gx + 0.5) * W / cols + (r() - 0.5) * 50, y = y0 + (gy + 0.5) * dh / rows + (r() - 0.5) * 50;
      if (Math.hypot(x - sx, y - sy) < 170) continue; // the start spot gets a trail instead
      if (r() < 0.22 + 0.15 * t && d !== 'decaf') set(lounge(r, x, y)); else set(tableSet(r, x, y, t > 0.5));
    }
    y0 += dh;
    zones.push({ kind: 'patio', x: 0, y: y0, w: W, h: pat });
    set(patio(r, 70, y0 + 120, W - 140));
    // trails from the start spot, and crumbs everywhere so the grinder can always grow
    for (let k = 0; k < 4; k++) set(trail(r, sx, sy, 14 + ((r() * 8) | 0)));
    const crumbs = Math.round(W * H / 9000);
    for (let k = 0; k < crumbs * 3 && items.length < 1400; k++) put([K.bean, K.sugar, K.cookie, K.bean][(r() * 4) | 0], r() * W, r() * H);
    items.sort((a, b) => a.k - b.k);
    const total = items.reduce((a, it) => a + mass(it), 0);
    const L = { W, H, sx, sy, items, zones, total, marks: C.marks };
    const s = simulate(L);
    if (s.at[2] === Infinity && tryN < 12) continue;
    // the clock: the autopilot's time to the last mark, with room to spare for a person
    const need = isFinite(s.at[2]) ? s.at[2] : s.t;
    L.time = Math.ceil(need * C.slack) + 12;
    L.bot = Math.round(need);
    return L;
  }
}
// How much of the floor (0 to 1) is gulped, from the gone list.
export const shareOf = (L, gone) => L.items.reduce((a, it, i) => a + (gone[i] ? mass(it) : 0), 0) / L.total;
