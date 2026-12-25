// Quackdown: swap neighbouring ducks to line up 3 or more. Collect the ducks the order asks for
// (and scrub the latte foam) before the moves run out. The pond is built once and painted in place.
import { S, save } from '../save.js';
import { W, H, COLS, NAMES, makeLevel, adjacent, play, anyMove, shuffleBoard, rageClear, setIds } from './engine.js';
import { iconPic, flamePic, duckPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, wait, buyRage, lvName, snapUndo, dropUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: '4 colours, one order', drip: '5 colours, two orders', double: 'Two orders and latte foam', rage: '6 colours, three orders, foam' };
const ORDERS = ['Quacktastic!', 'Order up, ducks!', 'Waddle of fame!', 'Duck yeah!', 'Bill-iant!'];
const SAYS = ["Right, ducks. Clear the pond. My aim is fine.", "QUACK ATTACK! They're out of the way now.", "Even my cats would be impressed with that."];
const COMBOS = ['', '', 'Double quack!', 'Triple quack!', 'Quackstorm!', 'QUACKAGEDDON!'];

let root = null, goHome = null, el = {}, cur = null, sel = -1, busy = false, shown = [], swipe = null, bound = false;
const G = () => store('quack');
const SHINE = { true: '#ffd24a', false: '#6ab0ff', pink: '#ff8ac0', green: '#8ae070', purple: '#b88aff', red: '#ff7a5a' };
const duckGlow = e => { const src = e.firstChild.src, k = COLS.findIndex((_, c) => dpic(c) === src); return SHINE[COLS[k]] || '#ffd24a'; };
const dpic = (c, sz = 40) => duckPic(sz, c < 0 ? 'true' : COLS[c]);

