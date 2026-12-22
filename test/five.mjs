// The five café games added Dec 21 2026: Triple Treat, Word Brew, Latte Lines, Foam Pop and Mug
// Memory. Engine checks, then headless play. DR3_DEPS=/path/with/node_modules node test/five.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as TE from '../js/treat/engine.js';
import * as WE from '../js/word/engine.js';
import * as LE from '../js/lines/engine.js';
import * as FE from '../js/foam/engine.js';
import * as ME from '../js/memo/engine.js';
import { treatPic, TREAT_NAMES } from '../js/treat/pics.js';
import { createRequire } from 'module';

const D = ['decaf', 'drip', 'double', 'rage'];
const LVS = [...Array(40).keys()].map(k => k + 1).concat([1000, 1350, 1700]); // normal levels and dailies

// ---- Triple Treat ----
{
  // A picture with a mistake (like a doubled attribute) shows as a broken image in the browser.
  const { JSDOM } = createRequire(import.meta.url)('jsdom');
  const P = new new JSDOM('').window.DOMParser();
  const bad = Object.keys(TREAT_NAMES).filter(k => P.parseFromString(decodeURIComponent(treatPic(k).split(',')[1]), 'image/svg+xml').querySelector('parsererror'));
  ok(!bad.length, `every Triple Treat picture is valid SVG${bad.length ? ' (bad: ' + bad.join(', ') + ')' : ''}`);
  let good = true, n = 0, deep = 0;
  for (const d of D) for (const lv of LVS) { const L = TE.makeLevel(d, lv); n++; if (!TE.check(L) || L.tiles.length % 3 || L.tiles.length < 21) good = false; deep = Math.max(deep, ...L.tiles.map(t => t.z)); }
  ok(good, `all ${n} Triple Treat counters clear in their build order without the tray filling`);
  ok(deep >= 3 && TE.makeLevel('rage', 30).tiles.some(t => t.z === 4) && TE.makeLevel('rage', 1).tiles.every(t => t.z <= 3), 'Full Rage piles treats four layers high, five by level 30');
  const t = TE.addTray(['donut', 'cookie', 'donut'], 'donut');
  ok(t.cleared === 'donut' && t.tray.join() === 'cookie' && TE.addTray(['a', 'b'], 'a').tray.join() === 'a,a,b', 'three of a kind clear, and a new treat joins its own kind');
}
// ---- Word Brew ----
{
  let good = true, clean = true, n = 0;
  for (const d of D) for (const lv of LVS) {
    const L = WE.makeLevel(d, lv); n++;
    if (L.words.length !== WE.cfg(d, lv).words) good = false;
    if (new Set(L.words.map(w => w.cells[1] - w.cells[0])).size < Math.min(3, L.words.length)) good = false; // words run more than one way
    for (const w of L.words) { const a = w.cells[0], b = w.cells[w.cells.length - 1], cells = WE.line(L.n, (a / L.n) | 0, a % L.n, (b / L.n) | 0, b % L.n); if (WE.wordAt(L, cells) < 0) good = false; }
    if (WE.rude(L.grid, L.n, L.grid.map(() => true)) && WE.RUDE.some(r => L.words.every(w => !w.w.includes(r) && !w.w.includes([...r].reverse().join(''))))) {
      // a rude run may only come from inside a real word (BUTTER), never from filler
      const filler = L.grid.map((_, i) => !L.words.some(w => w.cells.includes(i)));
      if (WE.rude(L.grid, L.n, filler)) clean = false;
    }
  }
  ok(good, `all ${n} Word Brew grids hide the right number of words, each readable where it was hidden`);
  ok(clean, 'no rude word turns up in the filler letters');
  ok(WE.RUDE.length === 20 && WE.RUDE.every(w => /^[A-Z]+$/.test(w)), 'the blocked words unscramble to plain letters');
  {
    const e = WE.makeLevel('decaf', 1), h = WE.makeLevel('rage', 20);
    ok(!e.words.some(w => w.hide) && h.words.some(w => w.hide) && h.decoys > e.decoys && h.n > e.n, 'later Rage grids are bigger, with look-alike decoys and secret words');
    ok(WE.label({ w: 'LATTE', hide: true }) === 'L····' && WE.label({ w: 'LATTE' }) === 'LATTE', 'a secret word shows only its first letter');
  }
  const L = WE.makeLevel('rage', 7);
  ok(L.words.some(w => { const [a, b] = [w.cells[0], w.cells[1]]; return b - a !== 1 && b - a !== L.n; }), 'Full Rage hides words on the slant or backwards');
}
// ---- Latte Lines ----
{
  let good = true, n = 0;
  for (const d of D) for (const lv of LVS) { const L = LE.makeLevel(d, lv); n++; const [lo, hi] = LE.cfg(d, lv).pairs; if (!LE.check(L) || L.dots.length < lo || L.dots.length > hi + 1) good = false; }
  ok(good, `all ${n} Latte Lines trays have a full-board answer`);
  ok(LE.cfg('decaf', 30).n > LE.cfg('decaf', 1).n && LE.cfg('rage', 30).n === 10, 'Latte Lines trays grow with the level');
  ok(LE.makeLevel('rage', 30).sol.reduce((a, s) => a + s.length, 0) / LE.makeLevel('rage', 30).dots.length >= 9, 'late Rage trays have long ribbons');
}
// ---- Foam Pop ----
{
  let wins = 0, n = 0, under = 0;
  for (const d of D) for (const lv of [1, 2, 3, 5, 8, 13, 21, 30, 1000]) {
    const L = FE.makeLevel(d, lv), g = FE.newGame(L); let k = 0; n++;
    while (FE.count(g) && !FE.spilled(g) && k < 300) { const col = FE.nextColor(L, g, k); const t = FE.trace(g, FE.bestAim(g, col)); FE.place(g, t.cell[0], t.cell[1], col); k++; FE.settle(L, g); }
    if (!FE.count(g)) wins++;
    if (FE.count(g) === 0 && k <= L.par * 2) under++;
  }
  ok(wins === n, `the autopilot clears all ${n} Foam Pop cups without spilling`);
  ok(under >= n * 0.7, `most cups clear in a fair number of shots (${under} of ${n})`);
  const L = FE.makeLevel('drip', 1), g = FE.newGame(L), b = FE.count(g);
  const r = FE.blast(g, 2);
  ok(r.popped.length > 0 && FE.count(g) === b - r.popped.length - r.dropped.length, 'the Rage blast bursts the lowest rows');
}
// ---- Mug Memory ----
{
  let good = true;
  ok(ME.cfg('drip', 30).cols * ME.cfg('drip', 30).rows > 16 && ME.cfg('drip', 30).swap && !ME.cfg('drip', 1).swap && !ME.cfg('decaf', 40).swap, 'Mug Memory tables grow and later coasters swap places');
  for (const d of D) for (const lv of LVS) { const L = ME.makeLevel(d, lv); const p = ME.pairsOf(L); if (p.length !== L.pairs || p.some(x => x.length !== 2) || L.cards.length !== L.cols * L.rows) good = false; }
  ok(good, 'every Mug Memory table deals exact pairs');
}

