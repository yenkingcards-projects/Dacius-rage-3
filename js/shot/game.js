// Espresso Yourself: swipe the counter, matching coffees merge, brew the order to win.
// Slots are built once; each coffee is one element that slides with a transform.
import { S, save } from '../save.js';
import { TIERS, DIFF_SET, slide, canMove, spawn, topTier, parMoves } from './engine.js';
import { iconPic, flamePic, beanPic, cupPic, tilePic, img } from '../art.js';
import { sfx } from '../audio.js';
import { toast, sheet, closeSheet, sheetOpen } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, pick, wait } from '../cafe.js';

const LINES = { decaf: 'Big counter, small orders', drip: 'Smaller counter', double: 'Bigger orders', rage: 'Huge orders, messy beans' };
const SAYS = ['GRR! Who left beans everywhere?!', 'RAAAGE! Counter cleared. Brew faster!', 'Hmph! Those beans are in the trash now.'];
const WINS = ['Order up!', 'Espresso yourself!', 'Brew-tiful!', 'That is a latte work!'];

let root = null, goHome = null, el = {}, cur = null, busy = false, tiles = new Map(), touch = null;
const G = () => store('shot');

export function hasShot() { const c = S.shot && S.shot.cur; return !!(c && !c.won); }
export function shotInfo() { const c = S.shot.cur; return `${diffById(c.d).name} · Level ${c.lv}`; }
export const tierPic = (t, size = 40) => t === 1 ? beanPic(size) : cupPic(TIERS[t].c, size, t === TIERS.length - 1);

export function openShot(container, home, opts = {}) {
  root = container; goHome = home;
  const g = G();
  if (opts.d) start(opts.d, opts.lv || g.lv[opts.d]);
  else if (hasShot()) show();
  else pickShot();
}
export function pickShot(container = root, home = goHome) {
  root = container; goHome = home;
  diffSheet('Espresso Yourself', 'shot', LINES, (d, lv) => start(d, lv));
}
function start(d, lv) {
  const set = DIFF_SET[d](lv), grid = new Array(set.N * set.N).fill(null);
  const c = { d, lv, N: set.N, target: set.target, p2: set.p2, grid, nextId: 1, moves: 0, used: false, won: false };
  spawn(grid, c.nextId++, 0); spawn(grid, c.nextId++, 0);
  G().cur = c;
  show();
}
function show() {
  cur = G().cur; S.last = 'shot'; save();
  busy = false; build(); draw(true);
}

