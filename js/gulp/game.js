// Grinder Gulp: a coffee grinder hole slides around the café floor. Drag anywhere to steer it.
// Anything small enough drops in and the grinder grows, so beans first, then cups, then tables.
// Gulp the whole floor before the timer runs out. The timer starts on the first drag.
// Rage: Grinder Overdrive. The helper cranks the grinder so it gulps things far too big for a
// few seconds (FULL RAGE: bigger and longer). Out of time, Rage also adds 12 seconds.
import { S, save } from '../save.js';
import { FW, FH, START, SPEED, KINDS, makeLevel, steer, fits, grow } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'A small floor, lots of time', drip: 'Donuts and croissants too', double: 'Plates and stools to gulp', rage: 'The whole café, tables and all' };
const WINS = ['Floor gulped!', 'Grind time!', 'Spotless café!', 'Nothing left!'];
const SAYS = ['GRR! Overdrive!', 'RAAAGE! Grind it all!', 'Hmph! Make it bigger!'];
// Floor and grinder colours, checked by test/contrast.mjs.
export const PAL = { floor: '#6a4428', plank: '#5a3820', ink: '#20140c', hole: '#120a04', rim: '#c8ccd4', glow: '#ffd23a', timeLow: '#ff6a4a', beanEdge: '#fff1d6',
  items: { bean: '#3a2010', sugar: '#fff8ec', cookie: '#d0884a', cup: '#fff1d6', donut: '#ff8ad0', croissant: '#ffb648', plate: '#e8f0ff', chair: '#ff5a4a', table: '#b48aff' } };
const BOOST = { mul: 1.6, sec: 6 }, BOOST2 = { mul: 2, sec: 9 }, MORE = 12;

let root = null, goHome = null, el = {}, cur = null, L = null, ctx = null, raf = 0, last = 0, busy = false;
let drag = null, target = null, fx = [], hud = {};
const G = () => store('gulp');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const leftOf = c => c.gone.length - c.gone.reduce((a, b) => a + b, 0);
const timeLeft = c => Math.max(0, L.time + c.bonus - c.t);

