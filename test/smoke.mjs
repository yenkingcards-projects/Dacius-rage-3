// The real game from index.html in a pretend iPhone page (minidom.mjs, nothing to install): home and
// its sheets, every mini game opened from its tile and played, undo, Rage, every daily, then a second
// start with that save. Fails on any error, console.error, NaN, blank screen or a load that never ends.
//   node test/smoke.mjs     or  NO_PIXELS=1 node test/smoke.mjs  (counts drawings, makes no pictures)
import { spawnSync } from 'node:child_process';
import { readFileSync, writeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const KEY = 'dr3-save-v1', part = process.argv[2];
if (!part) { // the game loads once per process, so each start gets its own; the save goes from one to the other
  const t0 = Date.now(); let bad = 0, input = '{}';
  for (const p of ['first', 'again']) {
    const r = spawnSync(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), p], { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe', 'pipe'], timeout: 120000, maxBuffer: 1e8 });
    process.stdout.write(r.stdout + r.stderr); input = r.output[3];
    // a start that dies quietly never prints its last line
    if (r.status !== 0 || !r.stdout.includes(`${p}: ok`)) { bad = 1; console.log(`FAIL: the ${p} start (exit ${r.status ?? r.signal})`); break; }
  }
  console.log(bad ? 'smoke: FAILED' : `smoke: ok in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad);
}

const { boot, page, pixels, canvasMB, draw, clock } = await import('./minidom.mjs');
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], fails = [];
let D = null, where = 'loading', seen = 0, seed = 11, homes = 0;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = a => a[(R() * a.length) | 0];
Math.random = R; // the same game every time
const fail = s => { if (fails.length < 20) fails.push(`${where}: ${s}`); };
const nan = (o, p = 'S') => { if (typeof o === 'number') return Number.isFinite(o) ? '' : p; if (o && typeof o === 'object') for (const k in o) { const r = nan(o[k], p + '.' + k); if (r) return r; } return ''; };
// the picture maker holds on to every drawing until the canvas is read
const flush = () => { if (pixels) for (const r of draw.canvases) { const c = r.deref(); if (c && c._c && c._n !== c._read) { c._read = c._n; c._c.data(); } } };
const run = (sec, each, fps = 20) => page.run(sec, { fps, each: i => { if (i % 30 === 29) flush(); if (each) each(i); } });

function look() { // after every step: errors, odd words, numbers
  for (; seen < page.errors.length; seen++) fail(page.errors[seen].stack.split('\n').slice(0, 4).join('\n      '));
  for (const l of page.logs.splice(0)) fail('console: ' + l.split('\n').slice(0, 3).join(' ').slice(0, 300));
  const n = nan(D && D.S); if (n) fail('not a number: ' + n);
  const m = document.body.textContent.match(/.{0,25}(NaN|undefined|Infinity|\[object).{0,15}/); if (m) fail(`shows "${m[0]}"`);
}
const scr = () => $('#app .scr'), sheet = () => $('#sheet:not(.hidden)');
const press = (el, what) => { if (el) page.tap(el); else fail('no ' + what); return !!el; };
const close = async () => { if (sheet()) { page.tap($('#shade')); await run(.2); } };
const drawn = c => c.shown() > .02; // more than one colour on it

// The board of every game: at least this many of these, or a canvas with something on it.
const BOARD = {
  sudoku: ['.c', 81], picture: ['.pc', 25], brain: ['.ch, .k', 4], shot: ['.slot', 16], word: ['.wbcell', 16], lines: ['.lldot', 4], memo: ['.mmcard', 8], push: ['.ppbox', 3],
  pour: ['.mug .f', 8], grind: ['.gc', 30], screw: ['.pl .bolt', 6], treat: ['.tttile', 12], cube: ['.cc', 64], quack: ['.qc img', 56], drive: ['.dmug', 4], peaks: ['.pk .fc', 28],
  blast: ['.mbm', 40], sparkle: ['.sc', 144], sprinkle: ['.sspic'], sand: ['.sgjar'], brick: ['.court'], pin: ['.pinc'], hold: ['.hills'], mug: ['.wheel'], foam: ['.fpcup'], gulp: ['.gyfloor'],
};
function board(id, fresh) {
  const s = scr(), [sel, n] = BOARD[id] || [];
  if (!s || !s.classList.contains(id)) return fail(`is not on the screen (${s ? s.className : 'nothing'})`);
  if (!sel) return fail('has no line in BOARD, add one');
  const got = s.querySelectorAll(sel).length;
  if (!got || (fresh && n && got < n)) fail(`blank board: ${got} of ${sel}`);
  else if (!n && !drawn(s.querySelector(sel))) fail(`blank board: nothing drawn on ${sel}`);
  if (!drawn($('#sky'))) fail('blank background');
}
// A finger somewhere on the board: a tap or a drag.
function poke(i) {
  const s = scr(); if (i % 4 !== 1 || !s || s.classList.contains('home') || sheet()) return;
  const b = [...s.querySelectorAll('button, canvas, .c, .pc, .sc, .cc, .slot, .wbcell, .dmug')].filter(e => !['back', 'menu', 'restart', 'rage'].includes(e.dataset.a));
  const el = any(b), x = R() * 390, y = 150 + R() * 550; if (!el) return;
  if (R() < .6) { page.tap(el, x, y); return; }
  const at = (t, k, buttons = 1) => el.dispatchEvent(page.event(t, { clientX: x + k * 15 * (R() - .5), clientY: y + k * 15 * (R() - .5), buttons }));
  at('pointerdown', 0); for (let k = 1; k < 6; k++) at('pointermove', k); at('pointerup', 5, 0);
}
async function onHome() {
  await run(.25);
  if (!$('#app .home')) { fail('did not come back home'); D.home(); await run(.25); }
  const n = $$('#app .tile').length; if (n !== Object.keys(D.LIVE).length) fail(`home shows ${n} games`);
  if (homes++ % 8 === 0 && !drawn($('#sky'))) fail('blank home background');
}
async function back() { await close(); if (!$('#app .home')) press($('#app [data-a=back]'), 'back button'); await onHome(); look(); }
const listeners = () => [window, document, document.documentElement, document.body, $('#app')].reduce((n, t) => n + Object.values(t._l || {}).reduce((a, l) => a + l.length, 0), 0);

async function first(GAMES) {
  const before = listeners();
  D.S.ducks = 400; // enough for the shop, hints and a bought Rage
  for (const go of ['settings', 'trophies', 'grimoire', 'dailies', 'shop']) {
    where = go; if (!press($(`#app [data-go=${go}]`), 'button')) continue; await run(.3);
    if (!sheet() || sheet().textContent.length < 40) fail('blank sheet');
    if (go === 'settings') for (const r of $$('#sheet .row')) for (let k = 0; k < 2; k++) { page.tap(r); await run(.1); } // off and on again
    for (const t of $$('#sheet [data-tab]').map(b => b.dataset.tab)) { page.tap($(`#sheet [data-tab=${t}]`)); await run(.2); page.tap(any($$('#sheet button:not([data-tab])'))); await run(.2); look(); }
    look(); await back();
  }
  for (const id of GAMES) {
    where = id; if (!press($(`#app [data-game=${id}]`), 'tile')) continue; await run(.2);
    // the picker: the second difficulty, or the first thing offered
    for (let k = 0; sheet() && k < 3; k++) { page.tap($$('#sheet [data-d]')[1] || $('#sheet [data-l=warm], #sheet [data-p], #sheet [data-deck], #sheet [data-lv=c]')); await run(.2); }
    await run(.3); board(id, true); look();
    await run(1.5, poke); look(); await close();
    const undo = $('#app [data-a=undo]'), rage = $('#app [data-a=rage]');
    if (undo) page.tap(undo); await run(.1);
    if (rage) page.tap(rage); await run(2.5); look();
    if (rage && id === 'cube') { for (let k = 0; k < 8 && !sheet(); k++) { await run(.5); page.tap(rage); } const had = D.S.ducks; if (press($('#sheet [data-m=buy]'), 'button that buys another Rage')) await run(2.5); if (D.S.ducks !== had - 2) fail(`a Rage took ducks from ${had} to ${D.S.ducks}`); look(); }
    await close();
    await run(.8, poke); look(); await back();
    gc(); await run(.05); gc(); if (canvasMB() > 120) fail(`${canvasMB()} MB of canvas kept after leaving`);
  }
  for (const id of GAMES) {
    where = id + ' daily'; D.openDaily(id); await run(.3);
    if (!sheet() && (!scr() || scr().classList.contains('home'))) fail('does not open');
    await run(.2); look(); await back();
  }
  where = 'after all games';
  if (listeners() > before) fail(`listeners on the page grew from ${before} to ${listeners()}`);
  if (clock.frames.size > 1) fail(clock.frames.size + ' frame loops on home');
  for (const id of GAMES) if (BOARD[id][0] && D.S[id] && D.S[id].lv) { D.open(id, { d: 'drip', lv: 3 }); await run(.1); D.home(); await run(.05); } // a level going in each game
  localStorage.full = true; D.S.ducks++; page.hide(); page.hide(false); await run(.2); localStorage.full = false; // a full phone, then room again
  page.hide(); look();
  const raw = localStorage.getItem(KEY); if (!raw || nan(JSON.parse(raw)) || JSON.parse(raw).ducks !== D.S.ducks) fail('the save is not what is on the screen');
  writeSync(3, JSON.stringify(Object.fromEntries([...Array(localStorage.length).keys()].map(i => [localStorage.key(i), localStorage.getItem(localStorage.key(i))]))));
}
async function again(GAMES, old) {
  where = 'the save'; if (D.S.ducks !== old.ducks) fail(`${old.ducks} ducks were saved, ${D.S.ducks} came back`);
  let going = 0; // runs in Hold Your Rage are short and start fresh, so that one always asks
  for (const id of GAMES) {
    where = id + ' again'; const c = old[id] && old[id].cur; if (!press($(`#app [data-game=${id}]`), 'tile')) continue; await run(.5);
    if (c && c.d && !c.won && id !== 'hold') { going++; board(id); if (D.S[id].cur.lv !== c.lv || D.S[id].cur.d !== c.d) fail('another level came back'); await run(.5, poke); }
    else if (!sheet() && $('#app .home')) fail('does not open');
    look(); await back();
  }
  where = 'the save'; if (going < 20) fail(`only ${going} levels were still going`);
}

try {
  const save = JSON.parse(readFileSync(0, 'utf8'));
  await boot({ search: '?debug', width: 390, height: 844, dpr: 2, save });
  await page.open(); await run(2); D = window.__dr3; look();
  if (!D) fail('the game did not start');
  else {
    if ($('#load')) fail('the loading screen never went away');
    for (const id in D.BROKEN) fail(id + ' did not load');
    await onHome();
    if (part === 'first') await first(Object.keys(D.LIVE)); else await again(Object.keys(D.LIVE), JSON.parse(save[KEY]));
  }
} catch (e) { fail(e.stack); }
look();
const line = `${part}: ${fails.length ? 'FAILED' : 'ok'}, ${D ? Object.keys(D.LIVE).length : 0} games, ${page.frames} frames, ${draw.calls} drawings, ${canvasMB()} MB of canvas, ${pixels ? 'real pixels' : 'no pixels'}`;
writeSync(1, [line, ...fails.map(f => '  ' + f)].join('\n') + '\n');
process.exit(fails.length ? 1 : 0);
