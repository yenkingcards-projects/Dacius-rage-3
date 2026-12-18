// Brain Rage checks: every question maker gives clean, correct answers with 4 different choices,
// then a headless play-through. DR3_DEPS=/path/with/node_modules node test/brain.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { DECKS, LEVELS, makeRound, FACTS, ROUND, answerOf } from '../js/brain/engine.js';
import { hintFor, hintHtml } from '../js/brain/hints.js';
import { rng } from '../js/rng.js';

let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const text = s => String(s).replace(/<[^>]+>/g, '');

// ---- engine ----
// equations always sit on their own line, never mixed into the words (Ben asked)
{
  const mathy = ['=', '∫<sub', 'lim<sub', '<sup', '<sub', 'class="fr"', '√', '∛', '×', '²', '³', '′', ' + ', ' − ', 'f(x)', 'dy/dx'];
  const mixed = new Set(); let eqs = 0;
  for (const d of DECKS) for (const L of LEVELS) for (let s = 1; s <= 40; s++) {
    for (const q of makeRound(d.id, L.id, rng(s * 131 + d.id.length * 7 + L.id.charCodeAt(0)))) {
      // pull out each equation block by walking span depth
      let out = '', i = 0, h = q.q;
      while (i < h.length) {
        if (h.startsWith('<span class="eq">', i)) {
          eqs++; let depth = 0;
          do { if (h.startsWith('<span', i)) depth++; else if (h.startsWith('</span>', i)) depth--; i++; } while (depth > 0 && i < h.length);
          i = h.indexOf('>', i - 1) + 1; out += ' ¶ ';
        } else out += h[i++];
      }
      const hit = mathy.find(m => out.includes(m));
      if (hit) mixed.add(`${d.id}/${q.topic}: "${hit}" in ${out.slice(0, 90)}`);
    }
  }
  ok(!mixed.size && eqs > 500, `every equation is on its own line (${eqs} equations checked)` + (mixed.size ? '\n  ' + [...mixed].slice(0, 12).join('\n  ') : ''));
}
let bad = [], n = 0, t0 = Date.now();
const isPrime = k => { for (let d = 2; d * d <= k; d++) if (k % d === 0) return false; return k > 1; };
const gcd = (a, b) => b ? gcd(b, a % b) : a;
for (const d of DECKS) for (const L of LEVELS) for (let s = 1; s <= 60; s++) {
  const round = makeRound(d.id, L.id, rng(s * 97 + d.id.length * 13 + L.id.charCodeAt(0)));
  if (round.length !== ROUND) bad.push(`${d.id}/${L.id} round has ${round.length}`);
  for (const q of round) {
    n++;
    const all = [q.q, q.why, q.step, ...(q.choices || []), q.a].join(' ');
    if (/NaN|undefined|Infinity|null|\[object/.test(all)) { bad.push(`${d.id}/${L.id} junk: ${text(q.q)}`); continue; }
    if (q.key) { if (!Number.isInteger(q.a)) bad.push(`${d.id} keypad answer not whole: ${text(q.q)}`); }
    else if (!(q.choices.length === 4 && new Set(q.choices).size === 4 && q.ans >= 0 && q.ans < 4)) bad.push(`${d.id}/${L.id} choices: ${text(q.q)} -> ${q.choices.map(text)}`);
    const m = q.meta;
    if (!m) continue;
    if ('b' in m && 'a' in m && q.topic === 'Times tables' && q.a !== m.a * m.b) bad.push('times');
    if ('p' in m && q.topic === 'Primes' && !(isPrime(m.p) && q.choices.filter(c => isPrime(+c)).length === 1)) bad.push('primes: ' + q.choices);
    if ('g' in m && gcd(m.A, m.B) !== m.g) bad.push('gcf');
    if ('l' in m && m.l !== m.a * m.b / gcd(m.a, m.b)) bad.push('lcd');
    if ('N' in m && m.fs.reduce((x, y) => x * y, 1) !== m.N) bad.push('factor');
    if (m.L) { const x = q.a, l = m.L[0] * x + m.L[1], r = m.R[0] * x + m.R[1]; if (l !== r) bad.push(`solve: ${text(q.q)} x=${x}`); }
    if ('q' in m && 'p' in m && q.topic.startsWith('Roots')) { const s = m.p + m.q, pr = m.p * m.q; for (const x of [m.p, m.q]) if (x * x - s * x + pr !== 0) bad.push('quad'); }
    if ('c' in m && q.topic.startsWith('Pyth') && m.a * m.a + m.b * m.b !== m.c * m.c) bad.push('pyth');
  }
}
ok(!bad.length, `${n} questions across ${DECKS.length} decks and 3 levels are clean and correct (${Date.now() - t0} ms)` + (bad.length ? '\n  ' + [...new Set(bad)].slice(0, 12).join('\n  ') : ''));
ok(FACTS.length >= 20 && ['w', 'c', 'b'].every(l => FACTS.filter(f => f.lv === l).length >= 6), 'math history has at least 6 facts per level');
// variety: no question or answer twice in a round, and no answer showing up too often overall
// (Ben saw lots of look-alike triangle questions and a lot of 54s)
{
  const dupes = [], heavy = [], topics = new Set();
  for (const d of DECKS) for (const L of LEVELS) {
    const cnt = {}; let total = 0;
    for (let s = 1; s <= 200; s++) {
      const round = makeRound(d.id, L.id, rng(s * 31 + 7)), qs = round.map(q => text(q.q)), as = round.map(q => String(answerOf(q)));
      if (new Set(qs).size < qs.length) dupes.push(`${d.id}/${L.id} repeats a question`);
      if (d.id !== 'history' && new Set(as).size < as.length) dupes.push(`${d.id}/${L.id} repeats an answer`);
      for (const q of round) { const a = text(answerOf(q)); cnt[a] = (cnt[a] || 0) + 1; total++; if (d.id === 'trig') topics.add(q.topic); }
    }
    if (d.id === 'history') continue;
    const [a, c] = Object.entries(cnt).sort((x, y) => y[1] - x[1])[0];
    if (c / total > .09) heavy.push(`${d.id}/${L.id}: "${a}" is ${(100 * c / total).toFixed(1)}% of answers`);
    if (d.id === 'calc' && L.id === 'b' && (cnt['54'] || 0) / total > .03) heavy.push(`calc/b: 54 is ${(100 * cnt['54'] / total).toFixed(1)}%`);
  }
  ok(!dupes.length, 'no round repeats a question, or an answer in a math deck' + (dupes.length ? ': ' + [...new Set(dupes)].slice(0, 4).join(', ') : ''));
  ok(!heavy.length, 'no answer comes up more than 9% of the time in any deck' + (heavy.length ? ': ' + heavy.join(', ') : ''));
  ok(topics.size >= 10, `Triangles and Trig mixes ${topics.size} kinds of question`);
}
// every question topic has a formula hint (Math History has none)
{
  const missing = new Set(); let junk = 0;
  for (const d of DECKS) for (const L of LEVELS) for (let s = 1; s <= 40; s++) for (const q of makeRound(d.id, L.id, rng(s))) {
    const h = hintFor(q);
    if (d.id === 'history') { if (h) missing.add('history has a hint'); continue; }
    if (!h) missing.add(q.topic); else if (/undefined|NaN|null/.test(hintHtml(h))) junk++;
  }
  ok(!missing.size && !junk, 'every math topic has a clean formula hint' + (missing.size ? ': missing ' + [...missing].join(', ') : ''));
  const uc = hintFor({ topic: 'Trig values' });
  ok(uc && /<svg/.test(uc.fig) && (uc.fig.match(/class="dot"/g) || []).length === 16, 'the trig values hint draws a unit circle with 16 angles');
  ok(/SOH CAH TOA/.test(hintFor({ topic: 'SOHCAHTOA' }).title), 'the SOHCAHTOA hint shows the triangle rules');
}
const r1 = makeRound('algebra', 'b', rng(5));
ok(r1[0].lv === 'c' && r1[1].lv === 'c' && r1.slice(2).every(q => q.lv === 'b'), 'each round opens with 2 easier questions');

// ---- play-through ----
const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
const { JSDOM } = req('jsdom');
const { createCanvas } = req('@napi-rs/canvas');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/?debug', pretendToBeVisual: true });
const w = dom.window;
w.HTMLCanvasElement.prototype.getContext = function () { if (!this._c) this._c = createCanvas(this.width || 300, this.height || 150); return this._c.getContext('2d'); };
if (!w.PointerEvent) w.PointerEvent = class extends w.MouseEvent {}; // jsdom has no PointerEvent
w.HTMLCanvasElement.prototype.toDataURL = function () { return this._c ? this._c.toDataURL() : 'data:,'; };
for (const k of ['window', 'document', 'localStorage', 'navigator', 'location', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Event']) {
  try { globalThis[k] = k === 'window' ? w : w[k]; } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
const errors = [];
w.addEventListener('error', e => errors.push(String(e.error || e.message)));
process.on('unhandledRejection', e => errors.push('rejection: ' + e));
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(res => setTimeout(res, ms));

await import('../js/main.js');
(await import('../js/rage.js')).RAGE.ms = 60; // the tap-to-charge window, shortened for tests
const { S } = w.__dr3;
ok(!!$('[data-game="brain"]'), 'Brain Rage tile is on the Brain Brews shelf');

// open from the tile: deck sheet, then level sheet
$('[data-game="brain"]').click();
ok($$('#sheet [data-deck]').length === 5, 'tapping the tile shows 5 decks');
$('#sheet [data-deck="numbers"]').click();
ok($$('#sheet [data-lv]').length === 3, 'a deck shows 3 levels');
$('#sheet [data-lv="w"]').click();
ok(!!$('.brain .qcard') && S.brain.cur.qs.length === 10, 'a 10 question round starts');

// Rage on a multiple-choice question knocks out 2 wrong answers
const findMc = () => S.brain.cur.qs.findIndex((q, i) => i >= S.brain.cur.i && !q.key);
async function answer(right) {
  const c = S.brain.cur, q = c.qs[c.i];
  if (q.key) {
    const v = right ? q.a : q.a + 1;
    for (const ch of String(v)) $(`[data-k="${ch === '-' ? 'neg' : ch}"]`).click();
    $('[data-k="ok"]').click();
  } else $(`[data-c="${right ? q.ans : (q.ans + 1) % 4}"]`).click();
  await wait(20);
}
const ducks0 = S.ducks;
let rageTried = false, scratchTried = false;
for (let k = 0; k < 10; k++) {
  const c = S.brain.cur, q = c.qs[c.i];
  if (!q.key && !rageTried) {
    $('[data-a="rage"]').click(); await wait(2600);
    const out = $$('.ans .out');
    ok(out.length === 2 && !out.some(b => +b.dataset.c === q.ans), 'Rage knocks out 2 wrong answers, never the right one');
    rageTried = true;
  }
  if (q.key && !scratchTried) {
    $('[data-a="scratch"]').click();
    ok($('.scratch').classList.contains('open'), 'Scratch slides the paper up');
    const cv = $('.scratch canvas');
    cv.dispatchEvent(new w.PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    cv.dispatchEvent(new w.PointerEvent('pointermove', { clientX: 40, clientY: 30, bubbles: true }));
    cv.dispatchEvent(new w.PointerEvent('pointerup', { clientX: 40, clientY: 30, bubbles: true }));
    $('[data-s="close"]').click();
    ok(!$('.scratch').classList.contains('open'), 'Scratch slides back down');
    scratchTried = true;
  }
  await answer(k !== 3);
  ok($('.feedback') && !$('.feedback').classList.contains('hidden'), `question ${k + 1} shows ${k !== 3 ? 'right' : 'wrong'} feedback`);
  if (k === 0) {
    ok($('.feedback').parentNode === $('.aw') && $('.aw .answer'), 'the explanation lies over the answer area, so nothing moves');
    ok($('.tools').classList.contains('answered') && !!$('.tools .nextb') && $('.tools .nextb').nextElementSibling === null && $('.tools .rage').nextElementSibling === $('.tools .nextb'), 'Next takes the Rage button’s spot once answered');
    ok(!$('.feedback [data-a="next"]'), 'no Next button inside the explanation');
  }
  if (k === 9) ok(/score/.test($('.nextb span').textContent), 'the last Next says My score');
  $('[data-a="next"]').click(); await wait(20);
  if (k === 0) ok(!$('.tools').classList.contains('answered'), 'the next question brings Rage back');
}
await wait(700);
ok(!!$('.win') && /9 of 10/.test($('.win').textContent), 'the round ends with a score card: 9 of 10');
ok(S.ducks === ducks0 + 2 && S.brain.best.numbers.w === 3, 'Warm-up with 9 right: 3 beans and 2 ducks');
ok(S.brain.cur === null, 'the finished round is cleared');

// a round in progress shows on Continue
$('.win [data-w="home"]').click(); await wait(10);
w.__dr3.openBrain({ deck: 'calc', lv: 'b' }); await wait(10);
ok(!!$('.qcard'), 'Brainy Calculus opens');
$('[data-a="back"]').click(); await wait(10);
ok(/Brain Rage/.test($('.cont').textContent), 'the Continue card offers the Brain Rage round');

// ---- Rage needs only a few taps ----
const { RAGE } = await import('../js/rage.js');
ok(RAGE.need <= 5, `a FULL RAGE takes ${RAGE.need} taps`);

// ---- formula hints cost 1 duck, then stay free for the round ----
const game = await import('../js/brain/game.js');
w.__dr3.openBrain({ deck: 'trig', lv: 'w' }); await wait(10);
$('#toasts').innerHTML = '';
S.ducks = 0;
$('[data-a="hint"]').click();
ok($('#sheet').classList.contains('hidden') && /costs 1 duck/.test($('#toasts').textContent), 'with no ducks, Hint says it costs 1 duck');
S.ducks = 3;
$('[data-a="hint"]').click();
ok(!$('#sheet').classList.contains('hidden') && !!$('#sheet [data-h="buy"]'), 'Hint offers to unlock the formula for 1 duck');
$('#sheet [data-h="buy"]').click();
ok(S.ducks === 2 && !!$('#sheet .hint h3') && $('[data-a="hint"]').classList.contains('got'), 'unlocking spends 1 duck and shows the formulas');
$('#sheet [data-h="ok"]').click();
$('[data-a="hint"]').click();
ok(S.ducks === 2 && !!$('#sheet .hint') && !$('#sheet [data-h="buy"]'), 'opening the same hint again is free');
$('#sheet [data-h="ok"]').click();
ok(!$('[data-a="history"]') && !!$('.tools.t3'), 'the math decks show Scratch, Hint and Rage');
w.__dr3.openBrain({ deck: 'history', lv: 'w' }); await wait(10);
ok(!$('[data-a="hint"]') && !!$('.tools.t2'), 'Math History has no Hint button');

// ---- scratch paper: one finger writes, two fingers scroll, the rail scrolls ----
w.__dr3.openBrain({ deck: 'algebra', lv: 'w' }); await wait(10);
const pe = (el, type, id, x, y) => { const e = new w.PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }); Object.defineProperty(e, 'pointerId', { value: id }); Object.defineProperty(e, 'pointerType', { value: 'touch' }); el.dispatchEvent(e); };
$('[data-a="scratch"]').click();
ok($('.scr.brain').classList.contains('scratching') && $('.scratch').classList.contains('open'), 'opening scratch paper slides the question up');
const sp = $('.spaper'), cv2 = $('.spaper canvas');
let top = 0; // jsdom has no layout, so give the paper window a size
Object.defineProperty(sp, 'clientHeight', { get: () => 300 }); Object.defineProperty(sp, 'scrollHeight', { get: () => 1500 });
Object.defineProperty(sp, 'scrollTop', { get: () => top, set: v => { top = Math.max(0, Math.min(1200, v)); } });
ok(parseInt(cv2.style.height) >= 1500, 'the scratch paper is a tall page');
const inked = () => { const c = cv2.getContext('2d'), d = c.getImageData(0, 0, cv2.width, cv2.height).data; for (let k = 3; k < d.length; k += 4) if (d[k]) return true; return false; };
pe(cv2, 'pointerdown', 1, 20, 20); pe(cv2, 'pointermove', 1, 60, 80); pe(cv2, 'pointermove', 1, 90, 120); await wait(100); pe(cv2, 'pointermove', 1, 120, 140); pe(cv2, 'pointerup', 1, 120, 140);
ok(inked() && top === 0, 'one finger writes and the paper stays still');
$('[data-s="clear"]').click();
pe(cv2, 'pointerdown', 1, 50, 200); pe(cv2, 'pointermove', 1, 52, 200); pe(cv2, 'pointerdown', 2, 120, 200);
pe(cv2, 'pointermove', 1, 50, 100); pe(cv2, 'pointermove', 2, 120, 100); pe(cv2, 'pointerup', 1, 50, 100); pe(cv2, 'pointerup', 2, 120, 100);
await wait(100);
ok(top === 100, `two fingers drag the paper up (moved ${top}px)`);
ok(!inked(), 'a two-finger drag leaves no marks');
const rail = $('.srail');
rail.getBoundingClientRect = () => ({ top: 0, bottom: 300, height: 300, left: 0, right: 22, width: 22 });
pe(rail, 'pointerdown', 3, 10, 300); pe(rail, 'pointerup', 3, 10, 300);
ok(top === 1200, 'the rail on the side scrolls to the bottom of the page');
$('[data-s="clear"]').click();
ok(top === 0, 'Clear wipes the page and goes back to the top');
$('[data-s="close"]').click();
ok(!$('.scr.brain').classList.contains('scratching'), 'closing scratch paper brings the question back down');

// ---- the weekly fake-out timer on a calculus question ----
ok(game.weekKey(new Date(2026, 11, 17)) === '2026-12-14' && game.weekKey(new Date(2026, 11, 20)) === '2026-12-14' && game.weekKey(new Date(2026, 11, 21)) === '2026-12-21', 'the prank week starts on Monday');
game.BRAIN.prankMs = 60;
delete S.brain.prank;
w.__dr3.openBrain({ deck: 'algebra', lv: 'w' }); await wait(150);
ok(!$('.ftimer'), 'no fake timer outside Calculus');
w.__dr3.openBrain({ deck: 'calc', lv: 'w' }); await wait(150);
ok(!!$('.ftimer') && /0:/.test($('.ftimer').textContent), 'after the wait, a timer pops up on the calculus question');
await wait(2100);
ok(/Quick, hurry, do the maths!/.test($('.say').textContent) && $('.say').classList.contains('show'), 'Dacius runs over: "Quick, hurry, do the maths!"');
await wait(2500);
ok(!$('.ftimer') || $('.ftimer').classList.contains('boom'), 'Dacius blows up the timer');
await wait(700);
ok(/JK, there is no timer\./.test($('.say').textContent) && !$('.ftimer'), 'then says "JK, there is no timer."');
ok(S.brain.prank === game.weekKey(), 'the prank is used up for this week');
await wait(2800);
w.__dr3.openBrain({ deck: 'calc', lv: 'c' }); await wait(200);
ok(!$('.ftimer'), 'only once a week');
game.BRAIN.prankMs = 120000;

// every deck and level draws without errors
for (const d of DECKS) for (const L of LEVELS) { w.__dr3.openBrain({ deck: d.id, lv: L.id }); for (let k = 0; k < 10; k++) { await answer(true); $('[data-a="next"]').click(); } await wait(5); }
ok(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nall Brain Rage checks passed');
process.exit(0);
