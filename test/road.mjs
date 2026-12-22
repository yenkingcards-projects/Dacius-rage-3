// Drive-Thru Rage, Rage Peaks, Hold Your Rage and Mug Shot: engine checks, then headless play.
// DR3_DEPS=/path/with/node_modules node test/road.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as DE from '../js/drive/engine.js';
import * as KE from '../js/peaks/engine.js';
import * as HE from '../js/hold/engine.js';
import * as ME from '../js/mug/engine.js';

const D = ['decaf', 'drip', 'double', 'rage'];

// ---- Drive-Thru Rage ----
{
  let good = true, n = 0;
  for (const d of D) for (let lv = 1; lv <= 60; lv++) { const L = DE.makeLevel(d, lv); n++; if (!DE.check(L) || L.moves < L.cars.length || L.cars.length < 5) good = false; }
  ok(good, `all ${n} Drive-Thru counters can be cleared within their moves`);
  const L = DE.makeLevel('drip', 3);
  ok(L.cars.some((_, i) => DE.blocker(L, i) >= 0) && L.cars.some((_, i) => DE.free(L, i)), 'every lot has blocked cars and at least one free car');
}
// ---- Rage Peaks ----
{
  let good = true, n = 0;
  for (const d of D) for (const lv of [1, 2, 3, 5, 7, 10, 12, 16, 21, 28, 30, 40, 1000]) {
    const L = KE.makeLevel(d, lv), C = KE.cfg(d, lv); n++;
    const path = KE.solve(L.peaks.map(c => c.rank), L.stock.map(c => c.rank), L.wrap);
    if (!path || L.peaks.length !== 28 || L.stock.length !== 24 - C.need || L.wrap !== C.wrap) good = false;
  }
  ok(good, `all ${n} Rage Peaks deals can be won`);
  ok(KE.near(12, 0, true) && !KE.near(12, 0, false) && KE.near(4, 5) && !KE.near(4, 6, true), 'King and Ace connect only when wrapping is on');
  const gone = Array(28).fill(false);
  ok(KE.open(gone, 27) && !KE.open(gone, 0) && !KE.open(gone, 17), 'only the bottom row starts open');
}

// ---- Hold Your Rage ----
{
  let good = true, n = 0, skill = true;
  for (const d of D) for (const lv of [1, 4, 9, 21, 30]) {
    const L = HE.makeLevel(d, lv); n++;
    if (!(L.bot < L.time)) good = false;
    const lazy = HE.botTime(L.H, () => false);
    if (d !== 'decaf' && lazy <= L.time) skill = false;
  }
  ok(good, `the autopilot reaches the mug in time on all ${n} test levels`);
  ok(skill, 'never holding is too slow past Decaf, so diving matters');
  const Lr = HE.makeLevel('rage', 1), Ld = HE.makeLevel('decaf', 1);
  ok(Ld.heavy <= Ld.time && Lr.heavy > Lr.time, 'on Decaf just holding gets there; on Full Rage you have to fly');
}

// ---- Mug Shot ----
{
  let good = true, n = 0;
  for (const d of D) for (const lv of [1, 2, 3, 5, 7, 10, 12, 16, 21, 28, 30, 40, 1000]) {
    const L = ME.makeLevel(d, lv), c = ME.fresh(); n++;
    const blank = ME.score(c, L.target);
    ME.autoCarve(c, L.target, L.brush);
    if (blank >= L.pass[0] || ME.score(c, L.target) < L.pass[2] || L.target.some(t => t < 0.12 || t > 0.9)) good = false;
  }
  ok(good, `all ${n} Mug Shot orders start below passing and can be carved to three beans`);
  const c = ME.fresh(); ME.carve(c, 10, 0.3, 4, 1);
  ok(c[10] === 0.3 && c[12] > 0.3 && c[20] === 1, 'the rib carves deepest where it presses and leaves far rows alone');
  ok(ME.beansFor(0.5, [0.7, 0.8, 0.9], false) === 0 && ME.beansFor(0.95, [0.7, 0.8, 0.9], true) === 2 && ME.beansFor(0.95, [0.7, 0.8, 0.9], false) === 3, 'beans follow the match, and Rage costs the third bean');
}

