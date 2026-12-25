// Foam Pop: syrup bubbles foam up in a big café cup. Aim the frother at the bottom, let go to
// shoot a bubble. Three or more of a colour pop, and anything left hanging drops. On harder cups
// the foam creeps down after a few shots that pop nothing. Don't let it reach the line.
import { S, save } from '../save.js';
import { FW, FH, R, SX, SY, LINE, COLORS, makeLevel, newGame, nextColor, trace, place, settle, spilled, count, colorsLeft, xy, blast } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { once, glow as lamp, ball, noise, skin } from '../paint.js';
import * as glow from '../fx.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Four syrups, the foam stays put', drip: 'Five syrups, the foam creeps down', double: 'More foam, it creeps sooner', rage: 'Six syrups, a full cup' };
const WINS = ['Cup cleared!', 'Foam-tastic!', 'Pop goes the latte!', 'Bubble rage!'];
const SAYS = ["Class, today's word is POP!", "A well-placed edit clears those bottom lines.", "Consider this a very enthusiastic revision."];
const BIG = ['Big pop!', 'Foam avalanche!', 'Splash!', 'Huge drop!'];
// Colours the contrast test checks: every syrup bubble stands out on the dark cup.
export const PAL = { cup: '#2a1a0e', cupHi: '#4a3020', line: '#ff6a4a', ink: '#20140c', bubbles: COLORS, aim: '#fff1d6' };
const MIN = -Math.PI + 0.18, MAX = -0.18;

let root = null, goHome = null, el = {}, cur = null, L = null, g = null, ctx = null, raf = 0, last = 0, busy = false;
let aim = -Math.PI / 2, aiming = false, shot = null, fx = [], hud = {};
const G = () => store('foam');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hasFoam() { const c = S.foam && S.foam.cur; return !!(c && !c.won); }
export function foamInfo() { const c = S.foam.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${count(c.g)} bubbles left`; }

export function openFoam(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasFoam()) show();
  else pickFoam();
}
function pickFoam() { diffSheet('Foam Pop', 'foam', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  const gg = newGame(L);
  G().cur = { d, lv, g: gg, k: 1, q: [nextColor(L, gg, 0), nextColor(L, gg, 1)], used: false, stuck: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'foam'; save();
  L = makeLevel(cur.d, cur.lv); g = cur.g;
  busy = false; shot = null; fx = []; hud = {}; aiming = false;
  build(); paint(); draw();
}
function build() {
  root.innerHTML = `
  <div class="scr foam">
    ${levelHead('Foam Pop', cur.d, cur.lv)}
    <div class="goal"><span><small>Bubbles in the cup</small><b class="fpleft">0</b></span><em><b class="fpshots">0</b><small>shots</small></em></div>
    <div class="pstage fpstage"><canvas class="fpcup" width="${FW * 2}" height="${FH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Drag to aim, let go to shoot. Pop three of a colour.</p>
    <div class="tools t3">
      <button class="tb" data-a="swap"><i class="fpnext"></i><span>Swap</span></button>
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.fpstage'), cup: q('.fpcup'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.fpleft'), shots: q('.fpshots'), next: q('.fpnext'), tip: q('.tip') };
  ctx = el.cup.getContext('2d');
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Foam Pop', pickFoam, restart);
    else if (a === 'swap') swap();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  const at = e => { const r = el.cup.getBoundingClientRect(); if (!r.width) return null; return [(e.clientX - r.left) * FW / r.width, (e.clientY - r.top) * FH / r.height]; };
  const setAim = e => { const p = at(e); if (!p) return; let a = Math.atan2(p[1] - SY, p[0] - SX); if (a > Math.PI / 2) a = MIN; else if (a > 0) a = MAX; aim = Math.max(MIN, Math.min(MAX, a)); draw(); };
  el.cup.addEventListener('pointerdown', e => { if (busy || shot || cur.won) return; aiming = true; setAim(e); try { el.cup.setPointerCapture(e.pointerId); } catch { /* old browsers */ } });
  el.cup.addEventListener('pointermove', e => { if (aiming) setAim(e); });
  el.cup.addEventListener('pointerup', () => { if (!aiming) return; aiming = false; shoot(aim); });
  el.cup.addEventListener('pointercancel', () => { aiming = false; draw(); });
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  set('left', count(g)); set('shots', g.shots);
  el.next.style.setProperty('--c', COLORS[cur.q[1]]);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
