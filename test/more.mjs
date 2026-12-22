// The five top-chart style games added Dec 21 2026: Macaron Mayhem, Grinder Gulp, Sprinkle Shot,
// Pastry Push and Sugar Sand. Engine checks, then headless play.
// DR3_DEPS=/path/with/node_modules node test/more.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as BE from '../js/blast/engine.js';
import * as GE from '../js/gulp/engine.js';
import * as SE from '../js/sprinkle/engine.js';
import * as PE from '../js/push/engine.js';
import * as AE from '../js/sand/engine.js';

const D = ['decaf', 'drip', 'double', 'rage'];

// ---- Macaron Mayhem ----
{
  let good = true, n = 0;
  for (const d of D) for (const lv of [1, 2, 5, 9, 14, 20, 28, 35, 1000, 1400]) {
    const L = BE.makeLevel(d, lv); n++;
    const sim = BE.simulate(L);
    if (!(sim <= L.moves) || L.goals.length < 2 || L.grid.length !== BE.W * BE.H) good = false;
  }
  ok(good, `the autopilot fills all ${n} Macaron Mayhem orders inside the moves`);
  // a rocket from a five-pop, and crates break next to a pop
  const g = Array(BE.W * BE.H).fill(0).map((_, i) => (i % 3) + 1);
  for (let x = 0; x < 5; x++) g[BE.at(x, 7)] = 0;
  g[BE.at(0, 6)] = BE.CRATE;
  const st = { seed: 1, k: 4, n: 0 }, r = BE.tap(g, st, BE.at(0, 7));
  ok(r.popped.length === 5 && (r.made === BE.ROCKH || r.made === BE.ROCKV) && r.got.crate === 1, 'popping five makes a Steam Rocket and breaks the crate beside it');
}
// ---- Grinder Gulp ----
{
  let good = true, n = 0, fair = true, big = true, ramps = true;
  for (const d of D) {
    let w0 = 0;
    for (const lv of [1, 3, 7, 12, 30, 1000]) {
      const L = GE.makeLevel(d, lv); n++;
      const s = GE.simulate(L);
      if (!isFinite(s.at[2]) || s.at[2] > L.time || !(L.marks[0] < L.marks[1] && L.marks[1] < L.marks[2])) good = false;
      if (L.time - s.at[2] < 8) fair = false;
      // a block many screens big, with big things to gulp
      if (L.W < 700 || L.H < 1000 || !L.items.some(it => it.k >= GE.K.table) || L.items.length < 200) big = false;
      if (lv === 1) w0 = L.W * L.H; else if (lv === 30 && L.W * L.H <= w0) ramps = false;
    }
  }
  ok(good, `the autopilot reaches every bean mark on all ${n} Grinder Gulp blocks before the clock`);
  ok(fair, 'every block leaves a fair cushion of time');
  ok(big, 'every block is many screens big, with tables and more to gulp');
  ok(ramps, 'blocks get bigger as the levels climb');
  const R = GE.makeLevel('rage', 20);
  ok(R.items.some(it => it.k === GE.K.kiosk) && R.items.some(it => it.k === GE.K.van) && R.zones.some(z => z.kind === 'street'), 'Full Rage blocks have a street with vans and a kiosk');
  ok(GE.fits(GE.START, { k: 0 }) && !GE.fits(GE.START, { k: 8 }), 'the grinder starts by fitting beans but not tables');
}
// ---- Sprinkle Shot ----
{
  let good = true, n = 0, exact = true;
  for (const d of D) for (const lv of [1, 2, 4, 8, 15, 21, 30, 40, 1000, 1300]) {
    const L = SE.makeLevel(d, lv); n++;
    if (!SE.simulate(L).won) good = false;
    // every colour's bottles hold exactly that colour's sprinkles
    const want = {}, have = {};
    L.grid.forEach(c => { if (c >= 0) want[c] = (want[c] || 0) + 1; });
    L.lines.flat().forEach(b => { have[b.c] = (have[b.c] || 0) + b.a; });
    if (JSON.stringify(Object.entries(want).sort()) !== JSON.stringify(Object.entries(have).sort())) exact = false;
  }
  ok(good, `the autopilot finishes all ${n} Sprinkle Shot pictures`);
  ok(exact, 'the bottles hold exactly the sprinkles of each colour');
}
// ---- Pastry Push ----
{
  let good = true, n = 0;
  for (const d of D) for (const lv of [1, 2, 3, 6, 10, 18, 25, 30, 40, 1000, 1500]) { const L = PE.makeLevel(d, lv); n++; if (!PE.check(L) || L.boxes.length < PE.cfg(d, lv).boxes[0]) good = false; }
  ok(PE.makeLevel('drip', 30).boxes.length > PE.makeLevel('drip', 1).boxes.length, 'Pastry Push counters get busier with the level');
  ok(good, `all ${n} Pastry Push counters can be cleared`);
  const L = PE.makeLevel('rage', 4);
  ok(L.boxes.some(b => b.tape) && L.posts.length, 'Rage counters have taped boxes and pillars');
}
// ---- Sugar Sand ----
{
  let wins = 0, n = 0;
  for (const d of D) for (const lv of [1, 2, 14, 20, 30, 1000]) {
    const L = AE.makeLevel(d, lv), g = AE.newJar(); let k = 0, drops = 0, t = 0, made = 0; n++;
    const tray = [AE.piece(L, k++), AE.piece(L, k++), AE.piece(L, k++)];
    while (made < L.goal && drops < 160) {
      const p = AE.bestDrop(g, tray, t); if (!p) break;
      AE.pour(g, tray[p[0]], p[1]); tray[p[0]] = AE.piece(L, k++); drops++;
      t = AE.settle(g, t);
      let s; while ((s = AE.spans(g)).length) { AE.clear(g, s); made++; t = AE.settle(g, t); }
      if (AE.over(g)) break;
    }
    if (made >= L.goal) wins++;
  }
  ok(wins === n, `the autopilot makes every sparkle in all ${n} Sugar Sand jars`);
  const g = AE.newJar();
  for (let x = 0; x < AE.GW; x++) g[(AE.GH - 1) * AE.GW + x] = x % 2 ? 0 : AE.WILD;
  ok(AE.spans(g).length === AE.GW, 'rainbow Rage Sugar joins a colour from wall to wall');
}

