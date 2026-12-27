// Brain Rage: short math rounds with Queen L's decks, scratch paper one tap away,
// formula hints for a duck, and Dacius stomping out wrong answers when she taps Rage.
import { S, save } from '../save.js';
import { DECKS, LEVELS, deckById, levelById, makeRound, FN, ROUND } from './engine.js';
import { iconPic, flamePic, beanPic, tilePic, duckPic, heroPic, img } from '../art.js';
import { hintFor, hintHtml, HINT_COST } from './hints.js';
import { sfx, buzz } from '../audio.js';
import { toast, sheet, closeSheet } from '../ui.js';
import { stormIn, stormOut, walkIn, flash, actorHtml, helperName, winCard, pick, wait, buyRage, won, holdCur, unholdCur } from '../cafe.js';
import { daySeed, dayNum, dayLabel } from '../daily.js';
import { rng } from '../rng.js';
import { today } from '../save.js';

const CHARGES = 2;
// The weekly fake-out timer: after this long on a calculus question (tests shorten it).
export const BRAIN = { prankMs: 120000 };
const DECK_CLS = { numbers: 'chill', algebra: 'warm', trig: 'spicy', calc: 'rage', history: 'daily' };
const SAYS_MC = ["Says here that two of those options are frauds. Sorted.", "Let's shelve the wrong answers. Two left!", "I counted twice. These two don't belong."];
const SAYS_STEP = ["I've written the first step. One step at a time.", "Scratch paper: the finest tool since card sleeves.", "Here, I sorted the numbers into a better order."];
const RIGHT = ['Right!', 'Nailed it!', 'Big brain!', 'Yes!'];

let root = null, goHome = null, el = {}, cur = null, busy = false, typed = '', pad = null, prankT = null, pranking = false;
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
export function brainInfo() { const c = S.brain.cur; return `${c.daily ? 'Daily' : deckById(c.deck).name} · ${levelById(c.lv).name} · ${c.i + 1}/${ROUND}`; }
// Today's daily round: a Warm-up from a deck that changes every day, the same questions all day.
export const dailyDeck = (d = today()) => DECKS[dayNum(d) % DECKS.length].id;

