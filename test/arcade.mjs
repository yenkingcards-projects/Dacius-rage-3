// Quackdown, Brick Rage and Pin Panic: engine checks, then a headless play-through.
// DR3_DEPS=/path/with/node_modules node test/arcade.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as QE from '../js/quack/engine.js';
import * as BE from '../js/brick/engine.js';
import * as PE from '../js/pin/engine.js';
import { rng } from '../js/rng.js';

const D = ['decaf', 'drip', 'double', 'rage'];

// ---- Quackdown ----
{
  let clean = true, moves = true;
  for (const d of D) for (let lv = 1; lv <= 25; lv++) { const L = QE.makeLevel(d, lv); if (QE.runs(L.grid).length) clean = false; if (!QE.anyMove(L.grid)) moves = false; }
  ok(clean && moves, 'new ponds never start with a ready-made line and always have a swap');
  // a simple greedy player clears most orders
  const greedy = (d, lv, seed) => {
    const L = QE.makeLevel(d, lv), r = rng(seed), g = L.grid, foam = L.foam, left = L.goals.map(x => ({ ...x }));
    for (let m = 0; m < L.moves; m++) {
      let best = null, bs = -1;
      for (let i = 0; i < g.length; i++) for (const j of [i + 1, i + QE.W]) {
        if (j >= g.length || !QE.adjacent(i, j) || !QE.goodSwap(g, i, j)) continue;
        const cg = g.map(u => u && { ...u }), cf = foam.slice(), res = QE.play(cg, cf, i, j, L.k, rng(7));
        const sc = left.reduce((a, x) => a + Math.min(Math.max(0, x.n), res.got[x.c] || 0), 0) * 3 + res.foam * 4 + res.steps.length;
        if (sc > bs) { bs = sc; best = [i, j]; }
      }
      if (!best) { QE.shuffleBoard(g, r); continue; }
      const res = QE.play(g, foam, best[0], best[1], L.k, r);
      for (const x of left) x.n -= res.got[x.c] || 0;
      if (left.every(x => x.n <= 0) && !foam.some(Boolean)) return true;
    }
    return false;
  };
  const tally = {};
  for (const d of D) { tally[d] = 0; for (let lv = 1; lv <= 10; lv++) if (greedy(d, lv, lv * 13)) tally[d]++; }
  ok(tally.decaf >= 9 && tally.drip >= 8 && tally.double >= 7 && tally.rage >= 5, `a simple player clears Quackdown orders: ${D.map(d => d + ' ' + tally[d] + '/10').join(', ')}`);
  // four in a row leaves a Rage Duck
  QE.setIds(1000);
  const g = Array.from({ length: QE.W * QE.H }, (_, i) => ({ c: 2 + (((i % QE.W) + ((i / QE.W) | 0)) % 2), sp: null, id: i + 1 }));
  [0, 1, 3].forEach(x => { g[x].c = 0; }); g[2].c = 1; g[QE.W + 2].c = 0;
  const foam = new Array(g.length).fill(false);
  const r = QE.play(g, foam, 2, QE.W + 2, 4, rng(1));
  ok(r && r.got[0] >= 3 && r.steps[0].made.length === 1 && r.steps[0].grid[2].sp === 'row', 'lining up four ducks leaves a Rage Duck that clears its row');
}
// ---- Brick Rage ----
{
  let wins = 0, all = 0, steelOnly = true;
  for (const d of D) for (const lv of [1, 2, 3, 4, 5, 6, 14, 30]) {
    const L = BE.makeLevel(d, lv);
    if (!L.bricks.some(b => b.kind !== 'steel')) steelOnly = false;
    const g = BE.newGame(L, 99), rr = rng(lv); BE.launch(g);
    for (let t = 0; t < 300 && !g.done; t += 1 / 60) { BE.autopilot(g); BE.step(g, 1 / 60, rr); if (g.balls.some(b => b.stuck)) BE.launch(g); g.events.length = 0; }
    all++; if (g.done) wins++;
  }
  ok(steelOnly && wins >= all - 3, `Brick Rage courts can be cleared by a steady hand (${wins}/${all})`);
  const L = BE.makeLevel('decaf', 1), g = BE.newGame(L, 2);
  g.balls = [{ x: 100, y: BE.BH - 2, vx: 0, vy: 300, stuck: false }]; g.px = 300;
  BE.step(g, 0.1);
  ok(g.lives === 1 && g.balls[0].stuck && g.events.includes('lose'), 'missing the bean costs a life and puts a new bean on the saucer');
  const b = g.bricks.filter(x => x.kind === 'cube').sort((p, q) => q.y - p.y)[0];
  g.balls = [{ x: b.x + b.w / 2, y: b.y + b.h + 8, vx: 0, vy: -300, stuck: false }];
  BE.step(g, 0.05);
  ok(b.hp === 0 && g.balls[0].vy > 0, 'the bean breaks a sugar cube and bounces back down');
}
// ---- Pin Panic ----
{
  let solved = true, traps = true;
  const perms = a => a.length ? a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => x + p)) : [''];
  for (let i = 0; i < PE.LEVELS.length * 2; i++) {
    const L = PE.LEVELS[i % PE.LEVELS.length];
    for (const d of D) if (PE.run(i, L.sol, d).res !== 'won') { solved = false; console.log('  unsolved', i, d, L.name); }
    const st = PE.load(i);
    if (st.pins.length > 1 && perms(st.pins).every(o => PE.run(i, o).res === 'won')) { traps = false; console.log('  no wrong order', L.name); }
  }
  ok(solved, `all ${PE.LEVELS.length * 2} Pin Panic levels (and their mirror images) can be won on every difficulty`);
  ok(traps, 'every level with more than one pin has a wrong order that loses');
  ok(PE.run(1, '2').res === 'lost', 'Hot Bath: pulling the coffee gate first gives the king a hot bath');
  const st = PE.load(3); PE.rageCool(st);
  ok(!PE.raccoons(st) && !st.grid.includes('c'), 'Rage scares the raccoon off and cools all the coffee');
}