export function hasGulp() { const c = S.gulp && S.gulp.cur; return !!(c && !c.won && !c.over); }
export function gulpInfo() { const c = S.gulp.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${leftOf(c)} things left`; }

export function openGulp(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasGulp()) show();
  else pickGulp();
}
function pickGulp() { diffSheet('Grinder Gulp', 'gulp', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  G().cur = { d, lv, h: { x: FW / 2, y: FH / 2, R: START }, gone: new Array(L.items.length).fill(0), t: 0, bonus: 0, boost: 0, mul: 1, go: false, used: false, stuck: false, won: false, over: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'gulp'; save();
  L = makeLevel(cur.d, cur.lv);
  busy = false; drag = null; target = null; fx = []; hud = {};
  build(); paint(); draw();
}
function build() {
  root.innerHTML = `
  <div class="scr gulp">
    ${levelHead('Grinder Gulp', cur.d, cur.lv)}
    <div class="goal"><span><small>Left on the floor</small><b class="gyleft">0</b></span><em class="gyclock"><b class="gytime">0</b><small>seconds</small></em></div>
    <div class="pstage gystage"><canvas class="gyfloor" width="${FW * 2}" height="${FH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Drag anywhere to steer. Gulp small things to grow.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.gystage'), floor: q('.gyfloor'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.gyleft'), time: q('.gytime'), clock: q('.gyclock'), tip: q('.tip') };
  ctx = el.floor.getContext('2d');
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') { stop(); levelMenu('Grinder Gulp', pickGulp, restart); }
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  // Steering: the grinder copies the finger's movement from wherever it was, so the finger never
  // hides it and there's no need to reach across the screen.
  const at = e => { const r = el.floor.getBoundingClientRect(); if (!r.width) return null; return [(e.clientX - r.left) * FW / r.width, (e.clientY - r.top) * FH / r.height]; };
  el.floor.addEventListener('pointerdown', e => {
    if (busy || cur.won || cur.over) return;
    if (cur.stuck) { outToast(); return; }
    const p = at(e); if (!p) return;
    drag = { fx: p[0], fy: p[1], hx: cur.h.x, hy: cur.h.y }; target = [cur.h.x, cur.h.y];
    if (!cur.go) { cur.go = true; el.tip.classList.add('gone'); }
    try { el.floor.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    run();
  });
  el.floor.addEventListener('pointermove', e => {
    if (!drag) return; const p = at(e); if (!p) return;
    target = [drag.hx + (p[0] - drag.fx) * 1.5, drag.hy + (p[1] - drag.fy) * 1.5];
  });
  const end = () => { drag = null; target = null; save(); };
  el.floor.addEventListener('pointerup', end);
  el.floor.addEventListener('pointercancel', end);
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  const left = timeLeft(cur);
  set('left', leftOf(cur)); set('time', Math.ceil(left));
  el.clock.classList.toggle('low', cur.go && left <= 8 && !cur.won);
  el.clock.classList.toggle('gyboost', cur.boost > 0);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
function loop(t) {
  raf = 0;
  if (!el.floor || !el.floor.isConnected) return;
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
  const live = cur.go && !cur.won && !cur.over && !cur.stuck && !busy;
  if (live) gulpStep(target ? target[0] : cur.h.x, target ? target[1] : cur.h.y, dt);
  for (const p of fx) p.t -= dt * 3.2;
  fx = fx.filter(p => p.t > 0);
  draw(); paint();
  if (live || fx.length || cur.boost > 0) raf = requestAnimationFrame(loop);
}
// One step of play: steer toward (tx, ty) for dt seconds, gulp what fits, run the clock.
// Exported for the tests, which drive it with the engine's autopilot.
export function gulpStep(tx, ty, dt) {
  if (cur.won || cur.over || cur.stuck || busy) return [];
  cur.go = true;
  const h = cur.h;
  steer(h, tx, ty, dt, SPEED);
  if (cur.boost > 0) { cur.boost = Math.max(0, cur.boost - dt); if (!cur.boost) { cur.mul = 1; sfx.tap(); } }
  cur.t += dt;
  const out = eat();
  if (!leftOf(cur)) { win(); return out; }
  if (timeLeft(cur) <= 0) timeUp();
  return out;
}
// Swallow everything the (maybe overdriven) grinder covers.
function eat() {
  const h = cur.h, R = h.R * cur.mul, out = [];
  L.items.forEach((it, i) => {
    if (cur.gone[i]) return;
    const r = KINDS[it.k].r;
    if (r <= R * 0.86 && Math.hypot(it.x - h.x, it.y - h.y) < R - r * 0.35) {
      cur.gone[i] = 1; h.R = grow(h.R, it); out.push(i);
      fx.push({ i, t: 1 });
    }
  });
  if (out.length) {
    const big = Math.max(...out.map(i => L.items[i].k));
    tone(300 + big * 70, .07, 'triangle', .05); buzz(big >= 5 ? [10, 20, 10] : 5);
    if (big >= 6) sfx.good();
  }
  return out;
}
function timeUp() {
  drag = null; target = null;
  if (!cur.used) { cur.stuck = true; save(); paint(); outToast(); return; }
  cur.over = true; save(); paint();
  setTimeout(() => el.floor.isConnected && loseCard(root, 'Out of time!', `${leftOf(cur)} things were left on the floor.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 400);
}
const outToast = () => toast(`Out of time! Tap Rage and ${helperName('gulp')} overdrives the grinder, plus ${MORE} more seconds.`, 3000);
function restart() { if (busy) return; sfx.tap(); stop(); start(cur.d, cur.lv); }
export async function rage() {
  if (busy || cur.won || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; drag = null; target = null;
  try {
    const r = el.floor.getBoundingClientRect(), sr = el.stage.getBoundingClientRect();
    const sx = r.width ? r.left - sr.left + cur.h.x * r.width / FW - 32 : 0, sy = r.height ? r.top - sr.top + cur.h.y * r.height / FH - 60 : 0;
    const { full } = await stormIn(el, Math.max(0, sx), Math.max(0, sy), pick(SAYS));
    const B = full ? BOOST2 : BOOST;
    cur.mul = B.mul; cur.boost = B.sec;
    if (cur.stuck || timeLeft(cur) <= 0) { cur.bonus += MORE; cur.stuck = false; }
    cur.go = true;
    sfx.stomp(); buzz([20, 40, 20]);
    toast(full ? 'FULL overdrive! Gulp the big stuff!' : 'Overdrive! Gulp the big stuff!', 1400);
    stormOut(el, 700);
  } finally { busy = false; save(); paint(); run(); }
}
function win() {
  if (cur.won) return;
  cur.won = true; drag = null; target = null;
  const secs = Math.ceil(cur.t);
  const beans = 1 + (cur.t <= L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur;
  const ducks = finishLevel('gulp', d, lv, beans);
  sfx.good(); buzz([12, 30, 16]);
  setTimeout(() => {
    if (!el.floor.isConnected) return;
    winCard(root, { title: pick(WINS), line: `Gulped in ${secs} second${secs === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 600);
}

// ---- drawing: everything is drawn in code ----
function item(it, k = 1, glow = false) {
  const K = KINDS[it.k], r = K.r * k, c = PAL.items[K.id];
  ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a);
  ctx.lineWidth = 2; ctx.strokeStyle = PAL.ink;
  if (glow) { ctx.shadowColor = PAL.glow; ctx.shadowBlur = 10; }
  ctx.fillStyle = c;
  const blob = (rx, ry) => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke(); };
  switch (K.id) {
    case 'bean': ctx.strokeStyle = PAL.beanEdge; blob(r * .7, r); ctx.shadowBlur = 0; ctx.strokeStyle = '#a06a3a'; ctx.beginPath(); ctx.moveTo(0, -r * .7); ctx.quadraticCurveTo(r * .3, 0, 0, r * .7); ctx.stroke(); break;
    case 'sugar': ctx.beginPath(); ctx.rect(-r * .75, -r * .75, r * 1.5, r * 1.5); ctx.fill(); ctx.stroke(); break;
    case 'cookie': blob(r, r); ctx.shadowBlur = 0; ctx.fillStyle = '#5a3018'; for (const [x, y] of [[-.4, -.3], [.3, -.2], [0, .4], [.45, .35]]) { ctx.beginPath(); ctx.arc(x * r, y * r, r * .14, 0, 7); ctx.fill(); } break;
    case 'cup': blob(r, r); ctx.shadowBlur = 0; ctx.fillStyle = '#6a3a1a'; ctx.beginPath(); ctx.arc(0, 0, r * .68, 0, 7); ctx.fill(); ctx.fillStyle = PAL.items.cup; ctx.beginPath(); ctx.ellipse(r * .25, -r * .18, r * .28, r * .14, -.5, 0, 7); ctx.fill(); break;
    case 'donut': blob(r, r); ctx.shadowBlur = 0; ctx.fillStyle = PAL.floor; ctx.beginPath(); ctx.arc(0, 0, r * .34, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff8ec'; for (let a = 0; a < 6; a++) { ctx.fillRect(Math.cos(a) * r * .66 - 1.5, Math.sin(a) * r * .66 - 1.5, 3, 3); } break;
    case 'croissant': ctx.beginPath(); ctx.arc(0, r * .3, r, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(0, r * .3, r * .45, Math.PI * 1.9, Math.PI * 1.1, true); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'plate': blob(r, r); ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, r * .66, 0, 7); ctx.strokeStyle = 'rgba(32,20,12,.35)'; ctx.stroke(); break;
    case 'chair': blob(r, r); ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 7); ctx.fillStyle = '#ff8a7a'; ctx.fill(); break;
    default: { // table: a round café table with a little cup on it
      blob(r, r); ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, r * .8, 0, 7); ctx.strokeStyle = 'rgba(32,20,12,.3)'; ctx.stroke();
      ctx.fillStyle = '#fff1d6'; ctx.strokeStyle = PAL.ink; ctx.beginPath(); ctx.arc(r * .3, -r * .2, r * .2, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = PAL.floor; ctx.fillRect(0, 0, FW, FH);
  ctx.fillStyle = PAL.plank; for (let y = 0; y < FH; y += 36) ctx.fillRect(0, y, FW, 2);
  for (let y = 0, n = 0; y < FH; y += 36, n++) for (let x = (n % 2) * 60; x < FW; x += 120) ctx.fillRect(x, y, 2, 36);
  const h = cur.h, R = h.R * cur.mul;
  // what's still on the floor; things that fit right now get a soft gold rim
  L.items.forEach((it, i) => { if (!cur.gone[i]) item(it, 1, KINDS[it.k].r <= R * 0.86); });
  // the grinder: a dark hole with a steel rim and turning blades
  ctx.save(); ctx.translate(h.x, h.y);
  if (cur.boost > 0) { ctx.shadowColor = '#ff5a4a'; ctx.shadowBlur = 18; }
  ctx.beginPath(); ctx.arc(0, 0, R + 3, 0, 7); ctx.fillStyle = PAL.rim; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = PAL.ink; ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, R - 1, 0, 7); ctx.fillStyle = PAL.hole; ctx.fill();
  const spin = calm() ? 0 : (performance.now() / (cur.boost > 0 ? 90 : 260)) % 7;
  ctx.rotate(spin); ctx.strokeStyle = 'rgba(200,204,212,.35)'; ctx.lineWidth = Math.max(2, R * .12);
  for (let a = 0; a < 3; a++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * .7, 0); ctx.stroke(); }
  ctx.restore();
  // gulps: things shrink and spin into the grinder
  for (const p of fx) {
    const it = L.items[p.i], k = Math.max(0, p.t);
    item({ ...it, x: h.x + (it.x - h.x) * k, y: h.y + (it.y - h.y) * k, a: it.a + (1 - k) * 4 }, .25 + k * .75);
  }
}

// Tests: the floor as it stands.
export const gulpGame = () => ({ L, cur, fits: it => fits(cur.h.R * cur.mul, it) });
export default { open: openGulp, has: hasGulp, info: gulpInfo };
