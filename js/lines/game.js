// Latte Lines: pairs of matching syrup cups sit on the café tray. Drag from a cup to draw a ribbon
// of syrup to its twin. Ribbons can't cross: drawing over one cuts it. Join every pair AND fill
// every square to win, so the ribbons have to wind round each other.
import { S, save } from '../save.js';
import { COLORS, makeLevel, dotAt, joined, allJoined, filled, adj } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: 'Starts 5 by 5, grows to 7', drip: 'Starts 6 by 6, grows to 8', double: 'Starts 7 by 7, grows to 9', rage: 'Up to 10 by 10, long winding ribbons' };
const WINS = ['Every syrup joined!', 'Smooth pour!', 'Latte art master!', 'Ribbons of rage!'];
const SAYS = ["I'll draw one route. No crossing the streams.", "There. A straight shot between the right cups.", "Follow that path. Don't make it harder than it is."];
// The tray and the syrup colours, checked by test/contrast.mjs: every syrup stands out on the tray.
export const PAL = { tray: '#3a2618', cell: '#4a3020', grid: '#2a1a0e', ink: '#20140c', syrups: COLORS };

let root = null, goHome = null, el = {}, cur = null, busy = false, lines = [], tints = [], drag = null;
const G = () => store('lines');
const doneN = c => c.L.dots.filter(d => joined(c.L, d.c, c.paths[d.c])).length;
const NS = 'http://www.w3.org/2000/svg';

