// Rage Peaks: three-peaks solitaire on a café card table. Tap an open card one higher or one
// lower than the card on the pile. Stuck? Draw from the stock. Clear all three peaks.
// The table fills the screen (Ben asked for a fuller, better looking Solitaire, Dec 20 2026).
// Cards are built once; play only changes their classes. A played card flies to the pile.
import { S, save } from '../save.js';
import { RANKS, SPOTS, COVERS, makeLevel, near, open as isOpen } from './engine.js';
import { iconPic, flamePic, beanPic, cupPic, duckPic, heroPic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo, shock } from '../cafe.js';

const LINES = { decaf: 'King and Ace connect, extra stock', drip: 'King and Ace connect, at first', double: 'No wrapping from King to Ace', rage: 'No wrapping, a thin stock' };
const WINS = ['Peaks cleared!', 'Summit of rage!', 'Mountain of beans, gone!', 'Top of the mug!'];
const SAYS = ["Look, love. A card that belongs here.", "One little exception, then back to the rules.", "Let's make room for the next card."];
const CHAINS = ['Chain!', 'Hot streak!', 'Brewing!', 'On a roll!'];
// Four coffee suits, drawn by the game's own art.
const SUITS = [s => beanPic(s), s => cupPic('#7a4424', s), s => flamePic(s), s => duckPic(s, true)];
const RED = [true, false, true, false];
// Face cards are Dacius Rage 1 champions: Jack Wheresscuba, Queen Queen L, King Dacius.
const COURT = { 10: 'wheresscuba', 11: 'queenl', 12: 'dacius' };
// The table colours, checked by test/contrast.mjs: cream cards and a cream ring on the red backs
// stand out on the dark roast felt.
export const PAL = { felt: '#3a2416', feltHi: '#6a4428', face: '#fff8ec', back: '#b8241a', ring: '#fff1d6', ink: '#20140c', red: '#b8241a', gold: '#f2c03a' };

