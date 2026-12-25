// Brick Rage: slide Dacius's saucer to bounce a coffee bean into the sugar cubes.
// The court is one canvas; the header numbers update in place.
import { S, save } from '../save.js';
import { BW, BH, PY, R, makeLevel, newGame, launch, step, left, paddleW, autopilot } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: '5 beans, slow and wide', drip: '4 beans, a few double cups', double: '3 beans, faster, tin cans', rage: '3 beans, fast, lots of tins' };
const LIVES = { decaf: 5, drip: 4, double: 3, rage: 3 };
const ORDERS = ['Sugar crash!', 'Cubes demolished!', 'Clean sweep!', 'Brick-tastic!', 'Smash brewed!'];
const SAYS = ['GRR! FIREBALL BEAN!', 'RAAAGE! Hot bean coming through!', 'Hmph! Burn right through them.'];

let root = null, goHome = null, el = {}, cur = null, g = null, ctx = null, last = 0, raf = 0, hud = {}, held = false, busy = false;
const G = () => store('brick');

export function hasBrick() { const c = S.brick && S.brick.cur; return !!(c && !c.won); }
export function brickInfo() { const c = S.brick.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.lives} bean${c.lives === 1 ? '' : 's'} left`; }

export function openBrick(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasBrick()) show();
  else pickBrick();
}
function pickBrick() { diffSheet('Brick Rage', 'brick', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, hp: L.bricks.map(b => b.hp), lives: LIVES[d] || 3, lost: 0, used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'brick'; save();
  const L = makeLevel(cur.d, cur.lv);
  L.bricks.forEach((b, i) => { b.hp = cur.hp[i] ?? b.hp; });
  g = newGame(L, cur.lives); g.lost = cur.lost;
  busy = false; hud = {};
  build(); paint(); draw();
  cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(loop);
}

function build() {
  root.innerHTML = `
  <div class="scr brick">
    ${levelHead('Brick Rage', cur.d, cur.lv)}
    <div class="goal"><span><small>Sugar cubes left</small><b class="bl">0</b></span><em><b class="bv">0</b><small>beans</small></em></div>
    <div class="pstage bstage"><canvas class="court" width="${BW * 2}" height="${BH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Slide to move the saucer. Tap to launch the bean.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.bstage'), court: q('.court'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.bl'), lives: q('.bv'), tip: q('.tip') };
  ctx = el.court.getContext('2d');
  q('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Brick Rage', pickBrick, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  const at = e => { const r = el.court.getBoundingClientRect(); return r.width ? (e.clientX - r.left) * BW / r.width : g.px; };
  el.court.addEventListener('pointerdown', e => { held = true; g.px = at(e); try { el.court.setPointerCapture(e.pointerId); } catch { /* old browsers */ } });
  el.court.addEventListener('pointermove', e => { if (held || e.pointerType === 'mouse') g.px = at(e); });
  el.court.addEventListener('pointerup', () => { held = false; if (!cur.won && !busy && g.balls.some(b => b.stuck)) { launch(g); el.tip.classList.add('gone'); sfx.tap(); } });
  el.court.addEventListener('pointercancel', () => { held = false; });
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function loop(t) {
  if (!el.court || !el.court.isConnected) { stop(); return; }
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
  if (dt && !cur.won && !busy) tick(dt);
  draw();
  raf = requestAnimationFrame(loop);
}
// Run the court forward by dt seconds and react to what happened.
function tick(dt, rand) {
  step(g, dt, rand);
  // juice: a short glowing trail behind each bean, and bits off every broken brick
  for (const b of g.balls) { const t = b.trail || (b.trail = []); if (!b.stuck) t.unshift([b.x, b.y]); if (t.length > 13 || b.stuck) t.pop(); }
  for (const br of (g.broke || []).splice(0)) {
    const c = br.kind === 'cup' ? PAL.cup1 : br.tint || PAL.ball;
    if (el.court) { const [sx, sy] = fx.onCanvas(el.court, br.x + br.w / 2, br.y + br.h / 2, BW, BH); fx.burst(sx, sy, { n: 7, c, v: 210 }); }
    for (let i = 0; i < 7; i++) bits.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 180, t: 1, c });
  }
  if (bits.length) { for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; p.t -= dt * 2.2; } bits = bits.filter(p => p.t > 0); if (bits.length > 80) bits.splice(0, bits.length - 80); }
  if (!g.events.length) return;
  const ev = g.events.splice(0);
  let broke = false;
  for (const e of ev) {
    if (e === 'break') { broke = true; sfx.place(); }
    else if (e === 'hit') sfx.tap();
    else if (e === 'paddle') sfx.tap();
    else if (e.startsWith('drop:')) { sfx.good(); toast(e === 'drop:wide' ? 'Big saucer!' : 'Triple bean!', 1000); }
    else if (e === 'lose') { sfx.wrong(); buzz(60); toast(`Dropped a bean! ${g.lives} left.`, 1200); }
    else if (e === 'over') over();
    else if (e === 'clear') win();
  }
  if (broke || ev.includes('lose')) { cur.hp = g.bricks.map(b => b.hp); cur.lives = g.lives; cur.lost = g.lost; save(); }
  paint();
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  set('left', left(g)); set('lives', g.lives);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}

