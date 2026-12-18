// Picture Rage checks: every picture solves by line logic (so it has one answer), then a
// headless play-through of the real page. DR3_DEPS=/path/with/node_modules node test/picture.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { PICS, PACKS, COLORS, shape } from '../js/picture/pics.js';
import { cluesOf, solve, lineSolve, nextStep } from '../js/picture/solver.js';

let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

// ---- the line solver ----
ok(JSON.stringify(lineSolve([3], [-1, -1, -1, -1])) === '[-1,1,1,-1]', 'line solver finds overlap squares');
ok(JSON.stringify(lineSolve([1, 1], [-1, -1, -1])) === '[1,0,1]', 'line solver fits 1 1 in 3');
ok(lineSolve([2], [1, 0, 1]) === null, 'line solver spots an impossible line');

// ---- every picture ----
const ids = new Set();
for (const p of PICS) {
  const { w, h, sol } = shape(p);
  const rowsOk = p.art.every(r => r.length === w) && [...p.art.join('')].every(ch => ch === '.' || COLORS[ch]);
  const r = solve(w, h, cluesOf(sol, w, h));
  const good = rowsOk && r.solved && r.state.every((v, i) => v === sol[i]) && w <= 15 && h <= 15 && PACKS.some(k => k.id === p.pack) && !ids.has(p.id) && p.fact;
  ids.add(p.id);
  if (!good) ok(false, `${p.id} (${w}x${h}) must solve by line logic with known colours`);
}
ok(true, `${PICS.length} pictures checked`);
for (const pk of PACKS) ok(PICS.filter(p => p.pack === pk.id).length >= 6, `${pk.name} has at least 6 pictures`);
ok(PICS[0].pack === 'math' && PICS[0].art.length === 5, 'first picture is a small math one');

// Rage steps alone solve every picture with no wrong squares
let rageOk = true;
for (const p of PICS) {
  const { w: W, h: H, sol: s } = shape(p), c = cluesOf(s, W, H), st = new Array(W * H).fill(-1);
  for (let n = 0; n < 400; n++) { const step = nextStep(W, H, c, st); if (!step) break; for (const x of step.cells) { if (x.v !== s[x.i]) rageOk = false; st[x.i] = x.v; } }
  if (st.some(v => v === -1)) rageOk = false;
}
ok(rageOk, 'Rage steps alone solve every picture with no wrong squares');

// ---- play-through ----
const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
const { JSDOM } = req('jsdom');
const { createCanvas } = req('@napi-rs/canvas');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/?debug', pretendToBeVisual: true });
const w = dom.window;
w.HTMLCanvasElement.prototype.getContext = function () { if (!this._c) this._c = createCanvas(this.width || 300, this.height || 150); return this._c.getContext('2d'); };
w.HTMLCanvasElement.prototype.toDataURL = function () { return this._c ? this._c.toDataURL() : 'data:,'; };
for (const k of ['window', 'document', 'localStorage', 'navigator', 'location', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Event']) {
  try { globalThis[k] = k === 'window' ? w : w[k]; } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
const errors = [];
w.addEventListener('error', e => errors.push(String(e.error || e.message)));
process.on('unhandledRejection', e => errors.push('rejection: ' + e));
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const ev = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
const cell = i => $$('.pgrid .pc')[i];
const stroke = list => { ev(cell(list[0]), 'pointerdown'); for (const i of list.slice(1)) ev(cell(i), 'pointermove'); w.dispatchEvent(new w.Event('pointerup')); };
const tool = a => $(`[data-a="${a}"]`).click();

await import('../js/main.js');
(await import('../js/rage.js')).RAGE.ms = 60; // the tap-to-charge window, shortened for tests
const { S } = w.__dr3;

ok(!$('[data-game="picture"]').classList.contains('soon'), 'Picture Rage tile is ready');
$('[data-game="picture"]').click();
ok(!$('#sheet').classList.contains('hidden') && $$('#sheet .thumb').length === PICS.length, 'tile opens the album with every picture');
ok($$('#sheet .pack').length === PACKS.length, 'album groups pictures by pack');
$('#sheet [data-p="plus"]').click();
ok($('.picture') && $$('.pgrid .pc').length === 25, 'Plus opens as a 5x5 grid');
ok($$('.pgrid .clue.rc').length === 5 && $$('.pgrid .clue.cc').length === 5, 'row and column numbers are shown');
ok($$('.picture button').length <= 6, `play screen has few buttons (${$$('.picture button').length})`);
const g = S.picture.games.plus, first = cell(0);

// drag across the middle row fills it, and its numbers fade
stroke([10, 11, 12, 13, 14]);
ok([10, 11, 12, 13, 14].every(i => g.cells[i] === 1 && cell(i).classList.contains('f')), 'dragging fills a whole row');
ok($$('.pgrid .clue.rc')[2].classList.contains('done'), 'finished row numbers fade');
// a wrong fill turns into a cross and counts a mistake
stroke([0]);
ok(g.cells[0] === 2 && g.mistakes === 1, 'wrong square shows a cross and counts a mistake');
tool('undo');
ok(g.cells[0] === 0, 'undo takes it back');
tool('cross'); stroke([1]);
ok(g.cells[1] === 2 && $('[data-a="cross"]').classList.contains('on'), 'cross mode marks a square');
tool('fill');
const before = g.cells.filter(v => v).length;
tool('rage'); await wait(900);
ok(g.rage === 2 && g.cells.filter(v => v).length > before, 'Rage filled in a line and used a charge');
ok(cell(0) === first, 'grid squares are the same elements after many moves');

// finish it
const { sol } = shape(PICS[0]);
const ducks0 = S.ducks;
sol.forEach((v, i) => { if (v && g.cells[i] !== 1) stroke([i]); });
await wait(800);
ok(g.won && $('.pgrid.reveal'), 'solving colours the picture in');
await wait(1500);
ok(!$('.win') && $('.admire'), 'the finished picture stays on screen for a few seconds first');
await wait(2800);
ok($('.win') && /Plus!/.test($('.win').textContent), 'win card names the picture');
ok(S.ducks === ducks0 + 1 && S.picture.done.plus, `ducks added (${S.ducks - ducks0}) and picture marked done`);
const saved = JSON.parse(localStorage.getItem('dr3-save-v1'));
ok(saved.picture.done.plus && !saved.picture.games.plus, 'finished picture is saved');
$('[data-w="next"]').click();
ok(S.picture.at === 'times' && $$('.pgrid .pc').length === 49, 'Next picture opens the next math picture');

// progress is kept per picture and home offers Continue
stroke([0]);
tool('back');
ok(/Picture Rage/.test($('.cont').textContent), 'home offers Continue for the picture');
$('[data-go="picture"]').click();
ok($('.picture') && S.picture.games.times.cells[0] === 1, 'Continue brings back the same squares');
tool('menu'); $('[data-m="album"]').click();
ok($('#sheet .thumb.done[data-p="plus"]'), 'album shows Plus as done');
$('#sheet [data-p="cat"]').click();
ok(S.picture.at === 'cat' && S.picture.games.times.cells[0] === 1, 'switching pictures keeps the other one\'s progress');

ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
console.log(fail ? `${fail} Picture Rage checks failed` : 'all Picture Rage checks passed');
process.exit(fail ? 1 : 0);
