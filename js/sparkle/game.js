// Picture Rage Sparkle: gem-by-number pictures. Pick a gem colour from the tray, then tap or
// drag over the squares with its number. Squares are built once; play only changes classes.
import { S, save } from '../save.js';
import { makeLevel, cfg, leftOf, rageColour } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast, fit as fitLabel } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, levelHead, levelMenu, pick, wait, admire, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'The squares you need glow, and a hint of colour', drip: 'The squares you need glow', double: 'Numbers only, few slips for the bonus bean', rage: 'Numbers only, no slips for the bonus bean' };
const WINS = ['Dazzling!', 'Sparkle rage!', 'Shiny and done!', 'Bedazzled!'];
const SAYS = ["A little colour, a little patience. Let's do this part.", "Sparkle time! I love how the picture is coming together.", "There. One colour shines a little brighter."];

let root = null, goHome = null, el = {}, cur = null, L = null, C = null, busy = false, shown = [], drag = false;
const G = () => store('sparkle');

export function hasSparkle() { const c = S.sparkle && S.sparkle.cur; return !!(c && !c.won); }
export function sparkleInfo() { const c = S.sparkle.cur, l = makeLevel(c.d, c.lv), n = c.placed.filter(Boolean).length; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${l.name} · ${Math.round(n * 100 / l.cells.length)}%`; }

export function openSparkle(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasSparkle()) show();
  else pickSparkle();
}
function pickSparkle() { diffSheet('Picture Rage Sparkle', 'sparkle', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const l = makeLevel(d, lv);
  G().cur = { d, lv, placed: new Array(l.cells.length).fill(false), sel: 0, slips: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'sparkle'; save(); L = makeLevel(cur.d, cur.lv); C = cfg(cur.d, cur.lv); busy = false; shown = []; build(); fit(); paint(); }

function build() {
  root.innerHTML = `
  <div class="scr sparkle${C.tint ? ' tint' : ''}">
    ${levelHead('Picture Rage Sparkle', cur.d, cur.lv)}
    <div class="goal"><span><small>Picture</small>${fitLabel(L.name)}</span><em><b class="sl">0</b><small>gems left</small></em></div>
    <div class="pstage gstage"><div class="sgrid" style="--w:${L.W}"></div>${actorHtml}</div>
    <div class="tray">${L.pal.map((p, k) => `<button class="gem" data-k="${k}" style="--c:${p.color}"><i></i><b>${k + 1}</b><small>0</small></button>`).join('')}</div>
    <p class="tip">Pick a gem, then tap or drag over its number.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.gstage'), grid: q('.sgrid'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.sl'), tip: q('.tip'), gems: [...root.querySelectorAll('.gem')] };
  const frag = document.createDocumentFragment();
  el.cells = L.cells.map((k, i) => {
    const c = document.createElement('div');
    c.className = 'sc'; c.dataset.i = i; c.style.setProperty('--c', L.pal[k].color);
    c.textContent = k + 1;
    frag.appendChild(c); return c;
  });
  el.grid.appendChild(frag);
  el.gems.forEach(g => { g.querySelector('small').textContent = leftOf(L, cur.placed, +g.dataset.k); });
  const cellAt = e => {
    const r = el.grid.getBoundingClientRect();
    if (!r.width) { const t = e.target.closest && e.target.closest('.sc'); return t ? +t.dataset.i : -1; }
    const x = Math.floor((e.clientX - r.left) / (r.width / L.W)), y = Math.floor((e.clientY - r.top) / (r.height / L.H));
    return x < 0 || y < 0 || x >= L.W || y >= L.H ? -1 : y * L.W + x;
  };
  el.grid.addEventListener('pointerdown', e => { const i = cellAt(e); if (i < 0) return; drag = true; try { el.grid.setPointerCapture(e.pointerId); } catch { /* old browsers */ } tapCell(i, false); });
  el.grid.addEventListener('pointermove', e => { if (!drag) return; const i = cellAt(e); if (i >= 0) tapCell(i, true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.grid.addEventListener(ev, () => { if (drag) { drag = false; save(); } });
  q('.scr').addEventListener('click', e => {
    const g = e.target.closest('.gem');
    if (g) { pickGem(+g.dataset.k); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Picture Rage Sparkle', pickSparkle, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
// Size the squares so the picture fills the width but leaves room for the tray.
function fit() {
  const vw = Math.min(window.innerWidth || 400, 520) - 20, vh = (window.innerHeight || 800) - 330;
  const cs = Math.max(18, Math.min(40, Math.floor(Math.min(vw / L.W, vh / L.H))));
  el.grid.style.setProperty('--cs', cs + 'px');
}
window.addEventListener('resize', () => { if (el.grid && el.grid.isConnected) fit(); });

function paint() {
  for (let i = 0; i < L.cells.length; i++) {
    const cls = 'sc' + (cur.placed[i] ? ' on' : C.glow && L.cells[i] === cur.sel ? ' hl' : '');
    if (shown[i] !== cls) { el.cells[i].className = cls; shown[i] = cls; }
  }
  el.gems.forEach((g, k) => {
    const n = leftOf(L, cur.placed, k), s = g.querySelector('small');
    if (s.textContent !== String(n)) s.textContent = n;
    g.classList.toggle('sel', k === cur.sel);
    g.classList.toggle('done', !n);
  });
  el.left.textContent = cur.placed.filter(p => !p).length;
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// Pick gem colour k. Exported for the tests.
export function pickGem(k) {
  if (busy || cur.won || !L.pal[k]) return;
  cur.sel = k; sfx.tap(); save(); paint();
}
// Put the picked gem on square i. A wrong tap is a slip; dragging over wrong squares is not.
export function tapCell(i, dragging = false) {
  if (busy || cur.won || cur.placed[i] || i < 0 || i >= L.cells.length) return false;
  if (L.cells[i] !== cur.sel) {
    if (!dragging) {
      cur.slips++; sfx.wrong(); buzz(25);
      const c = el.cells[i]; c.classList.remove('nope'); c.offsetWidth; c.classList.add('nope'); shown[i] = null;
      if (cur.slips === C.slips + 1 && C.slips) toast('That is more slips than the bonus bean allows.', 1800);
    }
    return false;
  }
  el.tip.classList.add('gone');
  cur.placed[i] = true; sfx.note();
  if (!leftOf(L, cur.placed, cur.sel)) {
    sfx.good();
    const next = L.pal.findIndex((_, k) => leftOf(L, cur.placed, k) > 0);
    if (next >= 0) { toast(`Number ${cur.sel + 1} done! On to number ${next + 1}.`, 1200); cur.sel = next; }
  }
  if (!dragging) save();
  paint(); check();
  return true;
}
function check() { if (cur.placed.every(Boolean)) win(); }
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius places every gem of the colour with the most squares left.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const k = rageColour(L, cur.placed);
    L.cells.forEach((c, i) => { if (c === k) cur.placed[i] = true; });
    if (full) { const k2 = rageColour(L, cur.placed); if (k2 !== undefined && k2 !== null && k2 !== k) L.cells.forEach((c, i) => { if (c === k2) cur.placed[i] = true; }); } // FULL RAGE: two gems
    sfx.stomp();
    const next = L.pal.findIndex((_, j) => leftOf(L, cur.placed, j) > 0);
    if (next >= 0) cur.sel = next;
    stormOut(el, 800);
  } finally { busy = false; save(); paint(); check(); }
}
async function win() {
  cur.won = true;
  const beans = 1 + (cur.slips <= C.slips ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, slips } = cur;
  const ducks = finishLevel('sparkle', d, lv, beans);
  el.grid.classList.add('shine'); sfx.win();
  await wait(300);
  await admire(root.querySelector('.scr'));
  if (!el.grid.isConnected) return;
  winCard(root, { title: pick(WINS), line: slips ? `${slips} slip${slips === 1 ? '' : 's'}` : 'Not a single slip', beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openSparkle, has: hasSparkle, info: sparkleInfo };
