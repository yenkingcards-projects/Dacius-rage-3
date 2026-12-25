// Triple Treat: café treats piled in layers on the counter. Tap a treat that nothing covers and it
// drops into the 7-spot tray. Three of a kind in the tray clear. Clear the counter before the tray
// fills up. Every level is checked by replaying the order it was built from (engine.js check()).
import { S, save } from '../save.js';
import { TRAY, makeLevel, isFree, addTray, rush } from './engine.js';
import { treatPic, TREAT_NAMES } from './pics.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo, shock } from '../cafe.js';

const LINES = { decaf: 'Two layers, growing to three', drip: 'Three layers, growing to four', double: 'A tall pile, more treats later', rage: 'Four layers, five later, every treat' };
const WINS = ['Counter cleared!', 'Treats for everyone!', 'Bakery case, empty!', 'Sweet rage!'];
const SAYS = ["Three together. Everyone gets a treat.", "Hang on, I'll find their third friend.", "There we go. Save a sweet one for the next guest."];
const COMBOS = ['Tasty!', 'Sweet!', 'Fresh batch!', 'Yum!'];
// Colours the contrast test checks: cream treat tiles with an ink edge on the dark counter,
// and covered tiles dimmed but still readable.
export const PAL = { counter: '#3a2618', tile: '#fff8ec', edge: '#20140c', dim: '#9a8a72', tray: '#5a3a22', slot: '#2a1a0e' };

let root = null, goHome = null, el = {}, cur = null, busy = false, tiles = [], slotEls = [];
const G = () => store('treat');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const left = c => c.gone.filter(g => !g).length;

export function hasTreat() { const c = S.treat && S.treat.cur; return !!(c && !c.won); }
export function treatInfo() { const c = S.treat.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${left(c)} treats left`; }

export function openTreat(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasTreat()) show();
  else pickTreat();
}
function pickTreat() { diffSheet('Triple Treat', 'treat', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, gone: L.tiles.map(() => false), tray: [], peak: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'treat'; save(); busy = false; build(); paint(); }

function build() {
  const { w, h } = cur.L;
  root.innerHTML = `
  <div class="scr treat">
    ${levelHead('Triple Treat', cur.d, cur.lv)}
    <div class="goal"><span><small>Treats on the counter</small><b class="ttleft">0</b></span><em><b class="ttfree">7</b><small>spots free</small></em></div>
    <div class="pstage ttstage"><div class="ttboard" style="--w:${w};--h:${h}"></div>${actorHtml}</div>
    <div class="tttray" aria-label="Tray">${Array.from({ length: TRAY }, () => '<i class="ttslot"></i>').join('')}</div>
    <p class="tip">Tap a treat on top. Three of a kind in the tray clear.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.ttstage'), board: q('.ttboard'), tray: q('.tttray'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.ttleft'), free: q('.ttfree'), tip: q('.tip') };
  slotEls = [...root.querySelectorAll('.ttslot')];
  tiles = cur.L.tiles.map((t, i) => {
    const b = document.createElement('button');
    b.className = 'tttile'; b.dataset.i = i;
    b.style.cssText = `--x:${t.x};--y:${t.y};--z:${t.z};z-index:${t.z * 100 + t.y + 1}`;
    b.setAttribute('aria-label', TREAT_NAMES[t.k]);
    b.innerHTML = img(treatPic(t.k), 40, 40);
    el.board.appendChild(b);
    return b;
  });
  el.scr.addEventListener('click', e => {
    const t = e.target.closest('.tttile');
    if (t) { tapTreat(+t.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Triple Treat', pickTreat, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function paint(clearing = null) {
  tiles.forEach((b, i) => {
    b.classList.toggle('gone', cur.gone[i]);
    b.classList.toggle('ttcov', !cur.gone[i] && !isFree(cur.L.tiles, cur.gone, i));
  });
  paintTray(clearing);
  el.left.textContent = left(cur);
  el.free.textContent = TRAY - cur.tray.length;
  el.tray.classList.toggle('tight', cur.tray.length >= TRAY - 2);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
// clearing: { k, at } shows the three that just matched bursting in place for a moment
function paintTray(clearing) {
  const list = clearing ? cur.tray.slice(0, clearing.at).concat([clearing.k, clearing.k, clearing.k], cur.tray.slice(clearing.at)) : cur.tray;
  slotEls.forEach((s, i) => {
    const k = list[i], want = k ? `<img src="${treatPic(k)}" width="34" height="34" alt="" draggable="false">` : '';
    if (s.dataset.k !== (k || '')) { s.innerHTML = want; s.dataset.k = k || ''; s.classList.remove('ttin'); if (k && !calm()) { s.offsetWidth; s.classList.add('ttin'); } }
    s.classList.toggle('ttclr', !!clearing && i >= clearing.at && i < clearing.at + 3);
  });
}
// A copy of the treat flies from the counter to its tray spot.
function fly(from, k, slot) {
  const fr = from.getBoundingClientRect(), tr = (slotEls[slot] || el.tray).getBoundingClientRect(), sr = el.scr.getBoundingClientRect();
  if (calm() || !fr.width || !tr.width || typeof from.animate !== 'function') return;
  const f = document.createElement('div');
  f.className = 'ttfly'; f.innerHTML = img(treatPic(k), 40, 40);
  f.style.cssText = `left:${fr.left - sr.left}px;top:${fr.top - sr.top}px;width:${fr.width}px;height:${fr.height}px`;
  el.scr.appendChild(f);
  const dx = tr.left - fr.left + (tr.width - fr.width) / 2, dy = tr.top - fr.top + (tr.height - fr.height) / 2;
  const anim = f.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${dx * .5}px, ${dy * .5 - 30}px) scale(1.12) rotate(${Math.random() * 20 - 10}deg)`, offset: .5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${tr.width / fr.width})` },
  ], { duration: 280, easing: 'cubic-bezier(.3,.6,.25,1)' });
  let ended = false; const end = () => { if (!ended) { ended = true; f.remove(); } };
  anim.onfinish = end; setTimeout(end, 450);
}
const KEYS = ['gone', 'tray', 'peak'];

