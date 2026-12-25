// Pin Panic: King Quackers is stuck in his royal tub and VERY dramatic about it.
// Pull the pins in the right order so the gold beans pour in and the hot coffee and the
// raccoon stay away from him. The board is one canvas; the king and his bubble sit on top.
import { S, save } from '../save.js';
import { LEVELS, NEED, load, pull, tick, result, raccoons, rageCool, isPin, settled } from './engine.js';
import { iconPic, flamePic, kingPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { once, glow, ball, noise, skin, relight } from '../paint.js';
import { toast, fit } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'The king wants half the gold', drip: 'The king wants most of the gold', double: 'Three quarters of the gold', rage: 'Nearly every gold bean' };
const IDLE = ['Help! My royal tub has NO gold in it!', 'Is it hot in here? It feels hot. Save me!', 'A king should not have to wait like this!', 'Somebody pull something! Anything! Wait, not that!'];
const HOT = ['HOT HOT HOT! Not the royal feathers!', 'Is that COFFEE?! Keep it away from me!', 'Too hot! I am a duck, not a latte!'];
const SNEAK = ['A RACCOON! It wants my crown!', 'Guards! GUARDS! There is a trash panda!', 'Do not let that raccoon near me!'];
const GOLD = ['Ooh, shiny! More, more!', 'Gold beans! I feel so much better!', 'Yes! Fill my tub with treasure!'];
const SAFE = ['Ahh, latte foam. How royal.', 'Foam? I love foam.'];
const WINS = ['Long live the king!', 'Royal rescue!', 'His Majesty is saved!', 'Gold for the king!'];
const SAYS = ['GRR! Shoo, raccoon! And YOU, coffee, cool it!', 'RAAAGE! Nobody burns my king!', 'Hmph! Everybody calm down. Especially you, Your Majesty.'];

let root = null, goHome = null, el = {}, cur = null, st = null, ctx = null, cs = 32, raf = 0, last = 0, acc = 0, said = '', saidAt = 0, ended = false, busy = false;
const G = () => store('pin');

