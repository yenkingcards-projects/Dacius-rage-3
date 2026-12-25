// Pour Decisions: tap a mug, tap another, and the top layer pours across.
// Every mug ends up one drink. The mugs are built once and painted in place.
import { S, save } from '../save.js';
import { CAP, FLAVOURS, canPour, pour, topRun, mugDone, solved, moves, makeLevel } from './engine.js';
import { iconPic, flamePic, tilePic, img } from '../art.js';
import { sfx } from '../audio.js';
import * as fx from '../fx.js';
import { toast, sheet, closeSheet } from '../ui.js';
import { mugSkin } from '../shop.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: '3 drinks, up to 6', drip: '5 drinks, up to 8, then hidden', double: '7 to 9 drinks, hidden layers soon', rage: 'Hidden layers until you pour' };
const ORDERS = ['Order up!', 'Fresh brew!', 'Barista of the year!', 'Latte la la!', 'Sip sip hooray!'];
const SAYS = ["Extra cup. You can thank the cat later.", "I brought a spare. No spilling on the keyboard.", "Now there's room to move. Take your time."];

let root = null, goHome = null, el = {}, cur = null, sel = -1, busy = false, shown = [];
const G = () => store('pour');

export function hasPour() { const c = S.pour && S.pour.cur; return !!(c && !c.won); }
export function pourInfo() { const c = S.pour.cur; return `${diffById(c.d).name} · ${lvName(c.lv)}`; }

