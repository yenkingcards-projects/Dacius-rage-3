// Coffee game checks: Pour Decisions levels are all solvable, Espresso Yourself slides right,
// then a headless play-through of both. DR3_DEPS=/path/with/node_modules node test/coffee.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { makeLevel, solve, canPour, pour, solved, CAP, FLAVOURS } from '../js/pour/engine.js';
import { slide, canMove, TIERS, DIFF_SET, parMoves } from '../js/shot/engine.js';

let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

// ---- Pour Decisions levels ----
let allGood = true, t0 = Date.now();
for (const d of ['decaf', 'drip', 'double', 'rage']) for (let lv = 1; lv <= 40; lv++) {
  const L = makeLevel(d, lv), again = makeLevel(d, lv);
  const counts = {}; L.mugs.flat().forEach(v => { counts[v] = (counts[v] || 0) + 1; });
  const path = solve(L.mugs);
  let m = L.mugs.map(x => x.slice()), legal = !!path;
  if (path) for (const [a, b] of path) { if (!canPour(m, a, b)) legal = false; pour(m, a, b); }
  if (!(legal && solved(m) && Object.values(counts).every(n => n === CAP) && L.n <= FLAVOURS.length && JSON.stringify(L.mugs) === JSON.stringify(again.mugs) && !solved(L.mugs))) { allGood = false; console.log('bad level', d, lv); }
}
ok(allGood, `160 Pour Decisions levels are solvable and the same every time (${Date.now() - t0} ms)`);
ok(makeLevel('decaf', 1).n === 3 && makeLevel('rage', 1).hidden, 'Decaf starts with 3 drinks, Full Rage hides layers');

// ---- Espresso Yourself sliding ----
const T = t => t ? { id: Math.random(), t } : null;
let r = slide([T(1), T(1), T(2), T(2), null, null, null, null, null, null, null, null, null, null, null, null], 4, 'left');
ok(r.grid[0].t === 2 && r.grid[1].t === 3 && !r.grid[2] && r.merged.length === 2, 'Bean+Bean and Grounds+Grounds merge on a left slide');
r = slide([T(1), T(1), T(1), null, ...new Array(12).fill(null)], 4, 'right');
ok(r.grid[3].t === 2 && r.grid[2].t === 1 && !r.grid[1], 'three in a row merge only the pair nearest the wall');
r = slide([T(2), T(1), T(2), T(1), ...new Array(12).fill(null)], 4, 'left');
ok(!r.moved, 'a full row with no pairs does not move');
ok(!canMove([1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1].map(T), 4), 'a checkerboard counter is stuck');
ok(Object.values(DIFF_SET).every(f => [1, 10, 30].every(lv => f(lv).target < TIERS.length)), 'every order is on the menu board');
ok(parMoves(5) > 16, 'par moves leave room to reach the order');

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
const wait = ms => new Promise(res => setTimeout(res, ms));
const tool = a => $(`[data-a="${a}"]`).click();

await import('../js/main.js');
const { S } = w.__dr3;
ok($$('.shelf').map(s => s.textContent).join(',') === 'Brain Brews,Sort and Merge', 'home shows the Brain Brews and Sort and Merge shelves');
ok(!$('[data-game="quack"]') && /Golden Grind/.test($('.brewing').textContent), 'unbuilt games are hidden, with one line about what is next');

