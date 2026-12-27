// Espresso Yourself: endless coffee 2048. Swipe the counter, matching coffees merge,
// keep going for the biggest coffee and the best score. No levels.
// Slots are built once; each coffee is one element that slides with a transform.
import { S, save } from '../save.js';
import { N, P2, GOLD, tierAt, slide, canMove, spawn, topTier } from './engine.js';
import { iconPic, flamePic, beanPic, cupPic, tilePic, img } from '../art.js';
import { sfx } from '../audio.js';
import * as fx from '../fx.js';
import { toast, sheet, closeSheet, sheetOpen, fit, setFit } from '../ui.js';
import { helperName, stormIn, stormOut, actorHtml, winCard, pick, wait, buyRage, won } from '../cafe.js';
import { today } from '../save.js';
import { rng, hash } from '../rng.js';
import { dayLabel } from '../daily.js';

const SAYS = ["Let's clear the little beans first.", "Look how much room we made! Brew another cup.", "A clean counter is a fresh start."];
const ENDS = ['Out of counter space!', 'The counter is full!', 'No room for one more bean!'];
const FIRST_DUCK_TIER = 6; // Mocha: every tier from here up earns a duck when the game ends
// The daily brew: brew a Frappe. Every new bean lands in the same place for everyone that day.
export const DAY_GOAL = 7;
const dayRand = c => rng(hash(`dr3-daily:shot:${c.daily}:${c.moves}`));

let root = null, goHome = null, el = {}, cur = null, busy = false, tiles = new Map(), touch = null;

// Save shape: S.shot = { cur, best (score), top (biggest tier ever), games, day (today's daily) }
function G() {
  const g = S.shot || (S.shot = {});
  if (typeof g.best !== 'number') g.best = 0;
  if (typeof g.top !== 'number') g.top = 0;
  if (typeof g.games !== 'number') g.games = 0;
  if (!g.cur || !g.cur.endless) g.cur = null; // older level saves start fresh
  delete g.lv; delete g.diff;
  return g;
}

export function hasShot() { const c = G().cur; return !!(c && !c.over); }
export function shotInfo() { const c = G().cur; return `Score ${c.score} · ${tierAt(topTier(c.grid)).name}`; }
export const tierPic = (t, size = 40) => t === 1 ? beanPic(size) : cupPic(tierAt(t).c, size, t >= GOLD);

export function openShot(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.daily) { const d = G().day; if (d && d.daily === today() && !d.over) show(d); else startDay(); }
  else if (hasShot()) show(); else start();
}
function startDay() {
  const c = { endless: true, daily: today(), grid: new Array(N * N).fill(null), nextId: 1, moves: 0, score: 0, used: false, over: false, beat: true };
  spawn(c.grid, c.nextId++, 0, dayRand(c)); c.moves = -1; spawn(c.grid, c.nextId++, 0, dayRand(c)); c.moves = 0;
  G().day = c;
  show(c);
}
function start() {
  const grid = new Array(N * N).fill(null);
  const c = { endless: true, grid, nextId: 1, moves: 0, score: 0, used: false, over: false, beat: false };
  spawn(grid, c.nextId++, 0); spawn(grid, c.nextId++, 0);
  const g = G(); g.cur = c; g.games++;
  show();
}
function show(c = G().cur) {
  cur = c; if (!cur.daily) S.last = 'shot'; save();
  busy = false; build(); draw(true);
}

