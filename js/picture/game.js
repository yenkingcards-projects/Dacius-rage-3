// Picture Rage: fill the squares the numbers ask for and a picture appears.
// The grid is built once; every change updates the squares in place.
import { S, save } from '../save.js';
import { PICS, PACKS, COLORS, shape } from './pics.js';
import { cluesOf, runs, nextStep } from './solver.js';
import { heroPic, iconPic, flamePic, duckPic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast, sheet, closeSheet } from '../ui.js';
import { charge } from '../rage.js';
import { flash as flashStage, walkIn, shock, confetti, admire, buyRage, won, nextDaily, HOOK, cutIn, NEVER } from '../cafe.js';
import { daySeed, dailyLine } from '../daily.js';
import { today } from '../save.js';

const RAGE_MAX = 3, EARN_EVERY = 12, HIST_MAX = 200, EMPTY_INK = '#2b2230';
const SAYS = {
  "row": [
    "This row has enough clues, love. Look here.",
    "There, one row makes the picture clearer.",
    "These squares are certain. Let's give them colour."
  ],
  "col": [
    "Try this column. The clues tell us how.",
    "A little colour down here. You've got it.",
    "This column knows what it wants to be."
  ],
  "wrong": [
    "Nothing ruined. We'll clear these and try again.",
    "Art is made of trying. Let me tidy these up.",
    "Those squares need another look. No rush."
  ],
  "peek": [
    "I found one perfect little square for you.",
    "A tiny clue. See where it leads!"
  ]
};
const pick = a => a[(Math.random() * a.length) | 0];
const wait = ms => new Promise(r => setTimeout(r, ms));

let root = null, goHome = null, el = {}, cur = null, pic = null, W = 0, H = 0, sol = [], clues = null;
let mode = 1, timer = 0, busy = false, drag = null, shown = [];

export const picById = id => PICS.find(p => p.id === id);
const packOf = id => PACKS.find(p => p.id === id);
export function hasPicture() { const g = S.picture.at && S.picture.games[S.picture.at]; return !!(g && !g.won); }
export function currentPic() { return hasPicture() ? picById(S.picture.at) : null; }
export function pictureProgress(id = S.picture.at) {
  const g = S.picture.games[id], p = picById(id);
  if (!g || !p) return 0;
  const { sol: s } = shape(p); let need = 0, got = 0;
  s.forEach((v, i) => { if (v) { need++; if (g.cells[i] === 1) got++; } });
  return need ? Math.round(got / need * 100) : 0;
}
export function nextPicture(afterId) {
  const i = Math.max(0, PICS.findIndex(p => p.id === afterId));
  const order = [...PICS.slice(i + 1), ...PICS.slice(0, i + 1)];
  const pack = picById(afterId)?.pack;
  return order.find(p => p.pack === pack && !S.picture.done[p.id]) || order.find(p => !S.picture.done[p.id]) || order[0];
}

// Today's daily picture: a small or medium one (up to 100 squares), the same all day.
export function dailyPic(d = today()) {
  const pool = PICS.filter(p => { const s = shape(p); return s.w * s.h <= 100; });
  return pool[daySeed('picture', d) % pool.length];
}

// ---- open the screen ----
export function openPicture(container, home, opts = {}) {
  root = container; goHome = home;
  let id = opts.id || S.picture.at;
  if (opts.daily) { id = dailyPic().id; if (S.picture.at && S.picture.at !== id && hasPicture()) S.picture.heldAt = S.picture.at; }
  const p = picById(id);
  if (!p) { album(); return; }
  const shp = shape(p);
  let g = S.picture.games[id];
  if (!g || g.won || g.cells.length !== shp.w * shp.h) {
    g = S.picture.games[id] = { cells: new Array(shp.w * shp.h).fill(0), hist: [], rage: RAGE_MAX, earn: 0, used: 0, time: 0, mistakes: 0, won: false };
  }
  if (opts.daily) g.daily = today();
  S.picture.at = id; S.last = 'picture'; save();
  cur = g; pic = p; W = shp.w; H = shp.h; sol = shp.sol; clues = cluesOf(sol, W, H);
  mode = 1; busy = false; drag = null; shown = [];
  build(); fit(); paint();
  clearInterval(timer);
  timer = setInterval(() => { if (cur && !cur.won && document.visibilityState !== 'hidden' && root.isConnected && root.querySelector('.picture')) { cur.time++; if (cur.time % 15 === 0) save(); } }, 1000);
}
export function closePicture() { clearInterval(timer); save(); }

