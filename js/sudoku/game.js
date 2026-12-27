// Rage Doku screen. The board is built once; every change updates the cells in place.
import { S, save, today } from '../save.js';
import { hash } from '../rng.js';
import { LEVELS, levelById, generate, candidates, digits, bit, easiestBox, topTwo, PEERS, ROW, COL, BOX } from './engine.js';
import { heroPic, iconPic, flamePic, duckPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast, sheet, closeSheet } from '../ui.js';
import { charge } from '../rage.js';
import { flash as flashStage, walkIn, shock, confetti, buyRage, won, nextDaily, holdCur, HOOK, cutIn, NEVER } from '../cafe.js';
import { dailyLine } from '../daily.js';

const RAGE_MAX = 3, EARN_EVERY = 9, HIST_MAX = 400;
const LEVEL_LINE = { chill: 'Relaxing. Just the basics.', warm: 'A little more thinking.', spicy: 'Needs a few tricks.', rage: 'Bring snacks.' };
const SAYS = {
  "two": [
    "GRR! Two choices. I'm leaving the thinking to you.",
    "One of these two. We do NOT guess before we count.",
    "Hmph! Look at that box. You can narrow it down."
  ],
  "easy": [
    "Here! This square has a smaller mystery.",
    "That box has the fewest places to hide. Look here.",
    "I found the easiest one. YOU finish it!"
  ],
  "wrong": [
    "That number doesn't belong. No harm done.",
    "Hmph! Back out and try another.",
    "One mistaken number isn't a disaster. STOMP!"
  ],
  "full": [
    "Notes in every square! Even the tiny ones.",
    "RAGE! All the guesses are marked. The rest is yours."
  ]
};
const pick = a => a[(Math.random() * a.length) | 0];

let root = null, el = {}, cur = null, sel = -1, hlDigit = 0, notesMode = false, goHome = null, timer = 0, busy = false;