// Pour Decisions
$('[data-game="pour"]').click();
ok($$('#sheet .lv').length === 4 && /Level 1/.test($('#sheet [data-d="decaf"]').textContent), 'difficulty picker shows 4 levels at Level 1');
$('#sheet [data-d="decaf"]').click();
let cur = S.pour.cur;
ok($('.pour') && $$('.mug').length === cur.mugs.length && cur.d === 'decaf' && cur.lv === 1, 'Decaf level 1 opens with every mug drawn');
const mugEls = $$('.mug'), first = mugEls[0];
// a wrong pour onto a different colour does nothing
const a0 = cur.mugs.findIndex(m => m.length), b0 = cur.mugs.findIndex((m, i) => i !== a0 && m.length && m[m.length - 1] !== cur.mugs[a0][cur.mugs[a0].length - 1]);
if (b0 >= 0) { const before = JSON.stringify(cur.mugs); mugEls[a0].click(); mugEls[b0].click(); ok(JSON.stringify(cur.mugs) === before, 'pouring onto another flavour is refused'); $$('.mug.up').forEach(m => m.click()); }
// pour into an empty mug, then undo
const e0 = cur.mugs.findIndex(m => !m.length);
mugEls[a0].click(); mugEls[e0].click();
ok(cur.mugs[e0].length > 0 && cur.hist.length === 1, 'tap, tap pours into an empty mug');
tool('undo');
ok(!cur.mugs[e0].length && !cur.hist.length, 'undo pours it back');
// Rage gives an extra mug
tool('rage'); await wait(900);
ok(cur.used && cur.mugs.length === mugEls.length + 1 && $$('.mug').length === cur.mugs.length, 'Rage adds Dacius\'s to-go cup');
// play the solver's answer
const path = solve(cur.mugs);
for (const [a, b] of path) { $$('.mug')[a].click(); $$('.mug')[b].click(); }
ok(cur.won, 'playing the answer wins the level');
await wait(900);
ok($('.win') && $$('.win .beans img').length === 3 && S.pour.lv.decaf === 2 && S.pour.best.decaf[1] >= 1, 'win card shows beans and Level 2 unlocks');
ok($$('.mug')[0] === first, 'mugs are the same elements the whole level');
$('[data-w="next"]').click();
ok(S.pour.cur && S.pour.cur.lv === 2 && !$('.win'), 'Next level starts Decaf level 2');
tool('back');
ok(/Pour Decisions/.test($('.cont').textContent) && /Level 2/.test($('.cont').textContent), 'Continue card offers the pour level in progress');
$('[data-go="pour"]').click();
ok($('.pour') && S.pour.cur.lv === 2, 'Continue resumes it');
tool('back');

// Full Rage has hidden layers
w.__dr3.openPour({ d: 'rage', lv: 1 });
ok($$('.mug i.hid').length > 0, 'Full Rage hides the lower layers');
tool('back');

// Espresso Yourself
$('[data-game="shot"]').click();
$('#sheet [data-d="drip"]').click();
cur = S.shot.cur;
ok($('.shot') && $$('.st').length === 2 && cur.N === 4, 'Drip opens a 4x4 counter with two coffees');
const key = k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
let moves = 0;
for (let n = 0; n < 40; n++) { const m0 = cur.moves; key(['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp'][n % 4]); if (cur.moves > m0) moves++; }
await wait(200);
ok(moves > 5 && $$('.st').length === cur.grid.filter(Boolean).length, `arrow keys slide the counter (${moves} moves, tiles match the board)`);
ok(+$('.mv').textContent === cur.moves, 'move counter updates');
// set up a near win on a fresh level: two of the tier under the order, side by side
const lvNow = S.shot.lv.drip;
w.__dr3.openShot({ d: 'drip', lv: lvNow }); cur = S.shot.cur;
cur.grid = new Array(16).fill(null);
cur.grid[0] = { id: 9001, t: cur.target - 1 }; cur.grid[1] = { id: 9002, t: cur.target - 1 }; cur.grid[5] = { id: 9003, t: 1 };
w.__dr3.openShot();
tool('rage'); await wait(900);
ok(cur.used && !cur.grid[5], 'Rage sweeps the Beans off the counter');
key('ArrowLeft'); await wait(700);
ok(cur.won && $('.win') && S.shot.lv.drip === lvNow + 1, `brewing the order wins and unlocks the next level (${TIERS[cur.target].name})`);
$('[data-w="home"]').click();
ok($('.home'), 'Home from the win card');

// a full, stuck counter after Rage shows the try-again card
w.__dr3.openShot({ d: 'drip', lv: 1 });
cur = S.shot.cur; cur.used = true;
cur.grid = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, null, 3, 4, 3].map((t, i) => t ? { id: 500 + i, t } : null);
w.__dr3.openShot();
const rnd = Math.random; Math.random = () => 0.99; // the new coffee is a Bean
key('ArrowLeft'); Math.random = rnd;
await wait(100);
ok(!canMove(cur.grid, cur.N) && $('.win [data-w="again"]') && /counter space/.test($('.win').textContent), 'a stuck counter after Rage offers Try again');
$('.win [data-w="again"]').click();
ok(S.shot.cur && S.shot.cur.moves === 0 && $$('.st').length === 2, 'Try again restarts the level');

ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
console.log(fail ? `${fail} coffee checks failed` : 'all coffee checks passed');
process.exit(fail ? 1 : 0);
