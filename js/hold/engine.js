// Hold Your Rage engine: a duck slides over rolling hills of coffee foam.
// Hold to get heavy and dive, let go to fly. Land smoothly on a downhill to speed up.
// World units are pixels, y points down. Every level is checked by a simple autopilot.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const VW = 360, VH = 420, BASE = 300;
const CFG = {
  decaf: { len: 9000, amp: [50, 85], wid: [700, 1000], slack: 1.15 },
  drip: { len: 11000, amp: [65, 105], wid: [660, 960], slack: 1.05 },
  double: { len: 13000, amp: [80, 125], wid: [620, 920], slack: 0.9 },
  rage: { len: 15000, amp: [95, 145], wid: [580, 880], slack: 0.85 },
};
const AIR = 650, HEAVY = 2300, MINV = 150, MAXV = 1500;

// Hills: key points alternate valley and peak; the ground curves smoothly between them.
const HARD = { decaf: { len: 14400, amp: [65, 105], wid: [640, 940], slack: 1.05 }, drip: { len: 17600, amp: [80, 125], wid: [600, 900], slack: 0.95 }, double: { len: 20800, amp: [95, 145], wid: [560, 860], slack: 0.85 }, rage: { len: 24000, amp: [110, 165], wid: [520, 820], slack: 0.8 } };
export function makeHills(d, lv) {
  const C = tune(CFG, HARD, d, lv), r = rng(hash(`hold:${d}:${lv}`));
  const len = C.len, pts = [{ x: -400, y: BASE - 40 }, { x: 200, y: BASE - 60 }];
  let x = 200, up = false;
  while (x < len + 1200) {
    const w = C.wid[0] + r() * (C.wid[1] - C.wid[0]), a = C.amp[0] + r() * (C.amp[1] - C.amp[0]);
    x += w / 2; pts.push({ x, y: BASE + (up ? -a : a) }); up = !up;
  }
  return { pts, len };
}
function seg(H, x) {
  const p = H.pts; let lo = 0, hi = p.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (p[m].x <= x) lo = m; else hi = m - 1; }
  return lo;
}
export function ground(H, x) {
  const i = seg(H, x), a = H.pts[i], b = H.pts[i + 1], t = Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x)));
  return a.y + (b.y - a.y) * (1 - Math.cos(Math.PI * t)) / 2;
}
export function slope(H, x) {
  const i = seg(H, x), a = H.pts[i], b = H.pts[i + 1], w = b.x - a.x, t = Math.max(0, Math.min(1, (x - a.x) / w));
  return (b.y - a.y) * Math.PI * Math.sin(Math.PI * t) / (2 * w);
}
export function newRun(H) {
  return { H, x: 0, y: ground(H, 0) - 2, vx: 260, vy: 0, on: true, air: 0, t: 0, perfect: 0, bonks: 0, boost: 0, events: [] };
}
// One step of dt seconds. hold = the player's finger is down.
export function step(g, dt, hold) {
  const H = g.H, n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  g.t += dt;
  for (let k = 0; k < n; k++) {
    const grav = g.boost > 0 ? 280 : hold ? HEAVY : AIR;
    if (g.boost > 0) { g.boost -= h; g.vx += 260 * h; }
    g.vy += grav * h; g.x += g.vx * h; g.y += g.vy * h;
    const gy = ground(H, g.x);
    if (g.y >= gy) {
      const s = slope(H, g.x), nn = Math.hypot(1, s), tx = 1 / nn, ty = s / nn;
      let sp = g.vx * tx + g.vy * ty;
      if (!g.on && g.air > 0.3) {
        const c = sp / (Math.hypot(g.vx, g.vy) || 1);
        if (c > 0.9 && s > 0.05) { sp *= 1.12; g.perfect++; g.events.push('perfect'); }
        else if (c < 0.6) { sp *= 0.7; g.bonks++; g.events.push('bonk'); }
      }
      sp *= 1 - (hold && s < -0.05 ? 0.9 : 0.04) * h;
      sp = Math.max(MINV, Math.min(MAXV, sp));
      g.vx = sp * tx; g.vy = sp * ty; g.y = gy; g.on = true; g.air = 0;
    } else if (g.y < gy - 2) { g.on = false; g.air += h; }
    if (g.vx < MINV) g.vx = MINV;
  }
  if (g.x >= H.len) g.events.push('finish');
}
// The autopilot: dive onto downhills, ease off on uphills.
export function auto(g) {
  const s = slope(g.H, g.x);
  if (g.on) return s > 0.04;
  return slope(g.H, g.x + g.vx * 0.1) > 0;
}
export function botTime(H, pilot = auto, limit = 150) {
  const g = newRun(H);
  while (g.x < H.len && g.t < limit) { step(g, 1 / 60, pilot(g)); g.events.length = 0; }
  return g.t;
}
export function makeLevel(d, lv) {
  // The limit is measured against just holding all the time (easy levels allow that, hard ones
  // need real diving and flying) but never tighter than the autopilot needs.
  const C = tune(CFG, HARD, d, lv), H = makeHills(d, lv), bt = botTime(H), heavy = botTime(H, () => true);
  return { H, time: Math.ceil(Math.max(heavy * C.slack, bt * 1.1)), bot: bt, heavy };
}