function loop(t) {
  raf = 0;
  if (!el.cup || !el.cup.isConnected) return;
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
  if (shot) advance(dt);
  for (const p of fx) { p.t -= dt * (p.fall ? 0.9 : 3); if (p.fall) { p.vy += 1400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
  fx = fx.filter(p => p.t > 0 && p.y < FH + 40);
  draw();
  if (shot || fx.length) raf = requestAnimationFrame(loop);
}
// Move the flying bubble along its traced path; it sticks when the path ends.
function advance(dt) {
  let d = 1500 * dt;
  while (d > 0 && shot) {
    const [tx, ty] = shot.path[shot.i];
    const dx = tx - shot.x, dy = ty - shot.y, len = Math.hypot(dx, dy);
    if (len <= d) { shot.x = tx; shot.y = ty; d -= len; if (++shot.i >= shot.path.length) land(); else if (shot.i > 1) sfx.tap(); }
    else { shot.x += dx / len * d; shot.y += dy / len * d; d = 0; }
  }
}
function swap() {
  if (busy || shot || cur.won) return;
  cur.q = [cur.q[1], cur.q[0]]; sfx.tap(); buzz(6); save(); paint(); draw();
}
// Shoot the loaded bubble at angle a (radians, up is negative). Exported for the tests:
// instant: true skips the flight.
export function foamShoot(a, instant = false) {
  if (busy || shot || cur.won) return false;
  if (cur.stuck) { spillToast(); return false; }
  const t = trace(g, Math.max(MIN, Math.min(MAX, a)));
  if (!t.cell) return false;
  el.tip.classList.add('gone');
  shot = { path: t.path.slice(1), i: 0, x: SX, y: SY, col: cur.q[0], cell: t.cell };
  sfx.place(); buzz(8);
  if (instant || calm()) { land(); draw(); } else run();
  return true;
}
const shoot = a => foamShoot(a);
function burst(list, fall) {
  for (const [r, c, v] of list) { const p = xy(g, r, c); fx.push(fall ? { x: p.x, y: p.y, vx: (Math.random() - .5) * 120, vy: -Math.random() * 120, t: 1.2, c: v, fall: true } : { x: p.x, y: p.y, t: 1, c: v }); }
}
// glowing bits over the cup, one puff per bubble, and a word for a big drop
function sparks(res) {
  const all = res.popped.concat(res.dropped); if (!all.length) return;
  let sx = 0, sy = 0;
  for (const [r, c, v] of all) { const p = xy(g, r, c), [x, y] = glow.onCanvas(el.cup, p.x, p.y, FW, FH); glow.burst(x, y, { n: Math.max(3, 8 - (all.length >> 2)), c: COLORS[v], v: 190 }); sx += x; sy += y; }
  sx /= all.length; sy /= all.length; glow.ring(sx, sy, null, 40 + all.length * 6);
  if (all.length >= 7) glow.word(sx, sy, all.length >= 14 ? 'FOAMTASTIC!' : 'Big pop!', '#5ae0d0', 34);
}
function land() {
  const s = shot; shot = null;
  const res = place(g, s.cell[0], s.cell[1], s.col);
  burst(res.popped, false); burst(res.dropped, true); sparks(res);
  const n = res.popped.length + res.dropped.length;
  if (res.popped.length) {
    sfx.good(); buzz(n > 6 ? [12, 30, 16] : 12); tone(600 + Math.min(10, n) * 40, .09, 'triangle', .06);
    if (n >= 8) toast(pick(BIG), 800);
  } else sfx.tap();
  // reload: the next bubble moves up, and a new one fills the frother. Colours that are gone
  // are swapped for ones still in the cup.
  const crept = settle(L, g);
  if (crept) { sfx.stomp(); buzz(20); el.cup.classList.remove('fpcreep'); el.cup.offsetWidth; el.cup.classList.add('fpcreep'); }
  cur.q = [cur.q[1], nextColor(L, g, ++cur.k)];
  const live = colorsLeft(g);
  if (live.length) cur.q = cur.q.map(c => live.includes(c) ? c : live[c % live.length]);
  save(); paint(); run();
  if (!count(g)) { win(); return; }
  if (spilled(g)) {
    if (!cur.used) { cur.stuck = true; save(); spillToast(); return; }
    cur.won = true; save();
    setTimeout(() => el.cup.isConnected && loseCard(root, 'Foam spilled!', `${count(g)} bubbles were left in the cup.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 500);
  }
}
const spillToast = () => toast(`The foam hit the line! Tap Rage and ${helperName('foam')} blasts it back.`, 3000);
function restart() { if (busy || shot) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: the helper blasts the two lowest rows of foam (FULL RAGE: four), and what's left hanging drops.
async function rage() {
  if (busy || shot || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const res = blast(g, full ? 4 : 2);
    burst(res.popped, false); burst(res.dropped, true); sparks(res);
    cur.stuck = spilled(g);
    sfx.stomp(); buzz([20, 40, 20]);
    const live = colorsLeft(g); if (live.length) cur.q = cur.q.map(c => live.includes(c) ? c : live[c % live.length]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); run(); if (!cur.won && !count(g)) win(); }
}
function win() {
  if (cur.won) return;
  cur.won = true;
  const beans = 1 + (g.shots <= L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, shots = g.shots;
  const ducks = finishLevel('foam', d, lv, beans);
  setTimeout(() => {
    if (!el.cup.isConnected) return;
    winCard(root, { title: pick(WINS), line: `Cleared in ${shots} shot${shots === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 600);
}

// ---- drawing ----
const bubble = (x, y, c, k = 1) => ball(ctx, x, y, R - .5, COLORS[c], k);
// Inside the cup: dark roast with light falling through it and tiny bubbles rising, painted once.
const brew = () => once('brew', FW * 2, FH * 2, q => {
  q.scale(2, 2); const v = q.createLinearGradient(0, 0, 0, FH); v.addColorStop(0, PAL.cupHi); v.addColorStop(1, PAL.cup); q.fillStyle = v; q.fillRect(0, 0, FW, FH);
  q.globalCompositeOperation = 'lighter'; for (const [x, w, a] of [[40, 70, .05], [150, 44, .06], [236, 90, .045]]) { const b = q.createLinearGradient(0, 0, 0, FH * .85); b.addColorStop(0, `rgba(255,180,110,${a * 1.6})`); b.addColorStop(1, 'rgba(255,180,110,0)'); q.fillStyle = b; q.beginPath(); q.moveTo(x, 0); q.lineTo(x + w, 0); q.lineTo(x + w * 1.7 - 40, FH); q.lineTo(x - 70, FH); q.fill(); }
  skin(q, 'water', .13, 200, 1, [0, 0, FW, FH]);
  q.globalCompositeOperation = 'source-over'; for (let i = 0; i < 60; i++) { const x = noise(i) * FW, y = noise(i + 40) * FH, r = 1 + noise(i + 80) * 3.4; q.strokeStyle = 'rgba(255,214,164,.16)'; q.lineWidth = 1; q.beginPath(); q.arc(x, y, r, 0, 7); q.stroke(); q.fillStyle = 'rgba(255,236,210,.2)'; q.fillRect(x - r * .4, y - r * .5, 1, 1); }
  const e = q.createRadialGradient(FW / 2, FH * .42, FW * .35, FW / 2, FH / 2, FH * .68); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.42)'); q.fillStyle = e; q.fillRect(0, 0, FW, FH);
});
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(brew(), 0, 0, FW, FH);
  // the spill line
  ctx.setLineDash([8, 8]); ctx.strokeStyle = PAL.line; ctx.globalAlpha = cur.stuck ? 1 : .55; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(6, LINE); ctx.lineTo(FW - 6, LINE); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  // the foam
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); g.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) { const p = xy(g, r, c); ctx.moveTo(p.x + 2 + R, p.y + 5); ctx.arc(p.x + 2, p.y + 5, R - 1, 0, 7); } })); ctx.fill();
  g.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) { const p = xy(g, r, c); bubble(p.x, p.y, v); } }));
  // aim guide: dots along the first stretch of the path
  if (!shot && !cur.won && !busy) {
    const t = trace(g, aim);
    ctx.fillStyle = PAL.aim;
    let dist = 0, px = SX, py = SY;
    for (const [x, y] of t.path.slice(1)) {
      const seg = Math.hypot(x - px, y - py);
      for (let s = 18 - (dist % 18); s < seg && dist + s < 420; s += 18) { ctx.globalAlpha = Math.max(.15, 1 - (dist + s) / 420) * (aiming ? .95 : .5); ctx.beginPath(); ctx.arc(px + (x - px) * s / seg, py + (y - py) * s / seg, 3, 0, 7); ctx.fill(); }
      dist += seg; px = x; py = y; if (dist > 420) break;
    }
    ctx.globalAlpha = 1;
  }
  // effects: popping rings and dropping bubbles
  for (const p of fx) {
    if (p.fall) { ctx.globalAlpha = Math.min(1, p.t); bubble(p.x, p.y, p.c, .9); }
    else {
      const k = 1 - p.t; lamp(ctx, p.x, p.y, R * (1.6 + k * 1.6), COLORS[p.c], p.t);
      ctx.globalAlpha = p.t; ctx.strokeStyle = '#fff8ec'; ctx.lineWidth = 3.4 * p.t; ctx.beginPath(); ctx.arc(p.x, p.y, R * (1 + k * .9), 0, 7); ctx.stroke();
      ctx.fillStyle = COLORS[p.c]; for (let i = 0; i < 7; i++) { const a = i * .9 + p.x, d = R * (.6 + k * 2.1); ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d + k * k * 16, 3.6 * p.t, 0, 7); ctx.fill(); }
    }
  }
  ctx.globalAlpha = 1;
  // the frother: a little espresso cup with the loaded bubble
  if (!shot && !cur.won) lamp(ctx, SX, SY + 4, 74, COLORS[cur.q[0]], .5);
  const china = ctx.createLinearGradient(SX - 30, 0, SX + 30, 0); china.addColorStop(0, '#c8ac88'); china.addColorStop(.35, '#fffdf6'); china.addColorStop(1, '#c0a078');
  ctx.fillStyle = china; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(SX - 30, SY + 4); ctx.lineTo(SX + 30, SY + 4); ctx.lineTo(SX + 22, SY + 32); ctx.lineTo(SX - 22, SY + 32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(SX + 32, SY + 14, 8, -1.2, 1.2); ctx.stroke();
  if (shot) { const [tx, ty] = shot.path[Math.min(shot.i, shot.path.length - 1)], l = Math.hypot(tx - shot.x, ty - shot.y) || 1; for (let i = 5; i; i--) { ctx.globalAlpha = .1 * (6 - i); bubble(shot.x - (tx - shot.x) / l * i * 11, shot.y - (ty - shot.y) / l * i * 11, shot.col, 1 - i * .12); } ctx.globalAlpha = 1; lamp(ctx, shot.x, shot.y, R * 2.4, COLORS[shot.col], .7); bubble(shot.x, shot.y, shot.col); }
  else if (!cur.won) bubble(SX, SY, cur.q[0]);
}

// Tests: the cup as it stands.
export const foamGame = () => ({ g, L, cur });
export default { open: openFoam, has: hasFoam, info: foamInfo };