function build() {
  const mr = Math.max(...clues.rows.map(c => Math.max(1, c.length))), mc = Math.max(...clues.cols.map(c => Math.max(1, c.length)));
  root.innerHTML = `
  <div class="scr picture">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Picture Rage <small>${cur.daily ? "Daily" : packOf(pic.pack).name} · ${W}x${H}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="pstage">
      <div class="pgrid"></div>
      <div class="actor hidden"><div class="say"></div><img class="dac" alt="" draggable="false"></div>
    </div>
    <div class="tools">
      <button class="tb" data-a="undo">${img(iconPic('undo'), 26, 26)}<span>Undo</span></button>
      <button class="tb" data-a="fill">${img(iconPic('fill'), 26, 26)}<span>Fill</span></button>
      <button class="tb" data-a="cross">${img(iconPic('cross'), 26, 26)}<span>Cross</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b><b></b><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.pstage'), grid: q('.pgrid'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), fill: q('[data-a=fill]'), cross: q('[data-a=cross]'), rage: q('[data-a=rage]'), pips: [...root.querySelectorAll('.pips b')], mr, mc };
  el.grid.style.gridTemplateColumns = `repeat(${mr + W}, var(--cs))`;
  el.grid.style.gridTemplateRows = `repeat(${mc + H}, var(--cs))`;
  const frag = document.createDocumentFragment();
  const nums = c => (c.length ? c : [0]).map(n => `<b>${n}</b>`).join('');
  el.rowClue = clues.rows.map((c, y) => {
    const d = document.createElement('div');
    d.className = 'clue rc'; d.style.gridArea = `${mc + y + 1} / 1 / ${mc + y + 2} / ${mr + 1}`; d.innerHTML = nums(c);
    frag.appendChild(d); return d;
  });
  el.colClue = clues.cols.map((c, x) => {
    const d = document.createElement('div');
    d.className = 'clue cc'; d.style.gridArea = `1 / ${mr + x + 1} / ${mc + 1} / ${mr + x + 2}`; d.innerHTML = nums(c);
    frag.appendChild(d); return d;
  });
  el.cells = []; el.base = [];
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0, c = document.createElement('div');
    el.base[i] = 'pc' + (x % 5 === 4 && x < W - 1 ? ' r5' : '') + (y % 5 === 4 && y < H - 1 ? ' b5' : '') + (x === W - 1 ? ' re' : '') + (y === H - 1 ? ' be' : '');
    c.className = el.base[i]; c.dataset.i = i; c.style.gridArea = `${mc + y + 1} / ${mr + x + 1}`;
    frag.appendChild(c); el.cells.push(c);
  }
  el.grid.appendChild(frag);
  el.grid.addEventListener('pointerdown', down);
  el.grid.addEventListener('pointermove', move);
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { closePicture(); goHome(); }
    else if (a === 'menu') gameMenu();
    else if (a === 'undo') undo();
    else if (a === 'fill' || a === 'cross') { mode = a === 'fill' ? 1 : 2; sfx.tap(); paint(); }
    else if (a === 'rage') rage();
  });
}

// Size the squares so the whole grid fits the screen.
function fit() {
  const vw = Math.min(window.innerWidth || 400, 560) - 16, vh = (window.innerHeight || 800) - 190;
  const cs = Math.max(13, Math.min(46, Math.floor(Math.min(vw / (el.mr + W), vh / (el.mc + H)))));
  el.grid.style.setProperty('--cs', cs + 'px');
  el.grid.style.fontSize = Math.max(9, Math.round(cs * .5)) + 'px';
}
window.addEventListener('resize', () => { if (el.grid && el.grid.isConnected) fit(); });
window.addEventListener('pointerup', () => up());
window.addEventListener('pointercancel', () => up());

// ---- drawing: update in place ----
function lineDone(idx, clue) {
  const r = runs(idx.map(i => cur.cells[i] === 1 ? 1 : 0)), c = clue.length ? clue : [];
  return r.length === c.length && r.every((n, k) => n === c[k]);
}
function paint() {
  for (let i = 0; i < W * H; i++) {
    const v = cur.cells[i], cls = el.base[i] + (v === 1 ? ' f' : v === 2 ? ' x' : '');
    if (shown[i] !== cls) { el.cells[i].className = cls; shown[i] = cls; }
  }
  for (let y = 0; y < H; y++) el.rowClue[y].classList.toggle('done', lineDone(rowIdx(y), clues.rows[y]));
  for (let x = 0; x < W; x++) el.colClue[x].classList.toggle('done', lineDone(colIdx(x), clues.cols[x]));
  el.fill.classList.toggle('on', mode === 1);
  el.cross.classList.toggle('on', mode === 2);
  el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage));
  el.rage.classList.toggle('empty', cur.rage <= 0);
}
const rowIdx = y => Array.from({ length: W }, (_, x) => y * W + x);
const colIdx = x => Array.from({ length: H }, (_, y) => y * W + x);
function hot(i) {
  const x = i < 0 ? -1 : i % W, y = i < 0 ? -1 : (i / W) | 0;
  el.rowClue.forEach((d, k) => d.classList.toggle('hot', k === y));
  el.colClue.forEach((d, k) => d.classList.toggle('hot', k === x));
}

// ---- tapping and dragging ----
function cellAt(e) {
  const r0 = el.cells[0].getBoundingClientRect();
  if (r0.width > 0 && e.clientX != null) {
    const x = Math.floor((e.clientX - r0.left) / r0.width), y = Math.floor((e.clientY - r0.top) / r0.height);
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    return y * W + x;
  }
  const c = e.target.closest && e.target.closest('.pc');
  return c ? +c.dataset.i : -1;
}
function down(e) {
  if (cur.won || busy) return;
  const i = cellAt(e); if (i < 0) return;
  e.preventDefault();
  try { el.grid.setPointerCapture(e.pointerId); } catch { /* not supported */ }
  const s = cur.cells[i];
  drag = { start: i, last: i, from: s, to: s === mode ? 0 : mode, axis: null, ch: [], dead: false };
  hot(i); apply(i);
  paint();
}
function move(e) {
  if (!drag || drag.dead) return;
  const i = cellAt(e); if (i < 0 || i === drag.last) return;
  const sx = drag.start % W, sy = (drag.start / W) | 0, x = i % W, y = (i / W) | 0;
  if (!drag.axis) drag.axis = Math.abs(x - sx) >= Math.abs(y - sy) ? 'row' : 'col';
  const end = drag.axis === 'row' ? sy * W + x : y * W + sx;
  const a = drag.axis === 'row' ? sx : sy, b = drag.axis === 'row' ? x : y, step = b >= a ? 1 : -1;
  for (let k = a; k !== b + step && !drag.dead; k += step) apply(drag.axis === 'row' ? sy * W + k : k * W + sx);
  drag.last = end; hot(end); paint();
}
function up() {
  if (!drag) return;
  const d = drag; drag = null; hot(-1);
  if (d.ch.length) push(d.ch);
  save(); paint();
  if (!cur.won && cur.cells.every((v, k) => (v === 1) === (sol[k] === 1))) win();
}
function apply(j) {
  const v = cur.cells[j], t = drag.to;
  if (t === 0 ? v !== drag.from : (v === t || (v !== 0 && v !== drag.from))) return;
  if (S.settings.mistakes && t !== 0 && (t === 1) !== (sol[j] === 1)) {
    // wrong guess: show the truth, count it and stop this stroke
    drag.ch.push([j, v]); cur.cells[j] = sol[j] ? 1 : 2; cur.mistakes++; drag.dead = true;
    shown[j] = ''; el.cells[j].classList.add('oops');
    setTimeout(() => el.cells[j] && el.cells[j].classList.remove('oops'), 700);
    sfx.wrong();
    return;
  }
  drag.ch.push([j, v]); cur.cells[j] = t;
  if (t === 1) { sfx.place(); if (sol[j]) earn(); } else if (t === 2) sfx.note();
}
function earn() {
  if (cur.rage >= RAGE_MAX) return;
  if (++cur.earn >= EARN_EVERY) { cur.earn = 0; cur.rage++; el.rage.classList.remove('pop'); el.rage.offsetWidth; el.rage.classList.add('pop'); sfx.good(); }
}
function push(ch) { cur.hist.push(ch); if (cur.hist.length > HIST_MAX) cur.hist.shift(); }
function undo() {
  if (busy || cur.won) return;
  const ch = cur.hist.pop(); if (!ch) return;
  for (let k = ch.length - 1; k >= 0; k--) cur.cells[ch[k][0]] = ch[k][1];
  sfx.tap(); save(); paint();
}

// ---- Rage: Queen L solves one line, fixes mistakes, or gives a square ----
async function shout(kind, n, line) {
  const on = cur, a = el.actor, s = el.stage.getBoundingClientRect();
  const ref = kind === 'row' ? el.rowClue[n] : el.colClue[n], r = ref.getBoundingClientRect();
  const Wd = 64, Hd = 84, sw = s.width || 360;
  const tx = kind === 'row' ? Math.max(0, r.left - s.left - 8) : Math.max(0, Math.min(sw - Wd, r.left - s.left + r.width / 2 - Wd / 2));
  const ty = kind === 'row' ? Math.max(0, r.top - s.top + r.height / 2 - Hd * .7) : Math.max(0, r.top - s.top - Hd * .4);
  sfx.grr();
  await walkIn(el, tx, ty);
  el.dac.src = heroPic(el.who, 'rage');
  const rg = await charge(el.stage, el.dac); fullNow = rg.full;
  const gone = () => cur !== on && (fullNow = false, on.rage++, on.used--, save(), true); // another picture was opened: this Rage goes back to its own
  if (gone()) return NEVER;
  sfx.stomp(); if (rg.full) { await cutIn('queenl'); if (gone()) return NEVER; sfx.win(); flashStage(el.stage); }
  if (rg.full) a.classList.add('full');
  shock(el.stage, tx + 32, ty + 80);
  el.stage.classList.add(rg.full ? 'quake' : 'shake'); setTimeout(() => el.stage.classList.remove('shake', 'quake'), rg.full ? 620 : 380);
  el.say.textContent = rg.full ? 'FULL RAGE! ' + line : line; el.say.classList.toggle('left', tx > sw / 2); el.say.classList.add('show');
}
let fullNow = false;
async function leave(delay = 1700) {
  await wait(delay);
  el.dac.src = heroPic(el.who || 'dacius', 'idle'); el.say.classList.remove('show'); el.actor.classList.remove('named', 'full'); el.actor.classList.add('leave');
  await wait(450); el.actor.classList.add('hidden');
}
function lit(list) { for (const i of list) { const c = el.cells[i]; c.classList.add('lit'); shown[i] = ''; setTimeout(() => c.classList.remove('lit'), 1600); } }

async function rage() {
  if (cur.won || busy) return;
  if (cur.rage <= 0) { buyRage(() => { cur.rage = 1; save(); paint(); rage(); }); return; }
  const wrong = [];
  cur.cells.forEach((v, i) => { if ((v === 1 && !sol[i]) || (v === 2 && sol[i])) wrong.push(i); });
  busy = true; cur.rage--; cur.used++;
  try {
    if (wrong.length) {
      const y0 = (wrong[0] / W) | 0;
      await shout('row', y0, pick(SAYS.wrong));
      push(wrong.map(i => [i, cur.cells[i]]));
      wrong.forEach(i => { cur.cells[i] = 0; });
      paint(); lit(wrong);
    } else {
      const state = cur.cells.map(v => v === 1 ? 1 : v === 2 ? 0 : -1);
      const st = nextStep(W, H, clues, state);
      if (st) {
        await shout(st.kind, st.n, pick(SAYS[st.kind]));
        push(st.cells.map(c => [c.i, cur.cells[c.i]]));
        st.cells.forEach(c => { cur.cells[c.i] = c.v ? 1 : 2; });
        paint(); lit(st.cells.map(c => c.i));
      } else {
        const open = sol.map((v, i) => v && cur.cells[i] !== 1 ? i : -1).filter(i => i >= 0);
        if (open.length) {
          const i = open[(Math.random() * open.length) | 0];
          await shout('row', (i / W) | 0, pick(SAYS.peek));
          push([[i, cur.cells[i]]]); cur.cells[i] = 1; paint(); lit([i]);
        }
      }
    }
    // FULL RAGE: the charge comes straight back
    if (fullNow) { fullNow = false; cur.rage++; toast('FULL RAGE! Your charge came back.', 1800); }
    leave();
  } finally {
    busy = false; save(); paint();
    if (!cur.won && cur.cells.every((v, k) => (v === 1) === (sol[k] === 1))) setTimeout(win, 700);
  }
}

// ---- menus ----
function gameMenu() {
  sfx.tap();
  sheet(`<h2>Picture Rage</h2>
    <button class="big" data-m="album">Pick a picture</button>
    <button class="big ghost" data-m="restart">Start this one over</button>`, sh => {
    sh.querySelector('[data-m=album]').onclick = () => { closeSheet(true); album(); };
    sh.querySelector('[data-m=restart]').onclick = () => {
      cur.cells.fill(0); cur.hist = []; cur.rage = RAGE_MAX; cur.earn = 0; cur.used = 0; cur.time = 0; cur.mistakes = 0;
      shown = []; save(); closeSheet(); paint();
    };
  });
}

// The album: every picture by pack. Done ones show in colour.
export function album(container = root, home = goHome) {
  root = container; goHome = home;
  const total = PICS.length, done = PICS.filter(p => S.picture.done[p.id]).length;
  sheet(`<h2>Picture Rage <small class="sub">${done} of ${total} done</small></h2>
    ${PACKS.map(pk => {
      const list = PICS.filter(p => p.pack === pk.id), n = list.filter(p => S.picture.done[p.id]).length;
      return `<div class="pack"><h3>${pk.name} <small>${n}/${list.length} · ${pk.blurb}</small></h3><div class="thumbs">
        ${list.map(p => {
          const { w, h } = shape(p), d = S.picture.done[p.id], g = S.picture.games[p.id], playing = g && !g.won && g.cells.some(v => v);
          return `<button class="thumb${d ? ' done' : ''}" data-p="${p.id}"><img src="${thumbPic(p.id)}" width="58" height="58" alt=""><small>${d ? p.name : playing ? pictureProgress(p.id) + '%' : `${w}x${h}`}</small></button>`;
        }).join('')}
      </div></div>`;
    }).join('')}`, sh => sh.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    closeSheet(true); sfx.tap(); openPicture(root, goHome, { id: b.dataset.p });
  }));
}

// A small picture: colour if done, progress if started, a blank grid if not.
const thumbCache = new Map();
export function thumbPic(id, size = 58) {
  const p = picById(id), { w, h, sol: s } = shape(p), d = S.picture.done[id], g = S.picture.games[id];
  const key = d ? `${id}:done:${size}` : null;
  if (key && thumbCache.has(key)) return thumbCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2;
  const x = cv.getContext('2d'), k = Math.floor(size * 2 / Math.max(w, h)), ox = (size * 2 - k * w) / 2, oy = (size * 2 - k * h) / 2;
  x.fillStyle = '#fff8ec'; x.fillRect(0, 0, size * 2, size * 2);
  for (let i = 0; i < w * h; i++) {
    const cx = ox + (i % w) * k, cy = oy + ((i / w) | 0) * k;
    if (d) { if (s[i]) { x.fillStyle = COLORS[p.art[(i / w) | 0][i % w]] || EMPTY_INK; x.fillRect(cx, cy, k, k); } }
    else if (g && g.cells[i] === 1) { x.fillStyle = EMPTY_INK; x.fillRect(cx + .5, cy + .5, k - 1, k - 1); }
    else { x.strokeStyle = 'rgba(32,20,12,.15)'; x.lineWidth = 1; x.strokeRect(cx + .5, cy + .5, k - 1, k - 1); }
  }
  if (!d && !(g && g.cells.some(v => v === 1))) {
    x.fillStyle = 'rgba(32,20,12,.45)'; x.font = `900 ${size}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('?', size, size * 1.05);
  }
  const url = cv.toDataURL();
  if (key) thumbCache.set(key, url);
  return url;
}

