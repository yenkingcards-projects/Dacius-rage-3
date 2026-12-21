// Grinder Gulp engine: a coffee grinder hole slides around the café floor. Anything small
// enough that it slides over drops in, and the grinder grows. Gulp everything before the
// timer runs out. Levels are scattered with no two things overlapping, smallest first in
// number, and an autopilot plays each one to set a fair time.
import { rng, hash } from '../rng.js';

export const FW = 360, FH = 540;
export const START = 16, SPEED = 300;
// What lies on the floor, smallest to biggest. r = radius on the 360 x 540 floor.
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
];
const CFG = {
  decaf: { top: 4, n: [18, 12, 8, 5, 2], slack: 3.2 },
  drip: { top: 5, n: [18, 12, 8, 6, 4, 2], slack: 2.8 },
  double: { top: 7, n: [18, 14, 9, 6, 4, 3, 2, 1], slack: 2.5 },
  rage: { top: 9, n: [20, 14, 10, 7, 5, 3, 3, 2, 1], slack: 2.2 },
};
export const cfg = d => CFG[d] || CFG.decaf;
// Can a grinder of radius R swallow item it right now?
export const fits = (R, it) => KINDS[it.k].r <= R * 0.86;
export function eats(h, it) {
  const r = KINDS[it.k].r;
  return fits(h.R, it) && Math.hypot(it.x - h.x, it.y - h.y) < h.R - r * 0.35;
}
// Gulping something grows the grinder by a share of its area.
export const grow = (R, it) => Math.sqrt(R * R + KINDS[it.k].r ** 2 * 0.3);

// One step for the grinder toward (tx, ty): at most SPEED px a second, kept on the floor.
export function steer(h, tx, ty, dt, speed = SPEED) {
  const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy), m = speed * dt;
  if (d > m) { h.x += dx / d * m; h.y += dy / d * m; } else { h.x = tx; h.y = ty; }
  h.x = Math.max(h.R * 0.5, Math.min(FW - h.R * 0.5, h.x)); h.y = Math.max(h.R * 0.5, Math.min(FH - h.R * 0.5, h.y));
}
// Swallow everything the grinder covers. Returns the items eaten (by index).
export function gulp(h, items, gone) {
  const out = [];
  // biggest first, so a grinder that just grew can't skip a thing it reaches this frame
  for (let i = 0; i < items.length; i++) if (!gone[i] && eats(h, items[i])) { gone[i] = 1; h.R = grow(h.R, items[i]); out.push(i); }
  return out;
}
// The autopilot: head for the nearest thing that fits. Returns seconds to clear, or Infinity.
export function nearest(h, items, gone) {
  let bi = -1, bd = Infinity;
  for (let i = 0; i < items.length; i++) if (!gone[i] && fits(h.R, items[i])) { const d = Math.hypot(items[i].x - h.x, items[i].y - h.y); if (d < bd) { bd = d; bi = i; } }
  return bi;
}
export function simulate(L, limit = 300) {
  const h = { x: FW / 2, y: FH / 2, R: START }, gone = new Array(L.items.length).fill(0);
  let t = 0, left = L.items.length;
  const dt = 1 / 30;
  while (left > 0 && t < limit) {
    const i = nearest(h, L.items, gone);
    if (i < 0) return Infinity;
    steer(h, L.items[i].x, L.items[i].y, dt);
    left -= gulp(h, L.items, gone).length; t += dt;
  }
  return left ? Infinity : t;
}

export function makeLevel(d, lv) {
  const C = cfg(d);
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`gulp:${d}:${lv}:${tryN}`)), items = [];
    for (let k = C.n.length - 1; k >= 0; k--) {
      for (let q = 0; q < C.n[k]; q++) {
        const rr = KINDS[k].r;
        for (let t = 0; t < 80; t++) {
          const x = rr + 6 + r() * (FW - 2 * rr - 12), y = rr + 6 + r() * (FH - 2 * rr - 12);
          // keep the middle clear where the grinder starts, and leave room between things
          if (Math.hypot(x - FW / 2, y - FH / 2) < 40 + rr) continue;
          if (items.some(o => Math.hypot(o.x - x, o.y - y) < KINDS[o.k].r + rr + 4)) continue;
          items.push({ k, x: Math.round(x), y: Math.round(y), a: Math.round(r() * 628) / 100 });
          break;
        }
      }
    }
    // small things first in the list (they're checked first each frame)
    items.sort((a, b) => a.k - b.k);
    const L = { items };
    const t = simulate(L);
    if (!isFinite(t) && tryN < 30) continue;
    L.par = Math.ceil(t * 1.8) + 4; // seconds for the time bean
    L.time = Math.ceil(t * C.slack) + 10;
    return L;
  }
}
