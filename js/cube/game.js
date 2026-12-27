// Sugar Cube Smash: drag sugar-cube pieces into the tray. Fill a row or column and it dissolves
// into the coffee. Clear the goal number of lines before you run out of room.
import { S, save } from '../save.js';
import { N, SHAPES, makeLevel, cellsOf, fits, fitsAnywhere, place, deal, smash } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'Small pieces, an empty tray', drip: 'Some stale cubes in the way', double: 'Bigger pieces, more lines', rage: 'Big pieces, a crowded tray' };
const ORDERS = ['Sweet!', 'Sugar rush!', 'Dissolved!', 'One lump or two?', 'Cube-tastic!'];
const SAYS = ["WHO stacked the sugar this high? Lovely. SMASH!", "I can fix the sugar. I can't fix the crumbs.", "Stand back. The counter needs room!"];
const SWEET = ['Sweet!', 'Double sweet!', 'Sugar storm!', 'MEGA SWEET!'];

let root = null, goHome = null, el = {}, cur = null, sel = -1, busy = false, shown = [], drag = null, skipClick = false, bound = false;
const G = () => store('cube');

export function hasCube() { const c = S.cube && S.cube.cur; return !!(c && !c.won); }
export function cubeInfo() { const c = S.cube.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.lines}/${c.goal} lines`; }

export function openCube(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasCube()) show();
  else pickCube();
}
function pickCube() { diffSheet('Sugar Cube Smash', 'cube', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, board: L.board, goal: L.goal, par: L.par, cfg: L.cfg, start: JSON.stringify(L.board), hand: deal(L.board, L.cfg), lines: 0, placed: 0, used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'cube'; save();
  sel = -1; busy = false; shown = [];
  build(); paint(); paintHand();
}

function build() {
  root.innerHTML = `
  <div class="scr cube">
    ${levelHead('Sugar Cube Smash', cur.d, cur.lv)}
    <div class="goal"><span><small>Lines cleared</small><b class="cl">0 / ${cur.goal}</b></span><em><b class="cp">0</b><small>pieces</small></em></div>
    <div class="pstage cstage"><div class="cboard">${'<i class="cc"></i>'.repeat(N * N)}</div>${actorHtml}</div>
    <div class="ctray">${'<button class="cpiece"></button>'.repeat(3)}</div>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.cstage'), board: q('.cboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), lines: q('.cl'), pieces: q('.cp'),
    cells: [...root.querySelectorAll('.cc')], slots: [...root.querySelectorAll('.cpiece')] };
  el.cells.forEach((c, i) => { c.dataset.i = i; });
  el.slots.forEach((b, k) => { b.dataset.k = k; });
  q('.scr').addEventListener('click', e => {
    if (skipClick) { skipClick = false; return; }
    const p = e.target.closest('.cpiece');
    if (p) { const k = +p.dataset.k; if (cur.hand[k]) { sel = sel === k ? -1 : k; sfx.tap(); paintHand(); } return; }
    const c = e.target.closest('.cc');
    if (c && sel >= 0) { const i = +c.dataset.i, s = SHAPES[cur.hand[sel].s], h = Math.max(...s.map(x => x[0])), w = Math.max(...s.map(x => x[1])); tryPlace(sel, ((i / N) | 0) - (h >> 1), (i % N) - (w >> 1)); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Sugar Cube Smash', pickCube, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  q('.ctray').addEventListener('pointerdown', e => {
    const p = e.target.closest('.cpiece'); if (!p || busy || cur.won) return;
    const k = +p.dataset.k; if (!cur.hand[k]) return;
    drag = { k, x: e.clientX, y: e.clientY, on: false, ghost: null };
  });
  if (!bound) { bound = true; window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); }
}
// where the piece would land for a finger at (x, y): the piece floats above the finger
function anchor(x, y) {
  const s = SHAPES[cur.hand[drag.k].s], br = el.board.getBoundingClientRect(), cs = br.width / N;
  const h = Math.max(...s.map(v => v[0])) + 1, w = Math.max(...s.map(v => v[1])) + 1;
  const gx = x - (w * cs) / 2, gy = y - h * cs - cs * 1.2;
  return { gx, gy, cs, r: Math.round((gy - br.top) / cs), c: Math.round((gx - br.left) / cs) };
}
function move(e) {
  if (!drag || !el.board.isConnected) return;
  if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
    drag.on = true; sel = -1;
    const g = document.createElement('div'); g.className = 'cghost';
    g.innerHTML = mini(cur.hand[drag.k]); document.body.appendChild(g); drag.ghost = g;
    el.slots[drag.k].classList.add('lift');
  }
  if (!drag.on) return;
  const a = anchor(e.clientX, e.clientY);
  drag.ghost.style.cssText = `transform:translate3d(${a.gx}px,${a.gy}px,0);--cs:${a.cs}px`; // moved on the graphics chip, no re-layout
  preview(drag.k, a.r, a.c);
}
function up(e) {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.ghost) d.ghost.remove();
  if (!el.board.isConnected) return;
  el.slots[d.k].classList.remove('lift');
  if (!d.on) return;
  skipClick = true; setTimeout(() => { skipClick = false; }, 60);
  drag = d; const a = anchor(e.clientX, e.clientY); drag = null;
  preview(-1);
  if (!fits(cur.board, cur.hand[d.k].s, a.r, a.c)) { sfx.wrong(); return; }
  tryPlace(d.k, a.r, a.c);
}
function preview(k, r, c) {
  el.cells.forEach(x => x.classList.remove('pv', 'bad'));
  if (k < 0 || !cur.hand[k]) return;
  const ok = fits(cur.board, cur.hand[k].s, r, c);
  for (const [y, x] of cellsOf(cur.hand[k].s, r, c)) if (y >= 0 && y < N && x >= 0 && x < N) el.cells[y * N + x].classList.add(ok ? 'pv' : 'bad');
}
const mini = p => { const s = SHAPES[p.s], h = Math.max(...s.map(v => v[0])) + 1, w = Math.max(...s.map(v => v[1])) + 1; return `<span class="mini" style="--w:${w};--h:${h}">${s.map(([y, x]) => `<i class="f${p.f}" style="grid-area:${y + 1}/${x + 1}"></i>`).join('')}</span>`; };

