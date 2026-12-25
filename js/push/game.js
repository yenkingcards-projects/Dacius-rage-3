// Pastry Push: pastry boxes on a counter with coloured doors in its edge. Drag a box and it
// slides square by square after your finger. When it reaches a door of its own colour that it
// fits through, it zooms out. Taped boxes wait until enough others have gone. Clear the counter.
// Rage: the helper picks up the box most in the way and carries it out, tape and all
// (FULL RAGE: two boxes).
import { S, save } from '../save.js';
import { COLORS, makeLevel, free, exitAt, taped, way } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import * as fx from '../fx.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'A small counter, three colours', drip: 'More boxes and a pillar', double: 'Taped boxes wait their turn', rage: 'A packed counter' };
const WINS = ['Counter cleared!', 'Boxed and gone!', 'Push perfect!', 'Delivered!'];
const SAYS = ["Punctuation, people: a space between every box!", "Plot twist! These pastries are going out the door.", "An excellent exit. Very tidy paragraph."];
const NAMES = ['Strawberry', 'Lemon', 'Pistachio', 'Blueberry', 'Raspberry', 'Grape'];
// Counter and box colours, checked by test/contrast.mjs.
export const PAL = { counter: '#3a2618', tile: '#4a3020', ink: '#20140c', boxes: COLORS, tape: '#fff1d6', post: '#1a0e06' };

let root = null, goHome = null, el = {}, cur = null, L = null, busy = false, els = [], drag = null;
const G = () => store('push');
const leftOf = c => c.gone.filter(x => !x).length;

