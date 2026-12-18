// Brain Rage: short math rounds with Queen L's decks, scratch paper one tap away,
// and Dacius stomping out wrong answers when she taps Rage.
import { S, save } from '../save.js';
import { DECKS, LEVELS, deckById, levelById, makeRound, FN, ROUND } from './engine.js';
import { iconPic, flamePic, beanPic, tilePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast, sheet, closeSheet } from '../ui.js';
import { stormIn, stormOut, actorHtml, winCard, pick, wait } from '../cafe.js';

const CHARGES = 2;
const DECK_CLS = { numbers: 'chill', algebra: 'warm', trig: 'spicy', calc: 'rage', history: 'daily' };
const SAYS_MC = ['GRR! These two are WRONG!', 'RAAAGE! Out you go, wrong answers!', 'Hmph! Not these. Pick again.'];
const SAYS_STEP = ['GRR! Fine, here is the first step.', 'RAAAGE! Look at the paper!', 'Hmph! I wrote it down for you.'];
const RIGHT = ['Right!', 'Nailed it!', 'Big brain!', 'Yes!'];

let root = null, goHome = null, el = {}, cur = null, busy = false, typed = '', pad = null;
function G() {
  if (!S.brain) S.brain = {};
  const g = S.brain;
  g.best = g.best || {};
  for (const d of DECKS) g.best[d.id] = { w: 0, c: 0, b: 0, ...g.best[d.id] };
  if (g.cur === undefined) g.cur = null;
  return g;
}
const deckBeans = id => Object.values(G().best[id]).reduce((a, b) => a + b, 0);

export function hasBrain() { const c = S.brain && S.brain.cur; return !!(c && c.i < ROUND); }
export function brainInfo() { const c = S.brain.cur; return `${deckById(c.deck).name} · ${levelById(c.lv).name} · ${c.i + 1}/${ROUND}`; }

export function openBrain(container, home, opts = {}) {
  root = container; goHome = home;
  G();
  if (opts.deck) start(opts.deck, opts.lv || 'w');
  else if (hasBrain()) show();
  else pickDeck();
}
export function pickDeck(container = root, home = goHome) {
  root = container; goHome = home;
  sheet(`<h2>Brain Rage <small class="sub">Queen L’s math decks</small></h2>
    ${DECKS.map(d => `<button class="lv ${DECK_CLS[d.id]}" data-deck="${d.id}"><b>${d.name}</b><small>${d.line}</small><em>${img(beanPic(18), 18, 18)} ${deckBeans(d.id)}</em></button>`).join('')}`,
  sh => sh.querySelectorAll('[data-deck]').forEach(b => b.onclick = () => { sfx.tap(); pickLevel(b.dataset.deck); }));
}
function pickLevel(deckId) {
  const best = G().best[deckId], d = deckById(deckId);
  sheet(`<h2>${d.name} <small class="sub">10 questions · scratch paper anytime</small></h2>
    ${LEVELS.map(L => `<button class="lv ${L.cls}" data-lv="${L.id}"><b>${L.name}</b><small>${[1, 2, 3].map(k => img(beanPic(16, k <= best[L.id]), 16, 16)).join('')}</small></button>`).join('')}`,
  sh => sh.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { sfx.tap(); closeSheet(true); start(deckId, b.dataset.lv); }));
}
function start(deck, lv) {
  G().cur = { deck, lv, qs: makeRound(deck, lv), i: 0, right: 0, rage: CHARGES, picked: null, out: [] };
  show();
}
function show() {
  cur = G().cur; S.last = 'brain'; save();
  busy = false; build(); drawQ();
}

