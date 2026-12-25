// Brick Rage engine: a coffee bean bounces off Dacius's saucer and smashes sugar cubes.
// Everything is in a 360 x 540 box; the game scales it to the screen.
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const BW = 360, BH = 540, PY = 500, R = 7;
const CFG = {
  decaf: { rows: 4, speed: 250, pw: 86, cups: 0, steel: 0 },
  drip: { rows: 5, speed: 290, pw: 78, cups: 0.15, steel: 0 },
  double: { rows: 6, speed: 330, pw: 72, cups: 0.3, steel: 0.05 },
  rage: { rows: 7, speed: 370, pw: 66, cups: 0.4, steel: 0.1 },
};
export const COLS = 8;
const TINTS = ['#fff8ec', '#ffc0d4', '#bfe0ff', '#fff0a0', '#c8f0b8', '#e4cfff', '#ffd8b0'];
const HARD = { decaf: { rows: 8, speed: 310, pw: 78, cups: 0.1 }, drip: { rows: 9, speed: 350, pw: 70, cups: 0.25, steel: 0.05 }, double: { rows: 10, speed: 390, pw: 64, cups: 0.35, steel: 0.1 }, rage: { rows: 10, speed: 430, pw: 58, cups: 0.45, steel: 0.15 } };
export function makeLevel(d, lv) {
  const C = tune(CFG, HARD, d, lv), r = rng(hash(`brick:${d}:${lv}`));
  const rows = Math.min(10, C.rows), bricks = [];
  const bw = (BW - 20) / COLS, bh = 20;
  // a mirrored pattern so every level looks designed
  for (let y = 0; y < rows; y++) for (let x = 0; x < COLS / 2; x++) {
    const hole = r() < 0.16 + (lv % 3 === 0 ? 0.1 : 0);
    if (hole) continue;
    const t = r(), kind = t < C.steel ? 'steel' : t < C.steel + C.cups ? 'cup' : 'cube';
    const tint = TINTS[(y + (lv % 4)) % TINTS.length];
    for (const xx of [x, COLS - 1 - x]) bricks.push({ x: 10 + xx * bw, y: 60 + y * (bh + 4), w: bw - 4, h: bh, kind, hp: kind === 'cup' ? 2 : 1, tint });
  }
  if (!bricks.some(b => b.kind !== 'steel')) bricks.push({ x: 10, y: 60, w: bw - 4, h: bh, kind: 'cube', hp: 1, tint: TINTS[0] });
  return { bricks, speed: C.speed, pw: C.pw };
}
export function newGame(L, lives = 3) {
  return { bricks: L.bricks.map(b => ({ ...b })), speed: L.speed, pw: L.pw, px: BW / 2, balls: [{ x: BW / 2, y: PY - R - 2, vx: 0, vy: 0, stuck: true }], drops: [], lives, lost: 0, fire: 0, wide: 0, hits: 0, events: [] };
}
export const left = g => g.bricks.filter(b => b.kind !== 'steel' && b.hp > 0).length;
export const paddleW = g => g.pw * (g.wide > 0 ? 1.5 : 1);
export function launch(g, rand = Math.random) {
  for (const b of g.balls) if (b.stuck) { const a = -Math.PI / 2 + (rand() - 0.5) * 0.6; b.vx = Math.cos(a) * g.speed; b.vy = Math.sin(a) * g.speed; b.stuck = false; }
}
// Advance by dt seconds. Pushes events: 'hit', 'break', 'paddle', 'lose', 'drop:wide', 'drop:multi', 'clear', 'over'.
export function step(g, dt, rand = Math.random) {
  const n = Math.ceil(dt / (1 / 240)), h = dt / n;
  for (let k = 0; k < n; k++) tick(g, h, rand);
  g.fire = Math.max(0, g.fire - dt); g.wide = Math.max(0, g.wide - dt);
}
function tick(g, h, rand) {
  const pw = paddleW(g);
  g.px = Math.max(pw / 2, Math.min(BW - pw / 2, g.px));
  for (const b of g.balls) {
    if (b.stuck) { b.x = g.px; b.y = PY - R - 2; continue; }
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
    if (b.x > BW - R) { b.x = BW - R; b.vx = -Math.abs(b.vx); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
    // saucer: the further from the middle, the steeper the bounce
    if (b.vy > 0 && b.y + R >= PY && b.y + R <= PY + 14 && Math.abs(b.x - g.px) <= pw / 2 + R) {
      const off = Math.max(-1, Math.min(1, (b.x - g.px) / (pw / 2))), a = -Math.PI / 2 + off * 1.05;
      const sp = Math.min(g.speed * 1.35, Math.hypot(b.vx, b.vy) * 1.01);
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = PY - R; g.events.push('paddle');
    }
    for (const br of g.bricks) {
      if (br.hp <= 0) continue;
      const cx = Math.max(br.x, Math.min(b.x, br.x + br.w)), cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
      const dx = b.x - cx, dy = b.y - cy;
      if (dx * dx + dy * dy > R * R) continue;
      const pass = g.fire > 0 && br.kind !== 'steel';
      if (!pass) {
        const ox = Math.min(b.x + R - br.x, br.x + br.w - (b.x - R)), oy = Math.min(b.y + R - br.y, br.y + br.h - (b.y - R));
        if (ox < oy) { b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); } else { b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
      }
      if (br.kind === 'steel') { g.events.push('hit'); break; }
      br.hp = pass ? 0 : br.hp - 1; g.hits++;
      if (br.hp <= 0) {
        g.events.push('break'); (g.broke || (g.broke = [])).push(br);
        if (rand() < 0.12) g.drops.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: rand() < 0.5 ? 'wide' : 'multi' });
      } else g.events.push('hit');
      if (!pass) break;
    }
    // keep the bean from going flat
    if (Math.abs(b.vy) < g.speed * 0.25) { b.vy = (b.vy < 0 ? -1 : 1) * g.speed * 0.25; }
  }
  const before = g.balls.length;
  g.balls = g.balls.filter(b => b.y < BH + R);
  if (before && !g.balls.length) {
    g.lives--; g.lost++; g.fire = 0; g.wide = 0; g.drops = [];
    g.events.push(g.lives > 0 ? 'lose' : 'over');
    if (g.lives > 0) g.balls = [{ x: g.px, y: PY - R - 2, vx: 0, vy: 0, stuck: true }];
  }
  for (const d of g.drops) {
    d.y += 120 * h;
    if (d.y >= PY - 6 && d.y <= PY + 10 && Math.abs(d.x - g.px) <= pw / 2 + 8) {
      d.y = BH + 50;
      if (d.kind === 'wide') g.wide = 12;
      else { const src = g.balls.find(b => !b.stuck) || g.balls[0]; if (src) for (const s of [-0.5, 0.5]) { const sp = Math.hypot(src.vx, src.vy) || g.speed, a = Math.atan2(src.vy || -1, src.vx) + s; g.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, stuck: false }); } }
      g.events.push('drop:' + d.kind);
    }
  }
  g.drops = g.drops.filter(d => d.y < BH + 20);
  if (!left(g) && !g.done) { g.done = true; g.events.push('clear'); }
}
// Autopilot used by the tests: keep the saucer under the lowest falling bean.
export function autopilot(g) {
  const b = g.balls.filter(b => !b.stuck && b.vy > 0).sort((a, c) => c.y - a.y)[0] || g.balls[0];
  if (b) g.px = b.x + ((b.x * 7) % 11 - 5);
}