export function hasPush() { const c = S.push && S.push.cur; return !!(c && !c.won); }
export function pushInfo() { const c = S.push.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${leftOf(c)} boxes left`; }

export function openPush(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasPush()) show();
  else pickPush();
}
function pickPush() { diffSheet('Pastry Push', 'push', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  G().cur = { d, lv, boxes: L.boxes.map(b => ({ x: b.x, y: b.y })), gone: L.boxes.map(() => false), out: 0, moves: 0, used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'push'; save();
  L = makeLevel(cur.d, cur.lv);
  busy = false; drag = null;
  build(); render(); paint();
}
// The full box (size, colour, tape) at its current spot.
const box = i => ({ ...L.boxes[i], x: cur.boxes[i].x, y: cur.boxes[i].y });
const all = () => L.boxes.map((_, i) => box(i));

function build() {
  root.innerHTML = `
  <div class="scr push">
    ${levelHead('Pastry Push', cur.d, cur.lv)}
    <div class="goal"><span><small>Boxes on the counter</small><b class="ppleft">0</b></span><em><b class="ppmoves">0</b><small>moves</small></em></div>
    <div class="pstage ppstage"><div class="ppboard" style="--w:${L.w};--h:${L.h}">
      ${L.posts.map(p => `<i class="pppost" style="--x:${p % L.w};--y:${(p / L.w) | 0}"></i>`).join('')}
      ${L.doors.map(d => `<i class="ppdoor pp${d.side}" style="--at:${d.at};--len:${d.len};--c:${COLORS[d.c]}"></i>`).join('')}
    </div>${actorHtml}</div>
    <p class="tip">Drag a box to the door of its colour.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.ppstage'), board: q('.ppboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.ppleft'), moves: q('.ppmoves'), tip: q('.tip') };
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Pastry Push', pickPush, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  const cell = e => { const r = el.board.getBoundingClientRect(); if (!r.width) return null; return [Math.floor((e.clientX - r.left) * L.w / r.width), Math.floor((e.clientY - r.top) * L.h / r.height)]; };
  el.board.addEventListener('pointerdown', e => {
    const b = e.target.closest('.ppbox'); if (!b || busy || cur.won) return;
    const i = +b.dataset.i, c = cell(e); if (!c || cur.gone[i]) return;
    if (taped(L.boxes[i], cur.out)) { b.classList.remove('ppno'); b.offsetWidth; b.classList.add('ppno'); sfx.tap(); toast(`Taped! ${L.boxes[i].tape - cur.out} more box${L.boxes[i].tape - cur.out === 1 ? '' : 'es'} out first.`, 1400); return; }
    snapUndo(cur, ['boxes', 'gone', 'out', 'moves']);
    drag = { i, gx: c[0] - cur.boxes[i].x, gy: c[1] - cur.boxes[i].y, moved: false };
    b.classList.add('ppheld'); buzz(5);
    try { el.board.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
  });
  el.board.addEventListener('pointermove', e => { if (!drag) return; const c = cell(e); if (c) follow(drag.i, c[0] - drag.gx, c[1] - drag.gy); });
  const end = () => {
    if (!drag) return;
    const { i, moved } = drag; drag = null;
    if (els[i]) els[i].classList.remove('ppheld');
    if (moved) { cur.moves++; el.tip.classList.add('gone'); } else popUndo(cur);
    save(); paint(); after();
  };
  el.board.addEventListener('pointerup', end);
  el.board.addEventListener('pointercancel', end);
}
// ---- boxes: one element each, moved in place ----
function place(b, i) { b.style.setProperty('--x', cur.boxes[i].x); b.style.setProperty('--y', cur.boxes[i].y); }
function render() {
  el.board.querySelectorAll('.ppbox').forEach(b => b.remove()); els = [];
  L.boxes.forEach((B, i) => {
    if (cur.gone[i]) { els[i] = null; return; }
    const b = document.createElement('button');
    b.className = 'ppbox'; b.dataset.i = i;
    b.style.cssText = `--w:${B.w};--h:${B.h};--c:${COLORS[B.c]}`;
    b.setAttribute('aria-label', `${NAMES[B.c]} box`);
    b.innerHTML = '<i class="ppribbon"></i>' + (B.tape ? '<i class="pptape"><u></u></i>' : '');
    place(b, i); el.board.appendChild(b); els[i] = b;
  });
}
function paint() {
  el.left.textContent = leftOf(cur);
  el.moves.textContent = cur.moves;
  L.boxes.forEach((B, i) => {
    const b = els[i]; if (!b || !B.tape) return;
    const n = Math.max(0, B.tape - cur.out), t = b.querySelector('.pptape');
    if (t) { t.classList.toggle('off', n <= 0); t.querySelector('u').textContent = n || ''; }
  });
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
// Slide box i one square at a time toward (tx, ty), going round nothing (it just stops where
// it's blocked). If it lands in a doorway of its colour, it leaves.
function follow(i, tx, ty) {
  let guard = 20;
  while (guard-- > 0 && !cur.gone[i]) {
    const p = cur.boxes[i], dx = Math.sign(tx - p.x), dy = Math.sign(ty - p.y);
    if (!dx && !dy) break;
    const tryStep = (sx, sy) => {
      if (!sx && !sy) return false;
      const b = box(i);
      if (!free(L, all(), cur.gone, i, p.x + sx, p.y + sy, b.w, b.h)) return false;
      p.x += sx; p.y += sy; return true;
    };
    // go the longer way first, then the other
    const far = Math.abs(tx - p.x) >= Math.abs(ty - p.y);
    if (!(far ? tryStep(dx, 0) || tryStep(0, dy) : tryStep(0, dy) || tryStep(dx, 0))) break;
    if (drag) drag.moved = true;
    place(els[i], i); tone(420 + ((p.x + p.y) % 6) * 30, .03, 'triangle', .03);
    if (exitAt(L, box(i), p.x, p.y) >= 0) { leave(i); break; }
  }
}
// Box i goes out through its door.
function leave(i, carried = false) {
  const b = els[i], B = box(i), k = carried ? -1 : exitAt(L, B, B.x, B.y);
  cur.gone[i] = true; cur.out++; els[i] = null;
  if (drag && drag.i === i) { drag.moved = true; }
  if (b) {
    const side = k >= 0 ? L.doors[k].side : 'top';
    b.classList.remove('ppheld'); b.classList.add(carried ? 'ppcarry' : 'ppgo', 'pp' + side + 'go');
    setTimeout(() => b.remove(), 420);
  }
  if (b) fx.popAt([b], null, { n: 20 });
  sfx.good(); buzz([8, 20, 10]);
  save(); paint();
}
function after() {
  if (!leftOf(cur)) { win(); return; }
  // nothing can get out from here: say so (undo or Rage fixes it)
  const bs = all();
  if (!L.boxes.some((_, i) => !cur.gone[i] && way(L, bs, cur.gone, i, cur.out))) toast(`No box can reach its door. Undo, or tap Rage and ${helperName('push')} carries one out.`, 3000);
}
// Tests: slide box i to (x, y) along the shortest free path, as one move.
export function pushTo(i, x, y) {
  if (busy || cur.won || cur.gone[i] || taped(L.boxes[i], cur.out)) return false;
  const B = box(i), key = (a, b) => b * 64 + a, prev = new Map([[key(B.x, B.y), null]]), q = [[B.x, B.y]];
  while (q.length) {
    const [a, b] = q.shift(); if (a === x && b === y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const na = a + dx, nb = b + dy;
      if (prev.has(key(na, nb)) || !free(L, all(), cur.gone, i, na, nb, B.w, B.h)) continue;
      prev.set(key(na, nb), [a, b]); q.push([na, nb]);
    }
  }
  if (!prev.has(key(x, y))) return false;
  const path = []; for (let p = [x, y]; p; p = prev.get(key(p[0], p[1]))) path.unshift(p);
  snapUndo(cur, ['boxes', 'gone', 'out', 'moves']);
  for (const [a, b] of path.slice(1)) { cur.boxes[i].x = a; cur.boxes[i].y = b; if (els[i]) place(els[i], i); if (exitAt(L, box(i), a, b) >= 0) { leave(i); break; } }
  cur.moves++; save(); paint(); after();
  return true;
}
export function undo() {
  if (busy || cur.won || drag) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sfx.tap(); render(); save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// The box most in the way: the first one still on the counter in the answer's order.
const inWay = () => L.order.find(i => !cur.gone[i]);
export async function rage() {
  if (busy || cur.won || drag) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const i0 = inWay(), b0 = els[i0], sr = el.stage.getBoundingClientRect(), br = b0 ? b0.getBoundingClientRect() : null;
    const { full } = await stormIn(el, br && sr.width ? Math.max(0, br.left - sr.left) : 0, br && sr.height ? Math.max(0, br.top - sr.top - 40) : 0, pick(SAYS));
    for (let k = 0; k < (full ? 2 : 1); k++) { const i = inWay(); if (i === undefined) break; leave(i, true); }
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); after(); }
}
function win() {
  if (cur.won) return;
  cur.won = true;
  const beans = 1 + (cur.moves <= L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, moves } = cur;
  const ducks = finishLevel('push', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, { title: pick(WINS), line: `Cleared in ${moves} move${moves === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 650);
}
// Tests: the counter as it stands.
export const pushGame = () => ({ L, cur });
export default { open: openPush, has: hasPush, info: pushInfo };