// Tap treat i on the counter. Exported for the tests.
export function tapTreat(i) {
  if (busy || cur.won || cur.gone[i]) return false;
  if (cur.tray.length >= TRAY) { full(); return false; }
  if (!isFree(cur.L.tiles, cur.gone, i)) {
    sfx.wrong(); buzz(25);
    const b = tiles[i]; b.classList.remove('nope'); b.offsetWidth; b.classList.add('nope');
    return false;
  }
  el.tip.classList.add('gone');
  snapUndo(cur, KEYS);
  const k = cur.L.tiles[i].k, before = cur.tray.length, at = cur.tray.lastIndexOf(k);
  cur.gone[i] = true;
  const res = addTray(cur.tray, k);
  cur.tray = res.tray;
  cur.peak = Math.max(cur.peak, res.cleared ? before + 1 : cur.tray.length);
  fly(tiles[i], k, at >= 0 ? at + 1 : before);
  if (res.cleared) {
    sfx.good(); buzz([10, 30, 12]); tone(880, .1, 'triangle', .07, 0, .05);
    paint({ k, at: res.at });
    setTimeout(() => fx.popAt([0, 1, 2].map(j => slotEls[res.at + j]), ['#ff8ac0', '#ffd24a', '#8ae0ff'][res.at % 3]), 120);
    const s = slotEls[res.at + 1];
    if (s) { const br = s.getBoundingClientRect(), sr = el.scr.getBoundingClientRect(); shock(el.scr, br.left - sr.left + br.width / 2, br.top - sr.top + br.height / 2); }
    if (Math.random() < .3) toast(pick(COMBOS), 800);
    setTimeout(() => { if (el.board.isConnected && cur && !cur.won) paint(); }, 300);
  } else { sfx.place(); buzz(8); paint(); }
  save(); check();
  return true;
}
function full() {
  sfx.wrong(); buzz([30, 40, 30]);
  el.tray.classList.remove('nope'); el.tray.offsetWidth; el.tray.classList.add('nope');
  toast(cur.used ? 'The tray is full. Undo a treat.' : `The tray is full! Tap Rage and ${helperName('treat')} sorts it.`, 2600);
}
function check() {
  if (cur.gone.every(Boolean) && !cur.tray.length) { win(); return; }
  if (cur.tray.length >= TRAY) {
    if (!cur.used || (cur.hist && cur.hist.length)) { full(); return; }
    cur.won = true; save();
    setTimeout(() => el.board.isConnected && loseCard(root, 'Tray full!', `${left(cur)} treats still on the counter.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
// Undo the last treat. Exported for the tests.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sfx.tap(); save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: the helper grabs the treats that finish a triple, even ones buried under the pile.
// FULL RAGE: two triples.
function grab() {
  const r = rush(cur.L, cur.gone, cur.tray); if (!r) return false;
  for (const i of r.take) { cur.gone[i] = true; cur.tray = addTray(cur.tray, r.k).tray; }
  return true;
}
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const { full: big } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    grab(); if (big) grab();
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); if (!cur.won) check(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.peak <= 5 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur;
  const ducks = finishLevel('treat', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, { title: pick(WINS), line: cur.peak <= 5 ? 'The tray never got crowded' : `The tray got up to ${cur.peak} treats`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 500);
}

export default { open: openTreat, has: hasTreat, info: treatInfo };
