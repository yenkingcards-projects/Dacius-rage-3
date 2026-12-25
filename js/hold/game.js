// Hold Your Rage: Rage Duck slides over hills of coffee foam to the giant mug before the
// coffee goes cold. Hold anywhere to get heavy and dive, let go to fly.
// The hills are one canvas; the header numbers update in place.
import { S, save } from '../save.js';
import { VW, VH, makeLevel, newRun, step, auto } from './engine.js';
import { draw as paintScene, newScene } from './scene.js';
import { iconPic, flamePic, duckPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Gentle hills, plenty of time', drip: 'Bigger hills, dive to win', double: 'Tall hills, fly over them', rage: 'Mountains of foam, no slacking' };
const WINS = ['Delivered hot!', 'Duck express!', 'Sliding into the mug!', 'Fresh brew, fast duck!'];
const SAYS = ["Little duck, I'll give your wings a boost!", "UP we go! Like a butterfly on a sunny hill.", "Catch that glide. The next slope is yours."];
const PERFECT = ['Smooth!', 'Perfect slide!', 'Butter!', 'Silky landing!'];
const SKILL = 3; // perfect slides for the skill bean

let root = null, goHome = null, el = {}, cur = null, g = null, L = null, ctx = null, last = 0, raf = 0, hud = {}, hold = false, busy = false, going = false, paused = false, duck = null, scene = null;
const G = () => store('hold');

export const hasHold = () => false; // runs are short, so there is nothing to continue
export const holdInfo = () => '';

export function openHold(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else pickHold();
}
function pickHold() { diffSheet('Hold Your Rage', 'hold', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  G().cur = { d, lv, used: false, won: false };
  cur = G().cur; S.last = 'hold'; save();
  L = makeLevel(d, lv); g = newRun(L.H); scene = newScene();
  busy = false; going = false; paused = false; hold = false; hud = {};
  build(); paint(); draw();
  cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(loop);
}
function build() {
  root.innerHTML = `
  <div class="scr hold">
    ${levelHead('Hold Your Rage', cur.d, cur.lv)}
    <div class="goal"><span><small>To the mug</small><b class="hd">0</b></span><em><b class="ht">0</b><small>seconds</small></em></div>
    <div class="hbar"><i></i><b class="hduck"></b></div>
    <div class="pstage hstage"><canvas class="hills" width="${VW * 2}" height="${VH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Hold anywhere to dive. Let go to fly.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.hstage'), cv: q('.hills'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), dist: q('.hd'), time: q('.ht'), bar: q('.hbar i'), bduck: q('.hduck'), tip: q('.tip') };
  ctx = el.cv.getContext('2d');
  duck = document.createElement('img'); duck.src = duckPic(112, 'red');
  el.bduck.innerHTML = img(duckPic(22, 'red'), 22, 22);
  q('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Hold Your Rage', () => { stop(); pickHold(); }, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  const down = e => { if (e.target.closest('button')) return; press(true); try { el.stage.setPointerCapture(e.pointerId); } catch { /* old browsers */ } };
  el.stage.addEventListener('pointerdown', down);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.stage.addEventListener(ev, () => press(false));
}
// The finger goes down or up. Exported for the tests.
export function press(on) {
  hold = on;
  if (on && !going && !cur.won && !paused) { going = true; el.tip.classList.add('gone'); sfx.tap(); }
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function loop(t) {
  if (!el.cv || !el.cv.isConnected) { stop(); return; }
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
  if (dt) tick(dt);
  draw(dt);
  raf = requestAnimationFrame(loop);
}
function tick(dt, pilot) {
  if (!going || cur.won || busy || paused) return;
  step(g, dt, pilot ? pilot(g) : hold);
  for (const e of g.events.splice(0)) {
    if (e === 'perfect') { sfx.good(); if (g.perfect <= SKILL || Math.random() < 0.4) toast(pick(PERFECT), 700); }
    else if (e === 'bonk') { sfx.wrong(); buzz(30); }
    else if (e === 'finish') { win(); return; }
  }
  if (g.t >= L.time) cold();
  paint();
}
// Run the game forward without the screen, for the tests. pilot(g) says whether to hold.
export function holdSim(sec, pilot = auto) {
  if (!going) press(true);
  for (let t = 0; t < sec && !cur.won && !paused; t += 1 / 60) tick(1 / 60, pilot);
  return { won: cur.won, t: g.t, x: g.x, paused, perfect: g.perfect };
}
export const holdGame = () => g;
export const holdLevel = () => L;

function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  const left = Math.max(0, L.H.len - g.x), f = Math.min(1, g.x / L.H.len);
  set('dist', `${Math.ceil(left / 100)} m`);
  set('time', Math.max(0, Math.ceil(L.time - g.t)));
  const w = `${(f * 100).toFixed(1)}%`;
  if (hud.w !== w) { hud.w = w; el.bar.style.width = w; el.bduck.style.left = w; }
  el.time.parentNode.classList.toggle('hot', L.time - g.t < 8);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// ---- drawing ---- (the world itself is in scene.js)
const quiet = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw(dt = 0) { if (ctx) paintScene(ctx, scene, g, { dt, hold, going, time: L.time, duck, calm: quiet }); }
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Out of time. With Rage left the run waits for it; otherwise the level is over.
function cold() {
  if (!cur.used) { paused = true; hold = false; toast('The coffee went cold! Tap Rage to reheat it.', 3000); return; }
  cur.won = true; save();
  const m = Math.ceil((L.H.len - g.x) / 100);
  setTimeout(() => el.cv.isConnected && loseCard(root, 'Coffee went cold!', `Rage Duck was ${m} m from the mug.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 400);
}
// Rage: Dacius straps a rocket to the duck, and reheats the coffee if it went cold.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (paused) { L.time = Math.ceil(g.t) + (full ? 12 : 8); paused = false; }
    going = true; g.boost = full ? 2.8 : 1.6; g.vx += full ? 600 : 350; g.vy = Math.min(g.vy, full ? -320 : -200); sfx.stomp();
    stormOut(el, 700);
  } finally { busy = false; save(); paint(); }
}
function win() {
  cur.won = true;
  const spare = Math.max(0, Math.floor(L.time - g.t)), p = g.perfect;
  const beans = 1 + (p >= SKILL ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur;
  const ducks = finishLevel('hold', d, lv, beans);
  sfx.good();
  setTimeout(() => {
    if (!el.cv.isConnected) return;
    stop();
    winCard(root, { title: pick(WINS), line: `${p} perfect slide${p === 1 ? '' : 's'} · ${spare}s to spare`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 500);
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openHold, has: hasHold, info: holdInfo };
