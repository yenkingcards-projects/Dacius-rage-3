// Drive-Thru Rage: the Rage Cafe drive-thru is jammed. Tap a car to send it the way it faces.
// If something is in the way it bumps and honks, and that costs a move. Clear the lot.
import { S, save } from '../save.js';
import { COLORS, makeLevel, cellsOf, blocker, free, left, bestTow, DIRS } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick } from '../cafe.js';

const LINES = { decaf: 'A small lot, lots of spare moves', drip: 'A few vans join the line', double: 'A packed lot', rage: 'Rush hour, barely any spare moves' };
const ORDERS = ['Large mocha to go!', 'One oat latte, extra rage!', 'Double espresso, step on it!', 'Iced caramel, honk honk!', 'Hot cocoa for the kids!', 'Pumpkin rage latte!'];
const WINS = ['Lot cleared!', 'Rush hour crushed!', 'Order up, all of them!', 'Zoom zoom!'];
const SAYS = ['GRR! Out of my drive-thru!', 'RAAAGE! Tow truck mode!', 'Hmph! You. Parked. Wrong.'];

let root = null, goHome = null, el = {}, cur = null, busy = false, carEls = [];
const G = () => store('drive');

export function hasDrive() { const c = S.drive && S.drive.cur; return !!(c && !c.won); }
export function driveInfo() { const c = S.drive.cur; return `${diffById(c.d).name} · Level ${c.lv} · ${left(c.L)} cars left`; }

export function openDrive(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasDrive()) show();
  else pickDrive();
}
function pickDrive() { diffSheet('Drive-Thru Rage', 'drive', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, moves: L.moves, max: L.moves, bumps: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'drive'; save(); busy = false; build(); paint(); }

function build() {
  const { w, h, cars } = cur.L;
  root.innerHTML = `
  <div class="scr drive">
    ${levelHead('Drive-Thru Rage', cur.d, cur.lv)}
    <div class="goal"><span><small>Cars in the lot</small><b class="dl">0</b></span><em><b class="dm">0</b><small>moves</small></em></div>
    <div class="pstage dstage"><div class="lot" style="aspect-ratio:${w} / ${h};--w:${w};--h:${h}"></div>${actorHtml}</div>
    <p class="tip">Tap a car to drive it out the way it faces.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.dstage'), lot: q('.lot'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.dl'), moves: q('.dm'), tip: q('.tip') };
  carEls = cars.map((c, i) => {
    if (c.gone) return null;
    const b = document.createElement('button');
    b.className = `car ${c.horiz ? 'hz' : 'vt'} d-${c.dir}${c.len === 3 ? ' van' : ''}`;
    b.dataset.i = i;
    b.style.cssText = `left:${(c.c / w) * 100}%;top:${(c.r / h) * 100}%;width:${((c.horiz ? c.len : 1) / w) * 100}%;height:${((c.horiz ? 1 : c.len) / h) * 100}%;--c:${COLORS[c.col]}`;
    b.innerHTML = '<i class="roof"></i><i class="arrow"></i>';
    el.lot.appendChild(b);
    return b;
  });
  q('.scr').addEventListener('click', e => {
    const car = e.target.closest('.car');
    if (car) { tapCar(+car.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Drive-Thru Rage', pickDrive, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function paint() {
  el.left.textContent = left(cur.L);
  el.moves.textContent = cur.moves;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// Drive car i away (it zooms off the lot), then remove it.
function zoom(i) {
  const c = cur.L.cars[i], b = carEls[i], { w, h } = cur.L;
  c.gone = true; carEls[i] = null;
  if (!b) return;
  const off = { r: (w - c.c) / c.len, l: -(c.c + c.len) / c.len, d: (h - c.r) / c.len, u: -(c.r + c.len) / c.len }[c.dir];
  b.classList.add('go'); b.disabled = true;
  b.style.transform = c.horiz ? `translateX(${off * 100 + (off > 0 ? 20 : -20)}%)` : `translateY(${off * 100 + (off > 0 ? 20 : -20)}%)`;
  setTimeout(() => b.remove(), 520);
}
// Tap car i. Exported for the tests.
export function tapCar(i) {
  if (busy || cur.won || !cur.L.cars[i] || cur.L.cars[i].gone) return false;
  el.tip.classList.add('gone');
  cur.moves--;
  const bl = blocker(cur.L, i);
  if (bl >= 0) {
    cur.bumps++; sfx.wrong(); buzz(40);
    const b = carEls[i], o = carEls[bl], c = cur.L.cars[i];
    if (b) { b.classList.remove('bump'); b.style.setProperty('--bx', `${DIRS[c.dir][1] * 8}px`); b.style.setProperty('--by', `${DIRS[c.dir][0] * 8}px`); b.offsetWidth; b.classList.add('bump'); }
    if (o) { o.classList.remove('honk'); o.offsetWidth; o.classList.add('honk'); }
  } else {
    zoom(i); sfx.good();
    if (Math.random() < 0.25) toast(pick(ORDERS), 900);
  }
  save(); paint(); check();
  return true;
}
function check() {
  if (!left(cur.L)) { win(); return; }
  if (cur.moves <= 0) {
    if (!cur.used) { toast('Out of moves! Tap Rage to tow a car.', 3000); return; }
    cur.won = true; save();
    setTimeout(() => el.lot.isConnected && loseCard(root, 'Out of moves!', `${left(cur.L)} cars are still honking in the lot.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius tows away the car that frees up the most others, for free. Out of moves, he
// also gets you two more.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { toast('Dacius already towed a car this level.'); return; }
  busy = true; cur.used = true;
  try {
    const i = bestTow(cur.L);
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (i >= 0) { zoom(i); sfx.stomp(); }
    if (full) { const j = bestTow(cur.L); if (j >= 0) setTimeout(() => zoom(j), 250); } // FULL RAGE tows two
    if (cur.moves <= 0) cur.moves = 2;
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); check(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.bumps === 0 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, bumps } = cur;
  const ducks = finishLevel('drive', d, lv, beans);
  setTimeout(() => {
    if (!el.lot.isConnected) return;
    winCard(root, { title: pick(WINS), line: bumps ? `${bumps} bump${bumps === 1 ? '' : 's'}` : 'Not a single bump', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 550);
}
export { free };