function build() {
  root.innerHTML = `
  <div class="scr shot">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Espresso Yourself <small>${cur.daily ? `Daily, ${dayLabel(cur.daily)}` : 'Endless'}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="goal sgoal"><span class="bigc"></span><span><small>Biggest coffee</small><b class="bign"></b></span>
      <em><b class="sc">0</b><small>score</small></em><em><b class="bs">0</b><small>best</small></em></div>
    <div class="pstage sstage">
      <div class="sboard" style="--n:${N}">${'<i class="slot"></i>'.repeat(N * N)}</div>
      ${actorHtml}
    </div>
    <p class="tip">${cur.daily ? `Brew a ${tierAt(DAY_GOAL).name} to finish today's daily.` : 'Swipe to slide. Two of the same make the next coffee.'}</p>
    <div class="tools t3">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>New game</span></button>
      <button class="tb" data-a="ladder">${img(iconPic('cup'), 26, 26)}<span>Menu board</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.sstage'), board: q('.sboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'),
    sc: q('.sc'), bs: q('.bs'), bigc: q('.bigc'), bign: q('.bign'), shown: 0 };
  tiles = new Map();
  el.board.addEventListener('pointerdown', e => { touch = { x: e.clientX, y: e.clientY }; e.preventDefault(); });
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') menu();
    else if (a === 'restart') restartAsk();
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
function place(t, i) { t.style.transform = `translate(${(i % N) * 100}%, ${((i / N) | 0) * 100}%)`; }
function face(t, tier) {
  if (t.dataset.t == tier) return;
  t.dataset.t = tier;
  t.className = 'st t' + Math.min(tier, 15);
  t.innerHTML = `${img(tierPic(tier, 40), 40, 40)}${fit(tierAt(tier).name)}`;
  t.style.setProperty('--c', tierAt(tier).c);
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
  const g = G(), top = topTier(cur.grid);
  el.sc.textContent = cur.score;
  el.bs.textContent = Math.max(g.best, cur.score);
  if (el.shown !== top) { el.shown = top; el.bigc.innerHTML = img(tierPic(top, 36), 36, 36); setFit(el.bign, tierAt(top).name); }
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}

export function move(dir) {
  if (busy || cur.over || sheetOpen()) return false;
  const r = slide(cur.grid, N, dir);
  if (!r.moved) return false;
  cur.grid = r.grid; cur.moves++; cur.score += r.gain;
  for (const s of r.slides) {
    const t = tiles.get(s.id); if (!t) continue;
    place(t, s.to);
    if (s.gone) { tiles.delete(s.id); t.classList.add('gone'); setTimeout(() => t.remove(), 140); }
  }
  setTimeout(() => {
    cur.grid.forEach(c => { if (c && r.merged.includes(c.id)) { const t = tiles.get(c.id); if (t) { face(t, c.t); t.classList.remove('pop'); t.offsetWidth; t.classList.add('pop'); const [x, y] = fx.middle(t); fx.burst(x, y, { n: 6 + Math.min(14, c.t * 2), c: c.t > 4 ? '#ffc83a' : '#e8a878', v: 150 + c.t * 18 }); if (c.t > 4) fx.ring(x, y, '#ffc83a', 40 + c.t * 4); } } });
    if (r.merged.length > 2) { const [x, y] = fx.middle(el.board); fx.word(x, y, `${r.merged.length} at once!`, '#ffc83a'); }
  }, 110);
  const at = spawn(cur.grid, cur.nextId++, P2, cur.daily ? dayRand(cur) : Math.random);
  if (at >= 0) makeTile(cur.grid[at], at, true);
  if (r.merged.length) sfx.place(); else sfx.tap();
  // a coffee bigger than any you have ever brewed
  const g = G();
  if (r.best > g.top) {
    g.top = r.best;
    if (r.best >= 5) { sfx.win(); toast(`New biggest coffee ever: ${tierAt(r.best).name}!`, 2600); }
  }
  if (!cur.beat && g.best > 0 && cur.score > g.best) { cur.beat = true; toast('New best score! Keep brewing.', 2200); }
  draw(); save();
  if (cur.daily && topTier(cur.grid) >= DAY_GOAL) { dayWin(); return true; }
  if (!canMove(cur.grid, N)) {
    if (!cur.used) { toast(`The counter is full! Tap Rage and ${helperName('shot')} will clear the beans.`, 3200); el.rage.classList.add('pop'); }
    else end();
  }
  return true;
}

// Rage (once per game): Dacius sweeps every Bean off the counter (Grounds too, if there are no Beans).
async function rage() {
  if (busy || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  const low = cur.grid.some(c => c && c.t === 1) ? 1 : 2;
  const hit = []; cur.grid.forEach((c, i) => { if (c && c.t <= low) hit.push(i); });
  if (!hit.length || hit.length === cur.grid.filter(Boolean).length) { toast('Nothing to sweep yet. Save Rage for a full counter.'); return; }
  busy = true; cur.used = true; const on = cur;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (cur !== on) { on.used = false; return; } // she switched between the daily and her endless game
    // FULL RAGE sweeps the next coffee up too, as long as something stays on the counter
    if (full) { const more = []; cur.grid.forEach((c, i) => { if (c && c.t === low + 1) more.push(i); }); if (hit.length + more.length < cur.grid.filter(Boolean).length) hit.push(...more); }
    for (const i of hit) { const t = tiles.get(cur.grid[i].id); if (t) { tiles.delete(cur.grid[i].id); t.classList.add('gone'); setTimeout(() => t.remove(), 300); } cur.grid[i] = null; }
    stormOut(el);
  } finally { busy = false; save(); draw(); }
}

