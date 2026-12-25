// Grinder Gulp: a coffee grinder hole roams a whole café block, full screen. Drag anywhere like a
// joystick to steer. Anything small enough drops in and the grinder grows, so beans first, then
// cups, tables, sofas, the counter, the vans on the street and the kiosk. The view follows the
// grinder and zooms out as it grows; a little map in the corner shows what's left.
// Three bean marks on the bar at the top: reach the first before the clock runs out to pass;
// reach the third and the level ends right there. The clock starts on the first drag.
// Rage: Grinder Overdrive. The helper cranks the grinder so it gulps things far too big for a
// few seconds (FULL RAGE: bigger and longer). Out of time, Rage also adds 12 seconds.
import { S, save } from '../save.js';
import { START, KINDS, makeLevel, steer, fits, grow, mass, speedOf, viewOf } from './engine.js';
import { iconPic, flamePic, beanPic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { once, glow as lamp, noise, skin, relight } from '../paint.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'A café to gulp, lots of time', drip: 'Sofas, counters and a street', double: 'A bigger block, a kiosk too', rage: 'The whole block, tight clock' };
const WINS = ['Block gulped!', 'Grind time!', 'Spotless café!', 'Nothing left!'];
const SAYS = ["Right. Bigger grinder, less fuss.", "Sort the little bits first. Then the big ones!", "My fish tank has a better filter than this."];
// Floor and grinder colours, checked by test/contrast.mjs.
export const PAL = { floor: '#6a4428', plank: '#5a3820', ink: '#20140c', hole: '#120a04', rim: '#c8ccd4', glow: '#ffd23a', timeLow: '#ff6a4a', beanEdge: '#fff1d6',
  street: '#3a3a44', counterFloor: '#4a2c18', patio: '#7a6a5a',
  items: { bean: '#3a2010', sugar: '#fff8ec', cookie: '#d0884a', cup: '#fff1d6', donut: '#ff8ad0', croissant: '#ffb648', plate: '#e8f0ff', chair: '#ff5a4a', table: '#b48aff',
    plant: '#6ad05a', sofa: '#5ab0ff', machine: '#e8ecf4', counter: '#ffcf7a', van: '#ff9a3a', kiosk: '#ff6ab0' } };
const BOOST = { mul: 1.6, sec: 6 }, BOOST2 = { mul: 2, sec: 9 }, MORE = 12;

let root = null, goHome = null, el = {}, cur = null, L = null, ctx = null, mctx = null, raf = 0, last = 0, busy = false;
let joy = null, fx = [], pops = [], hud = {}, cam = { x: 0, y: 0, v: 360 }, mapAt = 0, view = { w: 360, h: 540, dpr: 1 };
const G = () => store('gulp');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const leftOf = c => c.gone.length - c.gone.reduce((a, b) => a + b, 0);
const timeLeft = c => Math.max(0, L.time + c.bonus - c.t);
const share = c => c.got / L.total;
const marksOf = c => L.marks.filter(m => share(c) >= m - 1e-6).length;

export function hasGulp() { const c = S.gulp && S.gulp.cur; return !!(c && !c.won && !c.over); }
export function gulpInfo() { const c = S.gulp.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${Math.floor((c.got || 0) / (c.total || 1) * 100)}% gulped`; }

export function openGulp(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasGulp()) show();
  else pickGulp();
}
function pickGulp() { diffSheet('Grinder Gulp', 'gulp', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  G().cur = { d, lv, h: { x: L.sx, y: L.sy, R: START }, gone: new Array(L.items.length).fill(0), got: 0, total: L.total, t: 0, bonus: 0, boost: 0, mul: 1, go: false, used: false, stuck: false, won: false, over: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'gulp'; save();
  L = makeLevel(cur.d, cur.lv);
  if (cur.got === undefined || cur.total !== L.total) { cur.got = L.items.reduce((a, it, i) => a + (cur.gone[i] ? mass(it) : 0), 0); cur.total = L.total; }
  busy = false; joy = null; fx = []; pops = []; hud = {};
  build(); size(); paint(); draw(); drawMap();
}
function build() {
  const marks = L.marks.map((m, i) => `<i class="gymark" data-m="${i}" style="left:${m * 100}%">${img(beanPic(16), 16, 16)}</i>`).join('');
  root.innerHTML = `
  <div class="scr gulp">
    ${levelHead('Grinder Gulp', cur.d, cur.lv)}
    <div class="pstage gystage">
      <canvas class="gyfloor"></canvas>
      <div class="gyhud">
        <div class="gybar"><b class="gyfill"></b>${marks}</div>
        <span class="gypct"><b class="gyleft">0</b>%</span>
        <em class="gyclock"><b class="gytime">0</b><small>s</small></em>
      </div>
      <canvas class="gymap" width="120" height="180"></canvas>
      <p class="tip gytip">Drag anywhere to steer. Gulp small things to grow, then the big stuff.</p>
      <div class="tools t2 gytools">
        <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
        <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
      </div>
      ${actorHtml}
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.gystage'), floor: q('.gyfloor'), map: q('.gymap'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'),
    left: q('.gyleft'), time: q('.gytime'), clock: q('.gyclock'), tip: q('.tip'), fill: q('.gyfill'), marks: [...root.querySelectorAll('.gymark')] };
  ctx = el.floor.getContext('2d'); mctx = el.map.getContext('2d');
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') { stop(); levelMenu('Grinder Gulp', pickGulp, restart); }
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  // Steering like a joystick: where the finger lands is the middle; drag away from it and the
  // grinder heads that way, faster the further the finger goes. Lift to stop.
  el.floor.addEventListener('pointerdown', e => {
    if (busy || cur.won || cur.over) return;
    if (cur.stuck) { outToast(); return; }
    joy = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, m: 0 };
    if (!cur.go) { cur.go = true; el.tip.classList.add('gone'); }
    try { el.floor.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    run();
  });
  el.floor.addEventListener('pointermove', e => {
    if (!joy) return;
    let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const d = Math.hypot(dx, dy);
    // the middle follows the finger if it goes far, so a turn never needs a long drag back
    if (d > 70) { joy.x0 = e.clientX - dx / d * 70; joy.y0 = e.clientY - dy / d * 70; dx = dx / d * 70; dy = dy / d * 70; }
    joy.dx = d ? dx / Math.hypot(dx, dy) : 0; joy.dy = d ? dy / Math.hypot(dx, dy) : 0; joy.m = Math.min(1, Math.hypot(dx, dy) / 36);
  });
  const end = () => { joy = null; save(); };
  el.floor.addEventListener('pointerup', end);
  el.floor.addEventListener('pointercancel', end);
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (el.floor.isConnected) { size(); draw(); } }).observe(el.stage);
}
// The canvas fills the whole play area, sharp on a phone screen.
function size() {
  const r = el.stage.getBoundingClientRect(), dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  view = { w: r.width || 360, h: r.height || 540, dpr };
  el.floor.width = Math.round(view.w * dpr); el.floor.height = Math.round(view.h * dpr);
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  const left = timeLeft(cur), sh = share(cur), m = marksOf(cur);
  set('left', Math.floor(sh * 100)); set('time', Math.ceil(left));
  if (hud.fill !== Math.round(sh * 400)) { hud.fill = Math.round(sh * 400); el.fill.style.width = `${Math.min(100, sh * 100)}%`; }
  if (hud.m !== m) { hud.m = m; el.marks.forEach((x, i) => x.classList.toggle('on', i < m)); }
  el.clock.classList.toggle('low', cur.go && left <= 10 && !cur.won);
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
  if (live) {
    const h = cur.h;
    if (joy && joy.m > 0) gulpStep(h.x + joy.dx * 400, h.y + joy.dy * 400, dt, joy.m);
    else gulpStep(h.x, h.y, dt);
  }
  for (const p of fx) p.t -= dt * 3.2;
  fx = fx.filter(p => p.t > 0);
  for (const p of pops) p.t -= dt;
  pops = pops.filter(p => p.t > 0);
  draw(); paint();
  if (t - mapAt > 250) { mapAt = t; drawMap(); }
  if (live || fx.length || pops.length || cur.boost > 0) raf = requestAnimationFrame(loop);
}
// One step of play: steer toward (tx, ty) for dt seconds at k of full speed, gulp what fits,
// run the clock. Exported for the tests, which drive it with the engine's autopilot.
export function gulpStep(tx, ty, dt, k = 1) {
  if (cur.won || cur.over || cur.stuck || busy) return [];
  cur.go = true;
  const h = cur.h;
  steer(h, tx, ty, dt, speedOf(h.R) * k, L.W, L.H);
  if (cur.boost > 0) { cur.boost = Math.max(0, cur.boost - dt); if (!cur.boost) { cur.mul = 1; sfx.tap(); } }
  cur.t += dt;
  const m0 = marksOf(cur), out = eat();
  const m1 = marksOf(cur);
  if (m1 > m0) markHit(m1);
  if (m1 >= L.marks.length || !leftOf(cur)) { win(); return out; }
  if (timeLeft(cur) <= 0) timeUp();
  return out;
}
// Swallow everything the (maybe overdriven) grinder covers.
function eat() {
  const h = cur.h, R = h.R * cur.mul, out = [];
  for (let i = 0; i < L.items.length; i++) {
    if (cur.gone[i]) continue;
    const it = L.items[i];
    if (Math.abs(it.x - h.x) > R || Math.abs(it.y - h.y) > R) continue;
    const r = KINDS[it.k].r;
    if (r <= R * 0.86 && Math.hypot(it.x - h.x, it.y - h.y) < R - r * 0.35) {
      cur.gone[i] = 1; cur.got += mass(it); h.R = grow(h.R, it); out.push(i);
      fx.push({ i, t: 1 });
    }
  }
  if (out.length) {
    const big = Math.max(...out.map(i => L.items[i].k));
    tone(260 + big * 45, .07, 'triangle', .05); buzz(big >= 7 ? [10, 20, 10] : 5);
    if (big >= 8) { sfx.good(); const it = L.items[out.find(i => L.items[i].k === big)]; pops.push({ x: it.x, y: it.y, txt: KINDS[big].name + '!', t: 1.1, big: big >= 11 }); }
  }
  return out;
}
function markHit(m) {
  sfx.win(); buzz([14, 30, 14]);
  const x = el.marks[m - 1]; if (x) { x.classList.remove('gypop'); x.offsetWidth; x.classList.add('gypop'); }
  if (m < L.marks.length) toast(m === 1 ? 'First bean! Keep gulping for more.' : 'Second bean! Gulp the rest!', 1400);
}
function timeUp() {
  joy = null;
  if (marksOf(cur) >= 1) { win(); return; }
  if (!cur.used) { cur.stuck = true; save(); paint(); outToast(); return; }
  cur.over = true; save(); paint();
  setTimeout(() => el.floor.isConnected && loseCard(root, 'Out of time!', `You gulped ${Math.floor(share(cur) * 100)}%. The first bean needs ${Math.round(L.marks[0] * 100)}%.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 400);
}
const outToast = () => toast(`Out of time! Tap Rage and ${helperName('gulp')} overdrives the grinder, plus ${MORE} more seconds.`, 3000);
function restart() { if (busy) return; sfx.tap(); stop(); start(cur.d, cur.lv); }
export async function rage() {
  if (busy || cur.won || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; joy = null;
  try {
    const p = toScreen(cur.h.x, cur.h.y);
    const { full } = await stormIn(el, Math.max(0, Math.min(view.w - 70, p[0] - 32)), Math.max(0, Math.min(view.h - 160, p[1] - 60)), pick(SAYS));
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
  cur.won = true; joy = null;
  const secs = Math.ceil(cur.t), m = Math.max(1, marksOf(cur));
  // beans are the marks reached; a Rage keeps the third one out of reach
  const beans = cur.used ? Math.min(2, m) : m;
  const { d, lv } = cur;
  const ducks = finishLevel('gulp', d, lv, beans);
  sfx.good(); buzz([12, 30, 16]);
  setTimeout(() => {
    if (!el.floor.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${Math.floor(share(cur) * 100)}% gulped in ${secs} second${secs === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 600);
}

// ---- the camera ----
function camera() {
  const h = cur.h, v = viewOf(h.R * (cur.boost > 0 ? Math.min(cur.mul, 1.3) : 1), L.W);
  // ease the zoom so growing feels smooth
  cam.v = cam.v ? cam.v + (v - cam.v) * 0.08 : v;
  const s = view.w / cam.v, vh = view.h / s;
  const fit = (c, span, world) => span >= world ? world / 2 : Math.max(span / 2, Math.min(world - span / 2, c));
  cam.x = fit(h.x, cam.v, L.W); cam.y = fit(h.y, vh, L.H); cam.s = s;
}
const toScreen = (x, y) => [(x - cam.x) * cam.s + view.w / 2, (y - cam.y) * cam.s + view.h / 2];

// ---- drawing: everything is drawn in code ----
// Each thing is painted once, big, with its own light and shade, then stamped: cheap, and it can shine.
function item(it, k = 1, glow = false) {
  const Kd = KINDS[it.k], r = Kd.r * k, R0 = Math.max(20, Math.min(90, Kd.r * 1.4)), S = R0 * 2.7;
  const s = once('gulp' + Kd.id, S, S, q => {
    const f = R0 / Kd.r; q.save(); q.scale(f, f); paintItem(q, { ...it, x: S / 2 / f, y: S / 2 / f, a: 0 }, Kd.r); q.restore();
    q.globalCompositeOperation = 'source-atop'; const v = q.createLinearGradient(0, S / 2 - R0, 0, S / 2 + R0); v.addColorStop(0, 'rgba(255,255,255,.34)'); v.addColorStop(.42, 'rgba(255,255,255,0)'); v.addColorStop(.62, 'rgba(40,10,0,0)'); v.addColorStop(1, 'rgba(40,10,0,.34)'); q.fillStyle = v; q.fillRect(0, 0, S, S);
    q.globalCompositeOperation = 'source-over'; relight(q.canvas, { size: R0 * 2, gloss: Kd.id === 'cookie' || Kd.id === 'sofa' ? .25 : .5, grain: Kd.id === 'cookie' || Kd.id === 'sofa' ? 1.2 : .4, sss: .5, bump: Kd.r > 46 ? .26 : .55, ev: Kd.r > 46 ? .98 : 1.05 });
  }), d = S * r / R0;
  if (glow) lamp(ctx, it.x, it.y, r * 1.9, PAL.glow, .55);
  ctx.fillStyle = 'rgba(20,8,0,.34)'; ctx.beginPath(); ctx.ellipse(it.x + r * .12, it.y + r * .2, r * 1.02, r * (Kd.id === 'counter' || Kd.id === 'sofa' || Kd.id === 'van' ? .66 : 1), it.a, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a); ctx.drawImage(s, -d / 2, -d / 2, d, d);
  if (glow) { ctx.strokeStyle = PAL.glow; ctx.lineWidth = Math.max(1.6, r * .07); ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(0, 0, r * 1.14, 0, 7); ctx.stroke(); }
  ctx.restore();
}
function paintItem(ctx, it, r) {
  const Kd = KINDS[it.k], c = PAL.items[Kd.id], glow = false;
  ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a);
  ctx.lineWidth = Math.max(2, r * .08); ctx.strokeStyle = PAL.ink;
  if (glow) { ctx.shadowColor = PAL.glow; ctx.shadowBlur = 8 + r * .2; }
  ctx.fillStyle = c;
  const blob = (rx, ry) => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke(); };
  const box = (x, y, w, h, rr = 4) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, rr) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke(); };
  const noGlow = () => { ctx.shadowBlur = 0; };
  switch (Kd.id) {
    case 'bean': ctx.strokeStyle = PAL.beanEdge; blob(r * .7, r); noGlow(); ctx.strokeStyle = '#a06a3a'; ctx.beginPath(); ctx.moveTo(0, -r * .7); ctx.quadraticCurveTo(r * .3, 0, 0, r * .7); ctx.stroke(); break;
    case 'sugar': box(-r * .75, -r * .75, r * 1.5, r * 1.5, 2); break;
    case 'cookie': blob(r, r); noGlow(); ctx.fillStyle = '#5a3018'; for (const [x, y] of [[-.4, -.3], [.3, -.2], [0, .4], [.45, .35]]) { ctx.beginPath(); ctx.arc(x * r, y * r, r * .14, 0, 7); ctx.fill(); } break;
    case 'cup': blob(r, r); noGlow(); ctx.fillStyle = '#6a3a1a'; ctx.beginPath(); ctx.arc(0, 0, r * .68, 0, 7); ctx.fill(); ctx.fillStyle = PAL.items.cup; ctx.beginPath(); ctx.ellipse(r * .25, -r * .18, r * .28, r * .14, -.5, 0, 7); ctx.fill(); break;
    case 'donut': blob(r, r); noGlow(); ctx.fillStyle = PAL.floor; ctx.beginPath(); ctx.arc(0, 0, r * .34, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff8ec'; for (let a = 0; a < 6; a++) { ctx.fillRect(Math.cos(a) * r * .66 - 1.5, Math.sin(a) * r * .66 - 1.5, 3, 3); } break;
    case 'croissant': ctx.beginPath(); ctx.arc(0, r * .3, r, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(0, r * .3, r * .45, Math.PI * 1.9, Math.PI * 1.1, true); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'plate': blob(r, r); noGlow(); ctx.beginPath(); ctx.arc(0, 0, r * .66, 0, 7); ctx.strokeStyle = 'rgba(32,20,12,.35)'; ctx.stroke(); break;
    case 'chair': blob(r, r); noGlow(); ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 7); ctx.fillStyle = '#ff8a7a'; ctx.fill(); break;
    case 'table':
      blob(r, r); noGlow(); ctx.beginPath(); ctx.arc(0, 0, r * .8, 0, 7); ctx.strokeStyle = 'rgba(32,20,12,.3)'; ctx.stroke();
      ctx.fillStyle = '#fff1d6'; ctx.strokeStyle = PAL.ink; ctx.beginPath(); ctx.arc(r * .3, -r * .2, r * .2, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'plant': // a pot with a leafy top
      ctx.fillStyle = '#c86a3a'; blob(r * .55, r * .55); noGlow(); ctx.fillStyle = c;
      for (let a = 0; a < 7; a++) { ctx.beginPath(); ctx.ellipse(Math.cos(a * .9) * r * .5, Math.sin(a * .9) * r * .5, r * .42, r * .26, a * .9, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#9af08a'; ctx.beginPath(); ctx.arc(0, 0, r * .25, 0, 7); ctx.fill(); break;
    case 'sofa':
      box(-r, -r * .6, r * 2, r * 1.2, r * .25); noGlow(); ctx.fillStyle = '#8ad0ff';
      box(-r * .82, -r * .15, r * .78, r * .62, r * .12); box(r * .04, -r * .15, r * .78, r * .62, r * .12); break;
    case 'machine': // a shiny espresso machine with two cups under it
      box(-r * .8, -r * .7, r * 1.6, r * 1.4, r * .18); noGlow(); ctx.fillStyle = '#20140c'; box(-r * .6, -r * .5, r * 1.2, r * .35, 4);
      ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(-r * .35, r * .25, r * .14, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.arc(r * .3, r * .3, r * .18, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'counter':
      box(-r, -r * .45, r * 2, r * .9, 8); noGlow(); ctx.fillStyle = '#ffe2a8'; box(-r * .92, -r * .38, r * 1.84, r * .3, 6);
      ctx.fillStyle = '#c8ccd4'; box(r * .3, -r * .1, r * .45, r * .45, 4); break;
    case 'van':
      box(-r, -r * .5, r * 2, r, r * .2); noGlow(); ctx.fillStyle = '#bfe8ff'; box(r * .45, -r * .4, r * .45, r * .8, 6);
      ctx.fillStyle = '#20140c'; for (const x of [-.6, .55]) for (const y of [-.56, .56]) { ctx.beginPath(); ctx.ellipse(x * r, y * r, r * .17, r * .08, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff8ec'; ctx.beginPath(); ctx.arc(-r * .2, 0, r * .26, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6a3a1a'; ctx.beginPath(); ctx.arc(-r * .2, 0, r * .16, 0, 7); ctx.fill(); break;
    default: { // kiosk: a round coffee stand with a striped roof
      blob(r, r); noGlow();
      for (let a = 0; a < 8; a += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a * Math.PI / 4, (a + 1) * Math.PI / 4); ctx.closePath(); ctx.fillStyle = '#fff8ec'; ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
      ctx.fillStyle = '#6a3a1a'; ctx.beginPath(); ctx.arc(0, 0, r * .28, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
// Café floorboards: each plank its own shade, with grain, a lit edge and a dark gap.
const planks = () => once('planks', 240, 144, q => {
  for (let r = 0; r < 4; r++) for (let k = -1; k < 2; k++) {
    const x = k * 120 + (r % 2) * 60, y = r * 36, n = noise(r * 7 + ((k + 2) % 2) * 3); q.fillStyle = PAL.floor; q.fillRect(x, y, 120, 36);
    q.fillStyle = n > .5 ? `rgba(255,190,120,${(n - .5) * .2})` : `rgba(20,6,0,${(.5 - n) * .3})`; q.fillRect(x, y, 120, 36);
    q.strokeStyle = 'rgba(40,16,4,.2)'; q.lineWidth = 1; for (let i = 0; i < 4; i++) { const g = y + 7 + i * 8 + noise(r + i) * 3; q.beginPath(); q.moveTo(x + 6, g); q.quadraticCurveTo(x + 60, g + (noise(i + r * 5) - .5) * 7, x + 114, g); q.stroke(); }
    q.fillStyle = 'rgba(255,210,150,.14)'; q.fillRect(x, y + 2, 120, 1.5); q.fillStyle = PAL.plank; q.fillRect(x, y, 120, 2); q.fillRect(x, y, 2, 36); q.fillStyle = 'rgba(20,8,2,.5)'; for (const a of [6, 112]) { q.fillRect(x + a, y + 8, 2, 2); q.fillRect(x + a, y + 27, 2, 2); }
  }
  skin(q, 'wood', .45, 144, .4, [0, 0, 240, 144]);
});
function floor(x0, y0, x1, y1) {
  ctx.fillStyle = PAL.floor; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const wood = ctx.createPattern(planks(), 'repeat');
  const lay = (z, id, a) => { const x = Math.max(z.x, x0), y = Math.max(z.y, y0); skin(ctx, id, a, 240, .5, [x, y, Math.min(z.x + z.w, x1) - x, Math.min(z.y + z.h, y1) - y]); };
  for (const z of L.zones) {
    if (z.x > x1 || z.y > y1 || z.x + z.w < x0 || z.y + z.h < y0) continue;
    if (z.kind === 'street') {
      ctx.fillStyle = PAL.street; ctx.fillRect(z.x, z.y, z.w, z.h); lay(z, 'stone', .7);
      ctx.fillStyle = '#f2d04a'; for (let x = 20; x < z.w; x += 80) ctx.fillRect(x, z.y + z.h * .55, 40, 5);
      ctx.fillStyle = '#8a8a94'; ctx.fillRect(z.x, z.y + z.h - 10, z.w, 10);
    } else if (z.kind === 'counter') { ctx.fillStyle = PAL.counterFloor; ctx.fillRect(z.x, z.y, z.w, z.h); lay(z, 'wood', .5); }
    else if (z.kind === 'patio') {
      ctx.fillStyle = PAL.patio; ctx.fillRect(z.x, z.y, z.w, z.h); lay(z, 'stone', .6);
      ctx.fillStyle = 'rgba(32,20,12,.25)'; for (let x = 0; x < z.w; x += 60) ctx.fillRect(x, z.y, 2, z.h); for (let y = z.y; y < z.y + z.h; y += 60) ctx.fillRect(z.x, y, z.w, 2);
    } else {
      if (wood) { ctx.fillStyle = wood; ctx.fillRect(Math.max(z.x, x0), Math.max(z.y, y0), Math.min(z.x + z.w, x1) - Math.max(z.x, x0), Math.min(z.y + z.h, y1) - Math.max(z.y, y0)); continue; }
      ctx.fillStyle = PAL.plank; const ys = Math.max(z.y, Math.floor(y0 / 36) * 36), ye = Math.min(z.y + z.h, y1);
      for (let y = ys; y < ye; y += 36) { ctx.fillRect(Math.max(0, x0), y, Math.min(z.w, x1 - x0), 2); for (let x = ((y / 36) % 2) * 60; x < z.w; x += 120) if (x > x0 - 4 && x < x1) ctx.fillRect(x, y, 2, 36); }
    }
  }
  // the edge of the block
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 6; ctx.strokeRect(0, 0, L.W, L.H);
}
function draw() {
  if (!ctx) return;
  camera();
  const { w, h, dpr } = view, s = cam.s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a100a'; ctx.fillRect(0, 0, el.floor.width, el.floor.height);
  ctx.setTransform(s * dpr, 0, 0, s * dpr, (w / 2 - cam.x * s) * dpr, (h / 2 - cam.y * s) * dpr);
  const x0 = cam.x - w / 2 / s, y0 = cam.y - h / 2 / s, x1 = cam.x + w / 2 / s, y1 = cam.y + h / 2 / s;
  floor(x0, y0, x1, y1);
  const g = cur.h, R = g.R * cur.mul;
  // what's still on the floor and in view; things that fit right now get a soft gold rim
  for (let i = 0; i < L.items.length; i++) {
    if (cur.gone[i]) continue;
    const it = L.items[i], r = KINDS[it.k].r;
    if (it.x + r < x0 || it.x - r > x1 || it.y + r < y0 || it.y - r > y1) continue;
    item(it, 1, r <= R * 0.86 && it.k >= 2);
  }
  // the grinder: a dark hole with a steel rim and turning blades
  lamp(ctx, g.x, g.y, R * (cur.boost > 0 ? 3.4 : 2.3), cur.boost > 0 ? '#ff5a2a' : '#ffc070', cur.boost > 0 ? .9 : .4);
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.beginPath(); ctx.arc(0, 0, R + 3, 0, 7); ctx.fillStyle = PAL.rim; ctx.fill(); skin(ctx, 'metal', .7, 120, .8); ctx.lineWidth = Math.max(2.5, R * .05); ctx.strokeStyle = PAL.ink; ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, R + 1, -2.6, -.6); ctx.lineWidth = Math.max(1.5, R * .06); ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R - 1, 0, 7); const pit = ctx.createRadialGradient(0, R * .25, R * .1, 0, 0, R); pit.addColorStop(0, '#000'); pit.addColorStop(.7, PAL.hole); pit.addColorStop(1, '#4a2614'); ctx.fillStyle = pit; ctx.fill();
  const spin = calm() ? 0 : (performance.now() / (cur.boost > 0 ? 90 : 260)) % 7;
  ctx.rotate(spin); ctx.strokeStyle = 'rgba(200,204,212,.35)'; ctx.lineWidth = Math.max(2, R * .12);
  for (let a = 0; a < 3; a++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * .7, 0); ctx.stroke(); }
  ctx.restore();
  // gulps: things shrink and spin into the grinder
  for (const p of fx) {
    const it = L.items[p.i], k = Math.max(0, p.t);
    item({ ...it, x: g.x + (it.x - g.x) * k, y: g.y + (it.y - g.y) * k, a: it.a + (1 - k) * 4 }, .25 + k * .75);
  }
  // big gulps get their name popped up
  for (const p of pops) lamp(ctx, p.x, p.y, (p.big ? 90 : 46) / s, PAL.glow, Math.max(0, Math.min(1, p.t)) * .6);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const p of pops) {
    const sz = (p.big ? 26 : 18) / s, y = p.y - (1.1 - p.t) * 60 / s;
    ctx.globalAlpha = Math.min(1, p.t * 2); ctx.font = `900 ${sz}px system-ui, sans-serif`;
    ctx.lineWidth = sz * .22; ctx.strokeStyle = PAL.ink; ctx.strokeText(p.txt, p.x, y); ctx.fillStyle = p.big ? PAL.glow : '#fff8ec'; ctx.fillText(p.txt, p.x, y);
  }
  ctx.globalAlpha = 1;
}
// The little map in the corner: the block, what's left on it (gold if it fits) and the grinder.
function drawMap() {
  if (!mctx) return;
  const mw = el.map.width, mh = el.map.height, s = Math.min(mw / L.W, mh / L.H);
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mw, mh);
  mctx.setTransform(s, 0, 0, s, (mw - L.W * s) / 2, (mh - L.H * s) / 2);
  mctx.fillStyle = 'rgba(32,20,12,.75)'; mctx.fillRect(0, 0, L.W, L.H);
  const R = cur.h.R * cur.mul;
  for (let i = 0; i < L.items.length; i++) {
    if (cur.gone[i]) continue;
    const it = L.items[i], r = Math.max(10, KINDS[it.k].r);
    mctx.fillStyle = KINDS[it.k].r <= R * 0.86 ? '#ffd23a' : 'rgba(255,248,236,.55)';
    mctx.fillRect(it.x - r / 2, it.y - r / 2, r, r);
  }
  mctx.strokeStyle = '#ff5a4a'; mctx.lineWidth = 2 / s;
  const vw = view.w / cam.s, vh = view.h / cam.s; mctx.strokeRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh);
  mctx.fillStyle = '#fff8ec'; mctx.beginPath(); mctx.arc(cur.h.x, cur.h.y, Math.max(cur.h.R, 24), 0, 7); mctx.fill();
}

// Tests: the floor as it stands.
export const gulpGame = () => ({ L, cur, fits: it => fits(cur.h.R * cur.mul, it), share: share(cur), marks: marksOf(cur) });
export default { open: openGulp, has: hasGulp, info: gulpInfo };