// ---- winning ----
function fmt(s) { return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; }
function win() {
  if (cur.won) return;
  cur.won = true;
  const big = W * H, ducks = (big <= 25 ? 1 : big <= 100 ? 3 : 4) + (cur.used ? 0 : 1);
  S.ducks += ducks;
  const prev = S.picture.done[pic.id], best = !prev || cur.time < prev.best;
  S.picture.done[pic.id] = { n: (prev ? prev.n : 0) + 1, best: best ? cur.time : prev.best };
  const time = cur.time, used = cur.used;
  const dr = won('picture', { beans: cur.mistakes ? 2 : 3, rage: !!used, daily: cur.daily || null, ducks, card: false });
  const nd = dr && nextDaily('picture'), gain = ducks + (dr ? dr.ducks : 0);
  delete S.picture.games[pic.id];
  S.picture.at = null;
  if (dr && S.picture.heldAt && S.picture.games[S.picture.heldAt]) S.picture.at = S.picture.heldAt; // her own picture comes back
  if (dr) delete S.picture.heldAt;
  save();
  // colour the picture in, square by square
  el.grid.classList.add('reveal');
  for (let i = 0; i < W * H; i++) {
    const c = el.cells[i];
    if (sol[i]) { c.style.transitionDelay = (((i % W) + ((i / W) | 0)) * 22) + 'ms'; c.style.background = COLORS[pic.art[(i / W) | 0][i % W]] || EMPTY_INK; }
  }
  sfx.win(); buzz([40, 60, 40]);
  // let the colour sweep finish, then let them look at the picture for a few seconds
  setTimeout(async () => {
    if (!el.grid.isConnected) return;
    await admire(root.querySelector('.scr'));
    if (!el.grid.isConnected) return;
    const ov = document.createElement('div');
    ov.className = 'win';
    ov.innerHTML = `<div class="card">
        <img class="pic" src="${thumbPic(pic.id, 96)}" width="96" height="96" alt="">
        <h2>${pic.name}!</h2>
        <p class="fact">${pic.fact}</p>
        <p>${fmt(time)}${best && prev ? ' · new best' : ''}</p>
        ${dr ? `<p class="dline">${dr.all ? 'Every daily done today!' : dailyLine(dr)}</p>` : ''}
        <p class="gain">${img(duckPic(30), 30, 30)} +${gain}${used ? '' : ' <small>no Rage bonus</small>'}</p>
        <button class="big" data-w="next">${nd ? 'Next daily' : 'Next picture'}</button>
        <button class="big ghost" data-w="album">Pick a picture</button>
      </div>`;
    root.querySelector('.scr').appendChild(ov); confetti(root.querySelector('.scr'));
    ov.querySelector('[data-w=next]').onclick = () => { if (nd && HOOK.open) return HOOK.open(nd, { daily: true }); openPicture(root, goHome, S.picture.at ? {} : { id: nextPicture(pic.id).id }); };
    ov.querySelector('[data-w=album]').onclick = () => { ov.remove(); album(); };
  }, Math.min(1400, (W + H) * 22 + 500));
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
// Picture Rage makes its own daily; a daily left from an earlier day is dropped on home.
export default {
  open: (app, home, opts = {}) => opts.daily ? openPicture(app, home, { daily: true }) : hasPicture() ? openPicture(app, home) : album(app, home),
  has: hasPicture,
  info: () => `Mystery picture · ${pictureProgress()}% done`,
  cont: () => ({ pic: thumbPic(S.picture.at, 84), w: 84 }),
  dropOld: d => { const pg = S.picture.games; for (const k of Object.keys(pg)) if (pg[k].daily && pg[k].daily !== d) delete pg[k].daily; },
};