// ---- puzzles: a small ready-made queue so a new puzzle is instant on a phone ----
function newSeed() { return (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0; }
function takePuzzle(level) {
  const q = S.sudoku.queue[level];
  delete S.sudoku.queue[level];
  return q || generate(level, newSeed());
}
let filling = false, built = false;
export function refillQueue() {
  if (filling) return;
  const missing = LEVELS.find(L => !S.sudoku.queue[L.id]);
  if (!missing) return;
  filling = true;
  setTimeout(() => { S.sudoku.queue[missing.id] = generate(missing.id, newSeed()); save(); filling = false; refillQueue(); }, 400);
}
function dailySeed(d) { return hash('dr3-daily-' + d); }

export function hasGame() { return !!(S.sudoku.cur && !S.sudoku.cur.won); }
export function progress(c = S.sudoku.cur) {
  if (!c) return 0;
  let open = 0, done = 0;
  for (let i = 0; i < 81; i++) if (!c.givens[i]) { open++; if (c.board[i] === c.sol[i]) done++; }
  return open ? Math.round(done / open * 100) : 0;
}

function startGame(level, opts = {}) {
  const p = opts.daily ? generate('warm', dailySeed(opts.daily)) : takePuzzle(level);
  S.sudoku.cur = {
    level: p.level, seed: p.seed, daily: opts.daily || null,
    givens: p.givens, sol: p.solution, board: p.givens.slice(), notes: new Array(81).fill(0),
    rage: RAGE_MAX, earn: 0, used: 0, time: 0, mistakes: 0, hist: [], won: false,
  };
  S.last = 'sudoku';
  save();
  refillQueue();
}

// ---- open the screen ----
export function openSudoku(container, home, opts = {}) {
  goHome = home;
  root = container;
  if (opts.daily) { const c0 = S.sudoku.cur; if (!(c0 && c0.daily === opts.daily && !c0.won)) { holdCur(S.sudoku); startGame('warm', { daily: opts.daily }); } }
  else if (opts.level) startGame(opts.level);
  cur = S.sudoku.cur;
  if (!cur) { root.innerHTML = ''; pickLevel(true); return; }
  S.last = 'sudoku'; save();
  sel = -1; hlDigit = 0; notesMode = false; busy = false;
  build();
  paint();
  clearInterval(timer);
  timer = setInterval(() => { if (cur && !cur.won && document.visibilityState !== 'hidden' && root.isConnected) { cur.time++; if (cur.time % 15 === 0) save(); } }, 1000);
  refillQueue();
}
export function closeSudoku() { clearInterval(timer); save(); }

function build() {
  built = false;
  const L = levelById(cur.level);
  root.innerHTML = `
  <div class="scr sudoku${S.settings.big ? ' bignum' : ''}">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Rage Doku <small>${cur.daily ? 'Daily' : L.name}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="stage">
      <div class="board" role="grid"></div>
      <div class="actor hidden"><div class="say"></div><img class="dac" alt="" draggable="false"></div>
      <div class="guess hidden"></div>
    </div>
    <div class="keys"></div>
    <div class="tools">
      <button class="tb" data-a="undo">${img(iconPic('undo'), 26, 26)}<span>Undo</span></button>
      <button class="tb" data-a="notes">${img(iconPic('pencil'), 26, 26)}<span>Notes</span></button>
      <button class="tb" data-a="erase">${img(iconPic('eraser'), 26, 26)}<span>Erase</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b><b></b><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { board: q('.board'), keys: q('.keys'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), guess: q('.guess'), stage: q('.stage'), notes: q('[data-a=notes]'), rage: q('[data-a=rage]'), pips: [...root.querySelectorAll('.pips b')] };
  el.cells = [];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 81; i++) {
    const c = document.createElement('div');
    c.className = 'c' + (COL(i) % 3 === 2 && COL(i) < 8 ? ' br' : '') + (ROW(i) % 3 === 2 && ROW(i) < 8 ? ' bb' : '');
    c.dataset.i = i;
    c.innerHTML = '<span class="v"></span><div class="n">' + '<i></i>'.repeat(9) + '</div>';
    frag.appendChild(c);
    el.cells.push({ box: c, v: c.firstChild, n: [...c.lastChild.children] });
  }
  el.board.appendChild(frag);
  for (let d = 1; d <= 9; d++) {
    const b = document.createElement('button');
    b.className = 'k'; b.dataset.d = d; b.innerHTML = `<b>${d}</b><small></small>`;
    el.keys.appendChild(b);
  }
  el.keyBtns = [...el.keys.children];
  el.board.addEventListener('pointerdown', e => { const c = e.target.closest('.c'); if (c) tapCell(+c.dataset.i); });
  el.keys.addEventListener('click', e => { const k = e.target.closest('.k'); if (k) pressDigit(+k.dataset.d); });
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { closeSudoku(); goHome(); }
    else if (a === 'menu') gameMenu();
    else if (a === 'undo') undo();
    else if (a === 'notes') { notesMode = !notesMode; sfx.tap(); paint(); }
    else if (a === 'erase') erase();
    else if (a === 'rage') rage();
  });
  el.guess.addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (g) { const i = +el.guess.dataset.i; hideGuess(); sel = i; place(+g.dataset.g); } });
}

// ---- drawing: update every cell in place ----
function paint() {
  const b = cur.board, showBad = S.settings.mistakes;
  const sd = sel >= 0 ? b[sel] : 0, same = sd || hlDigit;
  const counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) counts[b[i]]++;
  for (let i = 0; i < 81; i++) {
    const c = el.cells[i], v = b[i], given = !!cur.givens[i];
    const peer = sel >= 0 && i !== sel && (ROW(i) === ROW(sel) || COL(i) === COL(sel) || BOX(i) === BOX(sel));
    const bad = v && !given && showBad && v !== cur.sol[i];
    const cls = 'c' + (COL(i) % 3 === 2 && COL(i) < 8 ? ' br' : '') + (ROW(i) % 3 === 2 && ROW(i) < 8 ? ' bb' : '') +
      (given ? ' g' : v ? ' u' : '') + (i === sel ? ' sel' : peer ? ' peer' : '') + (same && v === same ? ' same' : '') + (bad ? ' bad' : '');
    if (c.box.className.replace(/ flash| stomp/g, '') !== cls) { const keep = c.box.classList.contains('flash') ? ' flash' : ''; c.box.className = cls + keep; }
    const txt = v ? String(v) : '';
    if (c.v.textContent !== txt) { c.v.textContent = txt; if (txt && built) { c.v.classList.remove('in'); void c.v.offsetWidth; c.v.classList.add('in'); } }
    const nm = v ? 0 : cur.notes[i];
    for (let d = 1; d <= 9; d++) {
      const t = nm & bit(d) ? String(d) : '';
      const n = c.n[d - 1];
      if (n.textContent !== t) n.textContent = t;
      const h = !!t && same === d;
      if (n.classList.contains('h') !== h) n.classList.toggle('h', h);
    }
  }
  for (let d = 1; d <= 9; d++) {
    const k = el.keyBtns[d - 1], left = 9 - counts[d];
    k.classList.toggle('done', left <= 0);
    k.classList.toggle('on', hlDigit === d);
    const s = left > 0 ? String(left) : '';
    if (k.lastChild.textContent !== s) k.lastChild.textContent = s;
  }
  el.notes.classList.toggle('on', notesMode);
  built = true;
  el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage));
  el.rage.classList.toggle('empty', cur.rage <= 0);
  el.rage.classList.toggle('full', cur.rage >= RAGE_MAX);
}

// ---- input ----
function tapCell(i) {
  if (cur.won || busy) return;
  hideGuess();
  sel = i;
  hlDigit = 0;
  sfx.tap();
  paint();
}
function editable(i) { return i >= 0 && !cur.givens[i]; }
function pressDigit(d) {
  if (cur.won || busy) return;
  if (!editable(sel)) { hlDigit = hlDigit === d ? 0 : d; sfx.tap(); paint(); return; }
  if (notesMode) {
    if (cur.board[sel]) return;
    push([{ i: sel, v: 0, n: cur.notes[sel] }]);
    cur.notes[sel] ^= bit(d);
    sfx.note(); save(); paint(); return;
  }
  if (cur.board[sel] === d) { erase(); return; }
  place(d);
}
function place(d) {
  const i = sel, changes = [{ i, v: cur.board[i], n: cur.notes[i] }];
  for (const p of PEERS[i]) if (cur.notes[p] & bit(d)) changes.push({ i: p, v: cur.board[p], n: cur.notes[p] });
  push(changes);
  const wasRight = cur.board[i] === cur.sol[i];
  cur.board[i] = d; cur.notes[i] = 0;
  for (const p of PEERS[i]) cur.notes[p] &= ~bit(d);
  if (d === cur.sol[i]) {
    sfx.place();
    if (!wasRight) earnRage();
  } else { cur.mistakes++; sfx.wrong(); }
  save(); paint();
  if (cur.board.every((v, k) => v === cur.sol[k])) win();
}
function earnRage() {
  if (cur.rage >= RAGE_MAX) { cur.earn = 0; return; }
  cur.earn++;
  if (cur.earn >= EARN_EVERY) { cur.earn = 0; cur.rage++; toast('Rage +1. Dacius is fired up.'); el.rage.classList.add('pop'); setTimeout(() => el.rage.classList.remove('pop'), 500); }
}
function erase() {
  if (!editable(sel) || busy) return;
  if (!cur.board[sel] && !cur.notes[sel]) return;
  push([{ i: sel, v: cur.board[sel], n: cur.notes[sel] }]);
  cur.board[sel] = 0; cur.notes[sel] = 0;
  sfx.tap(); save(); paint();
}
function push(changes) { cur.hist.push(changes); if (cur.hist.length > HIST_MAX) cur.hist.shift(); }
function undo() {
  if (busy) return;
  const ch = cur.hist.pop();
  if (!ch) { toast('Nothing to undo.'); return; }
  for (let k = ch.length - 1; k >= 0; k--) { const { i, v, n } = ch[k]; cur.board[i] = v; cur.notes[i] = n; }
  sel = ch[0].i; hideGuess();
  sfx.tap(); save(); paint();
}

// ---- Rage: Dacius walks over and helps ----
function cellCenter(i) {
  const s = el.stage.getBoundingClientRect(), r = el.cells[i].box.getBoundingClientRect();
  return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, top: r.top - s.top, sw: s.width, sh: s.height };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let rageWas = 0; // charges before the Rage in progress
async function walkTo(i, line) {
  const on = cur, had = rageWas, a = el.actor, p = cellCenter(i);
  a.classList.remove('hidden', 'leave');
  const W = 64, H = 84;
  // stand below the box (or above it near the bottom)
  const below = p.top + p.w + H < p.sh + 40;
  const tx = Math.max(0, Math.min(p.sw - W, p.x - W / 2)), ty = below ? p.top + p.w * .6 : p.top - H + p.w * .4;
  sfx.grr();
  await walkIn(el, tx, ty, 'dacius');
  el.dac.src = heroPic('dacius', 'rage');
  const r = await charge(el.stage, el.dac);
  const gone = () => cur !== on && (on.rage = had, on.used--, save(), true); // another puzzle was started: this Rage goes back to its own
  if (gone()) return NEVER;
  el.stage.classList.add(r.full ? 'quake' : 'shake'); sfx.stomp(); if (r.full) { await cutIn('dacius'); if (gone()) return NEVER; sfx.win(); flashStage(el.stage); a.classList.add('full'); }
  shock(el.stage, tx + W / 2, ty + H - 4);
  setTimeout(() => el.stage.classList.remove('shake', 'quake'), r.full ? 620 : 380);
  el.say.textContent = r.full ? 'FULL RAGE! ' + line : line;
  el.say.classList.toggle('left', tx > p.sw / 2);
  el.say.classList.add('show');
  puff(tx + W / 2, ty);
  return r;
}
function puff(x, y) {
  for (let k = 0; k < 3; k++) {
    const s = document.createElement('i');
    s.className = 'steam'; s.style.left = (x - 14 + k * 14) + 'px'; s.style.top = (y + 4) + 'px'; s.style.animationDelay = k * .08 + 's';
    el.stage.appendChild(s); setTimeout(() => s.remove(), 1100);
  }
}
async function leave(delay = 1800) {
  await wait(delay);
  el.dac.src = heroPic('dacius', 'idle');
  el.say.classList.remove('show');
  el.actor.classList.remove('named', 'full');
  el.actor.classList.add('leave');
  await wait(450);
  el.actor.classList.add('hidden');
}
function flash(i, ms = 2600) { const b = el.cells[i].box; b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), ms); }
function hideGuess() { el.guess && el.guess.classList.add('hidden'); }

async function rage() {
  if (cur.won || busy) return;
  if (cur.rage <= 0) { buyRage(() => { cur.rage = 1; save(); paint(); rage(); }); return; }
  hideGuess();
  const wrong = [];
  for (let i = 0; i < 81; i++) if (cur.board[i] && cur.board[i] !== cur.sol[i]) wrong.push(i);
  busy = true; rageWas = cur.rage;
  try {
    if (cur.rage >= RAGE_MAX && !wrong.length && !editable(sel) && fullRageUseful()) {
      // Full Rage: all three charges fill in every note
      cur.rage = 0; cur.used++;
      const center = cur.board.findIndex(v => !v);
      const r = await walkTo(center < 0 ? 40 : center, pick(SAYS.full));
      fillAllNotes();
      if (r.full) { cur.rage = 1; toast('FULL RAGE! One charge comes back.', 1800); }
      leave();
      return;
    }
    cur.rage--; cur.used++;
    if (wrong.length) {
      const i = wrong.includes(sel) ? sel : wrong[0];
      const r = await walkTo(i, pick(SAYS.wrong));
      // FULL RAGE stomps every wrong number, not just one
      const hit = r.full ? wrong : [i];
      push(hit.map(j => ({ i: j, v: cur.board[j], n: cur.notes[j] })));
      for (const j of hit) { cur.board[j] = 0; el.cells[j].box.classList.add('stomp'); setTimeout(() => el.cells[j].box.classList.remove('stomp'), 600); }
      sel = i;
      paint(); leave();
    } else if (editable(sel) && !cur.board[sel]) {
      const i = sel, two = topTwo(cur.board, cur.sol, i);
      const r = await walkTo(i, pick(SAYS.two));
      // FULL RAGE: he only shows the right one
      showGuess(i, r.full ? [cur.sol[i]] : two);
      leave(2400);
    } else {
      const e = easiestBox(cur.board, cur.sol);
      if (!e) return;
      const r = await walkTo(e.cell, pick(SAYS.easy));
      if (r.full) { cur.rage++; toast('FULL RAGE! That one was free.', 1800); }
      push([{ i: e.cell, v: 0, n: cur.notes[e.cell] }]);
      cur.notes[e.cell] = candidates(cur.board)[e.cell];
      sel = e.cell; hlDigit = 0;
      paint(); flash(e.cell);
      leave(2200);
    }
  } finally { busy = false; save(); paint(); }
}
function fullRageUseful() {
  const cand = candidates(cur.board);
  for (let i = 0; i < 81; i++) if (!cur.board[i] && cur.notes[i] !== cand[i]) return true;
  return false;
}
function fillAllNotes() {
  const cand = candidates(cur.board), ch = [];
  for (let i = 0; i < 81; i++) if (!cur.board[i] && cur.notes[i] !== cand[i]) { ch.push({ i, v: 0, n: cur.notes[i] }); cur.notes[i] = cand[i]; }
  if (ch.length) push(ch);
  paint();
}
function showGuess(i, two) {
  const p = cellCenter(i), g = el.guess;
  g.dataset.i = i;
  g.innerHTML = `<div class="crate"></div>${two.map(d => `<button data-g="${d}">${d}</button>`).join('')}`;
  g.classList.remove('hidden');
  const w = 140, x = Math.max(4, Math.min(p.sw - w - 4, p.x - w / 2)), y = Math.max(0, p.top - 70);
  g.style.left = x + 'px'; g.style.top = y + 'px';
  flash(i, 2400);
}

// ---- menus ----
function gameMenu() {
  sfx.tap();
  sheet(`<h2>Rage Doku</h2>
    <button class="big" data-m="new">New puzzle</button>
    <button class="big ghost" data-m="restart">Start this one over</button>`, sh => {
    sh.querySelector('[data-m=new]').onclick = () => { closeSheet(true); pickLevel(false); };
    sh.querySelector('[data-m=restart]').onclick = () => {
      cur.board = cur.givens.slice(); cur.notes = new Array(81).fill(0); cur.hist = []; cur.rage = RAGE_MAX; cur.earn = 0; cur.used = 0; cur.time = 0; cur.mistakes = 0;
      sel = -1; save(); closeSheet(); paint();
    };
  });
}
export function pickLevel(fromHome, container = root, home = goHome) {
  root = container; goHome = home;
  const d = today(), dailyDone = S.sudoku.daily[d];
  sheet(`<h2>New Rage Doku</h2>
    ${dailyDone ? '' : `<button class="lv daily" data-l="daily"><b>Daily puzzle</b><small>Today's puzzle. +2 bonus ducks.</small></button>`}
    ${LEVELS.map(L => `<button class="lv ${L.id}" data-l="${L.id}"><b>${L.name}</b><small>${LEVEL_LINE[L.id]}</small><em>${img(duckPic(18), 18, 18)} ${L.ducks}</em></button>`).join('')}`,
  sh => sh.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
    const l = b.dataset.l;
    closeSheet(true);
    openSudoku(root, goHome, l === 'daily' ? { daily: d } : { level: l });
  }), () => { if (!S.sudoku.cur || S.sudoku.cur.won) { if (fromHome || !root.querySelector('.board')) goHome(); } });
}

// ---- winning ----
function fmt(s) { return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; }
function win() {
  cur.won = true;
  const L = levelById(cur.level);
  let ducks = L.ducks + (cur.used ? 0 : 1);
  S.ducks += ducks;
  const st = S.sudoku.stats[L.id] || (S.sudoku.stats[L.id] = { done: 0, best: 0 });
  st.done++; const best = !st.best || cur.time < st.best; if (best) st.best = cur.time;
  if (cur.daily) S.sudoku.daily[cur.daily] = true;
  const dr = won('sudoku', { beans: cur.mistakes ? 2 : 3, rage: !!cur.used, daily: cur.daily, ducks, card: false });
  if (dr) ducks += dr.ducks;
  const nd = cur.daily && nextDaily('sudoku'), wasDaily = !!cur.daily;
  const h = wasDaily ? S.sudoku.held : null; delete S.sudoku.held;
  sel = -1; save(); paint();
  if (h) { S.sudoku.cur = h; save(); } // her own puzzle comes back after a daily
  sfx.win(); buzz([40, 60, 40]);
  const ov = document.createElement('div');
  ov.className = 'win';
  ov.innerHTML = `<div class="card">
      <i class="rays"></i>
      <img class="dance" src="${heroPic('dacius', 'happy')}" width="96" height="126" alt="">
      <h2>Solved!</h2>
      <p>${cur.daily ? 'Daily puzzle' : L.name} in ${fmt(cur.time)}${best ? ' · new best' : ''}</p>
      ${dr ? `<p class="dline">${dr.all ? 'Every daily done today!' : dailyLine(dr)}</p>` : ''}
      <p class="gain">${img(duckPic(30), 30, 30)} +${ducks}${cur.used ? '' : ' <small>no Rage bonus</small>'}</p>
      <button class="big" data-w="next">${nd ? 'Next daily' : h ? 'Back to my puzzle' : 'Next puzzle'}</button>
      <button class="big ghost" data-w="home">Home</button>
    </div>`;
  root.querySelector('.scr').appendChild(ov); confetti(root.querySelector('.scr'));
  let f = 0; const dance = setInterval(() => { const im = ov.querySelector('.dance'); if (!im) return clearInterval(dance); im.src = heroPic('dacius', f++ % 2 ? 'happy' : 'rage'); }, 420);
  ov.querySelector('[data-w=next]').onclick = () => {
    clearInterval(dance);
    if (nd && HOOK.open) return HOOK.open(nd, { daily: true });
    if (h) return openSudoku(root, goHome);
    openSudoku(root, goHome, { level: cur.daily ? 'warm' : cur.level });
  };
  ov.querySelector('[data-w=home]').onclick = () => { clearInterval(dance); closeSudoku(); goHome(); };
}

// A small picture of a board for the Continue card.
export function miniBoard(c = S.sudoku.cur, size = 84) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2;
  const g = cv.getContext('2d'), k = size * 2 / 9;
  g.fillStyle = '#fff8ec'; g.fillRect(0, 0, size * 2, size * 2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${k * .7}px system-ui, sans-serif`;
  for (let i = 0; i < 81; i++) {
    const v = c ? c.board[i] : 0; if (!v) continue;
    g.fillStyle = c.givens[i] ? '#20140c' : '#2a5ab0';
    g.fillText(v, (COL(i) + .5) * k, (ROW(i) + .55) * k);
  }
  g.strokeStyle = '#20140c';
  for (let t = 0; t <= 9; t++) { g.lineWidth = t % 3 ? 1 : 3; g.beginPath(); g.moveTo(t * k, 0); g.lineTo(t * k, size * 2); g.moveTo(0, t * k); g.lineTo(size * 2, t * k); g.stroke(); }
  return cv.toDataURL();
}
export { digits };

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
// Rage Doku makes its own daily; its Continue card shows the board itself.
export default {
  open: (app, home, opts = {}) => opts.daily ? openSudoku(app, home, { daily: today() }) : hasGame() ? openSudoku(app, home) : pickLevel(true, app, home),
  has: hasGame,
  info: () => { const c = S.sudoku.cur; return `${c.daily ? 'Daily' : levelById(c.level).name} · ${progress(c)}% done`; },
  cont: () => ({ pic: miniBoard(S.sudoku.cur), w: 84 }),
  idle: refillQueue,
};
