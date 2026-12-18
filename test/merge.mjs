// Golden Grind, Sugar Cube Smash and Screw Loose: engine checks, then a headless play-through.
// DR3_DEPS=/path/with/node_modules node test/merge.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as GE from '../js/grind/engine.js';
import * as CE from '../js/cube/engine.js';
import * as SE from '../js/screw/engine.js';
import { rng } from '../js/rng.js';

const D = ['decaf', 'drip', 'double', 'rage'];

// ---- Golden Grind ----
{
  let wins = 0, runs = 0, same = true;
  for (const d of D) for (let lv = 1; lv <= 30; lv++) {
    const L = GE.makeLevel(d, lv);
    if (JSON.stringify(L) !== JSON.stringify(GE.makeLevel(d, lv))) same = false;
    for (let k = 0; k < 8; k++) { runs++; if (GE.autoplay(L, rng(lv * 31 + k)) >= 0) wins++; }
  }
  ok(same && wins / runs >= 0.97, `Golden Grind levels are the same every time and a simple player brews the goal ${wins}/${runs} times`);
  const g = new Array(30).fill(0); g[0] = 3; g[2] = 3; g[1] = GE.BURNT; g[7] = GE.BURNT;
  const r = GE.act(g, 0, 2);
  ok(r.merged && g[2] === 4 && !g[0] && g[1] === 0 && g[7] === 0, 'two Espressos make a Cappuccino and sweep the burnt beans next to it');
  const h = [2, 5, ...new Array(28).fill(0)];
  ok(GE.act(h, 0, 1).ok && h[0] === 5 && h[1] === 2 && !GE.act(h, 0, 0).ok, 'different cups swap places');
}
// ---- Sugar Cube Smash ----
{
  const b = new Array(64).fill(0);
  for (let c = 0; c < 7; c++) b[c] = 1;
  for (let r = 1; r < 8; r++) b[r * 8 + 7] = 2;
  const res = CE.place(b, 0, 0, 7, 3);
  ok(res && res.lines === 2 && b.every(v => !v), 'one cube in the corner clears a row and a column at once');
  ok(!CE.place(b, 5, 7, 7, 1), 'a piece hanging off the tray does not fit');
  let alwaysFits = true;
  for (let k = 0; k < 50; k++) { const L = CE.makeLevel(D[k % 4], k + 1); if (CE.lines(L.board).length || !CE.deal(L.board, L.cfg, rng(k)).some(p => CE.fitsAnywhere(L.board, p.s))) alwaysFits = false; }
  ok(alwaysFits, 'new trays have no full lines and the first hand always has a piece that fits');
  const full = new Array(64).fill(1); full[0] = 0;
  ok(CE.smash(full).length === 9, 'Rage smashes the most crowded 3x3');
}
// ---- Screw Loose ----
{
  let good = true, t0 = Date.now();
  for (const d of D) for (let lv = 1; lv <= 40; lv++) {
    const L = SE.makeLevel(d, lv);
    if (L.screws.length % 3 || SE.check(L) < 0 || L.order.length !== L.screws.length || JSON.stringify(L) !== JSON.stringify(SE.makeLevel(d, lv))) { good = false; console.log('bad screw level', d, lv); }
  }
  ok(good, `160 Screw Loose levels can be cleared with their own order, the same every time (${Date.now() - t0} ms)`);
  const L = SE.makeLevel('rage', 3), top = L.panels.length - 1, gone = { screws: [], panels: [] };
  ok(L.screws.filter(s => s.p === top).every((_, i, a) => SE.free(L, gone, L.screws.indexOf(a[i]))), 'screws on the top panel are free');
  const st = { mugs: [{ col: 0, n: 2 }, { col: 1, n: 0 }], queue: [2], tray: [2, 2] };
  const r = SE.drop(st, 0);
  ok(r.to === 'mug' && r.done[0] === 0 && st.mugs[0].col === 2 && st.mugs[0].n === 2 && !st.tray.length, 'a full mug leaves and the next mug takes the waiting screws off the tray');
}

