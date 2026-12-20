// Rage Peaks: three mountains of cards in the Rage Cafe. Tap an open card one higher or one
// lower than the card on the pile. Stuck? Draw from the stock. Clear all three peaks.
// Cards are built once; play only changes their classes.
import { S, save } from '../save.js';
import { RANKS, SPOTS, COVERS, makeLevel, near, open as isOpen } from './engine.js';
import { iconPic, flamePic, beanPic, cupPic, duckPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'King and Ace connect, extra stock', drip: 'King and Ace connect', double: 'No wrapping from King to Ace', rage: 'No wrapping, a thin stock' };
const WINS = ['Peaks cleared!', 'Summit of rage!', 'Mountain of beans, gone!', 'Top of the mug!'];
const SAYS = ['GRR! That card fits now. Because I said so.', 'RAAAGE! Wild card!', 'Hmph! Rules are for decaf drinkers.'];
const CHAINS = ['Chain!', 'Hot streak!', 'Brewing!', 'On a roll!'];
// Four coffee suits, drawn by the game's own art.
const SUITS = [s => beanPic(s), s => cupPic('#7a4424', s), s => flamePic(s), s => duckPic(s, true)];
const RED = [true, false, true, false];

let root = null, goHome = null, el = {}, cur = null, busy = false, cards = [];
const G = () => store('peaks');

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
function show() { cur = G().cur; S.last = 'peaks'; save(); busy = false; build(); paint(); }

const face = (c, cls = '') => `<b class="cr${RED[c.suit] ? ' red' : ''}">${RANKS[c.rank]}</b>${img(SUITS[c.suit](22), 22, 22, cls)}`;

function build() {
  root.innerHTML = `
  <div class="scr peaks">
    ${levelHead('Rage Peaks', cur.d, cur.lv)}
    <div class="goal"><span><small>Cards on the peaks</small><b class="pl">28</b></span><em><b class="pc">0</b><small>chain</small></em></div>
    <div class="pstage kstage"><div class="peaksb"></div>${actorHtml}</div>
    <div class="deck">
      <button class="stock" data-a="draw"><i class="back"></i><b class="sc">0</b><small>Draw</small></button>
      <div class="pile card up"></div>
    </div>
    <p class="tip">Tap a card one higher or one lower than the pile.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.kstage'), board: q('.peaksb'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.pl'), chain: q('.pc'), tip: q('.tip'), stock: q('.stock'), sc: q('.sc'), pile: q('.pile') };
  cards = cur.L.peaks.map((c, i) => {
    const b = document.createElement('button'), p = SPOTS[i];
    b.className = 'card'; b.dataset.i = i;
    b.style.cssText = `left:${p.x * 10}%;top:${p.row * 20}%;z-index:${p.row + 1}`;
    b.innerHTML = `<span class="f">${face(c)}</span>`;
    el.board.appendChild(b);
    return b;
  });
  q('.scr').addEventListener('click', e => {
    const card = e.target.closest('.peaksb .card');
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
function paint() {
  cards.forEach((b, i) => {
    b.classList.toggle('gone', cur.gone[i]);
    b.classList.toggle('down', !cur.gone[i] && !isOpen(cur.gone, i));
  });
  el.left.textContent = 28 - cur.gone.filter(Boolean).length;
  el.chain.textContent = cur.chain;
  const left = cur.L.stock.length - cur.si;
  el.sc.textContent = left;
  el.stock.classList.toggle('empty', left <= 0);
  el.pile.innerHTML = face(cur.top);
  el.pile.classList.toggle('wild', cur.wild);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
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
    return false;
  }
  el.tip.classList.add('gone');
  snapUndo(cur, KEYS);
  cur.gone[i] = true; cur.top = c; cur.wild = !!cur.wild2 && cur.wild; cur.wild2 = false; cur.chain++;
  sfx.good();
  if (cur.chain > 1 && cur.chain % 5 === 0) toast(`${pick(CHAINS)} ${cur.chain} in a row`, 1000);
  save(); paint(); check();
  return true;
}
// Flip the next stock card onto the pile. Exported for the tests.
export function drawStock() {
  if (busy || cur.won) return false;
  if (cur.si >= cur.L.stock.length) { toast('The stock is empty.'); return false; }
  el.tip.classList.add('gone');
  snapUndo(cur, KEYS);
  cur.top = cur.L.stock[cur.si++]; cur.chain = 0; cur.wild = false; cur.wild2 = false;
  sfx.tap();
  save(); paint(); check();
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
  sfx.tap(); save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius makes the pile wild, so the next open card you tap fits no matter what.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    cur.wild = true; cur.wild2 = full; sfx.stomp(); // FULL RAGE: two wild cards in a row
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
    winCard(root, { title: pick(WINS), line: `${spare} card${spare === 1 ? '' : 's'} left in the stock`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 550);
}
export { COVERS };