let root = null, goHome = null, el = {}, cur = null, busy = false, cards = [], wasDown = [], flying = 0;
const G = () => store('peaks');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hasPeaks() { const c = S.peaks && S.peaks.cur; return !!(c && !c.won); }
export function peaksInfo() { const c = S.peaks.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${28 - c.gone.filter(Boolean).length} cards left`; }

export function openPeaks(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasPeaks()) show();
  else pickPeaks();
}
function pickPeaks() { diffSheet('Rage Peaks', 'peaks', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, gone: Array(28).fill(false), si: 1, top: L.stock[0], chain: 0, wild: false, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'peaks'; save(); busy = false; flying = 0; build(); paint(); }

// A card face: rank and suit in two corners, and the big picture in the middle
// (a champion on Jack, Queen and King, a big suit on the rest).
const face = c => {
  const red = RED[c.suit] ? ' red' : '', r = RANKS[c.rank], suit = SUITS[c.suit];
  const mid = COURT[c.rank] ? `<span class="pkface">${img(heroPic(COURT[c.rank], 'idle'), 34, 40)}</span>` : img(suit(48), 48, 48, 'pkbig');
  return `<span class="ix${red}"><b>${r}</b>${img(suit(20), 20, 20)}</span>${mid}<span class="ix bt${red}"><b>${r}</b>${img(suit(20), 20, 20)}</span>`;
};
const backHtml = () => `<span class="bk">${img(flamePic(40), 40, 40)}</span>`;

function build() {
  root.innerHTML = `
  <div class="scr peaks">
    ${levelHead('Rage Peaks', cur.d, cur.lv)}
    <div class="goal"><span><small>Cards on the peaks</small><b class="pkleft">28</b></span><em class="pch"><b class="pkchain">0</b><small>chain</small></em></div>
    <div class="pktable">
      <div class="peaksb"></div>
      <div class="pkdeck">
        <button class="stock" data-a="draw" aria-label="Draw a card"><i class="pkcover">${backHtml()}</i><b class="pkn">0</b><small>Draw</small></button>
        <div class="pile pk up"></div>
      </div>
      <p class="tip">Tap a card one higher or one lower than the pile.</p>
      ${actorHtml}
    </div>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.pktable'), board: q('.peaksb'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.pkleft'), chain: q('.pkchain'), chainBox: q('.pch'), tip: q('.tip'), stock: q('.stock'), sc: q('.pkn'), pile: q('.pile') };
  cards = cur.L.peaks.map((c, i) => {
    const b = document.createElement('button'), p = SPOTS[i];
    b.className = 'pk'; b.dataset.i = i;
    b.style.cssText = `--x:${p.x};--r:${p.row};z-index:${p.row + 1}`;
    b.innerHTML = `<span class="fc">${face(c)}</span>${backHtml()}`;
    el.board.appendChild(b);
    return b;
  });
  wasDown = cards.map((_, i) => !cur.gone[i] && !isOpen(cur.gone, i));
  el.scr.addEventListener('click', e => {
    const card = e.target.closest('.peaksb .pk');
    if (card) { playCard(+card.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Rage Peaks', pickPeaks, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'draw') drawStock();
    else if (a === 'rage') rage();
  });
}
// pile: false leaves the pile as it is (a card is flying there and paints it when it lands)
function paint({ pile = true } = {}) {
  cards.forEach((b, i) => {
    const down = !cur.gone[i] && !isOpen(cur.gone, i);
    b.classList.toggle('gone', cur.gone[i]);
    b.classList.toggle('down', down);
    if (wasDown[i] && !down && !cur.gone[i] && !calm()) { b.classList.remove('flip'); b.offsetWidth; b.classList.add('flip'); }
    wasDown[i] = down;
  });
  el.left.textContent = 28 - cur.gone.filter(Boolean).length;
  if (el.chain.textContent !== String(cur.chain)) { el.chain.textContent = cur.chain; if (cur.chain > 1) pop(el.chainBox); }
  el.chainBox.classList.toggle('hot', cur.chain >= 5);
  const left = cur.L.stock.length - cur.si;
  el.sc.textContent = left;
  el.stock.classList.toggle('empty', left <= 0);
  el.stock.classList.toggle('thin', left > 0 && left <= 3);
  if (pile) paintPile();
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function paintPile() {
  el.pile.innerHTML = `<span class="fc">${face(cur.top)}</span>`;
  el.pile.classList.toggle('red', RED[cur.top.suit]);
  el.pile.classList.toggle('wild', cur.wild);
}
const pop = n => { n.classList.remove('pop'); n.offsetWidth; n.classList.add('pop'); };
// A copy of the card flies from where it was to the pile, then the pile shows it.
function fly(from, c) {
  const done = () => { flying = Math.max(0, flying - 1); if (!flying) { paintPile(); pop(el.pile); } };
  const fr = from.getBoundingClientRect(), pr = el.pile.getBoundingClientRect(), sr = el.scr.getBoundingClientRect();
  flying++;
  if (calm() || !fr.width || !pr.width || typeof el.pile.animate !== 'function') { done(); return; }
  const f = document.createElement('div');
  f.className = 'pk up pkfly'; f.innerHTML = `<span class="fc">${face(c)}</span>`;
  f.style.cssText = `--cw:${fr.width}px;left:${fr.left - sr.left}px;top:${fr.top - sr.top}px;width:${fr.width}px;height:${fr.height}px`;
  el.scr.appendChild(f);
  const dx = pr.left - fr.left + (pr.width - fr.width) / 2, dy = pr.top - fr.top + (pr.height - fr.height) / 2, k = pr.width / fr.width;
  const tilt = (Math.random() * 16 - 8).toFixed(1);
  const anim = f.animate([
    { transform: 'translate(0, 0) rotate(0deg) scale(1)' },
    { transform: `translate(${dx * .55}px, ${dy * .55 - 26}px) rotate(${tilt}deg) scale(${(1 + k) / 2 * 1.08})`, offset: .55 },
    { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${k})` },
  ], { duration: 320, easing: 'cubic-bezier(.3,.6,.25,1)' });
  let ended = false;
  const end = () => { if (ended) return; ended = true; f.remove(); done(); };
  anim.onfinish = end; setTimeout(end, 500);
}
// Cleared a peak top: a ring bursts and a little "Peak!" rises.
function peakCleared(i) {
  const br = cards[i].getBoundingClientRect(), sr = el.stage.getBoundingClientRect();
  const x = br.left - sr.left + br.width / 2, y = br.top - sr.top + br.height / 2;
  shock(el.stage, x, y);
  const t = document.createElement('b'); t.className = 'pkpop'; t.textContent = 'Peak!';
  t.style.left = x + 'px'; t.style.top = y + 'px'; el.stage.appendChild(t); setTimeout(() => t.remove(), 1100);
  tone(784, .1, 'triangle', .08); tone(1175, .14, 'triangle', .08, 0, .09); buzz([10, 30, 10]);
}
const KEYS = ['gone', 'si', 'top', 'chain', 'wild', 'wild2'];
const moves = () => cur.gone.some((g, i) => isOpen(cur.gone, i) && near(cur.L.peaks[i].rank, cur.top.rank, cur.L.wrap));

// Tap peak card i. Exported for the tests.
export function playCard(i) {
  if (busy || cur.won || cur.gone[i] || !isOpen(cur.gone, i)) return false;
  const c = cur.L.peaks[i];
  if (!cur.wild && !near(c.rank, cur.top.rank, cur.L.wrap)) {
    sfx.wrong(); buzz(30);
    const b = cards[i]; b.classList.remove('nope'); b.offsetWidth; b.classList.add('nope');
    el.pile.classList.remove('nope'); el.pile.offsetWidth; el.pile.classList.add('nope');
    return false;
  }
  el.tip.classList.add('gone');
  snapUndo(cur, KEYS);
  cur.gone[i] = true; cur.top = c; cur.wild = !!cur.wild2 && cur.wild; cur.wild2 = false; cur.chain++;
  sfx.good();
  if (cur.chain > 1 && cur.chain % 5 === 0) toast(`${pick(CHAINS)} ${cur.chain} in a row`, 1000);
  save(); paint({ pile: false }); fly(cards[i], c);
  if (SPOTS[i].row === 0) peakCleared(i);
  check();
  return true;
}
// Flip the next stock card onto the pile. Exported for the tests.
export function drawStock() {
  if (busy || cur.won) return false;
  if (cur.si >= cur.L.stock.length) { toast('The stock is empty.'); return false; }
  el.tip.classList.add('gone');
  snapUndo(cur, KEYS);
  cur.top = cur.L.stock[cur.si++]; cur.chain = 0; cur.wild = false; cur.wild2 = false;
  sfx.place();
  save(); paint({ pile: false }); fly(el.stock, cur.top); check();
  return true;
}
function check() {
  if (cur.gone.every(Boolean)) { win(); return; }
  if (cur.si >= cur.L.stock.length && !cur.wild && !moves()) {
    if (!cur.used) { toast('No cards fit! Tap Rage for a wild card.', 3000); return; }
    cur.won = true; save();
    const n = cur.gone.filter(g => !g).length;
    setTimeout(() => el.board.isConnected && loseCard(root, 'Out of cards!', `${n} card${n === 1 ? '' : 's'} still on the peaks.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
// Undo the last card played or drawn.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sfx.tap(); flying = 0; save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius makes the pile wild, so the next open card you tap fits no matter what.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    cur.wild = true; cur.wild2 = full; sfx.stomp(); flying = 0; // FULL RAGE: two wild cards in a row
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); }
}
function win() {
  cur.won = true;
  const spare = cur.L.stock.length - cur.si;
  const beans = 1 + (spare >= 3 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur;
  const ducks = finishLevel('peaks', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    el.stage.classList.add('cleared');
    winCard(root, { title: pick(WINS), line: `${spare} card${spare === 1 ? '' : 's'} left in the stock`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 550);
}
export { COVERS };

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openPeaks, has: hasPeaks, info: peaksInfo };
