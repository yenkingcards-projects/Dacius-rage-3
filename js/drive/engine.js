// Drive-Thru Rage engine: the drive-thru lot is jammed. Each car only drives the way it faces.
// Tap a car with a clear road ahead and it zooms out to the pickup window.
// Levels are built backwards: each new car is parked where its road out is clear of the cars
// already there, so taking them out newest-first always works.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const DIRS = { u: [-1, 0], d: [1, 0], l: [0, -1], r: [0, 1] };
const CFG = {
  decaf: { w: 5, h: 6, fill: 0.55, vans: 0, slack: 6 },
  drip: { w: 6, h: 7, fill: 0.62, vans: 0.15, slack: 4 },
  double: { w: 6, h: 8, fill: 0.68, vans: 0.25, slack: 3 },
  rage: { w: 7, h: 9, fill: 0.72, vans: 0.3, slack: 2 },
};
export const COLORS = ['#e8402a', '#3a7ae0', '#f2c03a', '#4ab040', '#d84a80', '#9a5ae0', '#f08a2a', '#2ab0b0'];

export function cellsOf(c) { const out = []; for (let k = 0; k < c.len; k++) out.push(c.horiz ? [c.r, c.c + k] : [c.r + k, c.c]); return out; }
function occ(cars, w, h, skip = -1) {
  const o = new Array(w * h).fill(-1);
  cars.forEach((c, i) => { if (i !== skip && !c.gone) for (const [r, cc] of cellsOf(c)) o[r * w + cc] = i; });
  return o;
}
// The cells a car drives through on its way out of the lot.
export function road(c, w, h) {
  const [dr, dc] = DIRS[c.dir], cells = cellsOf(c), out = [];
  let [r, cc] = dr > 0 || dc > 0 ? cells[cells.length - 1] : cells[0];
  for (;;) { r += dr; cc += dc; if (r < 0 || r >= h || cc < 0 || cc >= w) return out; out.push([r, cc]); }
}
// Which car (index) blocks car i, or -1 if its road is clear.
export function blocker(L, i) {
  const o = occ(L.cars, L.w, L.h, i);
  for (const [r, c] of road(L.cars[i], L.w, L.h)) if (o[r * L.w + c] >= 0) return o[r * L.w + c];
  return -1;
}
export const free = (L, i) => !L.cars[i].gone && blocker(L, i) < 0;
export const left = L => L.cars.filter(c => !c.gone).length;

const HARD = { decaf: { w: 6, h: 7, fill: 0.66, vans: 0.15, slack: 4 }, drip: { h: 8, fill: 0.72, vans: 0.25, slack: 3 }, double: { w: 7, h: 9, fill: 0.76, vans: 0.3, slack: 2 }, rage: { fill: 0.8, vans: 0.35, slack: 1 } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);
export function makeLevel(d, lv) {
  const C = cfg(d, lv), r = rng(hash(`drive:${d}:${lv}`));
  const w = C.w, h = C.h, target = Math.floor(w * h * Math.min(0.8, C.fill)), cars = [];
  let used = 0;
  for (let tries = 0; tries < 4000 && used < target; tries++) {
    const horiz = r() < 0.5, len = r() < C.vans ? 3 : 2;
    const car = { r: (r() * (horiz ? h : h - len + 1)) | 0, c: (r() * (horiz ? w - len + 1 : w)) | 0, len, horiz, dir: horiz ? (r() < 0.5 ? 'l' : 'r') : (r() < 0.5 ? 'u' : 'd'), col: (r() * COLORS.length) | 0, gone: false };
    const o = occ(cars, w, h);
    if (cellsOf(car).some(([y, x]) => o[y * w + x] >= 0)) continue;
    // its road out has to be clear right now
    if (road(car, w, h).some(([y, x]) => o[y * w + x] >= 0)) continue;
    // and it must not face straight at a car that faces it back on the same line (looks silly)
    cars.push(car); used += car.len;
  }
  const order = cars.map((_, i) => i).reverse();
  return { w, h, cars, order, moves: cars.length + C.slack };
}
// Check a level by driving its cars out in the given order.
export function check(L, order = L.order) {
  const T = { ...L, cars: L.cars.map(c => ({ ...c })) };
  for (const i of order) { if (!free(T, i)) return false; T.cars[i].gone = true; }
  return left(T) === 0;
}
// For Rage: the car whose towing frees the most other cars.
export function bestTow(L) {
  let best = -1, bs = -1;
  L.cars.forEach((c, i) => {
    if (c.gone) return;
    c.gone = true;
    const n = L.cars.filter((_, j) => j !== i && free(L, j)).length;
    c.gone = false;
    const sc = n * 10 - (free(L, i) ? 5 : 0);
    if (sc > bs) { bs = sc; best = i; }
  });
  return best;
}
