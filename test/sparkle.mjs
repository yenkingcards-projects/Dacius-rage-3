// Picture Rage Sparkle: engine checks, then headless play.
// DR3_DEPS=/path/with/node_modules node test/sparkle.mjs
import { ok, wait, page, done } from './dom.mjs';
import * as E from '../js/sparkle/engine.js';

const D = ['decaf', 'drip', 'double', 'rage'];

// ---- engine ----
let bad = 0;
for (const sp of E.SPARKS) {
  if (sp.art.length !== 12 || sp.art.some(r => r.length !== 12 || [...r].some(c => !E.GEMS[c]))) bad++;
}
ok(!bad, `${E.SPARKS.length} gem pictures are 12x12 with known gem colours`);
let lv = 0, odd = 0;
for (const d of D) for (let n = 1; n <= 20; n++) {
  const L = E.makeLevel(d, n); lv++;
  const counts = L.pal.map((_, k) => L.cells.filter(c => c === k).length);
  if (L.cells.length !== L.W * L.H || counts.some((c, k) => c !== L.pal[k].n || !c) || counts.some((c, k) => k && c > counts[k - 1])) odd++;
  if (E.makeLevel(d, n).cells.join() !== L.cells.join()) odd++;
}
ok(!odd, `${lv} levels: every number is used, the palette is sorted by count, and levels repeat the same way`);
const L0 = E.makeLevel('decaf', 1), placed = new Array(L0.cells.length).fill(false);
ok(E.leftOf(L0, placed, 0) === L0.pal[0].n && E.rageColour(L0, placed) === 0, 'Rage picks the colour with the most squares left');
ok(E.cfg('decaf').glow && E.cfg('decaf').tint && !E.cfg('rage').glow && E.cfg('rage').slips === 0, 'Decaf glows and tints, Full Rage gives no help');

// ---- play ----
const { $, $$, tool, errors, S, dr3 } = await page();
const G = await import('../js/sparkle/game.js');
ok($('[data-game="sparkle"]'), 'Picture Rage Sparkle is on the home shelf');
$('[data-game="sparkle"]').click();
ok($$('#sheet .lv').length === 4, 'Picture Rage Sparkle opens the difficulty picker');
$('#sheet [data-d="drip"]').click();
const L = E.makeLevel('drip', 1);
ok($('.sparkle') && $$('.sc').length === L.cells.length && $$('.gem').length === L.pal.length, 'Drip level 1: a numbered grid and a tray of gems');
ok($('.goal').textContent.includes(L.name), 'the goal names the picture');
const first = $$('.sc')[0];
ok($$('.sc.hl').length === L.pal[0].n, 'drip makes the squares for the picked gem glow');
const wrong = L.cells.findIndex(c => c !== 0);
G.tapCell(wrong);
ok(S.sparkle.cur.slips === 1 && !S.sparkle.cur.placed[wrong], 'tapping the wrong number is a slip');
G.tapCell(wrong, true);
ok(S.sparkle.cur.slips === 1, 'dragging over a wrong number is not a slip');
const right = L.cells.indexOf(0);
ok(G.tapCell(right) && $$('.sc')[right].classList.contains('on'), 'tapping the right number places a gem');
ok($$('.sc')[0] === first, 'squares are updated in place, never rebuilt');
for (let k = 0; k < L.pal.length; k++) {
  G.pickGem(k);
  L.cells.forEach((c, i) => { if (c === k) G.tapCell(i, true); });
  if (k === 0) ok(S.sparkle.cur.sel === 1 && $$('.gem')[0].classList.contains('done'), 'finishing a colour moves on to the next number');
}
await wait(1500);
ok(!$('.win') && $('.admire'), 'the finished picture stays on screen for a few seconds first');
$('.scr').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
await wait(50);
ok($('.win') && !$('.admire'), 'a tap goes straight on to the win card');
ok($('.win') && S.sparkle.lv.drip === 2 && S.sparkle.best.drip[1] === 3, 'finishing the picture: win card, three beans (1 slip) and level 2 unlocks');
$('[data-w="home"]').click();

dr3.open('sparkle', { d: 'rage', lv: 2 });
const R = E.makeLevel('rage', 2);
ok(!$$('.sc.hl').length, 'Full Rage shows no glow');
const big = E.rageColour(R, S.sparkle.cur.placed);
tool('rage'); await wait(1600);
ok(S.sparkle.cur.used && R.cells.every((c, i) => c !== big || S.sparkle.cur.placed[i]), 'Rage fills every gem of the biggest colour');
tool('back');
ok(/Sparkle/.test($('.cont').textContent), 'home offers Continue for Picture Rage Sparkle');

done('sparkle', errors);