function ladder() {
  sfx.tap();
  const top = topTier(cur.grid), best = G().top;
  sheet(`<h2>Menu board <small class="sub">Two of the same make the next one</small></h2>
    <div class="ladder">${Array.from({ length: Math.max(14, best + 1) }, (_, k) => k + 1).map(t => {
      const known = t <= Math.max(best, top) + 1;
      return `<span class="${t === top + 1 ? 'want' : ''}${known ? '' : ' locked'}">${known ? img(tierPic(t, 34), 34, 34) : '<i>?</i>'}${fit(known ? tierAt(t).name : 'Brew to find out', 'small')}</span>`;
    }).join('')}</div>`);
}
function menu() {
  sfx.tap();
  const g = G();
  sheet(`<h2>Espresso Yourself <small class="sub">Best score ${g.best} · Biggest ${g.top ? tierAt(g.top).name : 'none yet'}</small></h2>
    <button class="big ghost" data-m="restart">${cur.daily ? 'Start the daily over' : 'Start a new game'}</button>`, sh => {
    sh.querySelector('[data-m=restart]').onclick = () => { closeSheet(true); sfx.tap(); if (cur.daily) startDay(); else start(); };
  });
}
function restartAsk() {
  sfx.tap();
  if (cur.daily) { startDay(); return; }
  if (cur.moves < 10) { start(); return; }
  sheet(`<h2>Start a new game? <small class="sub">This one is at ${cur.score} points</small></h2>
    <button class="big" data-m="yes">New game</button>
    <button class="big ghost" data-m="no">Keep brewing</button>`, sh => {
    sh.querySelector('[data-m=yes]').onclick = () => { closeSheet(true); start(); };
    sh.querySelector('[data-m=no]').onclick = () => closeSheet(true);
  });
}

async function dayWin() {
  cur.over = true; busy = true; save();
  const top = topTier(cur.grid), moves = cur.moves, ducks = 1;
  S.ducks += ducks;
  won('shot', { beans: 3, rage: cur.used, daily: cur.daily, score: cur.score, top, ducks });
  await wait(600); busy = false;
  if (!el.board.isConnected) return;
  winCard(root, { title: 'Daily brew done!', line: `${tierAt(top).name} brewed in ${moves} moves`, beans: 0, ducks, home: () => goHome() });
}
async function end() {
  cur.over = true;
  if (cur.daily) {
    save(); await wait(400); if (!el.board.isConnected) return;
    return winCard(root, { title: pick(ENDS), line: `Today's goal is a ${tierAt(DAY_GOAL).name}. The beans land in the same spots each try.`, beans: 0, ducks: 0, again: () => startDay(), home: () => goHome(), lose: true });
  }
  const g = G(), top = topTier(cur.grid), record = cur.score > g.best;
  if (record) g.best = cur.score;
  const ducks = Math.max(0, top - FIRST_DUCK_TIER + 1);
  S.ducks += ducks;
  g.cur = null; save();
  won('shot', { beans: 0, rage: cur.used, score: cur.score, top, ducks });
  await wait(400);
  if (!el.board.isConnected) return;
  winCard(root, {
    title: record ? 'New best score!' : pick(ENDS),
    line: `Biggest coffee: ${tierAt(top).name} · Score ${cur.score}${record ? '' : ` · Best ${g.best}`}`,
    beans: 0, ducks, again: () => start(), againLabel: 'Play again', home: () => goHome(),
  });
}

export const shotThumb = () => tilePic('shot');

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
// The daily game lives in S.shot.day; one left from an earlier day is dropped on home.
export default { open: openShot, has: hasShot, info: shotInfo, dropOld: d => { const g = S.shot; if (g && g.day && g.day.daily !== d) g.day = null; } };