const { w, $, $$, tool, errors, S, dr3 } = await page();
ok($$('.shelf').map(s => s.textContent).join(',') === 'Brain Brews,Sort and Merge,Quick Rage' && $('[data-game="grind"]') && $('[data-game="screw"]') && $('[data-game="cube"]'), 'home shows the three new games on their shelves');

// Golden Grind play
$('[data-game="grind"]').click();
ok($$('#sheet .lv').length === 4, 'Golden Grind opens the difficulty picker');
$('#sheet [data-d="decaf"]').click();
let cur = S.grind.cur;
const firstCell = $$('.gc')[0];
ok($('.grind') && $$('.gc').length === 30 && cur.target === 5 && /Iced Latte/.test($('.ggoal').textContent), 'Decaf level 1: a 5x6 counter and the goal is an Iced Latte');
const g0 = cur.grinds, n0 = cur.grid.filter(t => t > 0).length;
tool('grind'); tool('grind');
ok(cur.grinds === g0 - 2 && cur.grid.filter(t => t > 0).length === n0 + 2 && +$('.gl').textContent === cur.grinds, 'the grinder drops two new cups and counts down');
cur.grid = new Array(30).fill(0); cur.grid[3] = 4; cur.grid[9] = 4; cur.grid[20] = 1;
dr3.open('grind');
$$('.gc')[3].click(); $$('.gc')[20].click();
ok(cur.grid[20] === 4 && cur.grid[3] === 1, 'tap, tap swaps two different cups');
$$('.gc')[20].click(); $$('.gc')[9].click();
ok(cur.grid[9] === 5 && cur.won, 'two Cappuccinos merge into the Iced Latte and win');
await wait(800);
ok($('.win') && S.grind.lv.decaf === 2 && S.grind.best.decaf[1] >= 2, 'win card shows and Level 2 unlocks');
$('[data-w="next"]').click();
cur = S.grind.cur;
ok(cur && cur.lv === 2 && !$('.win'), 'Next level starts level 2');
// Rage golden touch
cur.grid = new Array(30).fill(0); cur.grid[0] = 4; cur.grid[1] = 1;
dr3.open('grind');
tool('rage'); await wait(900);
ok(cur.used && cur.won, 'Rage turns the Cappuccino into the Iced Latte');
await wait(700); $('[data-w="home"]').click();
// running out
dr3.open('grind', { d: 'drip', lv: 1 });
cur = S.grind.cur; cur.grid = new Array(30).fill(0); cur.grid[0] = 2; cur.grid[1] = 3; cur.grinds = 0; cur.used = true;
dr3.open('grind');
$$('.gc')[0].click(); $$('.gc')[1].click();
await wait(700);
ok($('.win [data-w="again"]') && /Out of grinds/.test($('.win').textContent), 'no grinds and no twins left shows Try again');
$('.win [data-w="again"]').click();
ok(S.grind.cur.grinds > 0 && !S.grind.cur.won, 'Try again restarts the level');
tool('back');
ok(/Golden Grind/.test($('.cont').textContent), 'home offers Continue for Golden Grind');