function build() {
  const T = TIERS[cur.target];
  root.innerHTML = `
  <div class="scr shot">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Espresso Yourself <small>${diffById(cur.d).name} · Level ${cur.lv}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="goal">${img(tierPic(cur.target, 36), 36, 36)}<span><small>Order</small><b>Brew a ${T.name}</b></span><em><b class="mv">0</b><small>moves</small></em></div>
    <div class="pstage sstage">
      <div class="sboard" style="--n:${cur.N}">${'<i class="slot"></i>'.repeat(cur.N * cur.N)}</div>
      ${actorHtml}
    </div>
    <p class="tip">Swipe to slide. Two of the same make the next coffee.</p>
    <div class="tools t3">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb" data-a="ladder">${img(iconPic('cup'), 26, 26)}<span>Menu board</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.sstage'), board: q('.sboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), mv: q('.mv') };
  tiles = new Map();
  el.board.addEventListener('pointerdown', e => { touch = { x: e.clientX, y: e.clientY }; e.preventDefault(); });
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') menu();
    else if (a === 'restart') { sfx.tap(); start(cur.d, cur.lv); }
    else if (a === 'ladder') ladder();
    else if (a === 'rage') rage();
  });
}
window.addEventListener('pointerup', e => {
  if (!touch || !el.board || !el.board.isConnected) { touch = null; return; }
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
window.addEventListener('pointercancel', () => { touch = null; });
window.addEventListener('keydown', e => {
  if (!el.board || !el.board.isConnected || sheetOpen()) return;
  const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
  if (d) { e.preventDefault(); move(d); }
});

// ---- drawing: each coffee is one element, moved with a transform ----
function place(t, i) { t.style.transform = `translate(${(i % cur.N) * 100}%, ${((i / cur.N) | 0) * 100}%)`; }
function face(t, tier) {
  if (t.dataset.t == tier) return;
  t.dataset.t = tier;
  t.className = 'st t' + tier;
  t.innerHTML = `${img(tierPic(tier, 40), 40, 40)}<b>${TIERS[tier].name}</b>`;
  t.style.setProperty('--c', TIERS[tier].c);
}
function makeTile(cell, i, fresh) {
  const t = document.createElement('div');
  face(t, cell.t); place(t, i);
  if (fresh) t.classList.add('new');
  el.board.appendChild(t); tiles.set(cell.id, t);
  return t;
}
function draw(all) {
  if (all) cur.grid.forEach((c, i) => { if (c && !tiles.has(c.id)) makeTile(c, i, false); });
  el.mv.textContent = cur.moves;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}

export function move(dir) {
  if (busy || cur.won || sheetOpen()) return false;
  const r = slide(cur.grid, cur.N, dir);
  if (!r.moved) return false;
  cur.grid = r.grid; cur.moves++;
  for (const s of r.slides) {
    const t = tiles.get(s.id); if (!t) continue;
    place(t, s.to);
    if (s.gone) { tiles.delete(s.id); t.classList.add('gone'); setTimeout(() => t.remove(), 140); }
  }
  setTimeout(() => {
    cur.grid.forEach(c => { if (c && r.merged.includes(c.id)) { const t = tiles.get(c.id); if (t) { face(t, c.t); t.classList.remove('pop'); t.offsetWidth; t.classList.add('pop'); } } });
  }, 110);
  const at = spawn(cur.grid, cur.nextId++, cur.p2);
  if (at >= 0) makeTile(cur.grid[at], at, true);
  if (r.merged.length) sfx.place(); else sfx.tap();
  draw(); save();
  if (topTier(cur.grid) >= cur.target) { win(); return true; }
  if (!canMove(cur.grid, cur.N)) {
    if (!cur.used) { toast('The counter is full! Tap Rage and Dacius will clear the beans.', 3200); el.rage.classList.add('pop'); }
    else lose();
  }
  return true;
}

// Rage: Dacius sweeps every Bean off the counter (Grounds too, if there are no Beans).
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { toast('Dacius already cleaned up once this level.'); return; }
  const low = cur.grid.some(c => c && c.t === 1) ? 1 : 2;
  const hit = []; cur.grid.forEach((c, i) => { if (c && c.t <= low) hit.push(i); });
  if (!hit.length || hit.length === cur.grid.filter(Boolean).length) { toast('Nothing to sweep yet. Save Rage for a full counter.'); return; }
  busy = true; cur.used = true;
  try {
    await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    for (const i of hit) { const t = tiles.get(cur.grid[i].id); if (t) { tiles.delete(cur.grid[i].id); t.classList.add('gone'); setTimeout(() => t.remove(), 300); } cur.grid[i] = null; }
    stormOut(el);
  } finally { busy = false; save(); draw(); }
}

function ladder() {
  sfx.tap();
  sheet(`<h2>Menu board <small class="sub">Two of the same make the next one</small></h2>
    <div class="ladder">${TIERS.slice(1).map((T, k) => `<span class="${k + 1 === cur.target ? 'want' : ''}">${img(tierPic(k + 1, 34), 34, 34)}<small>${T.name}</small></span>`).join('')}</div>`);
}
function menu() {
  sfx.tap();
  sheet(`<h2>Espresso Yourself</h2>
    <button class="big" data-m="diff">Change difficulty</button>
    <button class="big ghost" data-m="restart">Start this level over</button>`, sh => {
    sh.querySelector('[data-m=diff]').onclick = () => { closeSheet(true); pickShot(); };
    sh.querySelector('[data-m=restart]').onclick = () => { closeSheet(true); start(cur.d, cur.lv); };
  });
}

async function win() {
  cur.won = true;
  const par = parMoves(cur.target), beans = 1 + (cur.moves <= Math.round(par * 1.3) ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, moves: mv, target } = cur;
  const ducks = finishLevel('shot', d, lv, beans);
  await wait(500);
  if (!el.board.isConnected) return;
  winCard(root, { title: pick(WINS), line: `${TIERS[target].name} brewed in ${mv} moves`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
}
function lose() {
  sfx.wrong();
  const { d, lv } = cur;
  winCard(root, { title: 'Out of counter space!', line: 'Dacius is fuming. One more try?', beans: 0, ducks: 0, again: () => start(d, lv), home: () => goHome() });
}

export const shotThumb = () => tilePic('shot');