function build() {
  root.innerHTML = `
  <div class="scr brain">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Brain Rage <small>${deckById(cur.deck).name} · ${levelById(cur.lv).name}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="qdots">${'<i></i>'.repeat(ROUND)}</div>
    <div class="pstage bstage">
      <div class="qcard"><small class="topic"></small><div class="qq"></div><div class="fig"></div></div>
      ${actorHtml}
    </div>
    <div class="answer"></div>
    <div class="feedback hidden"><p></p><button class="big" data-a="next">Next</button></div>
    <div class="tools t2">
      <button class="tb" data-a="scratch">${img(iconPic('pencil'), 26, 26)}<span>Scratch</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips">${'<b></b>'.repeat(CHARGES)}</i></button>
    </div>
    <div class="scratch">
      <div class="sbar">
        <button class="sb on" data-s="pen">${img(iconPic('pencil'), 24, 24)}</button>
        <button class="sb" data-s="eraser">${img(iconPic('eraser'), 24, 24)}</button>
        <button class="sb" data-s="clear">Clear</button>
        <button class="sb" data-s="close">Done</button>
      </div>
      <canvas></canvas>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.bstage'), card: q('.qcard'), topic: q('.topic'), qq: q('.qq'), fig: q('.fig'), answer: q('.answer'), fb: q('.feedback'), fbp: q('.feedback p'),
    dots: [...root.querySelectorAll('.qdots i')], actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pips: [...root.querySelectorAll('.pips b')],
    sc: q('.scratch'), cv: q('.scratch canvas') };
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-c],[data-k],[data-s]'); if (!b) return;
    if (b.dataset.c !== undefined) return choose(+b.dataset.c);
    if (b.dataset.k !== undefined) return key(b.dataset.k);
    if (b.dataset.s !== undefined) return scratchTool(b.dataset.s);
    const a = b.dataset.a;
    if (a === 'back') { save(); goHome(); }
    else if (a === 'menu') menu();
    else if (a === 'next') next();
    else if (a === 'scratch') scratch(!el.sc.classList.contains('open'));
    else if (a === 'rage') rage();
  });
  setupPaper();
}

// ---- one question ----
function drawQ() {
  const q = cur.qs[cur.i];
  el.topic.textContent = q.topic;
  el.qq.innerHTML = q.q;
  el.fig.innerHTML = q.fig ? figSvg(q.fig) : '';
  el.fig.classList.toggle('hidden', !q.fig);
  el.dots.forEach((d, k) => { d.className = k < cur.i ? (cur.done && cur.done[k] ? 'ok' : 'no') : k === cur.i ? 'now' : ''; });
  typed = '';
  if (q.key) {
    el.answer.innerHTML = `<div class="kd"><span>?</span></div><div class="keys">
      ${['1', '2', '3', 'neg', '4', '5', '6', '0', '7', '8', '9', 'del'].map(k => `<button class="k" data-k="${k}">${k === 'neg' ? '−' : k === 'del' ? img(iconPic('back'), 22, 22) : k}</button>`).join('')}
      <button class="k go" data-k="ok">Check</button></div>`;
    pad = el.answer.querySelector('.kd span');
  } else {
    el.answer.innerHTML = `<div class="ans">${q.choices.map((c, k) => `<button class="ch${cur.out.includes(k) ? ' out' : ''}" data-c="${k}">${c}</button>`).join('')}</div>`;
    pad = null;
  }
  if (cur.picked !== null) reveal(false);
  else el.fb.classList.add('hidden');
  el.rage.classList.toggle('empty', !cur.rage);
  el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage));
  clearPaper();
}
function key(k) {
  if (cur.picked !== null || busy) return;
  sfx.tap();
  if (k === 'ok') { if (typed === '' || typed === '-') { toast('Type a number first.'); return; } cur.picked = +typed; return judge(); }
  if (k === 'del') typed = typed.slice(0, -1);
  else if (k === 'neg') typed = typed.startsWith('-') ? typed.slice(1) : '-' + typed;
  else if (typed.replace('-', '').length < 6) typed += k;
  pad.textContent = typed ? typed.replace('-', '−') : '?';
}
function choose(k) {
  if (cur.picked !== null || busy || cur.out.includes(k)) return;
  cur.picked = k; judge();
}
function judge() {
  const q = cur.qs[cur.i], right = q.key ? cur.picked === q.a : cur.picked === q.ans;
  cur.done = cur.done || [];
  cur.done[cur.i] = right;
  if (right) { cur.right++; sfx.good(); } else { sfx.wrong(); buzz(40); }
  save(); reveal(true);
}
function reveal(fresh) {
  const q = cur.qs[cur.i], right = cur.done[cur.i];
  if (q.key) { pad.textContent = String(cur.picked).replace('-', '−'); pad.parentNode.classList.add(right ? 'right' : 'wrong'); }
  else el.answer.querySelectorAll('.ch').forEach((b, k) => { b.classList.toggle('right', k === q.ans); b.classList.toggle('wrong', k === cur.picked && !right); b.disabled = true; });
  const shown = q.key ? String(q.a).replace('-', '−') : q.choices[q.ans];
  el.fbp.innerHTML = `<b class="${right ? 'yes' : 'no'}">${right ? pick(RIGHT) : `Not quite. It’s ${shown}.`}</b> <span>${q.why}</span>`;
  el.fb.classList.remove('hidden');
  el.fb.querySelector('[data-a=next]').textContent = cur.i === ROUND - 1 ? 'See my score' : 'Next';
  if (fresh) { el.fb.classList.remove('pop'); el.fb.offsetWidth; el.fb.classList.add('pop'); }
}
function next() {
  if (cur.picked === null) return;
  sfx.tap();
  scratch(false);
  cur.i++; cur.picked = null; cur.out = [];
  save();
  if (cur.i >= ROUND) return finish();
  drawQ();
}

// ---- Rage: 2 per round ----
async function rage() {
  if (busy) return;
  const q = cur.qs[cur.i];
  if (cur.picked !== null) { toast('Save Rage for the next question.'); return; }
  if (!cur.rage) { toast('Dacius is out of rage this round.'); return; }
  if (!q.key && cur.out.length) { toast('Dacius already helped here.'); return; }
  busy = true; cur.rage--;
  try {
    const sw = el.stage.getBoundingClientRect().width || 360;
    const { full } = await stormIn(el, Math.max(0, sw - 90), 0, pick(q.key ? SAYS_STEP : SAYS_MC));
    if (full) { cur.rage++; toast('FULL RAGE! Your charge came back.', 1800); }
    if (q.key) { scratch(true); writeStep(q.step); }
    else {
      const wrong = [0, 1, 2, 3].filter(k => k !== q.ans).sort(() => Math.random() - .5).slice(0, 2);
      cur.out = wrong;
      wrong.forEach(k => el.answer.querySelector(`[data-c="${k}"]`).classList.add('out'));
    }
    stormOut(el);
  } finally { busy = false; save(); el.rage.classList.toggle('empty', !cur.rage); el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage)); }
}

// ---- scratch paper ----
let ctx = null, tool = 'pen', last = null;
function setupPaper() {
  ctx = null; tool = 'pen';
  const cv = el.cv;
  cv.addEventListener('pointerdown', e => { if (!ctx) sizePaper(); last = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!last || !ctx) return;
    const p = pos(e);
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.lineWidth = tool === 'eraser' ? 26 : 3.2;
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  });
  const up = () => { last = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function pos(e) { const b = el.cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
function sizePaper() {
  const b = el.cv.getBoundingClientRect(), w = b.width || 360, h = b.height || 280, dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.cv.width = Math.round(w * dpr); el.cv.height = Math.round(h * dpr);
  ctx = el.cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a3a8a';
}
function clearPaper() { if (ctx) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, el.cv.width, el.cv.height); ctx.restore(); } }
function scratch(open) {
  if (open === el.sc.classList.contains('open')) return;
  el.sc.classList.toggle('open', open);
  root.querySelector('[data-a=scratch]').classList.toggle('on', open);
  if (open) { sfx.tap(); requestAnimationFrame(() => { if (!ctx) sizePaper(); }); }
}
function scratchTool(t) {
  sfx.tap();
  if (t === 'close') return scratch(false);
  if (t === 'clear') return clearPaper();
  tool = t;
  el.sc.querySelectorAll('[data-s=pen],[data-s=eraser]').forEach(b => b.classList.toggle('on', b.dataset.s === t));
}
function writeStep(step) {
  if (!ctx) sizePaper();
  const w = (el.cv.getBoundingClientRect().width || 360) - 24, words = String(step).replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').split(' ');
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#c0301e'; ctx.font = 'italic 700 18px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif';
  let line = '', y = 30;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, 12, y); y += 24; line = wd; } else line = t; }
  if (line) ctx.fillText(line, 12, y);
  ctx.restore();
}

// ---- pictures: triangles, parabolas, shaded areas ----
const plain = s => String(s).replace(/<span class="ov">(.*?)<\/span>/g, '$1').replace(/<[^>]+>/g, '');
function figSvg(f) {
  const T = (x, y, s, a = 'middle', cls = '') => s === '' || s === undefined ? '' : `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${plain(s)}</text>`;
  if (f.kind === 'tri') {
    return `<svg viewBox="0 0 230 140" class="figsvg">
      <path d="M30 118 L196 118 L30 20 Z" class="tri"/><path d="M30 104 h14 v14" class="thin"/>
      ${f.ang ? '<path d="M168 118 A 28 28 0 0 1 172 104" class="thin"/>' : ''}
      ${T(22, 74, f.v, 'end')}${T(113, 136, f.h)}${T(122, 60, f.hyp, 'start')}${T(158, 110, f.ang, 'end', 'ang')}</svg>`;
  }
  const W = 230, H = 140, P = 14;
  let xs, ys, curve, shade = '';
  if (f.kind === 'parab') {
    xs = [f.h - 3.5, f.h + 3.5];
    curve = x => f.s * (x - f.h) ** 2 + f.k;
  } else {
    const g = FN[f.fn], span = f.hi - f.lo;
    xs = [Math.min(0, f.lo - span * .15), f.hi + span * .2];
    curve = x => g(Math.max(x, f.fn === 'inv' ? .25 : -1e9), f.p);
  }
  const pts = []; for (let k = 0; k <= 60; k++) { const x = xs[0] + (xs[1] - xs[0]) * k / 60; pts.push([x, curve(x)]); }
  const yv = pts.map(p => p[1]).concat(0);
  ys = [Math.min(...yv), Math.max(...yv)]; const pad = (ys[1] - ys[0]) * .12 || 1; ys = [ys[0] - pad, ys[1] + pad];
  const X = x => P + (x - xs[0]) / (xs[1] - xs[0]) * (W - 2 * P), Y = y => H - P - (y - ys[0]) / (ys[1] - ys[0]) * (H - 2 * P);
  const path = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(' ');
  if (f.kind === 'area') {
    const sp = []; for (let k = 0; k <= 40; k++) { const x = f.lo + (f.hi - f.lo) * k / 40; sp.push(`L${X(x).toFixed(1)} ${Y(curve(x)).toFixed(1)}`); }
    shade = `<path d="M${X(f.lo).toFixed(1)} ${Y(0).toFixed(1)} ${sp.join(' ')} L${X(f.hi).toFixed(1)} ${Y(0).toFixed(1)} Z" class="shade"/>`;
  }
  const axX = ys[0] < 0 && ys[1] > 0 ? `<path d="M${P} ${Y(0)} H${W - P}" class="axis"/>` : '';
  const axY = xs[0] <= 0 && xs[1] >= 0 ? `<path d="M${X(0)} ${P} V${H - P}" class="axis"/>` : '';
  const dot = f.kind === 'parab' ? `<circle cx="${X(f.h)}" cy="${Y(f.k)}" r="4" class="dot"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" class="figsvg">${shade}${axX}${axY}<path d="${path}" class="curve"/>${dot}</svg>`;
}

