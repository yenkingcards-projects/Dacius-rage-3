// Headless play-through of the real page: DR3_DEPS=/path/with/node_modules node test/ui.mjs
// (or run `npm i` inside test/ first). Uses jsdom for the page and @napi-rs/canvas for drawing.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
const { JSDOM } = req('jsdom');
const { createCanvas, Image } = req('@napi-rs/canvas');
globalThis.Image = Image;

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

let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const tapCell = i => $$('.board .c')[i].dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
const key = d => $(`.k[data-d="${d}"]`).click();
const tool = a => $(`[data-a="${a}"]`).click();

await import('../js/main.js');
(await import('../js/rage.js')).RAGE.ms = 60; // the tap-to-charge window, shortened for tests
const { S } = w.__dr3 || {};
ok($('.home') && $$('.tile').length >= 8 && $$('.shelf').length === 3, `home shows ${$$('.tile').length} ready games on 3 shelves`);
ok($('.cont.dcard') && /Today's dailies/.test($('.cont').textContent) && !$('.cafe'), 'with nothing in progress, the big card is the dailies, and no café yet');
ok($$('.home button:not(.tile)').length === 5 && ['dailies','shop','grimoire','trophies','settings'].every(go => $('.home [data-go='+go+']')), `home has only Dailies, Duck Shop, Café Grimoire, Trophies and Settings (${$$('.home button:not(.tile)').length})`);

// open Rage Doku from its tile: level picker
$('[data-game="sudoku"]').click();
ok(!$('#sheet').classList.contains('hidden') && $$('#sheet .lv').length === 5, 'level picker shows daily + 4 levels');
$('#sheet [data-l="chill"]').click();
ok($$('.board .c').length === 81, 'board has 81 boxes');
ok($$('.sudoku button').length <= 9 + 4 + 2, `play screen buttons: 9 keys + ${$$('.sudoku button').length - 9} others`);
const cur = S.sudoku.cur;
ok(cur && cur.level === 'chill', 'a Chill game started');
const cells = $$('.board .c');
ok(cur.givens.every((v, i) => (cells[i].querySelector('.v').textContent || '') === (v ? String(v) : '')), 'givens are drawn on the board');
const firstCell = cells[0];

// wrong number then Rage stomps it
const empties = cur.givens.map((v, i) => v ? -1 : i).filter(i => i >= 0);
const a = empties[0], wrongD = cur.sol[a] % 9 + 1;
tapCell(a); key(wrongD);
ok(cur.board[a] === wrongD && cells[a].classList.contains('bad'), 'wrong number shows red');
ok(cur.mistakes === 1, 'mistake counted');
tool('rage'); await wait(900);
ok(cur.board[a] === 0 && cur.rage === 2, 'Rage stomped the wrong number and used a charge');

// picked empty box: Rage shows the top 2 guesses, one right
tapCell(a); tool('rage'); await wait(900);
const gs = $$('.guess [data-g]').map(b => +b.dataset.g);
ok(!$('.guess').classList.contains('hidden') && gs.length === 2 && gs.includes(cur.sol[a]), `Rage showed two guesses ${gs} with the right one`);
$(`.guess [data-g="${cur.sol[a]}"]`).click();
ok(cur.board[a] === cur.sol[a], 'tapping the right guess places it');

// notes mode, then placing clears matching notes in peers
const b = empties.find(i => i !== a && !cur.board[i]);
tool("notes"); tapCell(b); key(cur.sol[b]); key(cur.sol[b] === 5 ? 6 : 5); // a second note that is not the answer
ok(cur.notes[b] & (1 << (cur.sol[b] - 1)), 'note added in notes mode');
tool('notes');
const peer = empties.find(i => i !== b && !cur.board[i] && (Math.floor(i / 9) === Math.floor(b / 9)));
if (peer !== undefined) { tapCell(peer); tool('notes'); key(cur.sol[b]); tool('notes'); }
tapCell(b); key(cur.sol[b]);
ok(cur.board[b] === cur.sol[b] && cur.notes[b] === 0, 'number placed over notes');
if (peer !== undefined) ok(!(cur.notes[peer] & (1 << (cur.sol[b] - 1))), 'placing cleared that note in the same row');

// undo puts it back
tool('undo');
ok(cur.board[b] === 0, 'undo removed the number');
tapCell(b); key(cur.sol[b]);

// no box picked: Rage flashes the easiest box with its notes
cur.rage = 1;
const sudokuRoot = $('.sudoku');
// pick a given box (not editable), so Rage has no empty box to open
const given = cur.givens.findIndex(v => v);
tapCell(given);
tool('rage'); await wait(900);
const flashed = $$('.board .c.flash').filter(c => c !== cells[a]); // the guess box may still be glowing
ok(flashed.length === 1, 'Rage flashed one easy box');
const fi = cells.indexOf(flashed[0]);
ok(fi >= 0 && !cur.board[fi] && cur.notes[fi] & (1 << (cur.sol[fi] - 1)), 'flashed box shows notes that include the answer');
ok(cur.rage === 0 && $('[data-a="rage"]').classList.contains('empty'), 'Rage button shows empty');

// Full Rage: 3 charges, nothing picked, fills every note
cur.rage = 3; tapCell(given); tool('rage'); await wait(900);
const openCells = cur.board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
ok(cur.rage === 0 && openCells.every(i => cur.notes[i]), 'Full Rage filled in every note');

// earning Rage back: 9 right numbers gives one charge
cur.rage = 0; cur.earn = 0;
let placed = 0;
for (const i of openCells) { if (placed >= 9) break; tapCell(i); key(cur.sol[i]); placed++; }
ok(cur.rage === 1, `9 right numbers earned a Rage charge back (rage=${cur.rage})`);

// the board is never rebuilt while playing (iPhone tap bug in DR2)
ok($$('.board .c')[0] === firstCell && $('.sudoku') === sudokuRoot, 'board boxes are the same elements after many moves');

// finish the puzzle
const ducks0 = S.ducks;
for (let i = 0; i < 81; i++) if (cur.board[i] !== cur.sol[i]) { tapCell(i); key(cur.sol[i]); }
ok(cur.won && $('.win'), 'solving shows the win card');
ok(S.ducks === ducks0 + 2, `Golden Ducks added (${S.ducks - ducks0})`);
ok(S.sudoku.stats.chill && S.sudoku.stats.chill.done === 1, 'stats counted the finish');
const saved = JSON.parse(localStorage.getItem('dr3-save-v1'));
ok(saved && saved.sudoku.cur.won && saved.ducks === S.ducks, 'progress is saved');

// next puzzle straight from the win card
$('[data-w="next"]').click();
ok(S.sudoku.cur && !S.sudoku.cur.won && S.sudoku.cur.level === 'chill' && !$('.win'), 'Next puzzle starts a fresh Chill');
// back home: continue card shows progress
tool('back');
ok($('.home') && /Continue/.test($('.cont').textContent), 'home shows Continue for the game in progress');
$('[data-go="sudoku"]').click();
ok($('.sudoku'), 'Continue opens the game again');
tool('back');

// daily puzzle is the same for everyone today
const { generate } = await import('../js/sudoku/engine.js');
const { hash } = await import('../js/rng.js');
$('[data-game="sudoku"]').click(); // game in progress: resumes
ok($('.sudoku'), 'tile resumes a game in progress');
tool('menu'); $('[data-m="new"]').click(); $('#sheet [data-l="daily"]').click();
const d = S.sudoku.cur.daily;
ok(d && JSON.stringify(S.sudoku.cur.givens) === JSON.stringify(generate('warm', hash('dr3-daily-' + d)).givens), 'daily puzzle comes from the date');
tool('back');

// the Duck Shop: hats for Dacius
{
  const { HATS, wornHat, heroPic } = await import('../js/art.js');
  S.ducks = 9;
  $('[data-go="shop"]').click();
  ok(!$('#sheet').classList.contains('hidden') && $$('#sheet .hat').length === HATS.length && /9 ducks/.test($('#sheet').textContent), 'tapping the ducks opens the Duck Shop with every hat');
  $('#sheet [data-h="crown"]').click();
  ok(S.ducks === 9 && !S.hats.own.includes('crown'), 'a hat she cannot afford is not bought');
  $('#sheet [data-h="shades"]').click();
  ok(S.ducks === 9 && /Tap again/.test($('#sheet [data-h="shades"]').textContent), 'the first tap asks to tap again');
  $('#sheet [data-h="shades"]').click();
  ok(S.ducks === 1 && S.hats.own.includes('shades') && S.hats.on === 'shades' && wornHat() === 'shades', 'buying the shades spends 8 ducks and Dacius wears them');
  ok(heroPic('dacius', 'idle') !== heroPic('dacius', 'idle', null) && heroPic('bbear', 'idle') === heroPic('bbear', 'idle', 'shades'), 'the hat changes how Dacius looks, and only Dacius');
  $('#sheet [data-h="shades"]').click();
  ok(S.hats.on === null && S.ducks === 1, 'tapping a worn hat takes it off for free');
  $('#sheet [data-h="shades"]').click();
  ok(S.hats.on === 'shades' && S.ducks === 1, 'wearing an owned hat again is free');
  $('#shade').click(); await wait(20);
  ok($('.home') && $('.hhead .ducks b').textContent === String(S.ducks) && S.ducks < 9, 'closing the shop shows the new duck count');
  const saved = JSON.parse(localStorage.getItem('dr3-save-v1'));
  ok(saved.hats.on === 'shades' && saved.hats.own.includes('shades'), 'the hat is saved');
}

// settings
$('[data-go="settings"]').click();
const row = $('#sheet [data-s="mistakes"]'); row.click();
ok(S.settings.mistakes === false, 'settings switch changes the setting');
row.click();
$('#shade').click();

// the queue fills itself so new puzzles are instant
await wait(4000);
ok(['chill', 'warm', 'spicy', 'rage'].every(l => S.sudoku.queue[l]), 'puzzle queue filled for all levels');

ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
console.log(fail ? `${fail} UI checks failed` : 'all UI checks passed');
process.exit(fail ? 1 : 0);