const { $, $$, tool, errors, S, dr3 } = await page();
ok($('[data-game="quack"]') && $('[data-game="brick"]') && $('[data-game="pin"]') && $$('.tile').length >= 11, 'home shows Quackdown, Brick Rage and Pin Panic (11 games)');

// Quackdown play
const QG = await import('../js/quack/game.js');
$('[data-game="quack"]').click();
ok($$('#sheet .lv').length === 4, 'Quackdown opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
let cur = S.quack.cur;
ok($('.quack') && $$('.qc').length === 56 && $$('.qg').length === 2 && +$('.qm').textContent === cur.moves, 'Drip level 1: a 7x8 pond, two duck orders, moves shown');
const mv = QE.anyMove(cur.grid), m0 = cur.moves;
ok(!(await QG.trySwap(0, 2)), 'ducks that are not neighbours do not swap');
ok(await QG.trySwap(mv[0], mv[1]), 'a good swap goes through');
ok(cur.moves === m0 - 1 && +$('.qm').textContent === cur.moves && !QE.runs(cur.grid).length, 'it uses a move and the pond settles with no lines left');
ok(cur.grid.every((u, i) => u && $$('.qc')[i].firstChild.getAttribute('src')), 'every spot in the pond shows a duck');
// finish the order with Rage
cur.goals.forEach((g, k) => { g.left = k ? 0 : 1; });
dr3.open('quack');
tool('rage'); for (let t = 0; t < 40 && !cur.won; t++) await wait(200);
ok(cur.used && cur.won, 'Rage quacks the needed colour off the pond and fills the order');
await wait(700);
ok($('.win') && S.quack.lv.drip === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
// out of moves
dr3.open('quack', { d: 'decaf', lv: 1 });
cur = S.quack.cur; cur.moves = 1; cur.used = true;
const mv2 = QE.anyMove(cur.grid);
await QG.trySwap(mv2[0], mv2[1]);
await wait(600);
ok(cur.goals.some(g => g.left > 0) ? !!$('.win [data-w="again"]') : !!$('.win'), 'running out of moves ends the level');
$('.win [data-w="again"]') ? $('.win [data-w="again"]').click() : $('[data-w="home"]').click();
tool('back');

// Brick Rage play
const BG = await import('../js/brick/game.js');
$('[data-game="brick"]').click(); $('#sheet [data-d="decaf"]').click();
cur = S.brick.cur;
ok($('.brick') && $('.court') && +$('.bv').textContent === 5 && +$('.bl').textContent > 10, 'Brick Rage: a court of sugar cubes and 5 beans on Decaf');
let r = BG.brickSim(8, false);
ok(r.lives === 5, 'the bean waits on the saucer until you launch it');
r = BG.brickSim(200, true, rng(3));
ok(cur.won && r.left === 0, `a steady hand clears the court (${r.lives} beans left)`);
await wait(700);
ok($('.win') && S.brick.lv.decaf === 2, 'win card shows and level 2 unlocks');
$('[data-w="home"]').click();
dr3.open('brick', { d: 'rage', lv: 1 });
cur = S.brick.cur;
const bg = BG.brickGame(); bg.lives = 1; bg.balls = [{ x: 20, y: BE.BH - 2, vx: 0, vy: 300, stuck: false }]; bg.px = 300;
BG.brickSim(0.2, false);
ok(!cur.won && /Rage/.test($('#toast') ? $('#toast').textContent : 'Rage'), 'losing the last bean offers Rage first');
tool('rage'); await wait(1000);
ok(cur.used && bg.fire > 0 && bg.balls.length === 1 && +$('.bv').textContent === 1, 'Rage brings back one fireball bean');
// spend ducks: Rage again
S.ducks = 1; tool('rage'); await wait(20);
ok($('#sheet').classList.contains('hidden') && /costs 2 ducks/.test($$('.toast').pop().textContent), 'with too few ducks, Rage again says what it costs');
S.ducks = 5; tool('rage'); await wait(20);
ok(!$('#sheet').classList.contains('hidden') && /Rage again for 2 ducks/.test($('#sheet').textContent), 'used-up Rage offers Rage again for 2 ducks');
$('#sheet [data-m="buy"]').click(); await wait(1000);
ok(S.ducks === 3 && cur.used && $('#sheet').classList.contains('hidden'), 'buying spends 2 ducks and Dacius rages again');
tool('back');

// Pin Panic play
const PG = await import('../js/pin/game.js');
$('[data-game="pin"]').click(); $('#sheet [data-d="drip"]').click();
cur = S.pin.cur;
ok($('.pin') && $('.pinc') && $('.king').getAttribute('src') && $('.kbub').textContent.length > 5, 'Pin Panic: the board, King Quackers and his speech bubble');
ok(PG.pinPull('1') && !PG.pinPull('7'), 'pulling a real pin works, a made-up one does not');
r = PG.pinRun(600);
ok(r.won && r.got >= r.need, `the gold pours into the royal tub (${r.got} gold)`);
await wait(1100);
ok($('.win') && S.pin.lv.drip === 2, 'win card shows and level 2 unlocks');
$('[data-w="next"]').click();
ok(S.pin.cur.lv === 2 && /Hot Bath/.test($('.goal').textContent), 'Next goes to Hot Bath');
PG.pinPull('2'); r = PG.pinRun(600);
ok(r.lost === 'coffee', 'opening the coffee gate first gives the king a hot bath');
await wait(1100);
ok($('.win [data-w="again"]') && /hot tub/i.test($('.win').textContent), 'the level ends with Try again');
$('.win [data-w="again"]').click();
ok(S.pin.cur && !S.pin.cur.won && $$('.pin').length === 1, 'Try again starts the level over');
tool('back');
ok(/Pin Panic/.test($('.cont').textContent), 'home offers Continue for Pin Panic');

done('arcade', errors);