const { $, $$, tool, errors, S, dr3 } = await page();
ok(['blast', 'gulp', 'sprinkle', 'push', 'sand'].every(id => $(`[data-game="${id}"]`)), 'home shows all five new games');

// Macaron Mayhem play
const BG = await import('../js/blast/game.js');
$('[data-game="blast"]').click();
$('#sheet [data-d="decaf"]').click();
let cur = S.blast.cur;
ok($('.blast') && $$('.mbm').length === BE.W * BE.H && +$('.mbmoves').textContent === cur.moves, 'Decaf level 1: a full tray and the moves count');
const lone = cur.g.findIndex((v, i) => BE.isMac(v) && !BE.canTap(cur.g, i));
if (lone >= 0) ok(!BG.blastTap(lone) && $$('.mbm.mbno').length, 'a lone macaron just wiggles');
const m0 = cur.moves, first = BE.bestTap(cur.g, cur.goals);
BG.blastTap(first);
ok(cur.moves === m0 - 1, 'a pop uses a move');
await wait(400);
ok($$('.mbm').length === BE.W * BE.H, 'the tray refills, one macaron per cell');
tool('undo');
ok(cur.moves === m0, 'Undo takes the pop back');
for (let k = 0; k < 80 && !cur.won && !cur.over; k++) BG.blastTap(BE.bestTap(cur.g, cur.goals));
ok(cur.won, `filling the order wins (${cur.moves} moves left)`);
await wait(900);
ok($('.win') && S.blast.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('blast', { d: 'rage', lv: 2 });
cur = S.blast.cur;
cur.moves = 0; cur.stuck = true;
ok(!BG.blastTap(BE.bestTap(cur.g, cur.goals)) && /Rage/.test($('#toasts').textContent), 'out of moves with Rage left waits for Rage');
const left0 = cur.goals.reduce((a, q) => a + q.n, 0);
tool('rage'); await wait(2600);
ok(cur.used && cur.moves === 5 && cur.goals.reduce((a, q) => a + q.n, 0) <= left0 && $$('.mbm').length === BE.W * BE.H, 'Rage quakes the tray and adds 5 moves');
tool('back');

// Grinder Gulp play
const GG = await import('../js/gulp/game.js');
$('[data-game="gulp"]').click();
$('#sheet [data-d="decaf"]').click();
let gg = GG.gulpGame();
ok($('.gulp') && $('.gyfloor') && $('.gymap') && $$('.gymark').length === 3 && +$('.gyleft').textContent === 0 && +$('.gytime').textContent === gg.L.time, 'Decaf level 1: the full-screen block, the little map, three bean marks and the clock');
let tgt = -1, sawMark = false;
for (let k = 0; k < 30 * 200 && !gg.cur.won; k++) {
  if (tgt < 0 || gg.cur.gone[tgt]) tgt = GE.nearest(gg.cur.h, gg.L.items, gg.cur.gone);
  if (tgt < 0) break;
  GG.gulpStep(gg.L.items[tgt].x, gg.L.items[tgt].y, 1 / 30);
  if (!sawMark && GG.gulpGame().marks === 1 && !gg.cur.won) { await wait(20); sawMark = !!$('.gymark.on') || /First bean/.test($('#toasts').textContent); }
}
ok(sawMark, 'reaching the first mark lights its bean');
ok(gg.cur.won && GG.gulpGame().marks === 3, `reaching the third mark wins (${Math.round(gg.cur.t)} seconds, ${Math.floor(GG.gulpGame().share * 100)}%)`);
await wait(800);
ok($('.win') && S.gulp.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('gulp', { d: 'rage', lv: 2 });
gg = GG.gulpGame();
for (let k = 0; k < 30 * 400 && !gg.cur.stuck; k++) GG.gulpStep(gg.L.sx, gg.L.sy, 1 / 10); // sitting still until time runs out
ok(gg.cur.stuck && !gg.cur.won && /Rage/.test($('#toasts').textContent), 'out of time with Rage left waits for Rage');
tool('rage'); await wait(2400);
ok(gg.cur.used && gg.cur.mul > 1 && gg.cur.bonus === 12 && !gg.cur.stuck, 'Rage overdrives the grinder and adds 12 seconds');
const big = gg.L.items.findIndex((it, i) => !gg.cur.gone[i] && !GE.fits(gg.cur.h.R, it) && gg.fits(it));
ok(big >= 0, 'in overdrive the grinder fits things too big for it');
tool('back');

// Sprinkle Shot play
const SG = await import('../js/sprinkle/game.js');
$('[data-game="sprinkle"]').click();
$('#sheet [data-d="decaf"]').click();
let sg = SG.sprinkleGame();
ok($('.sprinkle') && $('.sspic') && $$('.ssline').length === 3 && $$('.ssslot').length === 6, 'Decaf level 1: the picture, three lines and six shelf spots');
const front = sg.s.lines[0][0];
SG.sprinkleLoad('line', 0);
ok(sg.s.belt.length === 1 && sg.s.belt[0] === front && sg.s.taps === 1, 'tapping a line sends its front bottle round the belt');
ok(!SG.sprinkleLoad('line', 1), 'the next bottle waits for the first to move along');
for (let t = 0; t < 20000 && !sg.cur.won && !sg.cur.over; t++) {
  if (SE.canLoad(sg.L, sg.s) && (sg.s.belt.length === 0 || t % 3 === 0)) { const p = SE.bestLoad(sg.L, sg.s); if (p && (SE.seen(sg.s.g, sg.L.n, (p[0] === 'shelf' ? sg.s.shelf[p[1]] : sg.s.lines[p[1]][0]).c) > 0 || !sg.s.belt.length)) SG.sprinkleLoad(p[0], p[1]); }
  SG.sprinkleRun(1);
}
ok(sg.cur.won && SE.left(sg.s.g) === 0, `squirting every sprinkle wins (${sg.s.taps} bottles)`);
await wait(1400);
ok($('.win') && S.sprinkle.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('sprinkle', { d: 'rage', lv: 3 });
sg = SG.sprinkleGame();
const sl0 = SE.left(sg.s.g);
tool('rage'); await wait(2400);
ok(sg.cur.used && SE.left(sg.s.g) < sl0, 'Rage squirts the front bottles at their colour anywhere');
tool('back');

// Pastry Push play
const PG = await import('../js/push/game.js');
$('[data-game="push"]').click();
$('#sheet [data-d="drip"]').click();
let pg = PG.pushGame();
ok($('.push') && $$('.ppbox').length === pg.L.boxes.length && $$('.ppdoor').length === pg.L.doors.length, 'Drip level 1: the boxes and the doors');
const solve = () => {
  for (const i of pg.L.order) {
    if (pg.cur.gone[i]) continue;
    const bs = pg.L.boxes.map((b, j) => ({ ...b, ...pg.cur.boxes[j] }));
    const w = PE.way(pg.L, bs, pg.cur.gone, i, pg.cur.out);
    if (!w || !PG.pushTo(i, w[0], w[1])) return false;
  }
  return true;
};
const i0 = pg.L.order[0], bs0 = pg.L.boxes.map((b, j) => ({ ...b, ...pg.cur.boxes[j] })), w0 = PE.way(pg.L, bs0, pg.cur.gone, i0, 0);
PG.pushTo(i0, w0[0], w0[1]);
ok(pg.cur.gone[i0] && pg.cur.out === 1 && pg.cur.moves === 1, 'sliding a box to its door sends it out');
tool('undo');
ok(!pg.cur.gone[i0] && pg.cur.moves === 0, 'Undo brings it back');
ok(solve() && pg.cur.won, `taking the boxes out in turn clears the counter (${pg.cur.moves} moves)`);
await wait(800);
ok($('.win') && S.push.lv.drip === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('push', { d: 'rage', lv: 4 });
pg = PG.pushGame();
const p0 = pg.L.boxes.length;
tool('rage'); await wait(2400);
ok(pg.cur.used && pg.cur.out >= 1 && pg.cur.gone.filter(Boolean).length === pg.cur.out && $$('.ppbox').length <= p0, 'Rage carries the box most in the way out');
tool('back');

// Sugar Sand play
const AG = await import('../js/sand/game.js');
$('[data-game="sand"]').click();
$('#sheet [data-d="decaf"]').click();
let ag = AG.sandGame();
ok($('.sand') && $('.sgjar') && $$('.sgpiece').length === 3 && $$('.sgpiece i').length >= 9, 'Decaf level 1: the jar and three sugar blocks');
AG.sandDrop(0, 4, true);
ag = AG.sandGame();
ok(ag.cur.drops === 1 && ag.grains > 0, 'a dropped block pours into the jar');
for (let k = 0; k < 120 && !ag.cur.won && !ag.cur.over && !ag.cur.stuck; k++) { const p = AE.bestDrop(ag.cur.g, ag.cur.tray, ag.cur.t); if (!p) break; AG.sandDrop(p[0], p[1], true); }
ok(ag.cur.won && ag.cur.done >= ag.L.goal, `making every sparkle wins (${ag.cur.drops} blocks)`);
await wait(1000);
ok($('.win') && S.sand.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('sand', { d: 'rage', lv: 2 });
ag = AG.sandGame();
for (let k = 0; k < 200 && !ag.cur.stuck && !ag.cur.over; k++) if (!AG.sandDrop(k % 3, 0, true)) break; // piling up in one corner
ok(ag.cur.stuck && /Rage/.test($('#toasts').textContent), 'sugar over the line with Rage left waits for Rage');
const gr0 = AG.sandGame().grains;
tool('rage'); await wait(2400);
ok(ag.cur.used && !ag.cur.stuck && AG.sandGame().grains < gr0 && ag.cur.tray[0].c === AE.WILD, 'Rage scoops the top out and makes rainbow sugar');
tool('back');

// dailies: each new game opens its daily level
for (const id of ['blast', 'gulp', 'sprinkle', 'push', 'sand']) {
  dr3.openDaily(id);
  ok($(`.scr.${id}`) && /Daily/.test($('.scr').textContent), `${id}: the daily level opens`);
  tool('back');
}
done('more', errors);
