// Macaron Mayhem: a tray of macarons. Tap two or more touching macarons of one colour to pop
// them. Pop five for a Steam Rocket, seven for a Grump Bomb. Sugar crates break when a pop
// lands next to them. Fill the order before the moves run out.
// Rage: the helper stomps the tray and a quake clears a whole row and column (FULL RAGE: three
// of each). Out of moves, Rage also adds 5 moves.
import { S, save } from '../save.js';
import { W, H, COLORS, NAMES, ROCKH, ROCKV, BOMB, CRATE, CRATE2, isMac, isCrate, isSpecial, makeLevel, tap, quake, bestQuake, take, goalsDone, canTap } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'Four flavours, a short order', drip: 'Five flavours and sugar crates', double: 'Three things to collect', rage: 'Six flavours, tough crates' };
const WINS = ['Order up!', 'Macaron mayhem!', 'Sweet as!', 'Tray-mendous!'];
const SAYS = ["Macarons everywhere. A perfectly reasonable reason to stomp!", "Stand back. I'm clearing the tray!", "Who made this many macarons? Good. We can eat the extras."];
const BIG = ['Steam Rocket!', 'Grump Bomb!'];
// The tray and macaron colours, checked by test/contrast.mjs.
export const PAL = { tray: '#3a2618', ink: '#20140c', macs: COLORS, crate: '#fff1d6', bomb: '#2a1a0e', bombRing: '#ff5a4a' };

let root = null, goHome = null, el = {}, cur = null, busy = false, els = [];
const G = () => store('blast');
const leftOf = c => c.goals.reduce((a, q) => a + q.n, 0);

