// Word Brew: café words hidden in a grid of letters. Drag across a word (or tap its first and last
// letter) to circle it. Each level has a menu, a theme its words come from. Find every word.
import { S, save } from '../save.js';
import { makeLevel, line, wordAt, cfg, label } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Words start right, down and slanted', drip: 'Both slants, then backwards', double: 'Big grid, any way at all', rage: 'Every way, decoys and secret words' };
const WINS = ['Menu complete!', 'Every word brewed!', 'Order up!', 'Word nerd rage!'];
const SAYS = ["Here's a word hiding in plain sight, dear.", "A little clue from the menu. You've got this.", "Words can be shy. This one wants to be found."];
const NICE = ['Nice find!', 'Sharp eyes!', 'Brewed!', 'Got it!'];
// The marker colours for found words, and the cream letter tiles. Checked by test/contrast.mjs:
// ink letters stay readable under every marker.
export const PAL = { paper: '#fff8ec', ink: '#20140c', marks: ['#ffcf5a', '#8ae070', '#7ac8ff', '#ff9ab8', '#c8a8ff', '#ffb06a', '#6ae0c8', '#f2e05a'] };

let root = null, goHome = null, el = {}, cur = null, busy = false, cellEls = [], drag = null, anchor = -1;
const G = () => store('word');
const leftN = c => c.found.filter(f => !f).length;