export function hasLines() { const c = S.lines && S.lines.cur; return !!(c && !c.won); }
export function linesInfo() { const c = S.lines.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${doneN(c)} of ${c.L.dots.length} joined`; }

export function openLines(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasLines()) show();
  else pickLines();
}
function pickLines() { diffSheet('Latte Lines', 'lines', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, paths: L.dots.map(() => []), used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'lines'; save(); busy = false; drag = null; build(); paint(); }

function build() {
  const { n, dots } = cur.L;
  root.innerHTML = `
  <div class="scr lines">
    ${levelHead('Latte Lines', cur.d, cur.lv)}
    <div class="goal"><span><small>Syrups joined</small><b class="lljoin">0</b></span><em><b class="llfill">0%</b><small>tray filled</small></em></div>
    <div class="pstage llstage">
      <div class="llboard" style="--n:${n}">
        <svg class="llsvg" viewBox="0 0 ${n} ${n}" aria-hidden="true"><defs><radialGradient id="llball" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".84" stop-color="#1a0608" stop-opacity=".42"/><stop offset="1" stop-color="#ffd9b0" stop-opacity=".3"/></radialGradient></defs><g class="llgrid"></g><g class="lltints"></g><g class="llribs"></g><g class="lldots"></g></svg>
      </div>
      ${actorHtml}
    </div>
    <p class="tip">Join each cup to its twin and fill every square. Ribbons can't cross.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.llstage'), board: q('.llboard'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), join: q('.lljoin'), fill: q('.llfill'), tip: q('.tip') };
  const gridG = q('.llgrid'), tintG = q('.lltints'), ribG = q('.llribs'), dotG = q('.lldots');
  let gp = '';
  for (let k = 1; k < n; k++) gp += `M${k} 0V${n}M0 ${k}H${n}`;
  const g = document.createElementNS(NS, 'path'); g.setAttribute('d', gp); g.setAttribute('class', 'llgl'); gridG.appendChild(g);
  tints = dots.map(d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', COLORS[d.c]); tintG.appendChild(p); return p; });
  lines = dots.map(d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('stroke', COLORS[d.c]); p.setAttribute('class', 'llrib'); ribG.appendChild(p); return p; });
  for (const d of dots) for (const i of [d.a, d.b]) {
    const gg = document.createElementNS(NS, 'g'); gg.setAttribute('class', 'lldot'); gg.dataset.c = d.c;
    gg.style.setProperty('--ox', `${i % n + .5}px`); gg.style.setProperty('--oy', `${((i / n) | 0) + .5}px`);
    gg.innerHTML = `<circle cx="${i % n + .5}" cy="${((i / n) | 0) + .5}" r=".36" fill="${COLORS[d.c]}"/><circle cx="${i % n + .5}" cy="${((i / n) | 0) + .5}" r=".36" fill="url(#llball)"/><ellipse cx="${i % n + .4}" cy="${((i / n) | 0) + .36}" rx=".12" ry=".075" fill="#fff" opacity=".85" transform="rotate(-24 ${i % n + .4} ${((i / n) | 0) + .36})"/>`;
    dotG.appendChild(gg);
  }
  el.board.addEventListener('pointerdown', down);
  el.board.addEventListener('pointermove', move);
  el.board.addEventListener('pointerup', up);
  el.board.addEventListener('pointercancel', up);
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Latte Lines', pickLines, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
const pt = (n, i) => `${i % n + .5} ${((i / n) | 0) + .5}`;
function paint() {
  const n = cur.L.n;
  cur.L.dots.forEach(d => {
    const p = cur.paths[d.c] || [];
    lines[d.c].setAttribute('d', p.length > 1 ? 'M' + p.map(i => pt(n, i)).join('L') : '');
    tints[d.c].setAttribute('d', p.map(i => `M${i % n} ${(i / n) | 0}h1v1h-1z`).join(''));
    lines[d.c].classList.toggle('lldone', joined(cur.L, d.c, p));
  });
  const j = doneN(cur);
  el.join.textContent = `${j} of ${cur.L.dots.length}`;
  el.fill.textContent = `${Math.round(filled(cur.L, cur.paths) / (n * n) * 100)}%`;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function cellAt(e) {
  const r = el.board.getBoundingClientRect(), n = cur.L.n;
  if (!r.width) return -1;
  const c = Math.floor((e.clientX - r.left) / (r.width / n)), y = Math.floor((e.clientY - r.top) / (r.height / n));
  return c < 0 || y < 0 || c >= n || y >= n ? -1 : y * n + c;
}
const owner = i => cur.paths.findIndex(p => p && p.includes(i));
function down(e) {
  if (busy || cur.won) return;
  const i = cellAt(e); if (i < 0) return;
  const dc = dotAt(cur.L, i), oc = owner(i);
  let c;
  if (dc >= 0) c = dc; else if (oc >= 0) c = oc; else return;
  el.board.setPointerCapture && el.board.setPointerCapture(e.pointerId);
  snapUndo(cur, ['paths']);
  if (dc >= 0) cur.paths[c] = [i]; // start fresh from a cup
  else cur.paths[c] = cur.paths[c].slice(0, cur.paths[c].indexOf(i) + 1); // pick a ribbon up where she touched it
  drag = { c, changed: dc < 0 ? false : true };
  sfx.tap(); buzz(6);
  el.tip.classList.add('gone');
  paint();
}
// Step the ribbon of colour c onto square i. Exported for the tests (drawPath).
function step(c, i) {
  const p = cur.paths[c], last = p[p.length - 1], L = cur.L;
  if (i === last) return false;
  const back = p.indexOf(i);
  if (back >= 0) { cur.paths[c] = p.slice(0, back + 1); return true; } // dragging back shortens it
  if (joined(L, c, p)) return false; // already reached the twin
  if (!adj(L.n, last, i)) return false;
  const dc = dotAt(L, i);
  if (dc >= 0 && dc !== c) return false; // another syrup's cup
  const oc = owner(i);
  if (oc >= 0 && oc !== c) { const q = cur.paths[oc]; cur.paths[oc] = q.slice(0, q.indexOf(i)); sfx.place(); } // cut the other ribbon
  p.push(i);
  if (dc === c) { sfx.good(); buzz([8, 20, 8]); tone(523 + 70 * c, .09, 'triangle', .06); } else buzz(4);
  return true;
}
function move(e) {
  if (!drag) return;
  const i = cellAt(e); if (i < 0) return;
  const p = cur.paths[drag.c], last = p[p.length - 1], n = cur.L.n;
  if (i === last) return;
  // a fast finger can skip squares: walk there one square at a time along the row, then the column
  let at = last, guard = 0, moved = false;
  while (at !== i && guard++ < 2 * n) {
    const r = (at / n) | 0, c = at % n, tr = (i / n) | 0, tc = i % n;
    const nx = c !== tc ? at + Math.sign(tc - c) : at + Math.sign(tr - r) * n;
    if (!step(drag.c, nx)) break;
    moved = true; at = cur.paths[drag.c][cur.paths[drag.c].length - 1];
  }
  if (moved) { drag.changed = true; paint(); }
}
function up() {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.changed) { cur.hist && cur.hist.pop(); }
  save(); paint(); check();
}
// Draw a whole ribbon for colour c along cells (tests and Rage). Returns true if it all went down.
export function drawPath(c, cells) {
  if (busy || cur.won) return false;
  snapUndo(cur, ['paths']);
  cur.paths[c] = [cells[0]];
  let ok = true;
  for (const i of cells.slice(1)) if (!step(c, i)) { ok = false; break; }
  save(); paint(); check();
  return ok;
}
function check() {
  if (cur.won) return;
  if (!allJoined(cur.L, cur.paths)) return;
  if (filled(cur.L, cur.paths) === cur.L.n * cur.L.n) { win(); return; }
  if (!cur.nudged) { cur.nudged = true; toast('All joined! Now fill every empty square.', 1800); }
}
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  sfx.tap(); save(); paint();
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: the helper lays one ribbon the way the answer goes, clearing anything in its way.
// FULL RAGE: two ribbons.
function lay(c) {
  const s = cur.L.sol[c];
  for (let k = 0; k < cur.paths.length; k++) if (k !== c && cur.paths[k]) { const cut = cur.paths[k].findIndex(i => s.includes(i)); if (cut >= 0) cur.paths[k] = cur.paths[k].slice(0, cut); }
  cur.paths[c] = s.slice();
}
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; cur.hist = [];
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    // longest unjoined ribbons first: those are the tricky ones
    const todo = cur.L.dots.map(d => d.c).filter(c => !joined(cur.L, c, cur.paths[c])).sort((a, b) => cur.L.sol[b].length - cur.L.sol[a].length);
    for (const c of todo.slice(0, full ? 2 : 1)) lay(c);
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); check(); }
}
function win() {
  cur.won = true;
  const beans = cur.used ? 2 : 3;
  const { d, lv } = cur;
  el.board.classList.add('llwin');
  const ducks = finishLevel('lines', d, lv, beans);
  setTimeout(() => {
    if (!el.board.isConnected) return;
    winCard(root, { title: pick(WINS), line: cur.used ? 'Solve it without Rage for the third bean' : 'Every square filled', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 700);
}

export default { open: openLines, has: hasLines, info: linesInfo };
