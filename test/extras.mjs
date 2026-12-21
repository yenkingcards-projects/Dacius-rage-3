// Dailies, undo, trophies, stats and the bigger Duck Shop.
// DR3_DEPS=/path/with/node_modules node test/extras.mjs
import { ok, wait, page, done } from './dom.mjs';
import { DAILY, DAILY_GAMES, dailyLv, dateOf, dayNum, lvDay, isDailyLv, streakBonus } from '../js/daily.js';
import { today } from '../js/save.js';
import { MUGS, DECOR, FITS } from '../js/art.js';

// ---- daily levels: every level game makes a good level for each day, the same all day ----
{
  const ENG = ['blast', 'brick', 'cube', 'drive', 'foam', 'grind', 'gulp', 'hold', 'lines', 'memo', 'mug', 'peaks', 'pour', 'push', 'quack', 'sand', 'screw', 'sparkle', 'sprinkle', 'treat', 'word'];
  const now = dayNum();
  let bad = [], same = true, differ = 0, n = 0;
  for (const g of ENG) {
    const E = await import(`../js/${g}/engine.js`);
    for (const d of ['decaf', 'drip', 'double', 'rage']) for (let k = -5; k <= 60; k += 5) {
      const lv = dailyLv(dateOf(now + k));
      try {
        const J = L => JSON.stringify(L).replace(/"id":\d+/g, ''); // Quackdown numbers its ducks as it goes
        const a = J(E.makeLevel(d, lv)), b = J(E.makeLevel(d, lv)), c = J(E.makeLevel(d, lv + 1));
        if (a !== b) same = false;
        n++; if (a !== c) differ++;
      } catch (e) { bad.push(`${g}/${d}/${lv}: ${e.message}`); }
    }
  }
  ok(!bad.length, `every level game builds a daily level for two months of days${bad.length ? ': ' + bad.slice(0, 3).join(', ') : ''}`);
  ok(same && differ / n > 0.9, `a daily level is the same all day and changes the next day (${differ}/${n})`);
  ok(isDailyLv(dailyLv()) && !isDailyLv(40) && lvDay(dailyLv()) === today() && dailyLv() >= DAILY.base, 'daily level numbers stay clear of normal levels and map back to the day');
  ok(DAILY_GAMES.length === 26 && streakBonus(1) === 0 && streakBonus(3) === 1 && streakBonus(7) === 2, 'every game has a daily, and the streak bonus grows at 3 and 7 days');
}
// ---- mug colours are light, so every drink still shows ----
{
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  ok(MUGS.every(m => lum(m.c) > 0.7), 'every mug colour is light enough for the drinks');
  ok(MUGS[0].cost === 0 && DECOR.length >= 6 && Object.keys(FITS).length === 6, 'the shop has a free mug, café things and an outfit for each friend');
}

const { $, $$, tool, errors, S, dr3 } = await page();
const press = s => { const b = $(s); if (b) b.click(); return !!b; };

// ---- streak math ----
{
  const D = await import('../js/daily.js');
  S.daily = null;
  const d0 = dateOf(dayNum() - 3), d1 = dateOf(dayNum() - 2), d3 = today();
  const a = D.markDaily('pour', d0), b = D.markDaily('grind', d0), c = D.markDaily('pour', d1), e = D.markDaily('pour', d3);
  ok(a.ducks === DAILY.ducks && a.streak === 1 && b.ducks === DAILY.ducks && c.streak === 2, 'dailies on back-to-back days build a streak, and the first of the day pays the bonus');
  ok(e.streak === 1 && D.markDaily('pour', d3).ducks === 0, 'a missed day starts the streak over, and the same daily twice pays nothing');
  ok(D.dailyState().streak.best === 2 && D.dailyState().total === 4, 'the best streak and the number of dailies are kept');
  S.daily = null; S.ducks = 0;
}