export function hasPin() { const c = S.pin && S.pin.cur; return !!(c && !c.won); }
export function pinInfo() { const c = S.pin.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${LEVELS[(c.lv - 1) % LEVELS.length].name}`; }

export function openPin(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasPin()) show();
  else pickPin();
}
function pickPin() { diffSheet('Pin Panic', 'pin', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) { G().cur = { d, lv, used: false, won: false }; show(); }
function show() {
  cur = G().cur; S.last = 'pin'; cur.used = false; save();
  st = load(cur.lv - 1, cur.d); ended = false; busy = false; said = '';
  build(); paint(); draw(); talk(pick(IDLE), true);
  cancelAnimationFrame(raf); last = 0; acc = 0; raf = requestAnimationFrame(loop);
}

function build() {
  root.innerHTML = `
  <div class="scr pin">
    ${levelHead('Pin Panic', cur.d, cur.lv)}
    <div class="goal"><span>${fit(st.name, 'small')}<b class="pg">0 / ${st.need} gold</b></span><em><b class="pp">0</b><small>pins</small></em></div>
    <div class="pstage pinstage"><div class="pinbox" style="aspect-ratio:${st.w} / ${st.h};--h:${st.h}"><canvas class="pinc" width="${st.w * 32}" height="${st.h * 32}"></canvas><img class="king" alt="" draggable="false"><div class="kbub"></div></div>${actorHtml}</div>
    <p class="tip">Tap a pin to pull it. Order matters!</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.pinstage'), box: q('.pinbox'), canvas: q('.pinc'), king: q('.king'), bub: q('.kbub'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), gold: q('.pg'), pins: q('.pp'), tip: q('.tip') };
  ctx = el.canvas.getContext('2d');
  el.king.src = kingPic(96);
  // the king sits on his tub
  const ks = st.grid.map((v, k) => v === 'K' ? k : -1).filter(k => k >= 0);
  const kx = ks.reduce((a, k) => a + (k % st.w) + 0.5, 0) / ks.length, ky = Math.min(...ks.map(k => (k / st.w) | 0));
  el.king.style.cssText = `left:${(kx / st.w) * 100}%;top:${((ky + 0.9) / st.h) * 100}%`;
  el.bub.style.cssText = kx / st.w > 0.5 ? `right:${(1 - (kx - 0.5) / st.w) * 100}%;top:${((ky - 1.4) / st.h) * 100}%` : `left:${((kx - 0.5) / st.w) * 100}%;top:${((ky - 1.4) / st.h) * 100}%`;
  q('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Pin Panic', pickPin, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  el.canvas.addEventListener('pointerdown', e => {
    const r = el.canvas.getBoundingClientRect(); if (!r.width) return;
    const x = (e.clientX - r.left) / r.width * st.w, y = (e.clientY - r.top) / r.height * st.h;
    let bestPin = null, bd = 1.6;
    st.grid.forEach((v, k) => { if (!isPin(v)) return; const d = Math.hypot((k % st.w) + 0.5 - x, ((k / st.w) | 0) + 0.5 - y); if (d < bd) { bd = d; bestPin = v; } });
    if (bestPin) pinPull(bestPin);
  });
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function loop(t) {
  if (!el.canvas || !el.canvas.isConnected) { stop(); return; }
  const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
  if (!busy && !ended) { acc += dt; while (acc > 1 / 30) { acc -= 1 / 30; step(); if (ended) break; } }
  draw();
  raf = requestAnimationFrame(loop);
}
function talk(line, force = false) {
  const now = Date.now();
  if (!force && (line === said || now - saidAt < 1400)) return;
  said = line; saidAt = now; el.bub.textContent = line; el.bub.classList.remove('show'); el.bub.offsetWidth; el.bub.classList.add('show');
}
// One step of the world, then react: sounds, the king's lines, and the end of the level.
function step() {
  tick(st);
  if (st.events.length) {
    const ev = st.events.splice(0);
    if (ev.includes('gold')) { sfx.place(); talk(pick(GOLD)); }
    if (ev.includes('latte')) sfx.good();
    if (ev.includes('scared')) { sfx.good(); toast('The raccoon ran off!', 1200); }
    if (ev.includes('foam')) talk(pick(SAFE));
    paint();
  }
  // trouble near the tub makes the king panic
  const ky = Math.min(...st.grid.map((v, k) => v === 'K' ? (k / st.w) | 0 : 99));
  let hot = false, sneak = false;
  st.grid.forEach((v, k) => { if (((k / st.w) | 0) >= ky - 3) { if (v === 'c') hot = true; if (v === 'r') sneak = true; } });
  if (hot) talk(pick(HOT)); else if (sneak) talk(pick(SNEAK));
  const r = result(st);
  if (r === 'lost') lose(st.lost === 'raccoon' ? 'The raccoon got the crown!' : 'Royal hot tub!', st.lost === 'raccoon' ? 'King Quackers is very upset about his crown.' : 'King Quackers got a hot coffee bath. He will be fine. Probably.');
  else if (r === 'won') win();
  else if (r === 'stuck') {
    if (raccoons(st) && !cur.used) { if (said !== 'stuck') { said = 'stuck'; toast('The raccoon is still lurking. Tap Rage to scare it off!', 3000); } return; }
    lose('Not enough gold!', `The king got ${st.got} of the ${st.need} gold beans he wanted.`);
  }
}
function paint() {
  el.gold.textContent = `${Math.min(st.got, st.need)} / ${st.need} gold`;
  el.pins.textContent = st.pins.length;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// Pull pin p (a digit). Exported for the tests.
export function pinPull(p) {
  if (busy || ended || !st.pins.includes(p)) return false;
  pull(st, p); sfx.tap(); buzz(15); el.tip.classList.add('gone'); paint();
  return true;
}
// Test hook: run the world for n steps (or until it settles) without waiting for frames.
export function pinRun(n = 400) { for (let t = 0; t < n && !ended; t++) { step(); if (settled(st) && t > 20) break; } return { got: st.got, need: st.need, ended, won: cur.won, lost: st.lost, pins: [...st.pins] }; }

// ---- drawing ----
// Colours the tests check for contrast: hot coffee must not hide in the walls, cream must show on the floor.
export const PAL = { bg: '#ecd9b8', wall: '#66727f', wallHi: '#7b8794', coffee: '#4a2410', steam: '#ff8a3a', cream: '#fffdf6', creamEdge: '#b89a72', pin: '#aab6c2' };
// Every square of the pipework is painted once: chiselled stone, bubbling coffee, whipped foam.
const tile = id => once('pin' + id, 64, 64, q => {
  q.scale(2, 2); const R = (c, x, y, a, b) => { q.fillStyle = c; q.fillRect(x, y, a, b); }, n = +id.slice(-1) || 0;
  if (id === 'bg') { R(PAL.bg, 0, 0, 32, 32); R('rgba(150,96,48,.13)', 0, 0, 32, 1); R('rgba(150,96,48,.13)', 0, 16, 32, 1); R('rgba(150,96,48,.13)', 8, 0, 1, 16); R('rgba(150,96,48,.13)', 24, 16, 1, 16); R('rgba(255,255,255,.3)', 0, 1, 32, 1); R('rgba(255,255,255,.3)', 0, 17, 32, 1); }
  else if (id.startsWith('wall')) { R('#38424d', 0, 0, 32, 32); const v = q.createLinearGradient(0, 0, 0, 32); v.addColorStop(0, '#93a0ad'); v.addColorStop(.35, PAL.wallHi); v.addColorStop(1, '#525d69'); R(v, 1.5, 1.5, 29, 28); R('rgba(255,255,255,.4)', 2, 2, 28, 1.6); R('rgba(255,255,255,.18)', 2, 3, 1.5, 25); R('rgba(0,0,0,.22)', 28.6, 3, 1.8, 26); for (let i = 0; i < 16; i++) R(noise(i + n * 20) > .5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.13)', 4 + noise(i + n * 9) * 23, 5 + noise(i + n * 5 + 40) * 21, 2.4, 1.4); }
  else if (id === 'tub') { const v = q.createLinearGradient(0, 0, 0, 32); v.addColorStop(0, '#a4e2ff'); v.addColorStop(1, '#5ab4ee'); R(v, 0, 0, 32, 32); R('rgba(255,255,255,.4)', 4, 12, 9, 2); R('rgba(255,255,255,.3)', 18, 21, 8, 2); }
  else if (id === 'coffee') { const v = q.createLinearGradient(0, 0, 32, 0); v.addColorStop(0, '#5c3018'); v.addColorStop(.5, PAL.coffee); v.addColorStop(1, '#5c3018'); R(v, 0, 0, 32, 32); q.fillStyle = 'rgba(255,170,90,.24)'; for (const [x, y, r] of [[7, 22, 2], [19, 12, 1.5], [26, 25, 2.4]]) { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); } }
  else { R('#f0d6ac', 0, 0, 32, 32); for (let i = 0; i < 15; i++) { const x = (i % 4) * 8 + noise(i + n * 31) * 7, y = ((i / 4) | 0) * 8 + noise(i + n * 17 + 60) * 7, r = 2.4 + noise(i + 90) * 3; for (const ox of [-32, 0, 32]) for (const oy of [-32, 0, 32]) { q.fillStyle = 'rgba(178,120,64,.42)'; q.beginPath(); q.arc(x + ox, y + oy + 1.1, r, 0, 7); q.fill(); q.fillStyle = '#fff6e4'; q.beginPath(); q.arc(x + ox - .4, y + oy - .3, r * .86, 0, 7); q.fill(); } } }
  const [sf, a, o] = id === 'bg' ? ['stone', .4] : id.startsWith('wall') ? ['stone', .75, { gloss: .7, grain: .9, sss: 0, bump: 1.4, size: 40, ev: 1 }] : id === 'tub' ? ['water', .5] : id === 'coffee' ? ['ceramic', .3] : ['sugar', .35];
  skin(q, sf, a, 32, .5, [0, 0, 32, 32]); if (o) relight(q.canvas, o);
});
// A nugget: hammered gold with its own glints, three ways up.
const nugget = n => once('nugget' + n, 96, 96, q => { q.translate(48, 48); q.rotate(n * .5); const v = q.createLinearGradient(0, -30, 0, 30); v.addColorStop(0, '#ffd85a'); v.addColorStop(1, '#e8940c'); q.fillStyle = v; q.strokeStyle = '#20140c'; q.lineWidth = 6; q.beginPath(); q.ellipse(0, 0, 40, 32, 0, 0, 7); q.fill(); skin(q, 'metal', .5, 70, .6); q.stroke(); q.lineCap = 'round'; q.beginPath(); q.moveTo(-19, 0); q.quadraticCurveTo(0, -13, 19, 0); q.stroke(); q.setTransform(1, 0, 0, 1, 0, 0); relight(q.canvas, { gloss: 1, grain: .4, sss: .5, bump: 1.2 }); });
function draw() {
  if (!ctx) return;
  cs = 32;
  const { grid: g, w, h } = st;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(tile('bg'), 0, 0, cs, cs); ctx.fillStyle = ctx.createPattern(tile('bg'), 'repeat') || PAL.bg; ctx.fillRect(0, 0, w * cs, h * cs);
  const light = ctx.createRadialGradient(w * cs / 2, h * cs * .3, cs, w * cs / 2, h * cs / 2, h * cs * .75); light.addColorStop(0, 'rgba(255,244,214,.5)'); light.addColorStop(1, 'rgba(120,64,24,.34)'); ctx.fillStyle = light; ctx.fillRect(0, 0, w * cs, h * cs);
  // walls drop a soft shadow into the rooms
  ctx.fillStyle = 'rgba(70,34,10,.26)'; for (let k = 0; k < g.length; k++) if (g[k] === '#') { const x = (k % w) * cs, y = ((k / w) | 0) * cs; ctx.fillRect(x + 5, y + 7, cs, cs); }
  ctx.lineWidth = 2; ctx.strokeStyle = '#20140c';
  for (let k = 0; k < g.length; k++) {
    const v = g[k], x = (k % w) * cs, y = ((k / w) | 0) * cs;
    if (v === '#') ctx.drawImage(tile('wall' + (k % 3)), x, y, cs, cs);
    else if (v === 'K') { ctx.drawImage(tile('tub'), x, y, cs, cs); if (g[k - w] !== 'K') { ctx.fillStyle = '#fff8ec'; ctx.fillRect(x, y, cs, 6); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(x, y, cs, 2); } }
    else if (v === 'g') { glow(ctx, x + cs / 2, y + cs / 2, cs * .8, '#ffb020', .28); ctx.drawImage(nugget(k % 3), x - 1, y - 1, cs + 2, cs + 2); }
    else if (v === 'c') { ctx.drawImage(tile('coffee'), x, y, cs, cs); if (g[k - w] !== 'c') { ctx.fillStyle = '#d8935a'; ctx.fillRect(x, y, cs, 4); glow(ctx, x + cs / 2, y, cs, '#ff8a3a', .3); } ctx.strokeStyle = PAL.steam; ctx.lineWidth = 2.5; ctx.beginPath(); for (const sx of [9, 20]) { ctx.moveTo(x + sx, y + cs - 6); ctx.quadraticCurveTo(x + sx + 5, y + cs / 2, x + sx, y + 8); } ctx.stroke(); ctx.strokeStyle = '#20140c'; ctx.lineWidth = 2; }
    else if (v === 'm') { ctx.fillStyle = PAL.cream; ctx.fillRect(x, y, cs, cs); ctx.fillStyle = '#e6d2b0'; ctx.fillRect(x + 2, y + cs - 8, cs - 4, 5); ctx.strokeStyle = PAL.creamEdge; ctx.strokeRect(x + 1, y + 1, cs - 2, cs - 2); ctx.strokeStyle = '#20140c'; }
    else if (v === 'f') ctx.drawImage(tile('foam' + (k % 2)), x, y, cs, cs);
    else if (v === 'r') {
      ctx.fillStyle = '#8a8f96'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs * 0.56, cs * 0.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 6, y + 10); ctx.lineTo(x + 9, y + 1); ctx.lineTo(x + 14, y + 7); ctx.moveTo(x + cs - 6, y + 10); ctx.lineTo(x + cs - 9, y + 1); ctx.lineTo(x + cs - 14, y + 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#20140c'; ctx.fillRect(x + 5, y + 14, cs - 10, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + 10, y + 16, 3, 3); ctx.fillRect(x + cs - 13, y + 16, 3, 3);
    }
  }
  // pins: a silver rod with a red handle at one end
  const seen = new Set();
  for (let k = 0; k < g.length; k++) {
    const v = g[k]; if (!isPin(v) || seen.has(v)) continue; seen.add(v);
    const cells = []; g.forEach((u, j) => { if (u === v) cells.push(j); });
    const xs = cells.map(j => j % w), ys = cells.map(j => (j / w) | 0);
    const x0 = Math.min(...xs) * cs, x1 = (Math.max(...xs) + 1) * cs, y0 = Math.min(...ys) * cs, y1 = (Math.max(...ys) + 1) * cs, flat = x1 - x0 >= y1 - y0;
    const rod = flat ? ctx.createLinearGradient(0, (y0 + y1) / 2 - 5, 0, (y0 + y1) / 2 + 5) : ctx.createLinearGradient((x0 + x1) / 2 - 5, 0, (x0 + x1) / 2 + 5, 0); rod.addColorStop(0, '#fff'); rod.addColorStop(.35, PAL.pin); rod.addColorStop(1, '#5a6672');
    ctx.fillStyle = 'rgba(40,18,4,.3)'; if (flat) ctx.fillRect(x0, (y0 + y1) / 2 + 4, x1 - x0, 7); else ctx.fillRect((x0 + x1) / 2 + 3, y0, 7, y1 - y0);
    ctx.fillStyle = rod;
    if (flat) { ctx.fillRect(x0, (y0 + y1) / 2 - 5, x1 - x0, 10); ctx.strokeRect(x0, (y0 + y1) / 2 - 5, x1 - x0, 10); }
    else { ctx.fillRect((x0 + x1) / 2 - 5, y0, 10, y1 - y0); ctx.strokeRect((x0 + x1) / 2 - 5, y0, 10, y1 - y0); }
    const hx = flat ? x1 - 9 : (x0 + x1) / 2, hy = flat ? (y0 + y1) / 2 : y0 + 9;
    glow(ctx, hx, hy, 22, '#ff5a3a', .45); ball(ctx, hx, hy, 10, '#e8402c');
  }
}

function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
function lose(title, line) {
  if (ended) return;
  ended = true; cur.won = true; save(); sfx.wrong(); buzz(80);
  talk(title, true);
  setTimeout(() => el.canvas.isConnected && loseCard(root, title, line, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 900);
}
// Rage: Dacius scares off every raccoon and blows all the hot coffee into cool foam.
async function rage() {
  if (busy || ended) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (full) { cur.used = false; toast('FULL RAGE! Rage is ready again.', 1800); }
    rageCool(st); said = ''; draw();
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); }
}
function win() {
  if (ended) return;
  ended = true;
  cur.won = true;
  const beans = 1 + (st.got >= st.gold ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, got = st.got, all = st.gold;
  const ducks = finishLevel('pin', d, lv, beans);
  talk(pick(WINS), true);
  setTimeout(() => {
    if (!el.canvas.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${got} of ${all} gold beans in the royal tub`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 900);
}
export const pinLevels = LEVELS.length;
export { NEED };

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openPin, has: hasPin, info: pinInfo };
