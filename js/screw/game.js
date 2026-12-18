// Screw Loose: tap a screw nothing is covering. It hops into the mug of its colour, or waits on
// the tray. Panels with no screws drop away. Take the whole espresso machine apart.
import { S, save } from '../save.js';
import { W, H, MUG, COLS, makeLevel, free, drop, startState } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx } from '../audio.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick } from '../cafe.js';

const LINES = { decaf: '3 colours, a roomy tray', drip: '4 colours', double: '5 colours, more panels', rage: '6 colours, a big pile' };
const ORDERS = ['Unscrewed!', 'Machine stripped!', 'Screw-pendous!', 'Nuts and bolts and beans!', 'Taken apart!'];
const SAYS = ['GRR! More tray! MORE!', 'RAAAGE! Two more spots, now hurry!', 'Hmph! Fine, extend the tray.'];
const TONES = ['#c8783a', '#e8c89a', '#8ac0a0', '#d89ab0', '#a0b4d0'];

let root = null, goHome = null, el = {}, cur = null, busy = false;
const G = () => store('screw');

export function hasScrew() { const c = S.screw && S.screw.cur; return !!(c && !c.won); }
export function screwInfo() { const c = S.screw.cur, left = c.L.screws.length - c.gone.screws.filter(Boolean).length; return `${diffById(c.d).name} · Level ${c.lv} · ${left} screws left`; }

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
function show() { cur = G().cur; S.last = 'screw'; save(); busy = false; build(); paint(); }

function build() {
  const { panels, screws } = cur.L;
  root.innerHTML = `
  <div class="scr screw">
    ${levelHead('Screw Loose', cur.d, cur.lv)}
    <div class="smugs"></div>
    <div class="stray"></div>
    <div class="pstage sstage"><div class="sframe" style="--w:${W};--h:${H}">${panels.map((p, k) => cur.gone.panels[k] ? '' : `<div class="pl" data-p="${k}" style="left:${p.x / W * 100}%;top:${p.y / H * 100}%;width:${p.w / W * 100}%;height:${p.h / H * 100}%;z-index:${k + 1};--t:${TONES[p.tone]}">${screws.map((s, i) => s.p !== k || cur.gone.screws[i] ? '' : `<button class="sw" data-s="${i}" style="left:${(s.x - p.x + .5) / p.w * 100}%;top:${(s.y - p.y + .5) / p.h * 100}%;--c:${COLS[s.col].c}" aria-label="${COLS[s.col].name} screw"></button>`).join('')}</div>`).join('')}</div>${actorHtml}</div>
    <p class="tip">Tap a screw that nothing covers.</p>
    <div class="tools t2">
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
  if (el.tray.dataset.k !== tk) { el.tray.dataset.k = tk; el.tray.innerHTML = Array.from({ length: cur.cap }, (_, k) => `<i${k < st.tray.length ? ` class="sw in" style="--c:${COLS[st.tray[k]].c}"` : ''}></i>`).join(''); }
  el.frame.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('free', free(cur.L, cur.gone, +b.dataset.s)));
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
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
  const r = drop(st, col);
  cur.gone.screws[s] = true; cur.peak = Math.max(cur.peak, st.tray.length);
  if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 260); }
  const p = cur.L.screws[s].p;
  if (cur.L.screws.every((t, i) => t.p !== p || cur.gone.screws[i])) {
    cur.gone.panels[p] = true;
    const pl = el.frame.querySelector(`[data-p="${p}"]`);
    if (pl) { pl.classList.add('fall'); setTimeout(() => pl.remove(), 650); }
  }
  if (r.done.length) sfx.good(); else sfx.place();
  save(); paint();
  if (cur.gone.screws.filter(Boolean).length === cur.L.screws.length) win();
}
function restart() {
  if (busy) return;
  Object.assign(cur, { gone: { screws: [], panels: [] }, st: startState(cur.L), peak: 0, won: false });
  cur.cap = cur.L.tray + (cur.used ? 2 : 0);
  sfx.tap(); save(); build(); paint();
}
// Rage: Dacius bolts two more spots onto the tray.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { toast('Dacius already made the tray bigger this level.'); return; }
  busy = true; cur.used = true;
  try {
    await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    cur.cap += 2; paint(); el.tray.classList.add('grow');
    stormOut(el);
  } finally { busy = false; save(); paint(); }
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