// ---- a daily in Golden Grind keeps her own level safe ----
{
  dr3.open('grind', { d: 'decaf', lv: 3 });
  ok(S.grind.cur.lv === 3 && $('.grind'), 'her own Golden Grind level is open');
  const { grind } = await import('../js/grind/game.js');
  grind();
  const mine = JSON.stringify(S.grind.cur.grid);
  dr3.home(); dr3.openDaily('grind');
  ok(S.grind.cur.lv === dailyLv() && /Daily/.test($('.top h1').textContent) && S.grind.held && S.grind.held.lv === 3, 'the daily opens, says Daily, and her level waits');
  // set up a winning merge
  const t = S.grind.cur.target; S.grind.cur.grid.fill(0); S.grind.cur.grid[0] = t - 1; S.grind.cur.grid[1] = t - 1;
  dr3.home(); dr3.open('grind');
  $$('.gc')[0].click(); $$('.gc')[1].click();
  await wait(700);
  ok($('.win .dline') && /Daily done/.test($('.win .dline').textContent), 'winning the daily shows the streak on the win card');
  ok(S.daily.done[today()].includes('grind') && S.grind.lv.decaf === 1, 'the daily is marked done and her normal level count is left alone');
  ok(S.grind.cur && S.grind.cur.lv === 3 && JSON.stringify(S.grind.cur.grid) === mine, 'her own level comes back exactly as she left it');
  ok(/Next daily/.test($('.win [data-w=next]').textContent), 'the win card offers the next daily');
  S.ducks += 0;
  press('.win [data-w=next]');
  ok($('.scr') && !$('.grind'), 'Next daily opens another game');
  ok(S.trophies.first && S.trophies.daily1, 'the first win and the first daily earn trophies');
  dr3.home();
  ok(/1 of 26 done/.test($('.cont.dcard, .dstrip').textContent), 'home shows how many dailies are done');
  $('[data-go="dailies"]').click();
  ok($$('#sheet .dg').length === 26 && $$('#sheet .dg.done').length === 1 && $('#sheet [data-d="grind"].done'), 'the dailies list shows every game with a check on the done one');
  $('#shade').click(); await wait(20);
}

// ---- undo ----
{
  const G = await import('../js/grind/game.js');
  dr3.open('grind', { d: 'decaf', lv: 2 });
  const before = JSON.stringify([S.grind.cur.grid, S.grind.cur.grinds]);
  ok($('[data-a=undo]').classList.contains('off'), 'Golden Grind has an Undo button, dimmed until there is a move');
  G.grind(); G.grind();
  tool('undo'); tool('undo');
  ok(JSON.stringify([S.grind.cur.grid, S.grind.cur.grinds]) === before && $('[data-a=undo]').classList.contains('off'), 'Undo takes back grinds in Golden Grind');

  const SC = await import('../js/screw/game.js'), SE = await import('../js/screw/engine.js');
  dr3.open('screw', { d: 'decaf', lv: 2 });
  const c = S.screw.cur, s0 = c.L.screws.findIndex((_, i) => SE.free(c.L, c.gone, i));
  const all = $$('.bolt[data-s]').length;
  SC.tap(s0); await wait(300);
  const left = $$('.bolt[data-s]').length;
  tool('undo');
  ok(left === all - 1 && !S.screw.cur.gone.screws[s0] && $$('.bolt[data-s]').length === all && S.screw.cur.st.tray.length + S.screw.cur.st.mugs.reduce((a, m) => a + (m ? m.n : 0), 0) === 0, 'Undo puts the screw back in Screw Loose');

  const DR = await import('../js/drive/game.js'), DE = await import('../js/drive/engine.js');
  dr3.open('drive', { d: 'decaf', lv: 2 });
  const moves = S.drive.cur.moves, i0 = S.drive.cur.L.cars.findIndex((_, i) => DE.blocker(S.drive.cur.L, i) < 0);
  DR.tapCar(i0);
  tool('undo');
  ok(!S.drive.cur.L.cars[i0].gone && S.drive.cur.moves === moves && $(`.dmug[data-i="${i0}"]`), 'Undo brings the mug back in Drive-Thru Rage and refunds the move');

  const CU = await import('../js/cube/game.js'), CE = await import('../js/cube/engine.js');
  dr3.open('cube', { d: 'decaf', lv: 2 });
  const b0 = JSON.stringify(S.cube.cur.board), h0 = JSON.stringify(S.cube.cur.hand);
  let placed = false;
  for (let r = 0; r < 8 && !placed; r++) for (let q = 0; q < 8 && !placed; q++) if (CE.fits(S.cube.cur.board, S.cube.cur.hand[0].s, r, q)) placed = CU.tryPlace(0, r, q);
  tool('undo');
  ok(placed && JSON.stringify(S.cube.cur.board) === b0 && JSON.stringify(S.cube.cur.hand) === h0 && S.cube.cur.placed === 0, 'Undo puts the piece back in Sugar Cube Smash');

  const PK = await import('../js/peaks/game.js');
  dr3.open('peaks', { d: 'decaf', lv: 2 });
  const top = JSON.stringify(S.peaks.cur.top), si = S.peaks.cur.si;
  PK.drawStock(); tool('undo');
  ok(JSON.stringify(S.peaks.cur.top) === top && S.peaks.cur.si === si, 'Undo takes back a draw in Rage Peaks');

  const QK = await import('../js/quack/game.js'), QE = await import('../js/quack/engine.js');
  dr3.open('quack', { d: 'decaf', lv: 2 });
  const g0 = JSON.stringify(S.quack.cur.grid), m0 = S.quack.cur.moves;
  let swap = null;
  for (let a = 0; a < QE.W * QE.H && !swap; a++) for (const b of [a + 1, a + QE.W]) {
    if (b >= QE.W * QE.H || !QE.adjacent(a, b)) continue;
    const g = JSON.parse(g0), f = JSON.parse(JSON.stringify(S.quack.cur.foam));
    if (QE.play(g, f, a, b, S.quack.cur.k)) { swap = [a, b]; break; }
  }
  await QK.trySwap(...swap);
  tool('undo');
  ok(JSON.stringify(S.quack.cur.grid) === g0 && S.quack.cur.moves === m0, 'Undo takes back a swap in Quackdown');
  dr3.home();
}