// Sugar Cube Smash play
const CG = await import('../js/cube/game.js');
$('[data-game="cube"]').click(); $('#sheet [data-d="decaf"]').click();
cur = S.cube.cur;
ok($('.cube') && $$('.cc').length === 64 && $$('.cpiece .mini').length === 3, 'Sugar Cube Smash opens an 8x8 tray and three pieces');
// make a nearly full row and finish it with the tap fallback
cur.board = new Array(64).fill(0); for (let c = 1; c < 8; c++) cur.board[c] = 2;
cur.hand = [{ s: 0, f: 1 }, { s: 1, f: 3 }, { s: 3, f: 4 }];
dr3.open('cube');
$$('.cpiece')[0].click(); $$('.cc')[0].click();
ok(cur.lines === 1 && cur.board.every(v => !v) && cur.placed === 1 && /1 \//.test($('.cl').textContent), 'tap a piece, tap the tray: the row fills and dissolves');
ok(!CG.tryPlace(1, 7, 7) && cur.hand[1], 'a piece that hangs off the edge is refused');
ok(CG.tryPlace(1, 7, 0) && CG.tryPlace(2, 6, 0) && cur.hand.every(Boolean), 'placing the last piece deals a fresh hand');
// win
cur.lines = cur.goal - 1; cur.board = new Array(64).fill(0); for (let r = 1; r < 8; r++) cur.board[r * 8] = 5;
cur.hand = [{ s: 0, f: 2 }, null, null];
dr3.open('cube');
CG.tryPlace(0, 0, 0);
await wait(800);
ok($('.win') && S.cube.lv.decaf === 2, 'clearing the last line wins and unlocks level 2');
$('[data-w="home"]').click();
// stuck, then Rage
dr3.open('cube', { d: 'drip', lv: 1 });
cur = S.cube.cur; cur.board = new Array(64).fill(1).map((v, i) => (i % 8 === 7 && i < 32 ? 0 : (i % 2 ? 1 : 3))); // gaps only in a column top half
for (let r = 4; r < 8; r++) cur.board[r * 8 + 7] = 1;
cur.board[7] = 0; cur.board[15] = 0; cur.board[23] = 2; cur.board[31] = 0; // no full lines, a few single holes
cur.hand = [{ s: 22, f: 1 }, null, null];
dr3.open('cube');
CG.tryPlace(0, 0, 0);
const filled = cur.board.filter(Boolean).length;
tool('rage'); await wait(900);
ok(cur.used && cur.board.filter(Boolean).length <= filled - 8, 'when nothing fits, Rage smashes a 3x3 of sugar');
tool('back');

// Screw Loose play
const SG = await import('../js/screw/game.js');
$('[data-game="screw"]').click(); $('#sheet [data-d="drip"]').click();
cur = S.screw.cur;
ok($('.screw') && $$('.sframe [data-s]').length === cur.L.screws.length && $$('.smug').length === 2 && $$('.stray > i').length === 5, 'Screw Loose shows every screw, two mugs and a 5-spot tray');
const covered = cur.L.screws.findIndex((_, s) => !SE.free(cur.L, cur.gone, s));
if (covered >= 0) { SG.tap(covered); ok(!cur.gone.screws[covered], 'a covered screw stays put'); }
// tray full and no matching mug: refused until Rage
const cap0 = cur.cap; cur.cap = 0;
const bad = cur.L.order.find(s => SE.free(cur.L, cur.gone, s) && !cur.st.mugs.some(m => m && m.col === cur.L.screws[s].col));
if (bad !== undefined) { SG.tap(bad); ok(!cur.gone.screws[bad] && !cur.won, 'with the tray full, an unmatched screw is refused'); }
cur.cap = cap0;
tool('rage'); await wait(900);
ok(cur.used && cur.cap === cap0 + 2 && $$('.stray > i').length === cap0 + 2, 'Rage adds two tray spots');
const firstPanel = $('.pl');
for (const s of cur.L.order) $(`[data-s="${s}"]`) ? $(`[data-s="${s}"]`).click() : SG.tap(s);
ok(cur.won && cur.gone.panels.filter(Boolean).length === cur.L.panels.length, 'taking the screws out in a good order clears every panel');
await wait(900);
ok($('.win') && S.screw.lv.drip === 2 && !$('.pl'), 'win card shows, the machine is empty, level 2 unlocks');
ok(firstPanel && !firstPanel.isConnected, 'fallen panels are removed');
$('[data-w="home"]').click();
ok($('.home') && $$('.tile').length >= 8, 'home has at least 8 games now');

done('merge', errors);
