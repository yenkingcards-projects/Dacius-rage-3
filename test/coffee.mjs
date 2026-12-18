// Coffee game checks: Pour Decisions levels are all solvable, Espresso Yourself slides right,
// then a headless play-through of both. DR3_DEPS=/path/with/node_modules node test/coffee.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { makeLevel, solve, canPour, pour, solved, CAP, FLAVOURS } from '../js/pour/engine.js';
import { slide, canMove, TIERS, tierAt, points } from '../js/shot/engine.js';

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
r = slide([T(3), T(3), null, null, ...new Array(12).fill(null)], 4, 'left');
ok(r.gain === points(4) && r.gain === 16, 'merging two Espressos scores 16');
ok(TIERS.length >= 15 && tierAt(20).name && tierAt(20).c, 'the menu board keeps going past the Golden Rage Mug');
// Pour Decisions drinks read clearly on the cream mug and against each other
{
  const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  let worst = 99, close = 999;
  for (const f of FLAVOURS) worst = Math.min(worst, cr(f.c, '#fff8ec'));
  for (let i = 0; i < FLAVOURS.length; i++) for (let j = i + 1; j < FLAVOURS.length; j++) { const a = rgb(FLAVOURS[i].c), b = rgb(FLAVOURS[j].c); close = Math.min(close, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
  ok(worst >= 1.9 && close >= 60, `every drink stands out from the mug (worst contrast ${worst.toFixed(2)}) and from each other (closest ${close.toFixed(0)})`);
}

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
(await import('../js/rage.js')).RAGE.ms = 60; // the tap-to-charge window, shortened for tests
const { S } = w.__dr3;
ok($$('.shelf').map(s => s.textContent).join(',') === 'Brain Brews,Sort and Merge,Quick Rage', 'home shows the Brain Brews, Sort and Merge and Quick Rage shelves');
ok($('[data-game="sparkle"]') && !$('.brewing'), 'every game is on a shelf, with no "brewing next" line');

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

// Espresso Yourself (endless)
S.shot = { lv: { drip: 4 }, best: { drip: { 1: 3 } }, cur: { d: 'drip', lv: 4, N: 4, target: 6, grid: [] } }; // an old level save
$('[data-game="shot"]').click();
cur = S.shot.cur;
ok($('.shot') && !$('#sheet .lv') && $$('.st').length === 2 && cur.endless && !S.shot.lv, 'the tile opens an endless 4x4 counter right away, no levels');
ok(/Endless/.test($('.shot h1').textContent) && $('.sc').textContent === '0', 'header says Endless and the score starts at 0');
const key = k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
let moves = 0;
for (let n = 0; n < 40; n++) { const m0 = cur.moves; key(['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp'][n % 4]); if (cur.moves > m0) moves++; }
await wait(200);
ok(moves > 5 && $$('.st').length === cur.grid.filter(Boolean).length, `arrow keys slide the counter (${moves} moves, tiles match the board)`);
ok(+$('.sc').textContent === cur.score && cur.score > 0, `score counts up as coffees merge (${cur.score})`);
// brewing past the Golden Rage Mug keeps going
cur.grid = new Array(16).fill(null);
cur.grid[0] = { id: 9001, t: 11 }; cur.grid[1] = { id: 9002, t: 11 }; cur.grid[5] = { id: 9003, t: 1 };
w.__dr3.openShot();
tool('rage'); await wait(900);
ok(cur.used && !cur.grid[5], 'Rage sweeps the Beans off the counter');
const s0 = cur.score;
key('ArrowLeft'); await wait(300);
ok(!cur.over && !$('.win') && cur.grid[0].t === 12 && cur.score === s0 + points(12) && /Coffee Truck/.test($('.bign').textContent) && S.shot.top >= 12, 'two Golden Rage Mugs make a Coffee Truck and the game keeps going');
tool('ladder');
ok($$('#sheet .ladder span').length >= 14 && $('#sheet .ladder .want'), 'the menu board shows what to brew next');
$('#shade').click();
// a full, stuck counter after Rage ends the game with the score and biggest coffee
const ducks0 = S.ducks;
cur.grid = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, null, 3, 7, 3].map((t, i) => t ? { id: 500 + i, t } : null);
w.__dr3.openShot();
const rnd = Math.random; Math.random = () => 0.99; // the new coffee is a Bean
key('ArrowLeft'); Math.random = rnd;
await wait(600);
ok($('.win [data-w="again"]') && /Biggest coffee: Frappe/.test($('.win').textContent) && S.shot.best >= cur.score && S.ducks === ducks0 + 2 && !S.shot.cur, 'a stuck counter ends the game: score saved as best, Frappe earns 2 ducks');
$('.win [data-w="again"]').click();
ok(S.shot.cur && S.shot.cur.moves === 0 && $$('.st').length === 2 && +$('.bs').textContent === S.shot.best, 'Play again starts a fresh counter and shows the best score');
// swipes: tiles slide to where the board says, merges pop, exactly one new coffee per real move
if (!w.PointerEvent) w.PointerEvent = class extends w.MouseEvent {};
const swipe = (dx, dy) => {
  $('.sboard').dispatchEvent(new w.PointerEvent('pointerdown', { clientX: 200, clientY: 200, bubbles: true, cancelable: true }));
  w.dispatchEvent(new w.PointerEvent('pointerup', { clientX: 200 + dx, clientY: 200 + dy, bubbles: true }));
};
const spots = () => $$('.st:not(.gone)').map(t => t.style.transform).sort().join('|');
const want = () => cur.grid.map((c, i) => c ? `translate(${(i % 4) * 100}%, ${((i / 4) | 0) * 100}%)` : null).filter(Boolean).sort().join('|');
cur = S.shot.cur;
cur.grid = new Array(16).fill(null);
cur.grid[3] = { id: 7001, t: 2 }; cur.grid[7] = { id: 7002, t: 2 }; cur.grid[13] = { id: 7003, t: 3 };
w.__dr3.openShot();
let m0 = cur.moves, n0 = cur.grid.filter(Boolean).length;
swipe(-120, 4); await wait(250);
ok(cur.moves === m0 + 1 && cur.grid[0] && cur.grid[4] && cur.grid[12] && cur.grid.filter(Boolean).length === n0 + 1, 'a left swipe slides every coffee to the left wall and adds one new coffee');
ok(spots() === want() && $$('.st:not(.gone)').length === cur.grid.filter(Boolean).length, 'every tile sits where the board says after the swipe');
// every coffee against the left wall (the new coffee can land anywhere), so a left swipe moves nothing
cur.grid = new Array(16).fill(null);
cur.grid[0] = { id: 7101, t: 2 }; cur.grid[4] = { id: 7102, t: 3 }; cur.grid[8] = { id: 7103, t: 2 }; cur.grid[12] = { id: 7104, t: 4 };
w.__dr3.openShot(); await wait(50);
m0 = cur.moves; n0 = cur.grid.filter(Boolean).length;
const g0 = JSON.stringify(cur.grid);
swipe(-120, 0); await wait(200);
ok(cur.moves === m0 && JSON.stringify(cur.grid) === g0 && $$('.st:not(.gone)').length === n0, 'a swipe that moves nothing adds nothing');
cur.grid = new Array(16).fill(null);
cur.grid[0] = { id: 7101, t: 2 }; cur.grid[1] = { id: 7102, t: 2 };
w.__dr3.openShot();
m0 = cur.moves;
swipe(6, 4); await wait(50);
ok(cur.moves === m0, 'a tiny drag does not move anything');
swipe(-120, 0); await wait(250);
ok(cur.moves === m0 + 1 && cur.grid[0].t === 3 && cur.grid.filter(Boolean).length === 2 && $$('.st.pop').length === 1, 'two matching coffees merge into one that pops, plus one new coffee');
ok(spots() === want(), 'tiles still line up with the board after a merge');
for (let n = 0; n < 30; n++) { swipe(...[[0, 120], [120, 0], [0, -120], [-120, 0]][n % 4]); await wait(5); }
await wait(250);
ok(cur.over || spots() === want(), 'tiles line up with the board after 30 quick swipes');
// tile animations must never touch transform: the tile's position lives there
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const kf = name => { const all = css.split('@keyframes ' + name + ' {').slice(1); return all.length ? all[all.length - 1].split('\n')[0] : ''; };
for (const name of ['tilein', 'tilepop', 'springin', 'popin', 'pop', 'spop'])
  ok(kf(name) && !kf(name).includes('transform'), `the ${name} animation scales without overriding position`);
key('ArrowLeft'); key('ArrowUp');
$('[data-a="back"]').click();
ok($('.home') && /Espresso Yourself/.test($('.cont') ? $('.cont').textContent : '') && /Score/.test($('.cont').textContent), 'home offers Continue for the endless game');

ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
console.log(fail ? `${fail} coffee checks failed` : 'all coffee checks passed');
process.exit(fail ? 1 : 0);