const { $, $$, tool, errors, S, dr3 } = await page();
ok($('[data-game="drive"]') && $('[data-game="peaks"]'), 'home shows Drive-Thru Rage and Rage Peaks');

// Drive-Thru play
const DG = await import('../js/drive/game.js');
$('[data-game="drive"]').click();
ok($$('#sheet .lv').length === 4, 'Drive-Thru Rage opens the difficulty picker');
$('#sheet [data-d="decaf"]').click();
let cur = S.drive.cur;
ok($('.drive') && $$('.dmug').length === cur.L.cars.length && +$('.dm').textContent === cur.moves, 'Decaf level 1: a counter full of mugs and the moves left');
ok($$('.dmug').every(b => { const c = cur.L.cars[+b.dataset.i]; return b.classList.contains('d-' + c.dir) && b.querySelector('.hdl') && b.querySelector('.cof .art'); }), 'every mug has a handle and latte art on the side it slides toward');
ok(!$$('.car').length && !/\bcars?\b/.test($('.drive').textContent), 'no cars left anywhere, only mugs');
const stuck = cur.L.cars.findIndex((_, i) => DE.blocker(cur.L, i) >= 0), m0 = cur.moves;
DG.tapCar(stuck);
ok(cur.moves === m0 - 1 && cur.bumps === 1 && !cur.L.cars[stuck].gone, 'a blocked mug bumps, clinks and costs a move');
ok(!$$('.dhand').length, 'a blocked mug is not grabbed');
const fr = cur.L.cars.findIndex((_, i) => DE.free(cur.L, i)), fb = $(`.dmug[data-i="${fr}"]`);
DG.tapCar(fr);
const hd = fb.querySelector('.dhand');
ok(hd && hd.querySelector('.o') && hd.querySelector('.s') && !hd.classList.contains('grip') && cur.L.cars[fr].gone, 'tapping a free mug sends a hand in to grab it');
await wait(360);
ok(hd.classList.contains('grip') && fb.classList.contains('lift') && !fb.style.transform, 'the hand grips the handle before pulling');
await wait(160);
ok(/translate[XY]\(/.test(fb.style.transform), 'then the hand pulls the mug off the counter');
await wait(700);
ok(!fb.isConnected, 'the mug is gone once it is off the counter');
for (const i of cur.L.order) if (!cur.L.cars[i].gone) DG.tapCar(i);
ok(cur.won && DE.left(cur.L) === 0, 'grabbing the mugs in a good order clears the counter');
await wait(1200);
ok($('.win') && S.drive.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('drive', { d: 'rage', lv: 2 });
cur = S.drive.cur; cur.moves = 1;
const st2 = cur.L.cars.findIndex((_, i) => DE.blocker(cur.L, i) >= 0);
DG.tapCar(st2);
ok(!cur.won && cur.moves === 0, 'out of moves with Rage left does not end the level');
const before = DE.left(cur.L);
tool('rage'); await wait(1400);
ok(cur.used && DE.left(cur.L) === before - 1 && cur.moves === 2, 'Rage tosses a mug and gives two more moves');
tool('back');

// Rage Peaks play
const KG = await import('../js/peaks/game.js');
$('[data-game="peaks"]').click();
ok($$('#sheet .lv').length === 4, 'Rage Peaks opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
cur = S.peaks.cur;
ok($('.peaks') && $$('.peaksb .pk').length === 28 && $$('.peaksb .pk.down').length === 18 && +$('.pkn').textContent === cur.L.stock.length - 1, 'Drip level 1: three peaks, 10 open cards and the stock');
const bad = [...Array(28).keys()].find(i => KE.open(cur.gone, i) && !KE.near(cur.L.peaks[i].rank, cur.top.rank, true));
if (bad !== undefined) ok(!KG.playCard(bad) && !cur.gone[bad], 'a card that does not fit stays put');
ok(!KG.playCard(0), 'a covered card cannot be played');
const path = KE.solve(cur.L.peaks.map(c => c.rank), cur.L.stock.map(c => c.rank), cur.L.wrap);
let fine = true;
for (const m of path) if (!(m === 's' ? KG.drawStock() : KG.playCard(m))) fine = false;
ok(fine && cur.won && cur.gone.every(Boolean), 'playing the deal through clears all three peaks');
await wait(700);
ok($('.win') && S.peaks.lv.drip === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('peaks', { d: 'rage', lv: 1 });
cur = S.peaks.cur;
const wild = [...Array(28).keys()].find(i => KE.open(cur.gone, i) && !KE.near(cur.L.peaks[i].rank, cur.top.rank, false));
tool('rage'); await wait(1400);
ok(cur.used && $('.pile.wild') && KG.playCard(wild) && !cur.wild, 'Rage makes the pile wild, so any open card fits once');
while (KG.drawStock());
await wait(100);
const stuckNow = !cur.gone.some((g, i) => KE.open(cur.gone, i) && KE.near(cur.L.peaks[i].rank, cur.top.rank, false));
if (stuckNow) { await wait(700); ok($('.win [data-w="again"]'), 'no cards left to play ends the level'); $('.win [data-w="again"]').click(); }
tool('back');
ok(/Rage Peaks/.test($('.cont').textContent), 'home offers Continue for Rage Peaks');

// Hold Your Rage play
const HG = await import('../js/hold/game.js');
$('[data-game="hold"]').click();
ok($$('#sheet .lv').length === 4, 'Hold Your Rage opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
ok($('.hold') && $('.hills') && /m$/.test($('.hd').textContent) && +$('.ht').textContent === HG.holdLevel().time, 'Drip level 1: the hills, distance to the mug and seconds left');
let r = HG.holdSim(0.5, () => false);
ok(HG.holdGame().x > 50 && !r.won, 'the duck slides once you touch the screen');
r = HG.holdSim(120);
ok(r.won, `diving and flying reaches the mug (${r.t.toFixed(1)}s, ${r.perfect} perfect slides)`);
await wait(700);
ok($('.win') && S.hold.lv.drip === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('hold', { d: 'rage', lv: 1 });
r = HG.holdSim(200, () => false);
ok(r.paused && !S.hold.cur.won, 'running out of time with Rage left waits for Rage');
tool('rage'); await wait(1400);
const hg = HG.holdGame();
ok(S.hold.cur.used && hg.boost > 0 && HG.holdLevel().time > hg.t, 'Rage lights a rocket and reheats the coffee for more time');
r = HG.holdSim(30, () => false);
await wait(600);
ok(r.won || $('.win [data-w="again"]'), 'the run ends with the mug or a Try again');
if ($('.win [data-w="again"]')) $('.win [data-w="again"]').click();
tool('back');

// Mug Shot play
const MG = await import('../js/mug/game.js');
$('[data-game="mug"]').click();
ok($$('#sheet .lv').length === 4, 'Mug Shot opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
let ml = MG.mugLevel();
ok($('.mug') && $('.wheel') && $('.goal').textContent.includes(ml.name) && /%$/.test($('.mm').textContent), 'Drip level 1: the wheel, the order slip and the match');
tool('fire');
ok(!S.mug.cur.won && /Keep carving/.test($('#toasts').textContent), 'firing a lump of clay asks for more carving');
for (let p = 0; p < 40; p++) for (let j = 0; j < ME.N; j++) MG.carveAt(j, ml.target[j], 0.08);
ok(+$('.mm').textContent.replace('%', '') >= 94, `carving to the dotted line gets a high match (${$('.mm').textContent})`);
tool('fire'); await wait(1500);
ok($('.win') && S.mug.lv.drip === 2 && S.mug.best.drip[1] === 3, 'fire it: win card, three beans and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('mug', { d: 'rage', lv: 3 });
ml = MG.mugLevel();
const before2 = ME.score(MG.mugClay(), ml.target);
tool('rage'); await wait(1400);
ok(S.mug.cur.used && ME.score(MG.mugClay(), ml.target) > before2, 'Rage trims the extra clay toward the slip');
for (let j = 0; j < ME.N; j++) MG.carveAt(j, 0.12, 1);
ok(MG.ruined(), 'carving far past the slip ruins the piece');
await wait(600);
ok($('.win [data-w="again"]'), 'a ruined piece offers Try again');
$('.win [data-w="again"]').click();
ok(S.mug.cur && !S.mug.cur.won, 'Try again gives fresh clay');
tool('back');
ok(/Mug Shot/.test($('.cont').textContent), 'home offers Continue for Mug Shot');

done('road', errors);
