// Golden Grind: drag a coffee thing onto its twin to merge it up. Tap the grinder for more Beans.
// Brew the goal before the grinds run out. The counter is built once and painted in place.
import { S, save } from '../save.js';
import { W, H, BURNT, ITEMS, MAX, makeLevel, act, hasPair, best, empties, drop } from './engine.js';
import { iconPic, flamePic, cupPic, tilePic, img } from '../art.js';
import { sfx } from '../audio.js';
import * as fx from '../fx.js';
import { toast, fit } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, dropUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'Brew an Iced Latte, lots of grinds', drip: 'Brew a Mocha', double: 'Mocha, burnt beans in the way', rage: 'Coffee Pot, few spare grinds' };
const ORDERS = ['Pure gold!', 'Grind time!', 'Midas would be jealous!', 'Brewtiful!', 'Golden!'];
const SAYS = ["That one belongs a tier higher. I clap!", "Upgrade time. Both beards agree.", "Sorted neatly. Please don't rearrange my cups."];

let root = null, goHome = null, el = {}, cur = null, sel = -1, busy = false, shown = [], drag = null, skipClick = false, bound = false;
const G = () => store('grind');
const name = t => ITEMS[t].name;
const pic = t => cupPic('#3a2014', 40, t >= 9);

export function hasGrind() { const c = S.grind && S.grind.cur; return !!(c && !c.won); }
export function grindInfo() { const c = S.grind.cur; return `${diffById(c.d).name} · ${lvName(c.lv)}`; }