const { $, $$, tool, errors, S, dr3 } = await page();
ok(['treat', 'word', 'lines', 'foam', 'memo'].every(id => $(`[data-game="${id}"]`)), 'home shows all five new games');

// Triple Treat play
const TG = await import('../js/treat/game.js');
$('[data-game="treat"]').click();
ok($$('#sheet .lv').length === 4, 'Triple Treat opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
let cur = S.treat.cur;
ok($('.treat') && $$('.tttile').length === cur.L.tiles.length && $$('.ttslot').length === 7, 'Drip level 1: the treat pile and a 7-spot tray');
const covered = cur.L.tiles.findIndex((_, i) => !TE.isFree(cur.L.tiles, cur.gone, i));
ok(!TG.tapTreat(covered) && $('.tttile.ttcov'), 'a covered treat cannot be taken, and covered treats look dimmed');
const o = cur.L.order;
TG.tapTreat(o[0]);
ok(cur.tray.length === 1 && $('.ttslot img'), 'a free treat drops into the tray');
TG.undo();
ok(cur.tray.length === 0 && !cur.gone[o[0]], 'Undo puts it back');
for (const i of o) TG.tapTreat(i);
ok(cur.won && !cur.tray.length, 'taking the treats in a good order clears the counter');
await wait(700);
ok($('.win') && S.treat.lv.drip === 2 && S.treat.best.drip[1] === 3, 'win card shows, three beans and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('treat', { d: 'rage', lv: 4 });
cur = S.treat.cur;
// fill the tray with seven different kinds on purpose
const seen = new Set();
for (let g = 0; g < 400 && cur.tray.length < 7; g++) {
  const f = TE.freeList(cur.L.tiles, cur.gone).find(i => !seen.has(cur.L.tiles[i].k) && !cur.tray.includes(cur.L.tiles[i].k));
  if (f === undefined) break; seen.add(cur.L.tiles[f].k); TG.tapTreat(f);
}
if (cur.tray.length === 7) {
  ok(!cur.won && /Rage/.test($('#toasts').textContent), 'a full tray with Rage left waits for Rage');
  const t0 = cur.tray.length;
  tool('rage'); await wait(1400);
  ok(cur.used && cur.tray.length < t0, 'Rage grabs the treats that finish a triple, even buried ones');
} else ok(true, 'could not fill the tray with seven kinds on this level (skipped)');
tool('back');
ok(/Triple Treat/.test($('.cont').textContent), 'home offers Continue for Triple Treat');

// Word Brew play
const WG = await import('../js/word/game.js');
$('[data-game="word"]').click();
$('#sheet [data-d="double"]').click();
cur = S.word.cur;
ok($('.word') && $$('.wbcell').length === cur.L.n ** 2 && $$('.wbword').length === cur.L.words.length && $('.wbmenu').textContent === cur.L.menu, 'Double Shot level 1: the letter grid, the word list and the menu name');
ok(!WG.pickWord(0, 0, 1, 2) && cur.miss === 0, 'a crooked line is not a word and costs nothing');
const ends = w => { const a = w.cells[0], b = w.cells[w.cells.length - 1], n = cur.L.n; return [(a / n) | 0, a % n, (b / n) | 0, b % n]; };
const w0 = cur.L.words[0], [r1, c1, r2, c2] = ends(w0);
ok(WG.pickWord(r2, c2, r1, c1) && cur.found[0] && $('.wbword[data-w="0"]').classList.contains('got') && $$('.wbfound line').length === 1, 'circling a word backwards still finds it, marks it and crosses it off');
ok(!WG.pickWord(r1, c1, r2, c2) && cur.miss === 0, 'circling it again is no slip');
cur.L.words.forEach((w, i) => { if (!cur.found[i]) WG.pickWord(...ends(w)); });
ok(cur.won, 'finding every word wins');
await wait(900);
ok($('.win') && S.word.lv.double === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('word', { d: 'rage', lv: 2 });
cur = S.word.cur;
tool('rage'); await wait(1400);
ok(cur.used && cur.found.filter(Boolean).length >= 1, 'Rage circles a word');
tool('back');

// Latte Lines play
const LG = await import('../js/lines/game.js');
$('[data-game="lines"]').click();
$('#sheet [data-d="drip"]').click();
cur = S.lines.cur;
ok($('.lines') && $$('.lldot').length === cur.L.dots.length * 2 && $$('.llrib').length === cur.L.dots.length, 'Drip level 1: syrup cups in pairs and a ribbon for each');
const sol = cur.L.sol;
ok(LG.drawPath(0, sol[0]) && $('.llrib.lldone'), 'drawing a ribbon from a cup to its twin joins them');
const c1i = cur.L.dots[1].c, cross = sol[0][1];
LG.drawPath(1, [sol[1][0], ...LE.nbrs(cur.L.n, sol[1][0]).filter(i => i === cross)]);
LG.undo();
ok(LE.joined(cur.L, 0, cur.paths[0]), 'Undo puts the last ribbon back the way it was');
cur.L.dots.forEach(d => { if (!LE.joined(cur.L, d.c, cur.paths[d.c])) LG.drawPath(d.c, sol[d.c]); });
ok(cur.won && $('.llfill').textContent === '100%', 'joining every pair along the answer fills the tray and wins');
await wait(900);
ok($('.win') && S.lines.best.drip[1] === 3, 'win card shows with three beans for a full tray');
$('[data-w="home"]').click();
dr3.open('lines', { d: 'rage', lv: 5 });
cur = S.lines.cur;
tool('rage'); await wait(1400);
ok(cur.used && cur.L.dots.some(d => LE.joined(cur.L, d.c, cur.paths[d.c])), 'Rage lays a ribbon the way the answer goes');
void c1i;
tool('back');

// Foam Pop play
const FG = await import('../js/foam/game.js');
$('[data-game="foam"]').click();
$('#sheet [data-d="decaf"]').click();
let fg = FG.foamGame();
ok($('.foam') && $('.fpcup') && +$('.fpleft').textContent === FE.count(fg.g), 'Decaf level 1: the cup of foam and the bubble count');
const q0 = fg.cur.q.slice();
tool('swap');
ok(fg.cur.q[0] === q0[1] && fg.cur.q[1] === q0[0], 'Swap trades the loaded bubble with the next one');
for (let k = 0; k < 300 && !fg.cur.won; k++) FG.foamShoot(FE.bestAim(fg.g, fg.cur.q[0]), true);
ok(fg.cur.won && FE.count(fg.g) === 0, `aiming well clears the cup (${fg.g.shots} shots)`);
await wait(900);
ok($('.win') && S.foam.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('foam', { d: 'rage', lv: 3 });
fg = FG.foamGame();
for (let k = 0; k < 120 && !fg.cur.stuck && !fg.cur.won; k++) FG.foamShoot(-0.2, true); // shooting into the wall until it spills
ok(fg.cur.stuck && !fg.cur.won && /Rage/.test($('#toasts').textContent), 'foam at the line with Rage left waits for Rage');
const b0 = FE.count(fg.g);
tool('rage'); await wait(1400);
ok(fg.cur.used && FE.count(fg.g) < b0, 'Rage blasts the lowest foam away');
tool('back');

// Mug Memory play
const MG = await import('../js/memo/game.js');
$('[data-game="memo"]').click();
$('#sheet [data-d="drip"]').click();
cur = S.memo.cur;
ok($('.memo') && $$('.mmcard').length === 16 && !$$('.mmcard.up').length, 'Drip level 1: 16 coasters face down');
const pairs = ME.pairsOf(cur.L), [pa, pb] = pairs[0], other = pairs[1][0];
MG.flipCard(pa); MG.flipCard(other);
ok(cur.miss === 1 && $$('.mmcard.up').length === 2, 'two different coasters count a miss and stay up a moment');
await wait(950);
ok(!$$('.mmcard.up').length, 'then they turn back over');
MG.flipCard(pa); MG.flipCard(pb);
ok(cur.got[pa] && cur.got[pb] && $$('.mmcard.mmgot').length === 2, 'a matching pair stays face up');
for (const [a, b] of pairs) if (!cur.got[a]) { MG.flipCard(a); MG.flipCard(b); }
ok(cur.won, 'finding every pair wins');
await wait(800);
ok($('.win') && S.memo.lv.drip === 2 && S.memo.best.drip[1] === 3, 'win card shows, three beans and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('memo', { d: 'rage', lv: 2 });
cur = S.memo.cur;
tool('rage'); await wait(2600);
ok(cur.used && cur.got.filter(Boolean).length >= 2 && !$$('.mmcard.up:not(.mmgot)').length, 'Rage gives a peek, matches a pair, then turns the rest back');
tool('back');
dr3.open('memo', { d: 'rage', lv: 3 });
cur = S.memo.cur;
{
  const before = cur.L.cards.slice(), n = cur.L.swap;
  for (let k = 0; k < n; k++) {
    const a = cur.got.findIndex(g => !g), b = cur.L.cards.findIndex((f, i) => !cur.got[i] && i !== a && f !== cur.L.cards[a]);
    MG.flipCard(a); MG.flipCard(b); await wait(900);
  }
  const moved = cur.L.cards.map((f, i) => f !== before[i] ? i : -1).filter(i => i >= 0);
  ok(n && cur.miss === n && moved.length === 2 && /swap/.test($('.tip').textContent), `Rage tables: after ${n} misses two coasters swap places`);
  for (const [a, b] of ME.pairsOf(cur.L)) if (!cur.got[a]) { MG.flipCard(a); MG.flipCard(b); }
  ok(cur.won, 'the pairs still match up after the swap');
}
tool('back');

// dailies: each new game opens its daily level
for (const id of ['treat', 'word', 'lines', 'foam', 'memo']) {
  dr3.openDaily(id);
  ok($(`.scr.${id}`) && /Daily/.test($('.scr').textContent), `${id}: the daily level opens`);
  tool('back');
}
done('five', errors);
