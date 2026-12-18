// Brain Rage checks: every question maker gives clean, correct answers with 4 different choices,
// then a headless play-through. DR3_DEPS=/path/with/node_modules node test/brain.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { DECKS, LEVELS, makeRound, FACTS, ROUND } from '../js/brain/engine.js';
import { rng } from '../js/rng.js';

let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const text = s => String(s).replace(/<[^>]+>/g, '');

// ---- engine ----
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
  $('[data-a="next"]').click(); await wait(20);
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

// every deck and level draws without errors
for (const d of DECKS) for (const L of LEVELS) { w.__dr3.openBrain({ deck: d.id, lv: L.id }); for (let k = 0; k < 10; k++) { await answer(true); $('[data-a="next"]').click(); } await wait(5); }
ok(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nall Brain Rage checks passed');
process.exit(0);