export function openGrind(container, home, opts = {}) {
  root = container; goHome = home;
  const g = G();
  if (opts.d) start(opts.d, opts.lv || g.lv[opts.d]);
  else if (hasGrind()) show();
  else pickGrind();
}
function pickGrind() { diffSheet('Golden Grind', 'grind', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, grid: L.grid, target: L.target, grinds: L.grinds, max: L.grinds, start: JSON.stringify(L), used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'grind'; save();
  sel = -1; busy = false; shown = [];
  build(); paint();
}

function build() {
  root.innerHTML = `
  <div class="scr grind">
    ${levelHead('Golden Grind', cur.d, cur.lv)}
    <div class="goal ggoal"><img class="gpic" src="${pic(cur.target)}" width="36" height="36" alt=""><span><small>Brew</small>${fit(name(cur.target))}</span><em><b class="gl">0</b><small>grinds</small></em></div>
    <div class="pstage gstage"><div class="gboard">${'<button class="gc"><i></i></button>'.repeat(W * H)}</div>${actorHtml}</div>
    <p class="tip">Drag a cup onto its twin to merge it.</p>
    <div class="tools">
      <button class="tb grinder" data-a="grind">${img(iconPic('cup'), 26, 26)}<span>Grind</span></button>
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.gstage'), board: q('.gboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.gl'), cells: [...root.querySelectorAll('.gc')] };
  el.cells.forEach((c, i) => { c.dataset.i = i; });
  const scr = q('.scr');
  scr.addEventListener('click', e => {
    if (skipClick) { skipClick = false; return; }
    const c = e.target.closest('.gc');
    if (c) { tap(+c.dataset.i); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Golden Grind', pickGrind, restart);
    else if (a === 'grind') grind();
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  // drag a cup across the counter
  el.board.addEventListener('pointerdown', e => {
    const c = e.target.closest('.gc'); if (!c || busy || cur.won) return;
    const i = +c.dataset.i; if (cur.grid[i] <= 0) return;
    drag = { i, x: e.clientX, y: e.clientY, on: false, item: c.firstChild };
    drag.item.classList.add('lift'); // the cup lifts the moment a finger lands
  });
  if (!bound) { bound = true; window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); }
}
function move(e) {
  if (!drag || !el.board.isConnected) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) > 10) { drag.on = true; drag.item.classList.remove('lift'); drag.item.classList.add('drag'); }
  if (drag.on) drag.item.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
}
function up(e) {
  if (!drag) return;
  const d = drag; drag = null;
  if (!el.board.isConnected) return;
  d.item.classList.remove('drag', 'lift'); d.item.style.transform = '';
  if (!d.on) return;
  skipClick = true; setTimeout(() => { skipClick = false; }, 60);
  const r = el.board.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / (r.width / W)), rr = Math.floor((e.clientY - r.top) / (r.height / H));
  if (c < 0 || c >= W || rr < 0 || rr >= H) { paint(); return; }
  sel = -1; doAct(d.i, rr * W + c);
}

function paint() {
  cur.grid.forEach((t, i) => {
    const c = el.cells[i], it = c.firstChild;
    if (shown[i] !== t) {
      shown[i] = t;
      c.className = 'gc' + (t === BURNT ? ' burnt' : '');
      it.className = t > 0 ? `t${t}` : '';
      it.style.setProperty('--c', t > 0 ? ITEMS[t].c : 'transparent');
      it.innerHTML = t > 0 ? `${img(pic(t), 34, 34)}${fit(name(t))}` : '';
    }
    c.classList.toggle('up', i === sel);
  });
  el.left.textContent = cur.grinds;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function tap(i) {
  if (busy || cur.won) return;
  const t = cur.grid[i];
  if (sel < 0) { if (t > 0) { sel = i; sfx.tap(); paint(); } return; }
  if (sel === i) { sel = -1; sfx.tap(); paint(); return; }
  const a = sel; sel = -1;
  doAct(a, i);
}
const KEYS = ['grid', 'grinds'];
function doAct(a, b) {
  snapUndo(cur, KEYS);
  const r = act(cur.grid, a, b);
  if (!r.ok) { dropUndo(cur); sfx.wrong(); paint(); return; }
  if (r.merged) {
    sfx.good();
    if (r.cleared.length) toast(r.cleared.length > 1 ? 'Burnt beans swept away!' : 'Burnt bean swept away!', 1400);
  } else sfx.place();
  save(); paint();
  if (r.merged) { const it = el.cells[b].firstChild; it.classList.remove('pop'); it.offsetWidth; it.classList.add('pop'); fx.popAt([it, ...r.cleared.map(k => el.cells[k])], e => e === it ? '#ffc83a' : '#a8683a', { n: 16 }); }
  check();
}
export function grind() {
  if (busy || cur.won) return;
  if (!cur.grinds) { toast('The grinder is empty. Merge what you have.'); return; }
  const e = empties(cur.grid);
  if (!e.length) { sfx.wrong(); toast('The counter is full. Merge something first.'); return; }
  const i = pick(e);
  snapUndo(cur, KEYS);
  cur.grid[i] = drop(); cur.grinds--;
  sfx.place(); save(); paint();
  const it = el.cells[i].firstChild; it.classList.remove('new'); it.offsetWidth; it.classList.add('new');
  check();
}
function check() {
  if (best(cur.grid) >= cur.target) { win(); return; }
  if (!cur.grinds && !hasPair(cur.grid)) {
    if (!cur.used) { toast('Out of grinds. Tap Rage for a golden touch!', 3000); return; }
    cur.won = true; save();
    setTimeout(() => el.board.isConnected && loseCard(root, 'Out of grinds!', `So close to a ${name(cur.target)}.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
// Undo the last move or grind (Rage can't be undone, it clears the history).
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sel = -1; shown = []; sfx.tap(); save(); paint();
}
function restart() {
  if (busy) return;
  const L = JSON.parse(cur.start);
  Object.assign(cur, { grid: L.grid, grinds: L.grinds, won: false, hist: [] });
  sel = -1; shown = []; sfx.tap(); save(); paint();
}
// Rage: Dacius's golden touch turns the biggest thing on the counter one step up.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  const top = best(cur.grid);
  if (top <= 0) { toast('Grind some beans first.'); return; }
  busy = true; cur.used = true; sel = -1; cur.hist = [];
  try {
    const i = cur.grid.indexOf(top), cell = el.cells[i], br = el.board.getBoundingClientRect(), cr = cell.getBoundingClientRect();
    const { full } = await stormIn(el, Math.max(0, cr.left - br.left - 20), Math.max(0, cr.top - br.top - 60), pick(SAYS));
    cur.grid[i] = Math.min(MAX, top + 1); shown[i] = null;
    // FULL RAGE: the next best cup goes up a tier too
    let j = -1;
    if (full) { cur.grid.forEach((v, k) => { if (k !== i && v > 0 && (j < 0 || v > cur.grid[j])) j = k; }); if (j >= 0) { cur.grid[j] = Math.min(MAX, cur.grid[j] + 1); shown[j] = null; } }
    paint(); cell.firstChild.classList.add('gold'); if (j >= 0 && el.cells[j].firstChild) el.cells[j].firstChild.classList.add('gold');
    stormOut(el);
  } finally { busy = false; save(); paint(); check(); }
}

function win() {
  cur.won = true;
  const beans = 1 + (cur.grinds >= Math.ceil(cur.max * 0.2) ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, target, grinds } = cur;
  const ducks = finishLevel('grind', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, {
      title: pick(ORDERS), line: `${name(target)} brewed with ${grinds} grind${grinds === 1 ? '' : 's'} to spare`, beans, ducks,
      next: () => start(d, lv + 1), home: () => goHome(),
    });
  }, 600);
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openGrind, has: hasGrind, info: grindInfo };