export function hasBlast() { const c = S.blast && S.blast.cur; return !!(c && !c.won && !c.over); }
export function blastInfo() { const c = S.blast.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.moves} moves left`; }

export function openBlast(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasBlast()) show();
  else pickBlast();
}
function pickBlast() { diffSheet('Macaron Mayhem', 'blast', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, seed: L.seed, k: L.k, n: L.n0, g: L.grid.slice(), goals: L.goals.map(q => ({ ...q })), moves: L.moves, total: L.moves, par: L.par, used: false, stuck: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'blast'; save(); busy = false; build(); render(); paint(); }

const goalPic = k => k === 'crate' ? '<i class="mbchip mbcrate"></i>' : `<i class="mbchip" style="--c:${COLORS[k]}"></i>`;
function build() {
  root.innerHTML = `
  <div class="scr blast">
    ${levelHead('Macaron Mayhem', cur.d, cur.lv)}
    <div class="goal"><span><small>Order</small><b class="mbgoals">${cur.goals.map((q, i) => `<i class="mbg" data-g="${i}">${goalPic(q.k)}<u>${q.n}</u></i>`).join('')}</b></span><em><b class="mbmoves">0</b><small>moves</small></em></div>
    <div class="pstage mbstage"><div class="mbboard" style="--w:${W};--h:${H}"></div>${actorHtml}</div>
    <p class="tip">Tap two or more of a flavour. Pop five for a rocket.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.mbstage'), board: q('.mbboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), moves: q('.mbmoves'), tip: q('.tip'), goals: [...root.querySelectorAll('.mbg')] };
  el.board.addEventListener('click', e => { const b = e.target.closest('.mbm'); if (b && b.parentNode === el.board) blastTap(+b.dataset.i); });
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Macaron Mayhem', pickBlast, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
// ---- the macarons: one element each, moved in place (never rebuilt on a timer) ----
const cls = v => v === ROCKH ? 'mbm mbrock mbh' : v === ROCKV ? 'mbm mbrock mbv' : v === BOMB ? 'mbm mbbomb' : v === CRATE ? 'mbm mbbox' : v === CRATE2 ? 'mbm mbbox mbtwo' : 'mbm';
function look(b, v) { b.className = cls(v); b.dataset.v = v; b.style.setProperty('--c', isMac(v) ? COLORS[v] : '#fff1d6'); b.setAttribute('aria-label', isMac(v) ? NAMES[v] : isCrate(v) ? 'Sugar crate' : v === BOMB ? 'Grump Bomb' : 'Steam Rocket'); }
function place(b, i) { b.dataset.i = i; b.style.setProperty('--x', i % W); b.style.setProperty('--y', (i / W) | 0); }
function make(v, i, fromY) {
  const b = document.createElement('button'); b.innerHTML = '<i></i>'; look(b, v);
  if (fromY !== undefined) { b.style.setProperty('--x', i % W); b.style.setProperty('--y', fromY); b.dataset.i = i; el.board.appendChild(b); b.offsetWidth; place(b, i); }
  else { place(b, i); el.board.appendChild(b); }
  return b;
}
function render() {
  el.board.textContent = ''; els = [];
  cur.g.forEach((v, i) => { els[i] = v === -1 ? null : make(v, i); });
}
function popEl(b, burst) {
  if (!b) return;
  b.classList.add(burst ? 'mbboom' : 'mbpop'); b.dataset.i = -1;
  setTimeout(() => b.remove(), 320);
}
// Bring the elements up to date after a move: pop what's gone, morph what changed, drop the rest.
function animate(prev, res) {
  const { mid, falls } = res;
  for (let i = 0; i < W * H; i++) {
    if (prev[i] !== -1 && mid[i] === -1) { popEl(els[i], isSpecial(prev[i])); els[i] = null; }
    else if (mid[i] !== -1 && mid[i] !== prev[i]) { if (els[i]) { look(els[i], mid[i]); els[i].classList.add('mbnew'); } else els[i] = make(mid[i], i); }
  }
  for (const m of falls.moves) { const b = els[m.from]; els[m.from] = null; els[m.to] = b; if (b) place(b, m.to); }
  for (const f of falls.fresh) els[f.i] = make(cur.g[f.i], f.i, ((f.i / W) | 0) - f.dy);
  // the tray may have been stirred: catch up any look that differs
  cur.g.forEach((v, i) => { const b = els[i]; if (v === -1) { if (b) { b.remove(); els[i] = null; } } else if (!b) els[i] = make(v, i); else if (+b.dataset.v !== v) look(b, v); });
}
function paint() {
  el.moves.textContent = cur.moves;
  cur.goals.forEach((q, i) => { const g = el.goals[i]; if (!g) return; const u = g.querySelector('u'); if (u.textContent !== String(q.n)) { u.textContent = q.n; g.classList.remove('mbbump'); g.offsetWidth; g.classList.add('mbbump'); } g.classList.toggle('done', q.n <= 0); });
  el.moves.parentNode.classList.toggle('low', cur.moves <= 3);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
// Tap the macaron in cell i. Exported for the tests.
export function blastTap(i) {
  if (busy || cur.won || cur.over) return false;
  if (cur.stuck || cur.moves <= 0) { outToast(); return false; }
  if (!canTap(cur.g, i)) { const b = els[i]; if (b) { b.classList.remove('mbno'); b.offsetWidth; b.classList.add('mbno'); } sfx.tap(); return false; }
  snapUndo(cur, ['g', 'n', 'goals', 'moves']);
  const prev = cur.g.slice();
  const st = { seed: cur.seed, k: cur.k, n: cur.n };
  const res = tap(cur.g, st, i);
  cur.n = st.n; cur.moves--;
  take(cur.goals, res.got);
  el.tip.classList.add('gone');
  const n = res.popped.length, at = fx.popAt(res.popped.map(k => els[k]), null, { size: n > 6 ? 1.3 : 1 });
  if (at && n >= 5) fx.word(at[0], at[1], n >= 12 ? 'MAYHEM!' : n >= 8 ? 'Delicious!' : 'Sweet!', '#ff6a9a', n >= 8 ? 38 : 30);
  animate(prev, res);
  if (isSpecial(prev[i])) { sfx.stomp(); buzz([16, 30, 20]); el.stage.classList.remove('shake'); el.stage.offsetWidth; el.stage.classList.add('shake'); setTimeout(() => el.stage.classList.remove('shake'), 380); }
  else { sfx.good(); buzz(n >= 5 ? [10, 24, 14] : 8); tone(520 + Math.min(12, n) * 45, .08, 'triangle', .06); }
  if (res.made === BOMB) toast(BIG[1], 900); else if (res.made === ROCKH || res.made === ROCKV) toast(BIG[0], 900);
  save(); paint(); after();
  return true;
}
function after() {
  if (goalsDone(cur.goals)) { win(); return; }
  if (cur.moves <= 0) {
    if (!cur.used) { cur.stuck = true; save(); outToast(); return; }
    cur.over = true; save();
    setTimeout(() => el.board.isConnected && loseCard(root, 'Out of moves!', `${leftOf(cur)} macarons were left on the order.`, () => start(cur.d, cur.lv), () => goHome()), 500);
  }
}
const outToast = () => toast(`Out of moves! Tap Rage and ${helperName('blast')} quakes the tray, plus 5 more moves.`, 3000);
export function undo() {
  if (busy || cur.won || cur.over) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  cur.stuck = false; sfx.tap(); render(); save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
async function rage() {
  if (busy || cur.won || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const i = bestQuake(cur.g, cur.goals, full), prev = cur.g.slice(), st = { seed: cur.seed, k: cur.k, n: cur.n };
    const res = quake(cur.g, st, i, full);
    cur.n = st.n; take(cur.goals, res.got);
    if (cur.stuck || cur.moves <= 0) { cur.moves += 5; cur.stuck = false; }
    fx.popAt(res.popped.map(k => els[k]));
    animate(prev, res);
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); after(); }
}
function win() {
  if (cur.won) return;
  cur.won = true;
  const beans = 1 + (cur.moves >= Math.ceil(cur.total * 0.25) ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, moves } = cur;
  el.board.classList.add('mbwin');
  const ducks = finishLevel('blast', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${moves} move${moves === 1 ? '' : 's'} to spare`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 650);
}
export default { open: openBlast, has: hasBlast, info: blastInfo };