function menu() {
  sfx.tap();
  sheet(`<h2>Brain Rage</h2>
    <button class="big" data-m="deck">Pick another deck</button>
    <button class="big ghost" data-m="restart">Start this round over</button>`, sh => {
    sh.querySelector('[data-m=deck]').onclick = () => { closeSheet(true); pickDeck(); };
    sh.querySelector('[data-m=restart]').onclick = () => { closeSheet(true); start(cur.deck, cur.lv); };
  });
}

async function finish() {
  const { deck, lv, right } = cur, L = levelById(lv), g = G();
  const beans = 1 + (right >= 7 ? 1 : 0) + (right >= 9 ? 1 : 0), ducks = L.ducks + (beans === 3 ? 1 : 0);
  g.best[deck][lv] = Math.max(g.best[deck][lv], beans);
  S.ducks += ducks; g.cur = null; save();
  el.dots.forEach((d, k) => { d.className = cur.done[k] ? 'ok' : 'no'; });
  await wait(300);
  if (!el.card.isConnected) return;
  const up = LEVELS[LEVELS.indexOf(L) + 1];
  winCard(root, {
    title: right === ROUND ? 'Perfect brain!' : right >= 7 ? 'Brain Rage!' : 'Good warm-up!',
    line: `${right} of ${ROUND} right`, beans, ducks,
    next: up && right >= 7 ? () => start(deck, up.id) : null, nextLabel: up ? `Try ${up.name}` : '',
    again: () => start(deck, lv), againLabel: 'Play again',
    home: () => goHome(),
  });
}

export const brainThumb = () => tilePic('brain');

