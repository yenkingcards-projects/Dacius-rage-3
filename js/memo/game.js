// Mug Memory: café coasters lie face down on the table. Flip two at a time. A matching pair stays
// face up. Faces are the Dacius Rage 1 champions and café things. Find every pair.
import { S, save } from '../save.js';
import { makeLevel, HERO } from './engine.js';
import { HEROES, heroPic, duckPic, kingPic, beanPic, cupPic, flamePic, iconPic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Starts with 6 pairs, then 8', drip: '8 pairs, then coasters swap', double: '10 pairs, coasters swap sooner', rage: '12 pairs, coasters keep swapping' };
const WINS = ['Every pair found!', 'Memory of an elephant!', 'Coasters cleared!', 'Sharp as espresso!'];
const SAYS = ["Let's have a tiny peek, then make a match.", "Look! Those two belong together.", "Memory is like drawing: little clues make the picture."];
const STREAK = ['Two in a row!', 'On fire!', 'Streak!', 'Can\'t miss!'];
// The coaster colours the contrast test checks: the cream face and the red back stand out on the table.
export const PAL = { table: '#3a2618', face: '#fff8ec', back: '#b8241a', ring: '#f2c03a', ink: '#20140c' };

const FACE = {
  duck: () => duckPic(56, false), gold: () => duckPic(56, true), king: () => kingPic(56), bean: () => beanPic(48),
  cup: () => cupPic('#7a4424', 52), flame: () => flamePic(52),
};
const facePic = f => HERO.has(f) ? img(heroPic(f, 'happy'), 44, 52, 'mmhero') : img(FACE[f](), 50, 50, 'mmthing');
const faceName = f => HERO.has(f) ? HEROES[f].name : { duck: 'Duck', gold: 'Gold duck', king: 'King Quackers', bean: 'Bean', cup: 'Cup', flame: 'Flame' }[f];

let root = null, goHome = null, el = {}, cur = null, busy = false, cardEls = [], backT = 0;
const G = () => store('memo');
const pairsLeft = c => c.L.pairs - c.got.filter(Boolean).length / 2;

export function hasMemo() { const c = S.memo && S.memo.cur; return !!(c && !c.won); }
export function memoInfo() { const c = S.memo.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${pairsLeft(c)} pairs to find`; }

export function openMemo(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasMemo()) show();
  else pickMemo();
}
function pickMemo() { diffSheet('Mug Memory', 'memo', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, got: L.cards.map(() => false), open: [], miss: 0, run: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; cur.open = cur.open.filter(i => !cur.got[i]).slice(0, 1); S.last = 'memo'; save(); busy = false; clearTimeout(backT); build(); paint(); }

function build() {
  const { cols, rows, cards } = cur.L;
  root.innerHTML = `
  <div class="scr memo">
    ${levelHead('Mug Memory', cur.d, cur.lv)}
    <div class="goal"><span><small>Pairs to find</small><b class="mmleft">0</b></span><em><b class="mmmiss">0</b><small>misses</small></em></div>
    <div class="pstage mmstage"><div class="mmtable" style="--c:${cols};--r:${rows}">
      ${cards.map((f, i) => `<button class="mmcard" data-i="${i}" aria-label="Coaster"><i class="mmin"><i class="mmback">${img(flamePic(34), 34, 34)}</i><i class="mmface">${facePic(f)}</i></i></button>`).join('')}
    </div>${actorHtml}</div>
    <p class="tip">${cur.L.swap ? `Find the pairs. Every ${cur.L.swap} misses, two coasters swap places.` : 'Flip two coasters. Find the matching pairs.'}</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.mmstage'), table: q('.mmtable'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.mmleft'), miss: q('.mmmiss'), tip: q('.tip') };
  cardEls = [...root.querySelectorAll('.mmcard')];
  el.scr.addEventListener('click', e => {
    const c = e.target.closest('.mmcard');
    if (c) { flipCard(+c.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { clearTimeout(backT); save(); goHome(); }
    else if (a === 'menu') levelMenu('Mug Memory', pickMemo, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function paint(peek = false) {
  cardEls.forEach((b, i) => {
    const up = peek || cur.got[i] || cur.open.includes(i);
    b.classList.toggle('up', up);
    b.classList.toggle('mmgot', cur.got[i]);
    b.setAttribute('aria-label', up ? faceName(cur.L.cards[i]) : 'Coaster, face down');
  });
  el.left.textContent = pairsLeft(cur);
  el.miss.textContent = cur.miss;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// Two wrong coasters wait face up for a moment; a new tap turns them back at once.
function turnBack() { clearTimeout(backT); backT = 0; if (cur.open.length === 2) { cur.open = []; paint(); shuffleSome(); } }
// Later levels: every few misses, two face-down coasters slide into each other's places.
// Exported for the tests. Returns the two spots that swapped, or null.
export function shuffleSome(force = false) {
  const n = cur.L.swap;
  if (!n || cur.won || (!force && (!cur.swapDue))) return null;
  cur.swapDue = false;
  const down = cur.got.map((g, i) => i).filter(i => !cur.got[i] && !cur.open.includes(i));
  if (down.length < 4) return null;
  const a = down[(Math.random() * down.length) | 0];
  let b = a; while (b === a || cur.L.cards[b] === cur.L.cards[a]) b = down[(Math.random() * down.length) | 0];
  [cur.L.cards[a], cur.L.cards[b]] = [cur.L.cards[b], cur.L.cards[a]];
  for (const k of [a, b]) {
    const c = cardEls[k]; if (!c) continue;
    c.querySelector('.mmface').innerHTML = facePic(cur.L.cards[k]);
    c.classList.remove('mmswap'); c.offsetWidth; c.classList.add('mmswap');
  }
  sfx.place(); buzz([6, 30, 6]);
  toast('Two coasters swapped places!', 1100);
  save();
  return [a, b];
}
// Flip coaster i. Exported for the tests.
export function flipCard(i) {
  if (busy || cur.won || cur.got[i] || cur.open.includes(i)) return false;
  if (cur.open.length === 2) turnBack();
  el.tip.classList.add('gone');
  cur.open.push(i);
  sfx.tap(); buzz(6);
  if (cur.open.length === 2) {
    const [a, b] = cur.open, f = cur.L.cards[a];
    if (f === cur.L.cards[b]) {
      cur.got[a] = cur.got[b] = true; cur.open = []; cur.run++;
      sfx.good(); buzz([8, 24, 10]); tone(700 + cur.run * 50, .1, 'triangle', .06);
      for (const k of [a, b]) { const c = cardEls[k]; c.classList.remove('mmyes'); c.offsetWidth; c.classList.add('mmyes'); }
      fx.popAt([cardEls[a], cardEls[b]], '#ffc83a', { n: 18 });
      if (HERO.has(f) && Math.random() < .5) toast(`${HEROES[f].name} found!`, 900);
      else if (cur.run >= 2 && pairsLeft(cur)) toast(pick(STREAK), 800);
    } else {
      cur.miss++; cur.run = 0;
      if (cur.L.swap && cur.miss % cur.L.swap === 0) cur.swapDue = true;
      backT = setTimeout(() => { if (el.table.isConnected) turnBack(); }, 850);
    }
  }
  save(); paint();
  if (!pairsLeft(cur)) win();
  return true;
}
function restart() { if (busy) return; sfx.tap(); clearTimeout(backT); start(cur.d, cur.lv); }
// Rage: every coaster flips up for a peek and the helper matches one pair (FULL RAGE: two pairs).
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; turnBack();
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const half = cur.open[0];
    for (let n = 0; n < (full ? 2 : 1); n++) {
      // finish the coaster she already turned over first
      let a = half !== undefined && !cur.got[half] ? half : cur.got.findIndex(g => !g);
      if (a < 0) break;
      const b = cur.L.cards.findIndex((f, k) => k !== a && !cur.got[k] && f === cur.L.cards[a]);
      cur.got[a] = cur.got[b] = true;
    }
    cur.open = [];
    sfx.stomp(); buzz([20, 40, 20]);
    paint(true);
    await new Promise(r => setTimeout(r, full ? 1800 : 1200));
    stormOut(el, 300);
  } finally { busy = false; save(); if (el.table.isConnected) paint(); if (!cur.won && !pairsLeft(cur)) win(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.miss <= cur.L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, miss = cur.miss;
  const ducks = finishLevel('memo', d, lv, beans);
  setTimeout(() => {
    if (!el.table.isConnected) return;
    winCard(root, { title: pick(WINS), line: miss ? `${miss} miss${miss === 1 ? '' : 'es'}` : 'Not one miss', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 650);
}

export default { open: openMemo, has: hasMemo, info: memoInfo };