function paint() {
  cur.board.forEach((f, i) => { if (shown[i] !== f) { shown[i] = f; el.cells[i].className = 'cc' + (f ? ` f${f}` : ''); } });
  el.lines.textContent = `${Math.min(cur.lines, cur.goal)} / ${cur.goal}`;
  el.pieces.textContent = cur.placed;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function paintHand() {
  el.slots.forEach((b, k) => {
    const p = cur.hand[k], key = p ? `${p.s}:${p.f}` : '';
    if (b.dataset.key !== key) { b.dataset.key = key; b.innerHTML = p ? mini(p) : ''; }
    b.classList.toggle('sel', k === sel);
    b.classList.toggle('nofit', !!p && !fitsAnywhere(cur.board, p.s));
  });
}
// Drop offered piece k with its top-left at (r, c). Exported for the tests.
export function tryPlace(k, r, c) {
  if (busy || cur.won || !cur.hand[k]) return false;
  const p = cur.hand[k];
  if (!fits(cur.board, p.s, r, c)) { sfx.wrong(); return false; }
  snapUndo(cur, ['board', 'hand', 'lines', 'placed']);
  const res = place(cur.board, p.s, r, c, p.f);
  cur.hand[k] = null; cur.placed++; sel = -1;
  if (res.lines) {
    cur.lines += res.lines; sfx.good(); buzz(30);
    const at = fx.popAt(res.cleared.map(i => el.cells[i]), e => getComputedStyle(e).backgroundColor);
    if (at && res.lines > 1) fx.word(at[0], at[1], res.lines > 2 ? 'SMASH!' : 'Double!', '#8ac8ff', 36);
    res.cleared.forEach(i => { const x = el.cells[i]; x.classList.remove('zap'); x.offsetWidth; x.classList.add('zap'); });
    if (res.lines > 1) toast(SWEET[Math.min(3, res.lines - 1)], 1200);
  } else sfx.place();
  if (cur.hand.every(h => !h)) cur.hand = deal(cur.board, cur.cfg);
  save(); paint(); paintHand();
  check();
  return true;
}
function check() {
  if (cur.lines >= cur.goal) { win(); return; }
  const live = cur.hand.filter(Boolean);
  if (live.length && !live.some(p => fitsAnywhere(cur.board, p.s))) {
    if (!cur.used) { toast('No room left! Tap Rage to smash some sugar.', 3000); return; }
    cur.won = true; save();
    setTimeout(() => el.board.isConnected && loseCard(root, 'Out of room!', `${cur.lines} of ${cur.goal} lines cleared.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
// Undo the last piece: it goes back in the tray and any lines it cleared come back.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sel = -1; shown = []; sfx.tap(); save(); paint(); paintHand();
}
function restart() {
  if (busy) return;
  cur.board = JSON.parse(cur.start); cur.hand = deal(cur.board, cur.cfg);
  Object.assign(cur, { lines: 0, placed: 0, won: false, hist: [] });
  sel = -1; shown = []; sfx.tap(); save(); paint(); paintHand();
}
// Rage: Dacius stomps the most crowded 3x3 corner of the tray flat.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; sel = -1; cur.hist = [];
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const gone = smash(cur.board);
    if (full) gone.push(...smash(cur.board)); // FULL RAGE smashes a second patch
    paint(); gone.forEach(i => el.cells[i].classList.add('zap'));
    stormOut(el);
  } finally { busy = false; save(); paint(); paintHand(); check(); } // the pieces may still not fit
}

function win() {
  cur.won = true;
  const beans = 1 + (cur.placed <= cur.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, placed } = cur;
  const ducks = finishLevel('cube', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, { title: pick(ORDERS), line: `${placed} pieces${beans === 3 ? ' · perfect lump' : ''}`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 600);
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openCube, has: hasCube, info: cubeInfo };