export function openPour(container, home, opts = {}) {
  root = container; goHome = home;
  const g = G();
  if (opts.d) start(opts.d, opts.lv || g.lv[opts.d]);
  else if (hasPour()) show();
  else pickPour();
}
export function pickPour(container = root, home = goHome) {
  root = container; goHome = home;
  diffSheet('Pour Decisions', 'pour', LINES, (d, lv) => start(d, lv));
}
function start(d, lv) {
  const L = makeLevel(d, lv);
  const hid = L.mugs.map(m => m.map((_, k) => L.hidden && k < m.length - 1));
  G().cur = { d, lv, mugs: L.mugs, hid, start: JSON.stringify({ mugs: L.mugs, hid }), par: L.par, hist: [], moves: 0, used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'pour'; save();
  sel = -1; busy = false; shown = [];
  build(); paint();
}

function build() {
  root.innerHTML = `
  <div class="scr pour" style="--cup:${mugSkin().c};--rim:${mugSkin().rim || '#20140c'}">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Pour Decisions <small>${diffById(cur.d).name} · ${lvName(cur.lv)}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="pstage mstage"><div class="mugs"></div>${actorHtml}</div>
    <p class="tip">Tap a mug, then tap where to pour.</p>
    <div class="tools t3">
      <button class="tb" data-a="undo">${img(iconPic('undo'), 26, 26)}<span>Undo</span></button>
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.mstage'), box: q('.mugs'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), tip: q('.tip'), mugs: [] };
  cur.mugs.forEach(() => addMug());
  root.querySelector('.scr').addEventListener('click', e => {
    const m = e.target.closest('[data-m]');
    if (m) { tap(+m.dataset.m); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') menu();
    else if (a === 'undo') undo();
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
}
function addMug() {
  const i = el.mugs.length, b = document.createElement('button');
  b.className = 'mug'; b.dataset.m = i;
  b.innerHTML = '<span class="cup">' + '<i></i>'.repeat(CAP) + '</span>';
  el.box.appendChild(b);
  el.mugs.push({ b, lay: [...b.querySelectorAll('i')] });
  el.box.style.setProperty('--per', Math.min(6, Math.ceil(el.mugs.length / (el.mugs.length > 6 ? 2 : 1))));
}

function paint() {
  cur.mugs.forEach((m, i) => {
    const v = el.mugs[i], done = m.length === CAP && mugDone(m);
    for (let k = 0; k < CAP; k++) {
      const hidden = k < m.length && cur.hid[i][k];
      const key = k < m.length ? (hidden ? 'h' : m[k]) : '';
      const id = i * CAP + k;
      if (shown[id] !== key) {
        shown[id] = key;
        v.lay[k].style.background = k < m.length && !hidden ? FLAVOURS[m[k]].c : '';
        v.lay[k].className = hidden ? 'hid' : k < m.length ? 'f' : '';
      }
    }
    v.b.classList.toggle('up', i === sel);
    v.b.classList.toggle('done', done);
  });
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}

function tap(i) {
  if (busy || cur.won || i >= cur.mugs.length) return;
  const m = cur.mugs[i];
  if (sel < 0) {
    if (!m.length || (m.length === CAP && mugDone(m))) { sfx.tap(); return; }
    sel = i; sfx.tap(); paint(); return;
  }
  if (sel === i) { sel = -1; sfx.tap(); paint(); return; }
  if (canPour(cur.mugs, sel, i)) { doPour(sel, i); return; }
  sfx.wrong();
  sel = m.length && !mugDone(m) ? i : -1;
  paint();
}
function doPour(a, b) {
  const n = pour(cur.mugs, a, b);
  for (let k = 0; k < n; k++) { cur.hid[a].pop(); cur.hid[b].push(false); }
  let showed = false;
  const t = cur.mugs[a].length - 1;
  if (t >= 0 && cur.hid[a][t]) { cur.hid[a][t] = false; showed = true; }
  cur.hist.push([a, b, n, showed]); cur.moves++;
  sel = -1; sfx.place();
  el.mugs[b].b.classList.remove('fill'); el.mugs[b].b.offsetWidth; el.mugs[b].b.classList.add('fill');
  if (cur.mugs[b].length === CAP && mugDone(cur.mugs[b])) { sfx.good(); fx.popAt([el.mugs[b].b], FLAVOURS[cur.mugs[b][0]].c, { n: 22 }); }
  save(); paint(); stream(a, b, n);
  if (solved(cur.mugs)) { win(); return; }
  if (!moves(cur.mugs).length) toast(cur.used ? 'No pours left. Undo a few, or start over.' : 'No pours left. Undo, or tap Rage for an extra mug.', 3000);
}
// Looks only: mug a swings over mug b and tips, a ribbon of coffee falls, and b fills from below.
function stream(a, b, n) {
  const A = el.mugs[a].b, B = el.mugs[b].b;
  if (fx.quiet() || typeof A.animate !== 'function') return;
  const p = A.getBoundingClientRect(), q = B.getBoundingClientRect(), side = p.left < q.left || (p.left === q.left && p.left < 160) ? -1 : 1;
  const dx = q.left - p.left + side * q.width * .72, dy = q.top - p.top - q.height * .42, tip = `translate(${dx}px, ${dy}px) rotate(${-side * 68}deg)`;
  A.animate([{ transform: 'translateY(-16px)', zIndex: 6 }, { transform: tip, zIndex: 6, offset: .3, easing: 'linear' }, { transform: tip, zIndex: 6, offset: .68, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: 'none', zIndex: 6 }], { duration: 640, easing: 'cubic-bezier(.3,.8,.3,1)' });
  const L = el.mugs[b].lay, top = cur.mugs[b].length;
  for (let k = top - n; k < top; k++) L[k].animate([{ scale: '1 0' }, { scale: '1 1' }], { duration: 250 / n + 90, delay: 190 + (k - top + n) * 250 / n, fill: 'backwards', easing: 'ease-out' });
  const s = document.createElement('s'); s.className = 'pourline'; s.style.background = FLAVOURS[cur.mugs[b][top - 1]].c;
  s.style.height = `${Math.round(q.height * (.95 - (top - n) * .17))}px`; B.appendChild(s); setTimeout(() => s.remove(), 460);
}
function undo() {
  if (busy || cur.won) return;
  const h = cur.hist.pop(); if (!h) return;
  const [a, b, n, showed] = h;
  if (showed) cur.hid[a][cur.hid[a].length - 1] = true;
  for (let k = 0; k < n; k++) { cur.mugs[a].push(cur.mugs[b].pop()); cur.hid[b].pop(); cur.hid[a].push(false); }
  cur.moves++; sel = -1; sfx.tap(); save(); paint();
}
function restart() {
  if (busy || cur.won) return;
  const s = JSON.parse(cur.start), extra = cur.mugs.length - s.mugs.length;
  cur.mugs = s.mugs; cur.hid = s.hid; cur.hist = []; cur.moves = 0;
  // the extra mug stays if Rage gave one
  for (let k = 0; k < extra; k++) { cur.mugs.push([]); cur.hid.push([]); }
  sel = -1; shown = []; sfx.tap(); save(); paint();
}

// Rage: Dacius slams down his to-go cup (an extra empty mug). In Full Rage he also shows every hidden layer.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true; sel = -1;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    cur.mugs.push([]); cur.hid.push([]); addMug();
    if (full) { cur.mugs.push([]); cur.hid.push([]); addMug(); toast('FULL RAGE! Two to-go cups!', 1600); }
    cur.hid = cur.hid.map(h => h.map(() => false));
    shown = []; paint(); stormOut(el);
  } finally { busy = false; save(); paint(); }
}

function menu() {
  sfx.tap();
  sheet(`<h2>Pour Decisions</h2>
    <button class="big" data-m="diff">Change difficulty</button>
    <button class="big ghost" data-m="restart">Start this level over</button>`, sh => {
    sh.querySelector('[data-m=diff]').onclick = () => { closeSheet(true); pickPour(); };
    sh.querySelector('[data-m=restart]').onclick = () => { closeSheet(); restart(); };
  });
}

function win() {
  cur.won = true;
  const beans = 1 + (cur.moves <= Math.round(cur.par * 1.3) + 2 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, moves: mv } = cur;
  const ducks = finishLevel('pour', d, lv, beans);
  el.box.classList.add('cheer');
  setTimeout(() => {
    if (!el.box.isConnected) return;
    winCard(root, {
      title: pick(ORDERS), line: `${mv} pours${beans === 3 ? ' · perfect brew' : ''}`, beans, ducks,
      next: () => start(d, lv + 1), home: () => goHome(),
    });
  }, 700);
}

export const pourThumb = () => tilePic('pour');

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openPour, has: hasPour, info: pourInfo };