export function openBrain(container, home, opts = {}) {
  root = container; goHome = home;
  G();
  if (opts.daily) { const g = G(); if (!(g.cur && g.cur.daily === today())) { holdCur(g); start(dailyDeck(), 'w', today()); } else show(); }
  else if (opts.deck) start(opts.deck, opts.lv || 'w');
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
function start(deck, lv, daily = null) {
  G().cur = { deck, lv, daily, qs: makeRound(deck, lv, daily ? rng(daySeed('brain', daily)) : Math.random), i: 0, right: 0, rage: CHARGES, picked: null, out: [], hints: [] };
  show();
}
function show() {
  cur = G().cur; cur.hints = cur.hints || []; S.last = 'brain'; save();
  busy = false; pranking = false; build(); drawQ();
}

function build() {
  root.innerHTML = `
  <div class="scr brain">
    <header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>Brain Rage <small>${cur.daily ? `Daily, ${dayLabel(cur.daily)}` : `${deckById(cur.deck).name} · ${levelById(cur.lv).name}`}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>
    <div class="qdots">${'<i></i>'.repeat(ROUND)}</div>
    <div class="pstage bstage">
      <div class="qcard"><small class="topic"></small><div class="qq"></div><div class="fig"></div></div>
      ${actorHtml}
    </div>
    <div class="aw"><div class="answer"></div><div class="feedback hidden"><p></p></div></div>
    <div class="tools ${deckById(cur.deck).makers ? 't3' : 't2'}">
      <button class="tb" data-a="scratch">${img(iconPic('pencil'), 26, 26)}<span>Scratch</span></button>
      ${deckById(cur.deck).makers ? `<button class="tb hint" data-a="hint">${img(iconPic('bulb'), 26, 26)}<span>Hint</span><i class="cost">${img(duckPic(18), 16, 16)}${HINT_COST}</i></button>` : ''}
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips">${'<b></b>'.repeat(CHARGES)}</i></button>
      <button class="tb nextb" data-a="next">${img(iconPic('back'), 26, 26)}<span>Next</span></button>
    </div>
    <div class="scratch">
      <div class="sbar">
        <button class="sb on" data-s="pen">${img(iconPic('pencil'), 24, 24)}</button>
        <button class="sb" data-s="eraser">${img(iconPic('eraser'), 24, 24)}</button>
        <button class="sb" data-s="clear">Clear</button>
        <button class="sb" data-s="close">Done</button>
      </div>
      <div class="swrap"><div class="spaper"><canvas></canvas></div><div class="srail" aria-label="Scroll the paper"><b></b></div></div>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.bstage'), card: q('.qcard'), topic: q('.topic'), qq: q('.qq'), fig: q('.fig'), answer: q('.answer'), fb: q('.feedback'), fbp: q('.feedback p'),
    dots: [...root.querySelectorAll('.qdots i')], actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pips: [...root.querySelectorAll('.pips b')],
    sc: q('.scratch'), cv: q('.scratch canvas'), sp: q('.spaper'), rail: q('.srail'), thumb: q('.srail b'), hint: q('[data-a=hint]'), scr: q('.scr'), tools: q('.tools'), next: q('.nextb') };
  root.querySelector('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-c],[data-k],[data-s]'); if (!b) return;
    if (b.dataset.c !== undefined) return choose(+b.dataset.c);
    if (b.dataset.k !== undefined) return key(b.dataset.k);
    if (b.dataset.s !== undefined) return scratchTool(b.dataset.s);
    const a = b.dataset.a;
    if (a === 'back') { stopPrank(); save(); goHome(); }
    else if (a === 'menu') menu();
    else if (a === 'hint') hint();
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
  else { el.fb.classList.add('hidden'); el.tools.classList.remove('answered'); }
  el.rage.classList.toggle('empty', !cur.rage);
  el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage));
  hintButton();
  clearPaper();
  armPrank();
  fitEq();
}
// Shrink a long equation until it fits its line, so it never wraps or spills.
function fitEq() {
  requestAnimationFrame(() => el.qq.querySelectorAll('.eq').forEach(e => {
    let f = 1.05; e.style.fontSize = '';
    while (e.scrollWidth > e.clientWidth + 1 && f > .6) { f -= .05; e.style.fontSize = f + 'em'; }
  }));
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
  stopPrank(); save(); reveal(true);
}
function reveal(fresh) {
  const q = cur.qs[cur.i], right = cur.done[cur.i];
  if (q.key) { pad.textContent = String(cur.picked).replace('-', '−'); pad.parentNode.classList.add(right ? 'right' : 'wrong'); }
  else el.answer.querySelectorAll('.ch').forEach((b, k) => { b.classList.toggle('right', k === q.ans); b.classList.toggle('wrong', k === cur.picked && !right); b.disabled = true; });
  const shown = q.key ? String(q.a).replace('-', '−') : q.choices[q.ans];
  el.fbp.innerHTML = `<b class="${right ? 'yes' : 'no'}">${right ? pick(RIGHT) : `Not quite. It’s ${shown}.`}</b> <span>${q.why}</span>`;
  el.fb.classList.remove('hidden');
  el.tools.classList.add('answered');
  el.next.querySelector('span').textContent = cur.i === ROUND - 1 ? 'My score' : 'Next';
  el.fb.scrollTop = 0;
  if (fresh) { el.fb.classList.remove('pop'); el.fb.offsetWidth; el.fb.classList.add('pop'); el.next.classList.remove('pop'); el.next.offsetWidth; el.next.classList.add('pop'); }
}
function next() {
  if (cur.picked === null) return;
  sfx.tap();
  stopPrank();
  scratch(false);
  cur.i++; cur.picked = null; cur.out = [];
  save();
  if (cur.i >= ROUND) return finish();
  drawQ();
}

// ---- Rage: 2 per round ----
async function rage() {
  if (busy || pranking) return;
  const q = cur.qs[cur.i];
  if (cur.picked !== null) { toast('Save Rage for the next question.'); return; }
  if (!cur.rage) { buyRage(() => { cur.rage = 1; save(); el.rage.classList.remove('empty'); el.pips.forEach((p, k) => p.classList.toggle('on', k < cur.rage)); rage(); }); return; }
  if (!q.key && cur.out.length) { toast(`${helperName('brain')} already helped here.`); return; }
  busy = true; cur.rage--; cur.raged = true;
  try {
    const sw = el.stage.getBoundingClientRect().width || 360;
    const { full } = await stormIn(el, Math.max(0, sw - 90), 0, pick(q.key ? SAYS_STEP : SAYS_MC));
    if (q.key && !el.scr.isConnected) { cur.rage++; return; } // she left: no paper to write on, so the Rage comes back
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
// One finger (or a pencil) writes. Two fingers drag the paper up and down, and so does the rail
// on the right edge, so the page never moves while she is writing on it.
let ctx = null, tool = 'pen', last = null, pend = null, pendT = null;
const touches = new Map();
let pan = null;
function setupPaper() {
  ctx = null; tool = 'pen'; touches.clear(); pan = null; last = null; pend = null;
  const cv = el.cv, sp = el.sp;
  const avgY = () => { let t = 0; for (const p of touches.values()) t += p.y; return t / touches.size; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!ctx) sizePaper();
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size >= 2) {
      // a second finger: this is a scroll, so drop the stroke that just started
      last = null; pend = null; clearTimeout(pendT);
      pan = { y: avgY(), top: sp.scrollTop };
      return;
    }
    last = pos(e);
    // hold the first few points back a moment, in case a second finger is on its way
    pend = [last]; clearTimeout(pendT);
    pendT = setTimeout(flushPend, e.pointerType === 'touch' ? 70 : 0);
  });
  cv.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pan) { sp.scrollTop = pan.top - (avgY() - pan.y); railSync(); return; }
    if (!last || !ctx) return;
    const p = pos(e);
    if (pend) { pend.push(p); return; }
    line(last, p); last = p;
  });
  const up = e => {
    touches.delete(e.pointerId);
    if (pend && !pan) flushPend();
    if (!touches.size) pan = null;
    last = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  sp.addEventListener('scroll', railSync, { passive: true });
  // the rail: tap or drag anywhere on it to move the paper
  const railTo = e => {
    const b = el.rail.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientY - b.top) / (b.height || 1)));
    sp.scrollTop = f * (sp.scrollHeight - sp.clientHeight); railSync();
  };
  let railing = false;
  el.rail.addEventListener('pointerdown', e => { e.preventDefault(); railing = true; try { el.rail.setPointerCapture(e.pointerId); } catch (_) {} railTo(e); });
  el.rail.addEventListener('pointermove', e => { if (railing) railTo(e); });
  const railUp = () => { railing = false; };
  el.rail.addEventListener('pointerup', railUp); el.rail.addEventListener('pointercancel', railUp);
}
function flushPend() {
  clearTimeout(pendT);
  if (!pend) return;
  const pts = pend; pend = null;
  if (!ctx) return;
  if (pts.length === 1) { line(pts[0], { x: pts[0].x + .01, y: pts[0].y }); return; }
  for (let k = 1; k < pts.length; k++) line(pts[k - 1], pts[k]);
}
function line(a, b) {
  ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
  ctx.lineWidth = tool === 'eraser' ? 26 : 3.2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function pos(e) { const b = el.cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
// The paper is a tall page (about three screens) inside a window that scrolls.
export const PAPER = { screens: 3, min: 1500, max: 2600 };
function sizePaper() {
  const w = el.sp.clientWidth || 340, view = el.sp.clientHeight || 300, dpr = Math.min(window.devicePixelRatio || 1, 2);
  const h = Math.round(Math.min(PAPER.max, Math.max(PAPER.min, view * PAPER.screens)));
  el.cv.style.height = h + 'px';
  el.cv.width = Math.round(w * dpr); el.cv.height = Math.round(h * dpr);
  ctx = el.cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a3a8a';
  railSync();
}
function railSync() {
  const sp = el.sp, max = sp.scrollHeight - sp.clientHeight;
  const vis = sp.scrollHeight ? sp.clientHeight / sp.scrollHeight : 1;
  el.thumb.style.height = Math.max(12, vis * 100) + '%';
  el.thumb.style.top = (max > 0 ? sp.scrollTop / max * (100 - Math.max(12, vis * 100)) : 0) + '%';
}
function clearPaper() {
  if (ctx) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, el.cv.width, el.cv.height); ctx.restore(); }
  if (el.sp) { el.sp.scrollTop = 0; railSync(); }
}
// Opening the paper slides the question up to the top so it stays readable, and gives the paper the rest.
function scratch(open) {
  if (open === el.sc.classList.contains('open')) return;
  el.scr.classList.toggle('scratching', open);
  el.sc.classList.toggle('open', open);
  root.querySelector('[data-a=scratch]').classList.toggle('on', open);
  if (open) { sfx.tap(); fitPaper(); if (!ctx) sizePaper(); }
  else el.sc.style.height = '';
}
function fitPaper() {
  const sr = el.scr.getBoundingClientRect(), cr = el.card.getBoundingClientRect();
  if (!sr.height) return;
  const room = sr.bottom - cr.bottom - 10;
  el.sc.style.height = Math.round(Math.max(sr.height * .55, room)) + 'px';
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
  const w = (el.sp.clientWidth || 340) - 24, words = String(step).replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').split(' ');
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#c0301e'; ctx.font = 'italic 700 18px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif';
  let line = '', y = el.sp.scrollTop + 30;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, 12, y); y += 24; line = wd; } else line = t; }
  if (line) ctx.fillText(line, 12, y);
  ctx.restore();
}

// ---- formula hints: 1 duck, then free for the rest of the round ----
function hintButton() {
  if (!el.hint) return;
  const h = hintFor(cur.qs[cur.i]);
  el.hint.classList.toggle('got', !!h && cur.hints.includes(h.id));
  el.hint.classList.toggle('none', !h);
}
function hint() {
  if (busy) return;
  const h = hintFor(cur.qs[cur.i]);
  sfx.tap();
  if (!h) { toast('No formula for this one. Trust your gut!'); return; }
  if (cur.hints.includes(h.id)) return showHint(h);
  if ((S.ducks || 0) < HINT_COST) { toast('A hint costs 1 duck. Finish a round to earn ducks.', 2600); return; }
  sheet(`<h2>Formula hint <small class="sub">${h.title}</small></h2>
    <p class="hintask">Spend ${HINT_COST} duck to see the formulas for this. They stay free for the rest of the round.</p>
    <button class="big" data-h="buy">${img(duckPic(26), 24, 24)} Unlock for ${HINT_COST} duck</button>
    <p class="hintask small">You have ${S.ducks} ${S.ducks === 1 ? 'duck' : 'ducks'}.</p>`, sh => {
    sh.querySelector('[data-h=buy]').onclick = () => {
      if ((S.ducks || 0) < HINT_COST) return;
      S.ducks -= HINT_COST; cur.hints.push(h.id); save();
      sfx.good(); hintButton(); showHint(h);
    };
  });
}
function showHint(h) {
  sheet(`${hintHtml(h)}<button class="big" data-h="ok">Got it</button>`, sh => { sh.querySelector('[data-h=ok]').onclick = () => { sfx.tap(); closeSheet(); }; });
}

// ---- the weekly fake-out timer ----
// Once a week, the first time she sits on a calculus question for 2 minutes, a timer pops up and
// shakes, Dacius runs in yelling to hurry, then blows the timer up: there was never a timer.
export function weekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
}
function armPrank() {
  stopPrank();
  if (cur.deck !== 'calc' || cur.picked !== null || G().prank === weekKey()) return;
  prankT = setTimeout(prank, BRAIN.prankMs);
}
function stopPrank() { clearTimeout(prankT); prankT = null; }
async function prank() {
  prankT = null;
  const card = el.card, q = cur && cur.qs[cur.i];
  if (!card || !card.isConnected || cur.picked !== null) return;
  if (busy) { prankT = setTimeout(prank, 2500); return; }
  pranking = true; G().prank = weekKey(); save();
  const reopen = el.sc.classList.contains('open');
  if (reopen) scratch(false);
  const t = document.createElement('div');
  t.className = 'ftimer'; t.innerHTML = '<b>0:30</b>';
  card.appendChild(t);
  let left = 30;
  const tick = setInterval(() => { left--; t.firstChild.textContent = `0:${String(Math.max(0, left)).padStart(2, '0')}`; sfx.note(); if (left <= 27) t.classList.add('panic'); }, 1000);
  try {
    await wait(1300);
    if (!card.isConnected) return;
    const sw = el.stage.getBoundingClientRect().width || 360;
    sfx.grr();
    await walkIn(el, Math.max(0, sw - 90), 0, 'dacius'); // the fake-out is always Dacius
    el.dac.src = heroPic('dacius', 'rage');
    el.say.textContent = 'Quick, hurry, do the maths!'; el.say.classList.add('left', 'show');
    await wait(2300);
    if (!card.isConnected) return;
    // KABOOM
    clearInterval(tick);
    sfx.stomp(); buzz([30, 30, 60]);
    t.classList.add('boom'); flash(el.stage);
    el.stage.classList.add('quake'); setTimeout(() => el.stage.classList.remove('quake'), 620);
    for (let k = 0; k < 10; k++) { const p = document.createElement('i'); p.className = 'shard'; p.style.setProperty('--a', (k * 36) + 'deg'); t.appendChild(p); }
    el.say.classList.remove('show');
    await wait(650);
    t.remove();
    el.dac.src = heroPic('dacius', 'happy');
    el.say.textContent = 'JK, there is no timer.'; el.say.classList.add('show');
    sfx.good();
    await stormOut(el, 2200);
  } finally {
    clearInterval(tick); if (t.isConnected) t.remove();
    pranking = false;
    if (reopen && card.isConnected && cur.qs[cur.i] === q) scratch(true);
  }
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
    sh.querySelector('[data-m=deck]').onclick = () => { stopPrank(); closeSheet(true); pickDeck(); };
    sh.querySelector('[data-m=restart]').onclick = () => { stopPrank(); closeSheet(true); start(cur.deck, cur.lv); };
  });
}

async function finish() {
  const { deck, lv, right, daily } = cur, L = levelById(lv), g = G();
  const beans = 1 + (right >= 7 ? 1 : 0) + (right >= 9 ? 1 : 0), ducks = L.ducks + (beans === 3 ? 1 : 0);
  if (!daily) g.best[deck][lv] = Math.max(g.best[deck][lv], beans);
  S.ducks += ducks; g.cur = null; if (daily) unholdCur(g); save();
  won('brain', { beans, rage: !!cur.raged, daily, ducks });
  el.dots.forEach((d, k) => { d.className = cur.done[k] ? 'ok' : 'no'; });
  await wait(300);
  if (!el.card.isConnected) return;
  const up = LEVELS[LEVELS.indexOf(L) + 1];
  winCard(root, {
    title: right === ROUND ? 'Perfect brain!' : right >= 7 ? 'Brain Rage!' : 'Good warm-up!',
    line: `${right} of ${ROUND} right`, beans, ducks,
    next: up && right >= 7 ? () => start(deck, up.id) : null, nextLabel: up ? `Try ${up.name}` : '',
    again: daily ? null : () => start(deck, lv), againLabel: 'Play again',
    home: () => goHome(),
  });
}

export const brainThumb = () => tilePic('brain');


// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openBrain, has: hasBrain, info: brainInfo };