export function hasWord() { const c = S.word && S.word.cur; return !!(c && !c.won); }
export function wordInfo() { const c = S.word.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${leftN(c)} words to find`; }

export function openWord(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasWord()) show();
  else pickWordSheet();
}
function pickWordSheet() { diffSheet('Word Brew', 'word', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, found: L.words.map(() => 0), miss: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'word'; save(); busy = false; drag = null; anchor = -1; build(); paint(); }

function build() {
  const { n, grid, words, menu } = cur.L;
  root.innerHTML = `
  <div class="scr word">
    ${levelHead('Word Brew', cur.d, cur.lv)}
    <div class="goal"><span><small>Today's menu</small><b class="wbmenu"></b></span><em><b class="wbleft">0</b><small>to find</small></em></div>
    <div class="pstage wbstage">
      <div class="wbgrid" style="--n:${n}">
        ${grid.map((ch, i) => `<i class="wbcell" data-i="${i}">${ch}</i>`).join('')}
        <svg class="wbmarks" viewBox="0 0 ${n} ${n}" aria-hidden="true"><g class="wbfound"></g><line class="wbsel" x1="0" y1="0" x2="0" y2="0"/></svg>
      </div>
      ${actorHtml}
    </div>
    <div class="wblist">${words.map((w, i) => `<span class="wbword${w.hide ? ' wbsecret' : ''}" data-w="${i}">${label(w)}</span>`).join('')}</div>
    <p class="tip">${words.some(w => w.hide) ? 'Dotted words are secret: only the first letter shows. Watch for look-alikes.' : 'Drag across a word, or tap its first and last letter. Words run every which way.'}</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.wbstage'), grid: q('.wbgrid'), marks: q('.wbfound'), sel: q('.wbsel'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.wbleft'), tip: q('.tip') };
  q('.wbmenu').textContent = menu;
  cellEls = [...root.querySelectorAll('.wbcell')];
  cur.L.words.forEach((w, i) => { if (cur.found[i]) mark(i, false); });
  el.grid.addEventListener('pointerdown', down);
  el.grid.addEventListener('pointermove', move);
  el.grid.addEventListener('pointerup', up);
  el.grid.addEventListener('pointercancel', () => { drag = null; showSel(null); });
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Word Brew', pickWordSheet, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function paint() {
  el.left.textContent = leftN(cur);
  root.querySelectorAll('.wbword').forEach(s => {
    const i = +s.dataset.w, w = cur.L.words[i], got = !!cur.found[i], txt = got ? w.w : label(w);
    s.classList.toggle('got', got);
    if (s.textContent !== txt) s.textContent = txt;
  });
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// The square under a finger, from the grid's own box (works while dragging off the letters).
function cellAt(e) {
  const r = el.grid.getBoundingClientRect(), n = cur.L.n;
  if (!r.width) { const t = e.target.closest && e.target.closest('.wbcell'); return t ? +t.dataset.i : -1; }
  const c = Math.floor((e.clientX - r.left) / (r.width / n)), y = Math.floor((e.clientY - r.top) / (r.height / n));
  return c < 0 || y < 0 || c >= n || y >= n ? -1 : y * n + c;
}
// Snap a drag from square a to the nearest straight line (8 ways) and clip it to the grid.
function snap(a, b) {
  const n = cur.L.n, r1 = (a / n) | 0, c1 = a % n, dy = ((b / n) | 0) - r1, dx = (b % n) - c1;
  if (!dx && !dy) return [[r1, c1]];
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), sr = Math.round(Math.sin(ang * Math.PI / 4)), sc = Math.round(Math.cos(ang * Math.PI / 4));
  let len = Math.max(Math.abs(dx), Math.abs(dy));
  while (len > 0 && !line(n, r1, c1, r1 + sr * len, c1 + sc * len)) len--;
  return line(n, r1, c1, r1 + sr * len, c1 + sc * len);
}
function showSel(cells) {
  cellEls.forEach(c => c.classList.remove('wbon'));
  if (!cells) { el.sel.classList.remove('on'); return; }
  const n = cur.L.n;
  for (const [r, c] of cells) cellEls[r * n + c].classList.add('wbon');
  const [a, b] = [cells[0], cells[cells.length - 1]];
  el.sel.setAttribute('x1', a[1] + .5); el.sel.setAttribute('y1', a[0] + .5); el.sel.setAttribute('x2', b[1] + .5); el.sel.setAttribute('y2', b[0] + .5);
  el.sel.classList.add('on');
}
function down(e) {
  if (busy || cur.won) return;
  const i = cellAt(e); if (i < 0) return;
  el.grid.setPointerCapture && el.grid.setPointerCapture(e.pointerId);
  drag = { a: anchor >= 0 ? anchor : i, start: i, moved: false, cells: null };
  if (anchor < 0) { sfx.tap(); buzz(6); }
  drag.cells = snap(drag.a, i); showSel(drag.cells);
}
function move(e) {
  if (!drag) return;
  const i = cellAt(e); if (i < 0) return;
  if (i !== drag.start) drag.moved = true;
  const cells = snap(drag.a, i);
  if (drag.cells && cells.length !== drag.cells.length) buzz(4);
  drag.cells = cells; showSel(cells);
}
function up() {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.moved && anchor < 0) { anchor = d.a; cellEls[anchor].classList.add('wbanc'); return; } // first tap of tap-tap
  if (anchor >= 0) cellEls[anchor].classList.remove('wbanc');
  anchor = -1;
  const [a, b] = [d.cells[0], d.cells[d.cells.length - 1]];
  if (d.cells.length < 2) { showSel(null); return; }
  pickWord(a[0], a[1], b[0], b[1]);
}
const markOf = i => PAL.marks[i % PAL.marks.length];
// Draw word i's marker. Exported pieces below use it; fresh: pop the letters.
function mark(i, fresh) {
  const w = cur.L.words[i], n = cur.L.n;
  // use the cells the player actually circled if she found another copy
  const cells = (cur.at && cur.at[i]) || w.cells;
  const a = cells[0], b = cells[cells.length - 1];
  const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  ln.setAttribute('x1', a % n + .5); ln.setAttribute('y1', ((a / n) | 0) + .5); ln.setAttribute('x2', b % n + .5); ln.setAttribute('y2', ((b / n) | 0) + .5);
  ln.setAttribute('stroke', markOf(i)); ln.setAttribute('class', fresh ? 'wbnew' : '');
  el.marks.appendChild(ln);
  cells.forEach((c, k) => { const ce = cellEls[c]; ce.classList.add('wbgot'); if (fresh) { ce.style.setProperty('--d', `${k * 35}ms`); ce.classList.remove('wbpop'); ce.offsetWidth; ce.classList.add('wbpop'); setTimeout(() => { const [x, y] = fx.middle(ce); fx.burst(x, y, { n: 6, c: markOf(i), v: 150 }); }, k * 35); } });
}
// Circle the letters from (r1,c1) to (r2,c2). Exported for the tests.
export function pickWord(r1, c1, r2, c2) {
  if (busy || cur.won) return false;
  const cells = line(cur.L.n, r1, c1, r2, c2);
  const i = wordAt(cur.L, cells, cur.found);
  showSel(null);
  if (!cells || cells.length < 2) return false;
  el.tip.classList.add('gone');
  if (i < 0) {
    const s = cells.map(([r, c]) => cur.L.grid[r * cur.L.n + c]).join('');
    // a word she already found is no slip
    if (cur.L.words.some((w, k) => cur.found[k] && (w.w === s || w.w === [...s].reverse().join('')))) { sfx.tap(); toast('Already found that one.', 1200); return false; }
    cur.miss++; save();
    sfx.wrong(); buzz(25);
    el.grid.classList.remove('nope'); el.grid.offsetWidth; el.grid.classList.add('nope');
    return false;
  }
  const n = cur.L.n;
  cur.found[i] = 1; (cur.at = cur.at || {})[i] = cells.map(([r, c]) => r * n + c);
  mark(i, true);
  sfx.good(); buzz([8, 20, 8]); tone(660 + 60 * (cur.L.words.length - leftN(cur)), .1, 'triangle', .06);
  const chip = root.querySelector(`.wbword[data-w="${i}"]`); if (chip) { chip.classList.remove('wbjust'); chip.offsetWidth; chip.classList.add('wbjust'); }
  if (leftN(cur) && Math.random() < .35) toast(pick(NICE), 700);
  save(); paint();
  if (!leftN(cur)) win();
  return true;
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: the helper circles a word for her. FULL RAGE: two words.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    // longest words first: those are the hard ones
    const order = cur.L.words.map((w, i) => i).filter(i => !cur.found[i]).sort((a, b) => cur.L.words[b].w.length - cur.L.words[a].w.length);
    for (const i of order.slice(0, full ? 2 : 1)) { cur.found[i] = 1; mark(i, true); }
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); if (!cur.won && !leftN(cur)) win(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.miss <= 2 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur;
  const ducks = finishLevel('word', d, lv, beans);
  setTimeout(() => {
    if (!el.grid.isConnected) return;
    winCard(root, { title: pick(WINS), line: cur.miss ? `${cur.miss} wrong swipe${cur.miss === 1 ? '' : 's'}` : 'Not one wrong swipe', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 700);
}
export { cfg };

export default { open: openWord, has: hasWord, info: wordInfo };