// ---- trophies and stats ----
{
  $('[data-go="trophies"]').click();
  const { TROPHIES } = await import('../js/stats.js');
  ok(TROPHIES.length >= 60 && $$('#sheet .tro').length >= TROPHIES.length && $$('#sheet .tro.got').length >= 2, `the trophy shelf lists all ${TROPHIES.length} trophies with the won ones lit`);
  $('#sheet [data-t="stats"]').click();
  ok($('#sheet .bigstats') && /Levels won/.test($('#sheet').textContent) && /Golden Grind/.test($('#sheet .fav').textContent), 'the stats page shows levels won and her favorite game');
  $('#shade').click(); await wait(20);
}

// ---- the bigger Duck Shop ----
{
  S.ducks = 60;
  dr3.duckShop('decor');
  ok($('#sheet .seg') && $$('#sheet .ware').length === DECOR.length && $('#sheet .cafe'), 'the Café tab shows the café and everything to buy for it');
  $('#sheet [data-w="decor:plant"]').click();
  ok(S.ducks === 60 && /Tap again/.test($('#sheet [data-w="decor:plant"]').textContent), 'café things ask to tap again first');
  $('#sheet [data-w="decor:plant"]').click();
  ok(S.ducks === 52 && S.shop.decor.own.includes('plant'), 'buying the plant spends 8 ducks');
  $('#sheet [data-tab="mugs"]').click();
  $('#sheet [data-w="mugs:mint"]').click(); $('#sheet [data-w="mugs:mint"]').click();
  ok(S.ducks === 44 && S.shop.mugs.on === 'mint', 'buying mint mugs puts them on');
  $('#sheet [data-w="mugs:cream"]').click();
  ok(S.shop.mugs.on === 'cream' && S.ducks === 44, 'switching back to an owned mug is free');
  $('#sheet [data-w="mugs:mint"]').click();
  $('#sheet [data-tab="fits"]').click();
  ok($$('#sheet .ware').length === 6, 'the Friends tab has an outfit for each friend');
  $('#sheet [data-w="fits:wheresscuba"]').click(); $('#sheet [data-w="fits:wheresscuba"]').click();
  ok(S.ducks === 29 && S.shop.fits.own.includes('wheresscuba'), 'buying the scuba suit spends 15 ducks');
  ok(S.trophies.shop1, 'the first café buy earns a trophy');
  $('#shade').click(); await wait(20);
  ok($('.home .cafe') && $$('.home .cafe .fr').length === 2 && $('.hhead .ducks b').textContent === '29', 'the café shows up on home with Wheresscuba and Dacius, and the duck count updates');
  dr3.openPour({ d: 'decaf', lv: 1 });
  ok(/--cup:\s*#ddf6e8/.test($('.scr.pour').getAttribute('style')), 'Pour Decisions uses the mint mugs');
  dr3.home();
  const saved = JSON.parse(localStorage.getItem('dr3-save-v1'));
  ok(saved.shop.decor.own.includes('plant') && saved.shop.mugs.on === 'mint' && saved.trophies.first, 'shop items and trophies are saved');
}

done('extras', errors);
