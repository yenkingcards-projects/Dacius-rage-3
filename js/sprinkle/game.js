// Sprinkle Shot: a picture made of sprinkles sits in a frame with a belt around it. Tap the
// front syrup bottle of a line to send it round the belt. From each spot it squirts at the first
// sprinkle it sees, if that sprinkle is its colour. A bottle with syrup left comes back to the
// shelf; tap it to send it round again. If a bottle comes back to a full shelf, you're stuck.
// Rage: the helper grabs every bottle on the shelf (or the front of each line) and squirts all of
// it at once, even at hidden sprinkles. FULL RAGE also adds two shelf spots.
import { S, save } from '../save.js';
import { COLORS, KEYS, makeLevel, newState, canLoad, load, tick, spotXY, left, storm } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { once, glow as lamp, tint, skin, relight } from '../paint.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Three lines and a big shelf', drip: 'A smaller shelf', double: 'Four lines, four shelf spots', rage: 'Five on the belt, a tight shelf' };
const WINS = ['Picture perfect!', 'Sprinkled!', 'Sweet shot!', 'All syruped up!'];
const SAYS = ["Easy now. A little colour goes a long way.", "Let's get those sprinkles where they belong.", "Beautiful. There is still room for one more."];
const TICK = 55, C = 16;
// Frame, belt and syrup colours, checked by test/contrast.mjs.
export const PAL = { frame: '#2a1a0e', belt: '#4a3020', ink: '#20140c', blank: '#3a2618', syrups: KEYS.map(k => COLORS[k]) };

let root = null, goHome = null, el = {}, cur = null, L = null, s = null, ctx = null, raf = 0, acc = 0, last = 0, busy = false;
let fx = [], hud = {}, shelfEls = [];
const G = () => store('sprinkle');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const col = c => COLORS[KEYS[c]];

