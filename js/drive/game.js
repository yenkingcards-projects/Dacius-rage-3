// Drive-Thru Rage: the Rage Cafe pickup counter is jammed with mugs. Each mug's handle points the
// way it slides. Tap one and a hand reaches in, grabs the handle and pulls it off the counter.
// If another mug is in the way it clinks, and that costs a move. Clear the counter.
import { S, save } from '../save.js';
import { COLORS, makeLevel, cellsOf, blocker, free, left, bestTow, DIRS } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'A small counter, lots of spare moves', drip: 'A few big mugs join in', double: 'A packed counter', rage: 'Rush hour, barely any spare moves' };
const ORDERS = ['Large mocha to go!', 'One oat latte, extra rage!', 'Double espresso, step on it!', 'Iced caramel, extra whip!', 'Hot cocoa for the kids!', 'Pumpkin rage latte!'];
const WINS = ['Counter cleared!', 'Rush hour crushed!', 'Order up, all of them!', 'Every mug served!'];
const SAYS = ["Exit, stage left! I'll clear the front row.", "Ensemble cast, make room for the mugs!", "Those cups wanted to leave the story anyway."];
// Colours the contrast test checks: dark espresso counter, cream rims, coffee and latte art.
export const PAL = { counter: '#3a2618', rim: '#fff1d6', coffee: '#4a2614', crema: '#c98c52', art: '#fff1d6', skin: '#f6c79c', sleeve: '#e8603a', ink: '#20140c' };
// The barista hand, drawn reaching left (fingers at x 30-100, arm off to the right). 100 units = one cell.
const P = PAL, HS = `stroke="${P.ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const HAND = `<svg viewBox="0 0 400 110" aria-hidden="true"><g ${HS}>
  <rect x="140" y="30" width="270" height="50" rx="10" fill="${P.sleeve}"/>
  <g class="o"><rect x="40" y="33" width="66" height="13" rx="6.5" fill="${P.skin}"/><rect x="34" y="48" width="72" height="13" rx="6.5" fill="${P.skin}"/>
    <rect x="38" y="63" width="68" height="13" rx="6.5" fill="${P.skin}"/><rect x="50" y="78" width="56" height="12" rx="6" fill="${P.skin}"/>
    <path d="M98 40 L76 16 Q70 9 63 14 Q58 20 64 27 L84 50 Z" fill="${P.skin}"/><ellipse cx="108" cy="58" rx="34" ry="29" fill="${P.skin}"/></g>
  <g class="s"><ellipse cx="100" cy="57" rx="34" ry="27" fill="${P.skin}"/><rect x="26" y="30" width="72" height="54" rx="20" fill="${P.skin}"/>
    <path d="M30 44 H54 M28 57 H54 M30 70 H54" fill="none"/><rect x="44" y="24" width="56" height="15" rx="7.5" fill="${P.skin}"/></g>
  <rect x="126" y="25" width="22" height="60" rx="8" fill="${P.rim}"/></g></svg>`;

let root = null, goHome = null, el = {}, cur = null, busy = false, carEls = [];
const G = () => store('drive');

export function hasDrive() { const c = S.drive && S.drive.cur; return !!(c && !c.won); }
export function driveInfo() { const c = S.drive.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${left(c.L)} mugs left`; }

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
    <div class="goal"><span><small>Mugs on the counter</small><b class="dl">0</b></span><em><b class="dm">0</b><small>moves</small></em></div>
    <div class="pstage dstage"><div class="lot" style="aspect-ratio:${w} / ${h};--w:${w};--h:${h}"></div>${actorHtml}</div>
    <p class="tip">Tap a mug. A hand pulls it out the way its handle points.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.dstage'), lot: q('.lot'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.dl'), moves: q('.dm'), tip: q('.tip') };
  carEls = cars.map((c, i) => {
    if (c.gone) return null;
    const b = document.createElement('button');
    b.className = `dmug ${c.horiz ? 'hz' : 'vt'} d-${c.dir}${c.len === 3 ? ' big' : ''}`;
    b.dataset.i = i;
    b.style.cssText = `left:${(c.c / w) * 100}%;top:${(c.r / h) * 100}%;width:${((c.horiz ? c.len : 1) / w) * 100}%;height:${((c.horiz ? 1 : c.len) / h) * 100}%;--c:${COLORS[c.col]}`;
    b.setAttribute('aria-label', `Mug, handle points ${{ u: 'up', d: 'down', l: 'left', r: 'right' }[c.dir]}`);
    b.innerHTML = '<i class="hdl"></i><i class="body"><i class="cof"><i class="art"></i></i></i>';
    el.lot.appendChild(b);
    return b;
  });
  q('.scr').addEventListener('click', e => {
    const car = e.target.closest('.dmug');
    if (car) { tapCar(+car.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Drive-Thru Rage', pickDrive, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function paint() {
  el.left.textContent = left(cur.L);
  el.moves.textContent = cur.moves;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
// Take mug i off the counter. With a hand: it reaches in from the edge the handle points to,
// grips the handle, then pulls the mug out. Without (Rage): the mug just flies off.
function zoom(i, hand = true) {
  const c = cur.L.cars[i], b = carEls[i], { w, h } = cur.L;
  c.gone = true; carEls[i] = null;
  if (!b) return;
  b.disabled = true; b.classList.add('go');
  const [dy, dx] = DIRS[c.dir];
  const fly = () => {
    const off = { r: (w - c.c) / c.len, l: -(c.c + c.len) / c.len, d: (h - c.r) / c.len, u: -(c.r + c.len) / c.len }[c.dir];
    const pc = off * 100 + (off > 0 ? 40 : -40);
    b.style.transform = c.horiz ? `translateX(${pc}%)` : `translateY(${pc}%)`;
    setTimeout(() => b.remove(), 620);
  };
  if (!hand) { fly(); return; }
  const n = { r: w - c.c - c.len, l: c.c, d: h - c.r - c.len, u: c.r }[c.dir] + 1.6;
  const hd = document.createElement('i');
  hd.className = 'dhand'; hd.innerHTML = HAND;
  hd.style.setProperty('translate', `calc(var(--k) * ${dx * n}) calc(var(--k) * ${dy * n})`);
  b.appendChild(hd);
  hd.offsetWidth; // start off the counter, then reach in
  hd.style.setProperty('translate', '0px 0px');
  setTimeout(() => { hd.classList.add('grip'); b.classList.add('lift'); sfx.tap(); }, 300);
  setTimeout(fly, 440);
}
// Tap mug i. Exported for the tests.
export function tapCar(i) {
  if (busy || cur.won || !cur.L.cars[i] || cur.L.cars[i].gone) return false;
  el.tip.classList.add('gone');
  snapUndo(cur, ['L', 'moves', 'bumps']);
  cur.moves--;
  const bl = blocker(cur.L, i);
  if (bl >= 0) {
    cur.bumps++; sfx.wrong(); buzz(40);
    const b = carEls[i], o = carEls[bl], c = cur.L.cars[i];
    if (b) { b.classList.remove('bump'); b.style.setProperty('--bx', `${DIRS[c.dir][1] * 8}px`); b.style.setProperty('--by', `${DIRS[c.dir][0] * 8}px`); b.offsetWidth; b.classList.add('bump'); }
    if (o) { o.classList.remove('clink'); o.offsetWidth; o.classList.add('clink'); }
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
    if (!cur.used) { toast(`Out of moves! Tap Rage and ${helperName('drive')} tosses a mug.`, 3000); return; }
    cur.won = true; save();
    setTimeout(() => el.lot.isConnected && loseCard(root, 'Out of moves!', `${left(cur.L)} mugs are still on the counter.`, () => start(cur.d, cur.lv), () => goHome()), 1000);
  }
}
// Undo the last tap: the mug comes back and the move is refunded.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sfx.tap(); save(); build(); paint(); el.tip.classList.add('gone');
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius tosses the mug that frees up the most others, for free. Out of moves, he
// also gets you two more.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const i = bestTow(cur.L);
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (i >= 0) { zoom(i, false); sfx.stomp(); }
    if (full) { const j = bestTow(cur.L); if (j >= 0) setTimeout(() => zoom(j, false), 250); } // FULL RAGE tosses two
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
    winCard(root, { title: pick(WINS), line: bumps ? `${bumps} clink${bumps === 1 ? '' : 's'}` : 'Not a single clink', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 1000);
}
export { free };

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openDrive, has: hasDrive, info: driveInfo };