// ---- drawing ----
// Colours the tests check for contrast: the ball must pop off the counter.
export const PAL = { bgTop: '#34204a', bg: '#150c22', ball: '#fff1c4', fire: '#ffb02a', cup2: '#e8703a', cup1: '#f6b47a', steel: '#b8c2cc' };
let bits = [];
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// The back wall: a night skyline behind glass, painted once.
let wallPic = null;
function nightWall() {
  const c = document.createElement('canvas'); c.width = BW * 2; c.height = BH * 2; const x = c.getContext('2d'); x.scale(2, 2);
  const bg = x.createLinearGradient(0, 0, 0, BH); bg.addColorStop(0, PAL.bgTop); bg.addColorStop(.7, PAL.bg); bg.addColorStop(1, '#2a1230'); x.fillStyle = bg; x.fillRect(0, 0, BW, BH);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,240,255,${.08 + (i * 37 % 10) / 40})`; x.fillRect(i * 97 % BW, i * 53 % (BH * .7), 1.4, 1.4); }
  for (let k = 0, bx = -8; bx < BW; k++) {
    const w = 26 + (k * 41) % 30, h = 60 + (k * 67) % 110; x.fillStyle = k % 2 ? '#1c1030' : '#22143a'; x.fillRect(bx, BH - h, w, h);
    for (let wy = BH - h + 8; wy < BH - 6; wy += 11) for (let wx = bx + 5; wx < bx + w - 5; wx += 8) if ((wx * 7 + wy * 13 + k) % 5 < 2) { x.fillStyle = ['rgba(255,190,110,.3)', 'rgba(255,120,170,.26)', 'rgba(110,210,255,.26)'][(wx + wy | 0) % 3]; x.fillRect(wx, wy, 3.4, 5); }
    bx += w + 2;
  }
  return c;
}
// a soft pool of light, squashed by k
function lamp(x, y, r, c, a, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, k); const q = ctx.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`);
  ctx.fillStyle = q; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
}
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  if (!wallPic) wallPic = nightWall();
  if (wallPic) ctx.drawImage(wallPic, 0, 0, BW, BH); else { ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, BW, BH); }
  ctx.lineWidth = 2; ctx.strokeStyle = '#20140c';
  for (const b of g.bricks) {
    if (b.hp <= 0) continue;
    if (b.kind === 'steel') {
      ctx.fillStyle = PAL.steel; rr(b.x, b.y, b.w, b.h, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c8d0d8'; ctx.fillRect(b.x + 3, b.y + 4, b.w - 6, 3); ctx.fillRect(b.x + 3, b.y + b.h - 7, b.w - 6, 3);
    } else if (b.kind === 'cup') {
      ctx.fillStyle = b.hp > 1 ? PAL.cup2 : PAL.cup1; rr(b.x, b.y, b.w, b.h, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f4e4cc'; ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, 4);
      if (b.hp === 1) { ctx.beginPath(); ctx.moveTo(b.x + b.w * 0.4, b.y + 2); ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.6); ctx.lineTo(b.x + b.w * 0.42, b.y + b.h - 2); ctx.stroke(); }
    } else {
      ctx.fillStyle = b.tint; rr(b.x, b.y, b.w, b.h, 5); ctx.fill();
      // sugar shine: a bright top, a shaded foot and a glint
      ctx.fillStyle = 'rgba(255,255,255,.38)'; rr(b.x + 2, b.y + 2, b.w - 4, b.h * 0.42, 4); ctx.fill();
      ctx.fillStyle = 'rgba(60,20,60,.2)'; ctx.fillRect(b.x + 2, b.y + b.h - 5, b.w - 4, 4);
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(b.x + 5, b.y + 4, b.w * 0.24, 2.4);
      rr(b.x, b.y, b.w, b.h, 5); ctx.stroke();
    }
  }
  for (const d of g.drops) {
    ctx.fillStyle = d.kind === 'wide' ? '#7ad0ff' : '#ffd23a'; ctx.beginPath(); ctx.arc(d.x, d.y, 10, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#20140c'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.kind === 'wide' ? '<>' : 'x3', d.x, d.y + 1);
  }
  // the saucer, with a pool of light under it
  const pw = paddleW(g);
  ctx.globalCompositeOperation = 'lighter'; lamp(g.px, PY + 9, pw, '255,150,80', .5, .36); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff8ec'; ctx.beginPath(); ctx.ellipse(g.px, PY + 6, pw / 2, 9, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8d4b4'; ctx.beginPath(); ctx.ellipse(g.px, PY + 4, pw / 3.2, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d63a2a'; ctx.fillRect(g.px - pw / 2 + 6, PY + 9, pw - 12, 3);
  // the beans
  // the beans: a bright glowing bean with a dark edge so it never hides on the dark counter
  for (const b of g.balls) {
    fx.ribbon(ctx, b.trail || [], R * 2.6, g.fire > 0 ? '255,120,30' : '255,200,130', g.fire > 0 ? .95 : .6);
    ctx.globalCompositeOperation = 'lighter';
    lamp(b.x, b.y, R * (g.fire > 0 ? 5 : 3.6), g.fire > 0 ? '255,120,30' : '255,215,150', .5, 1); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g.fire > 0 ? 'rgba(255,140,40,.55)' : 'rgba(255,242,200,.35)'; ctx.beginPath(); ctx.arc(b.x, b.y, R + 5, 0, 7); ctx.fill();
    ctx.fillStyle = g.fire > 0 ? PAL.fire : PAL.ball; ctx.beginPath(); ctx.ellipse(b.x, b.y, R, R * 0.8, Math.atan2(b.vy, b.vx), 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x - R * 0.6, b.y); ctx.quadraticCurveTo(b.x, b.y - 3, b.x + R * 0.6, b.y); ctx.stroke();
  }
  // brick bits flying off
  for (const p of bits) { ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = p.c; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); }
  ctx.globalAlpha = 1;
}

function restart() {
  if (busy) return;
  const L = makeLevel(cur.d, cur.lv);
  Object.assign(cur, { hp: L.bricks.map(b => b.hp), lives: LIVES[cur.d] || 3, lost: 0, won: false });
  g = newGame(L, cur.lives); hud = {}; sfx.tap(); save(); paint();
}
function over() {
  cur.lives = 0;
  if (!cur.used) { toast('Out of beans! Tap Rage for one last fireball.', 3000); return; }
  cur.won = true; save();
  setTimeout(() => el.court.isConnected && loseCard(root, 'Out of beans!', `${left(g)} sugar cubes were left standing.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 500);
}
// Rage: the bean catches fire and burns straight through sugar for 6 seconds.
// Out of beans, it brings one back first.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (!g.balls.length) { g.lives = 1; cur.lives = 1; g.balls = [{ x: g.px, y: PY - R - 2, vx: 0, vy: 0, stuck: true }]; }
    g.fire = full ? 10 : 6; launch(g);
    // FULL RAGE: three fire beans
    if (full) { const src = g.balls[0], sp = Math.hypot(src.vx, src.vy) || g.speed; for (const a of [-2.1, -1.05]) g.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, stuck: false }); }
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (g.lost === 0 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, lost = g.lost;
  const ducks = finishLevel('brick', d, lv, beans);
  setTimeout(() => {
    if (!el.court.isConnected) return;
    winCard(root, { title: pick(ORDERS), line: lost ? `${lost} bean${lost === 1 ? '' : 's'} dropped` : 'Not one bean dropped', beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 500);
}
// Test hook: play the court for some seconds with a steady hand, or by autopilot.
export function brickSim(sec, auto = true, rand) {
  for (let t = 0; t < sec && !cur.won; t += 1 / 60) {
    if (auto) { autopilot(g); if (g.balls.some(b => b.stuck)) launch(g, rand); }
    tick(1 / 60, rand);
    if (!g.balls.length) break;
  }
  return { left: left(g), lives: g.lives, won: cur.won, fire: g.fire };
}
export const brickGame = () => g;

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openBrick, has: hasBrick, info: brickInfo };