export function hasSprinkle() { const c = S.sprinkle && S.sprinkle.cur; return !!(c && !c.won && !c.over); }
export function sprinkleInfo() { const c = S.sprinkle.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${left(c.s.g)} sprinkles left`; }

export function openSprinkle(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasSprinkle()) show();
  else pickSprinkle();
}
function pickSprinkle() { diffSheet('Sprinkle Shot', 'sprinkle', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  G().cur = { d, lv, s: newState(L), used: false, stuck: false, won: false, over: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'sprinkle'; save();
  L = makeLevel(cur.d, cur.lv); s = cur.s;
  busy = false; fx = []; hud = {}; acc = 0;
  build(); paint(); draw();
  if (s.belt.length) run();
}
function build() {
  const N = (L.n + 2) * C;
  root.innerHTML = `
  <div class="scr sprinkle">
    ${levelHead('Sprinkle Shot', cur.d, cur.lv)}
    <div class="goal"><span><small>Picture</small><b>${L.name}</b></span><em><b class="ssleft">0</b><small>sprinkles</small></em></div>
    <div class="pstage ssstage"><canvas class="sspic" width="${N * 2}" height="${N * 2}"></canvas>${actorHtml}</div>
    <div class="ssshelf" aria-label="Shelf"></div>
    <div class="sslines">${L.lines.map((_, i) => `<button class="ssline" data-l="${i}" aria-label="Line ${i + 1}"></button>`).join('')}</div>
    <p class="tip">Tap a bottle to send it round the belt.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = x => root.querySelector(x);
  el = { scr: q('.scr'), stage: q('.ssstage'), pic: q('.sspic'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.ssleft'), shelf: q('.ssshelf'), lines: [...root.querySelectorAll('.ssline')], tip: q('.tip') };
  ctx = el.pic.getContext('2d');
  shelfEls = [];
  el.scr.addEventListener('click', e => {
    const ln = e.target.closest('.ssline'); if (ln) { sprinkleLoad('line', +ln.dataset.l); return; }
    const sh = e.target.closest('.ssslot'); if (sh) { if (sh.classList.contains('full')) sprinkleLoad('shelf', +sh.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Sprinkle Shot', pickSprinkle, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
const bottle = b => `<i class="ssbtl" style="--c:${col(b.c)}"><u>${b.a}</u></i>`;
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  set('left', left(s.g));
  // lines: the front bottle and a peek at the two behind it
  el.lines.forEach((ln, i) => {
    const q = s.lines[i], key = q.slice(0, 3).map(b => `${b.c}:${b.a}`).join() + '|' + q.length;
    if (ln.dataset.k !== key) { ln.dataset.k = key; ln.innerHTML = q.slice(0, 3).map(bottle).join('') + (q.length > 3 ? `<small>+${q.length - 3}</small>` : ''); }
    ln.classList.toggle('empty', !q.length);
  });
  // shelf: one slot element per spot, filled or not
  const spots = L.shelf + (s.extra || 0);
  while (shelfEls.length < spots) { const b = document.createElement('button'); b.className = 'ssslot'; b.dataset.i = shelfEls.length; el.shelf.appendChild(b); shelfEls.push(b); }
  shelfEls.forEach((b, i) => {
    const x = s.shelf[i], key = x ? `${x.c}:${x.a}` : '';
    if (b.dataset.k !== key) { b.dataset.k = key; b.innerHTML = x ? bottle(x) : ''; b.classList.toggle('full', !!x); if (x) { b.classList.remove('ssin'); b.offsetWidth; b.classList.add('ssin'); } }
  });
  el.shelf.classList.toggle('tight', s.shelf.length >= spots - 1);
  el.scr.classList.toggle('sswait', !canLoad(L, s));
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
function loop(t) {
  raf = 0;
  if (!el.pic || !el.pic.isConnected) return;
  const dt = last ? Math.min(250, t - last) : 16; last = t;
  if (s.belt.length && !busy && !cur.stuck && !cur.won && !cur.over) {
    acc += dt;
    while (acc >= TICK && s.belt.length) { acc -= TICK; step(); if (cur.stuck || cur.won || cur.over) break; }
  } else acc = 0;
  for (const p of fx) p.t -= dt / 260;
  fx = fx.filter(p => p.t > 0);
  draw();
  if ((s.belt.length && !cur.stuck && !cur.won && !cur.over) || fx.length) raf = requestAnimationFrame(loop);
}
// One tick of the belt, with sound and effects.
function step() {
  const r = tick(L, s);
  if (r.shots.length) {
    tone(700 + (r.shots.length % 5) * 60, .03, 'triangle', .03);
    if (!calm()) for (const sh of r.shots) fx.push({ b: { ...sh.b }, i: sh.i, c: sh.b.c, t: 1 });
  }
  if (r.done.length) { sfx.good(); buzz(8); }
  if (r.back.length) { sfx.place(); buzz(5); }
  if (r.shots.length || r.done.length || r.back.length) { save(); paint(); }
  if (!left(s.g)) { win(); return; }
  if (r.stuck) {
    if (!cur.used) { cur.stuck = true; save(); paint(); stuckToast(); return; }
    cur.over = true; save(); paint();
    setTimeout(() => el.pic.isConnected && loseCard(root, 'Shelf is full!', `${left(s.g)} sprinkles were left on the picture.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 500);
  }
}
// Send a bottle round: from 'line' i (its front bottle) or 'shelf' spot i. Exported for the tests.
export function sprinkleLoad(from, i) {
  if (busy || cur.won || cur.over) return false;
  if (cur.stuck) { stuckToast(); return false; }
  const src = from === 'line' ? el.lines[i] : shelfEls[i];
  if (!canLoad(L, s)) { if (src) { src.classList.remove('ssno'); src.offsetWidth; src.classList.add('ssno'); } sfx.tap(); toast(s.belt.length >= L.belt ? `The belt holds ${L.belt} bottles.` : 'Wait for the bottle to move along.', 1200); return false; }
  const b = load(L, s, from, i);
  if (!b) { sfx.tap(); return false; }
  el.tip.classList.add('gone');
  sfx.tap(); buzz(6); save(); paint(); run();
  return true;
}
// Tests: run the belt n ticks at once.
export function sprinkleRun(n = 1) { for (let k = 0; k < n && s.belt.length && !cur.stuck && !cur.won && !cur.over; k++) step(); paint(); }
const stuckToast = () => toast(`The shelf is full! Tap Rage and ${helperName('sprinkle')} squirts the shelf bottles.`, 3000);
function restart() { if (busy) return; sfx.tap(); stop(); start(cur.d, cur.lv); }
export async function rage() {
  if (busy || cur.won || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const before = s.g.slice(), hit = storm(s, L.n, full);
    if (!calm()) for (const i of hit) fx.push({ i, c: before[i], burst: true, t: 1 + Math.random() * .4 });
    cur.stuck = false;
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); run(); if (!cur.won && !left(s.g)) win(); }
}
function win() {
  if (cur.won) return;
  cur.won = true;
  const beans = 1 + (s.taps <= L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, taps = s.taps;
  el.pic.classList.add('sswin'); sfx.good(); buzz([12, 30, 16]);
  const ducks = finishLevel('sprinkle', d, lv, beans);
  setTimeout(() => {
    if (!el.pic.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${L.name} done in ${taps} bottle${taps === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 1100);
}

// ---- drawing ----
const cx = x => (x + 1) * C + C / 2;
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// One sugar sprinkle: a glossy little pillow, painted once per colour.
const candy = c => once('candy' + c, 48, 48, q => {
  const o = ctx; ctx = q; const v = q.createLinearGradient(0, 4, 0, 44); v.addColorStop(0, tint(c, .38)); v.addColorStop(.45, c); v.addColorStop(1, tint(c, -.24));
  q.fillStyle = 'rgba(0,0,0,.45)'; rrect(4, 7, 40, 40, 13); q.fill(); q.fillStyle = tint(c, -.42); rrect(3, 5, 42, 40, 13); q.fill(); q.fillStyle = v; rrect(3, 3, 42, 37, 13); q.fill();
  q.fillStyle = 'rgba(255,255,255,.75)'; rrect(9, 7, 22, 7, 3.4); q.fill(); q.beginPath(); q.arc(37, 11, 3, 0, 7); q.fill(); ctx = o; relight(q.canvas, { gloss: .7, grain: .7, sss: 1, bump: 1.1, ev: .96 });
});
function drawBottle(x, y, c, a) {
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 8, 7, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = col(c); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.5;
  rrect(x - 5, y - 4, 10, 11, 3); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - 2, y - 8, 4, 4); ctx.strokeRect(x - 2, y - 8, 4, 4);
  ctx.fillStyle = PAL.ink; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(a, x, y + 2);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x - 3.6, y - 2.4, 1.5, 6);
}
function draw() {
  if (!ctx) return;
  const n = L.n, N = (n + 2) * C;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = PAL.belt; ctx.fillRect(0, 0, N, N);
  // belt slats
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  for (let k = 0; k < n + 2; k++) { ctx.fillRect(k * C, 0, 1, C); ctx.fillRect(k * C, N - C, 1, C); ctx.fillRect(0, k * C, C, 1); ctx.fillRect(N - C, k * C, C, 1); }
  skin(ctx, 'wood', .7, 144, .4, [0, 0, N, N]);
  ctx.fillStyle = PAL.frame; ctx.fillRect(C - 2, C - 2, n * C + 4, n * C + 4);
  // the sprinkles: rounded little sticks
  for (let i = 0; i < n * n; i++) {
    const v = s.g[i], x = (i % n + 1) * C, y = (((i / n) | 0) + 1) * C;
    if (v < 0) { if (L.grid[i] >= 0) { ctx.fillStyle = PAL.blank; ctx.fillRect(x + 6, y + 6, 4, 4); } continue; }
    ctx.drawImage(candy(col(v)), x + .5, y + .5, C - 1, C - 1);
  }
  // squirts and Rage bursts
  for (const p of fx) {
    const tx = cx(p.i % n), ty = cx((p.i / n) | 0);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.t));
    if (p.burst) { lamp(ctx, tx, ty, C * 1.7, col(p.c >= 0 ? p.c : 0), p.t); ctx.fillStyle = col(p.c >= 0 ? p.c : 0); ctx.beginPath(); ctx.arc(tx, ty, (1.3 - p.t * .6) * C * .5, 0, 7); ctx.fill(); }
    else { const [bx, by] = spotXY(n, Math.max(0, p.b.p - 1)); ctx.strokeStyle = col(p.c); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx(bx), cx(by)); ctx.lineTo(tx, ty); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke(); lamp(ctx, tx, ty, C * 1.5, col(p.c), p.t); }
  }
  ctx.globalAlpha = 1;
  // bottles on the belt, gliding between spots
  const f = calm() ? 1 : Math.min(1, acc / TICK);
  for (const b of s.belt) {
    const [x0, y0] = spotXY(n, Math.max(0, b.p - 1)), [x1, y1] = spotXY(n, Math.min(4 * n - 1, b.p));
    drawBottle(cx(x0 + (x1 - x0) * f), cx(y0 + (y1 - y0) * f), b.c, b.a);
  }
}

// Tests: the belt as it stands.
export const sprinkleGame = () => ({ L, s, cur });
export default { open: openSprinkle, has: hasSprinkle, info: sprinkleInfo };
