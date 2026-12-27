// Screw Loose: tap a screw nothing is covering. It hops into the mug of its colour, or waits on
// the tray. Panels with no screws drop away. Take the whole espresso machine apart.
import { S, save } from '../save.js';
import { W, H, MUG, COLS, makeLevel, free, drop, startState, loose } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName, snapUndo, dropUndo, popUndo, undoTool, paintUndo } from '../cafe.js';

const LINES = { decaf: '3 colours, a roomy tray', drip: '4 colours', double: '5 colours, more panels', rage: '6 colours, a big pile' };
const ORDERS = ['Unscrewed!', 'Machine stripped!', 'Screw-pendous!', 'Nuts and bolts and beans!', 'Taken apart!'];
const SAYS = ["A new tray. Think of it as a margin for extra notes.", "Two more spaces! Now that's good revision.", "We need a bigger desk, class. Here you go."];
const TONES = ['#c8783a', '#e8c89a', '#8ac0a0', '#d89ab0', '#a0b4d0'];

let root = null, goHome = null, el = {}, cur = null, busy = false;
const G = () => store('screw');

export function hasScrew() { const c = S.screw && S.screw.cur; return !!(c && !c.won); }
export function screwInfo() { const c = S.screw.cur, left = c.L.screws.length - c.gone.screws.filter(Boolean).length; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${left} screws left`; }

export function openScrew(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasScrew()) show();
  else pickScrew();
}
function pickScrew() { diffSheet('Screw Loose', 'screw', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, L, gone: { screws: [], panels: [] }, st: startState(L), cap: L.tray, peak: 0, used: false, won: false };
  show();
}
function show() { cur = G().cur; S.last = 'screw'; save(); busy = false; build(); paint(); hangAll(); }

function build() {
  const { panels, screws } = cur.L;
  root.innerHTML = `
  <div class="scr screw">
    ${levelHead('Screw Loose', cur.d, cur.lv)}
    <div class="smugs"></div>
    <div class="stray"></div>
    <div class="pstage sstage"><div class="sframe" style="--w:${W};--h:${H}">${panels.map((p, k) => cur.gone.panels[k] ? '' : `<div class="pl" data-p="${k}" style="left:${p.x / W * 100}%;top:${p.y / H * 100}%;width:${p.w / W * 100}%;height:${p.h / H * 100}%;z-index:${k + 1};--t:${TONES[p.tone]}">${screws.map((s, i) => s.p !== k || cur.gone.screws[i] ? '' : `<button class="bolt" data-s="${i}" style="left:${(s.x - p.x + .5) / p.w * 100}%;top:${(s.y - p.y + .5) / p.h * 100}%;--c:${COLS[s.col].c}" aria-label="${COLS[s.col].name} screw"></button>`).join('')}</div>`).join('')}</div>${actorHtml}</div>
    <p class="tip">Tap a screw that nothing covers.</p>
    <div class="tools t3">
      ${undoTool()}
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.sstage'), frame: q('.sframe'), mugs: q('.smugs'), tray: q('.stray'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b') };
  q('.scr').addEventListener('click', e => {
    const s = e.target.closest('[data-s]');
    if (s) { tap(+s.dataset.s); return; }
    const pl = e.target.closest('.pl');
    if (pl) { stuck(pl); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') levelMenu('Screw Loose', pickScrew, restart);
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
const holes = (col, n) => `<span class="smug${col === undefined ? ' none' : ''}" style="--c:${col === undefined ? 'transparent' : COLS[col].c}">${[0, 1, 2].map(k => `<i class="${k < n ? 'in' : ''}"></i>`).join('')}</span>`;
function paint() {
  const st = cur.st;
  const mk = st.mugs.map(m => m ? `${m.col}:${m.n}` : '-').join(',') + '|' + st.queue.length;
  if (el.mugs.dataset.k !== mk) { el.mugs.dataset.k = mk; el.mugs.innerHTML = st.mugs.map(m => holes(m ? m.col : undefined, m ? m.n : 0)).join('') + `<small>${st.queue.length} more mug${st.queue.length === 1 ? '' : 's'}</small>`; }
  const tk = st.tray.join(',') + '|' + cur.cap;
  if (el.tray.dataset.k !== tk) { el.tray.dataset.k = tk; el.tray.innerHTML = Array.from({ length: cur.cap }, (_, k) => `<i${k < st.tray.length ? ` class="bolt in" style="--c:${COLS[st.tray[k]].c}"` : ''}></i>`).join(''); }
  el.frame.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('free', free(cur.L, cur.gone, +b.dataset.s)));
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
  paintUndo(root, cur);
}
function stuck(pl) { sfx.tap(); pl.classList.remove('wob'); pl.offsetWidth; pl.classList.add('wob'); }
// Tap screw s. Exported for the tests.
export function tap(s) {
  if (busy || cur.won || cur.gone.screws[s]) return;
  const b = el.frame.querySelector(`[data-s="${s}"]`);
  if (!free(cur.L, cur.gone, s)) { sfx.wrong(); if (b) stuck(b.parentNode); toast('A panel is covering that one.', 1200); return; }
  const col = cur.L.screws[s].col, st = cur.st;
  const fits = st.mugs.some(m => m && m.col === col && m.n < MUG);
  if (!fits && st.tray.length >= cur.cap) {
    sfx.wrong();
    if (!cur.used) { toast('The tray is full. Tap Rage for 2 more spots.', 2600); return; }
    cur.won = true; save();
    setTimeout(() => el.frame.isConnected && loseCard(root, 'The tray overflowed!', 'Too many screws, not enough mugs.', () => start(cur.d, cur.lv), () => goHome()), 400);
    return;
  }
  snapUndo(cur, ['gone', 'st']);
  const r = drop(st, col);
  cur.gone.screws[s] = true; cur.peak = Math.max(cur.peak, st.tray.length);
  if (b) { fly(b, col, r.to); b.classList.add('out'); setTimeout(() => b.remove(), 260); }
  const p = cur.L.screws[s].p;
  if (cur.L.screws.every((t, i) => t.p !== p || cur.gone.screws[i])) {
    cur.gone.panels[p] = true;
    const pl = el.frame.querySelector(`[data-p="${p}"]`);
    if (pl) drop2(pl, p);
  }
  hangAll();
  if (r.done.length) sfx.good(); else sfx.place();
  save(); paint();
  if (cur.gone.screws.filter(Boolean).length === cur.L.screws.length) win();
}
// Undo the last screw: it goes back in, and its panel comes back if it fell.
export function undo() {
  if (busy || cur.won) return;
  if (!popUndo(cur)) { sfx.tap(); toast('Nothing to undo yet.', 1400); return; }
  swing.clear(); sfx.tap(); save(); build(); paint(); hangAll();
}
function restart() {
  if (busy) return;
  Object.assign(cur, { gone: { screws: [], panels: [] }, st: startState(cur.L), peak: 0, won: false, hist: [] });
  cur.cap = cur.L.tray + (cur.used ? 2 : 0);
  sfx.tap(); save(); build(); paint(); hangAll();
}
// Rage: Dacius bolts two more spots onto the tray.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    cur.cap += full ? 3 : 2; // FULL RAGE bolts on a third spot
    paint(); el.tray.classList.add('grow');
    stormOut(el);
  } finally { busy = false; save(); paint(); }
}
// ---- gravity ----
// A panel held by one screw swings on it like a pendulum and settles hanging down.
// A panel with no screws falls off the machine, spinning. One loop runs while anything moves.
const swing = new Map();
let phys = 0, tPrev = 0;
function hangAll() {
  if (!el.frame) return;
  el.frame.querySelectorAll('.pl').forEach(pl => {
    const p = +pl.dataset.p;
    if (cur.gone.panels[p] || !loose(cur.L, cur.gone, p) || swing.has(pl)) return;
    const i = cur.L.screws.findIndex((t, j) => t.p === p && !cur.gone.screws[j]); if (i < 0) return;
    const P = cur.L.panels[p], sc = cur.L.screws[i];
    // pivot (the screw) and centre of the panel, in grid cells
    const px = sc.x + 0.5 - P.x, py = sc.y + 0.5 - P.y, rx = P.w / 2 - px, ry = P.h / 2 - py;
    pl.style.transformOrigin = `${px / P.w * 100}% ${py / P.h * 100}%`;
    pl.classList.add('loose');
    const len = Math.hypot(rx, ry);
    // settle angle puts the centre straight under the screw; a little random kick makes each swing different
    swing.set(pl, { a: 0, w: (Math.random() - 0.5) * 2, eq: Math.atan2(rx, ry), k: len < 0.2 ? 0 : 26 / Math.sqrt(len), fall: false, x: 0, y: 0, vx: 0, vy: 0 });
  });
  run();
}
function drop2(pl, p) {
  const m = swing.get(pl) || { a: 0, w: 0, x: 0, y: 0 };
  const P = cur.L.panels[p];
  if (!swing.has(pl)) pl.style.transformOrigin = '50% 50%';
  Object.assign(m, { fall: true, vx: (Math.random() - 0.5) * 90, vy: -60, w: m.w + (Math.random() < 0.5 ? -3 : 3) / Math.max(1, P.w * P.h / 2) });
  swing.set(pl, m);
  pl.classList.add('falling');
  setTimeout(() => { pl.remove(); swing.delete(pl); }, 800);
  run();
}
function run() { if (!phys && swing.size) { tPrev = 0; phys = requestAnimationFrame(stepPhys); } }
function stepPhys(t) {
  phys = 0;
  if (!el.frame || !el.frame.isConnected) { swing.clear(); return; }
  const dt = tPrev ? Math.min(0.04, (t - tPrev) / 1000) : 0.016; tPrev = t;
  let moving = false;
  for (const [pl, m] of swing) {
    if (!pl.isConnected) { swing.delete(pl); continue; }
    if (m.fall) { m.vy += 2600 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.a += m.w * dt; moving = true; }
    else {
      m.w += (-m.k * Math.sin(m.a - m.eq) - 1.6 * m.w) * dt; m.a += m.w * dt;
      if (Math.abs(m.w) > 0.004 || Math.abs(Math.sin(m.a - m.eq)) > 0.004) moving = true;
    }
    pl.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px) rotate(${m.a.toFixed(4)}rad)`;
  }
  if (moving) phys = requestAnimationFrame(stepPhys);
}
// The screw flies in an arc into its mug, or onto the tray.
function fly(b, col, to) {
  if (!b.animate) return;
  const from = b.getBoundingClientRect();
  const dest = to === 'tray' ? el.tray.querySelector('i:not(.bolt)') || el.tray : el.mugs.querySelector(`.smug[style*="${COLS[col].c}"]`) || el.mugs;
  const d = dest.getBoundingClientRect();
  if (!from.width || !d.width) return;
  const ghost = b.cloneNode(true); ghost.removeAttribute('data-s'); ghost.className = 'bolt ghost';
  ghost.style.cssText = `position:fixed;left:${from.left + from.width / 2}px;top:${from.top + from.height / 2}px;--c:${COLS[col].c};z-index:50;pointer-events:none`;
  document.body.appendChild(ghost);
  const dx = d.left + d.width / 2 - from.left - from.width / 2, dy = d.top + d.height / 2 - from.top - from.height / 2;
  const a = ghost.animate([
    { transform: 'translate(-50%,-50%) rotate(0) scale(1)' },
    { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 60}px)) rotate(-360deg) scale(1.15)`, offset: 0.5 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(-720deg) scale(.7)` },
  ], { duration: 420, easing: 'cubic-bezier(.3,.6,.4,1)' });
  a.onfinish = () => ghost.remove(); setTimeout(() => ghost.remove(), 700);
}
function win() {
  cur.won = true;
  const beans = 1 + (cur.peak <= 3 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, L } = cur;
  const ducks = finishLevel('screw', d, lv, beans);
  setTimeout(() => {
    if (!el.frame.isConnected) return;
    winCard(root, { title: pick(ORDERS), line: `${L.screws.length} screws out${beans === 3 ? ' · tidy tray' : ''}`, beans, ducks, next: () => start(d, lv + 1), home: () => goHome() });
  }, 700);
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openScrew, has: hasScrew, info: screwInfo };