export function hasQuack() { const c = S.quack && S.quack.cur; return !!(c && !c.won); }
export function quackInfo() { const c = S.quack.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.moves} moves left`; }

export function openQuack(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasQuack()) show();
  else pickQuack();
}
function pickQuack() { diffSheet('Quackdown', 'quack', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, grid: L.grid, foam: L.foam, goals: L.goals.map(g => ({ ...g, left: g.n })), k: L.k, moves: L.moves, max: L.moves, start: JSON.stringify(L), used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'quack';
  setIds(1 + Math.max(0, ...cur.grid.map(u => (u ? u.id : 0))));
  save(); sel = -1; busy = false; shown = [];
  build(); paint();
}

function build() {
  root.innerHTML = `
  <div class="scr quack">
    ${levelHead('Quackdown', cur.d, cur.lv)}
    <div class="goal qgoal"><span class="qneed"></span><em><b class="qm">0</b><small>moves</small></em></div>
    <div class="pstage qstage"><div class="pond">${'<button class="qc"><img alt="" draggable="false"></button>'.repeat(W * H)}</div>${actorHtml}</div>
    <p class="tip">Swap two ducks next to each other to line up 3.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.qstage'), pond: q('.pond'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), need: q('.qneed'), moves: q('.qm'), cells: [...root.querySelectorAll('.qc')] };
  el.cells.forEach((c, i) => { c.dataset.i = i; });
  el.need.innerHTML = cur.goals.map(g => `<span class="qg">${img(dpic(g.c, 30), 30, 30)}<b></b></span>`).join('') + (cur.foam.some(Boolean) ? '<span class="qg foamg"><i></i><b></b></span>' : '');
  q('.scr').addEventListener('click', e => {
    const c = e.target.closest('.qc');
    if (c) { tap(+c.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Quackdown', pickQuack, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  el.pond.addEventListener('pointerdown', e => { const c = e.target.closest('.qc'); if (c) swipe = { i: +c.dataset.i, x: e.clientX, y: e.clientY }; });
  if (!bound) {
    bound = true;
    window.addEventListener('pointermove', e => {
      if (!swipe || !el.pond.isConnected) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      const i = swipe.i, j = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? i + 1 : i - 1) : (dy > 0 ? i + W : i - W);
      swipe = null;
      if (j >= 0 && j < W * H && adjacent(i, j)) { sel = -1; trySwap(i, j); }
    });
    window.addEventListener('pointerup', () => { swipe = null; });
  }
}
function paint(g = cur.grid) {
  g.forEach((u, i) => {
    const c = el.cells[i], key = u ? `${u.id}` : '';
    if (shown[i] !== key) {
      const was = shown[i];
      shown[i] = key;
      c.firstChild.src = u ? dpic(u.c) : 'data:,';
      // ducks falling into a gap drop in and bounce
      if (dropping && was !== undefined && key) { c.firstChild.classList.remove('drop'); void c.firstChild.offsetWidth; c.firstChild.classList.add('drop'); }
      c.className = 'qc' + (u && u.sp ? ` sp-${u.sp}` : '') + (cur.foam[i] ? ' foam' : '');
    }
    c.classList.toggle('foam', !!cur.foam[i]);
    c.classList.toggle('up', i === sel);
  });
  const gs = el.need.querySelectorAll('.qg');
  cur.goals.forEach((q, k) => { gs[k].querySelector('b').textContent = Math.max(0, q.left); gs[k].classList.toggle('done', q.left <= 0); });
  const f = el.need.querySelector('.foamg');
  if (f) { const n = cur.foam.filter(Boolean).length; f.querySelector('b').textContent = n; f.classList.toggle('done', !n); }
  el.moves.textContent = cur.moves;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function tap(i) {
  if (busy || cur.won) return;
  if (sel < 0) { sel = i; sfx.tap(); paint(); return; }
  if (sel === i) { sel = -1; paint(); return; }
  if (adjacent(sel, i)) { const a = sel; sel = -1; trySwap(a, i); return; }
  sel = i; sfx.tap(); paint();
}
// Swap ducks a and b. Exported for the tests; resolves when the pond has settled.
export async function trySwap(a, b) {
  if (busy || cur.won) return false;
  snapUndo(cur, ['grid', 'foam', 'goals', 'moves']);
  const r = play(cur.grid, cur.foam, a, b, cur.k);
  if (!r) { dropUndo(cur); sfx.wrong(); [a, b].forEach(i => { const c = el.cells[i]; c.classList.remove('nope'); c.offsetWidth; c.classList.add('nope'); }); paint(); return false; }
  busy = true; cur.moves--;
  try { await animate(r); } finally { busy = false; }
  return true;
}
let dropping = false;
async function animate(r) {
  for (const n of cur.goals) n.left -= r.got[n.c] || 0;
  save();
  for (let s = 0; s < r.steps.length; s++) {
    const st = r.steps[s];
    st.cleared.forEach(i => el.cells[i].classList.add('pop'));
    const at = fx.popAt(st.cleared.map(i => el.cells[i]), duckGlow);
    if (at && s) fx.word(at[0], at[1], s > 3 ? 'QUACKTASTIC!' : s > 1 ? `Quack x${s + 1}!` : 'Double quack!', '#ffc23a', 28 + Math.min(4, s) * 3);
    s ? sfx.good() : sfx.place();
    await wait(170);
    st.cleared.forEach(i => el.cells[i].classList.remove('pop'));
    dropping = true; paint(st.grid); dropping = false;
    st.made.forEach(i => { const c = el.cells[i]; c.classList.remove('made'); c.offsetWidth; c.classList.add('made'); });
    if (s === 2 || s === 4) toast(COMBOS[Math.min(5, s + 1)], 1000);
    await wait(120);
  }
  if (r.steps.length > 2) buzz(30);
  paint(); check();
}
function check() {
  const doneAll = cur.goals.every(g => g.left <= 0) && !cur.foam.some(Boolean);
  if (doneAll) { win(); return; }
  if (cur.moves <= 0) {
    if (!cur.used) { toast('Out of moves! Tap Rage for one last quack.', 3000); return; }
    cur.won = true; save();
    setTimeout(() => el.pond.isConnected && loseCard(root, 'Out of moves!', 'The ducks waddled off with the order.', () => start(cur.d, cur.lv), () => goHome()), 400);
    return;
  }
  if (!anyMove(cur.grid)) { shuffleBoard(cur.grid); toast('No swaps left. The ducks shuffle around.', 1600); save(); paint(); }
}
// Undo the last swap: the ducks, the order and the move all come back.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sel = -1; shown = []; sfx.tap(); save(); paint();
}
function restart() {
  if (busy) return;
  const L = JSON.parse(cur.start);
  Object.assign(cur, { grid: L.grid, foam: L.foam, goals: L.goals.map(g => ({ ...g, left: g.n })), moves: L.moves, won: false, hist: [] });
  sel = -1; shown = []; sfx.tap(); save(); paint();
}
// Rage: Dacius quacks every duck of the colour the order still needs most off the pond.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; sel = -1; cur.hist = [];
  try {
    const want = cur.goals.filter(g => g.left > 0).sort((a, b) => b.left - a.left)[0];
    const counts = {}; cur.grid.forEach((u, i) => { if (u && u.c >= 0) counts[u.c] = (counts[u.c] || 0) + (cur.foam[i] ? 3 : 1); });
    const colour = want ? want.c : +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    stormOut(el, 900);
    await animate(rageClear(cur.grid, cur.foam, colour, cur.k));
    if (full) { // FULL RAGE: the next most common duck colour goes too
      const c2 = {}; cur.grid.forEach(u => { if (u && u.c >= 0 && u.c !== colour) c2[u.c] = (c2[u.c] || 0) + 1; });
      const second = Object.keys(c2).sort((a, b) => c2[b] - c2[a])[0];
      if (second !== undefined && !cur.won) await animate(rageClear(cur.grid, cur.foam, +second, cur.k));
    }
  } finally { busy = false; save(); paint(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.moves >= Math.ceil(cur.max * 0.25) ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, moves } = cur;
  const ducks = finishLevel('quack', d, lv, beans);
  setTimeout(() => {
    if (!el.pond.isConnected) return;
    winCard(root, { title: pick(ORDERS), line: `${moves} move${moves === 1 ? '' : 's'} to spare`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 500);
}
export const duckNames = NAMES;

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openQuack, has: hasQuack, info: quackInfo };
