// Dacius Rage 3: Fast & Rageous. Boot, home screen and settings.
import { S, save, resetAll, today } from './save.js';
import { unlock, sfx } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { heroPic, duckPic, iconPic, tilePic, img, setHat } from './art.js';
import { cafeScene, shopState } from './shop.js';
import { duckShop, hats } from './shop.js';
import { openSudoku, closeSudoku, hasGame, progress, miniBoard, pickLevel, refillQueue } from './sudoku/game.js';
import { levelById } from './sudoku/engine.js';
import { openPicture, closePicture, album, hasPicture, currentPic, pictureProgress, thumbPic } from './picture/game.js';
import { openPour, hasPour, pourInfo } from './pour/game.js';
import { openShot, hasShot, shotInfo } from './shot/game.js';
import { openBrain, hasBrain, brainInfo } from './brain/game.js';
import { openGrind, hasGrind, grindInfo } from './grind/game.js';
import { openCube, hasCube, cubeInfo } from './cube/game.js';
import { openScrew, hasScrew, screwInfo } from './screw/game.js';
import { openQuack, hasQuack, quackInfo } from './quack/game.js';
import { openBrick, hasBrick, brickInfo } from './brick/game.js';
import { openPin, hasPin, pinInfo } from './pin/game.js';
import { openDrive, hasDrive, driveInfo } from './drive/game.js';
import { openPeaks, hasPeaks, peaksInfo } from './peaks/game.js';
import { openHold, hasHold, holdInfo } from './hold/game.js';
import { openMug, hasMug, mugInfo } from './mug/game.js';
import { openSparkle, hasSparkle, sparkleInfo } from './sparkle/game.js';
import { HOOK, store, holdCur, unholdCur } from './cafe.js';
import { DAILY_GAMES, dailyLv, isDailyDone, doneOn, streakNow, dailyOf, dayLabel, DAILY } from './daily.js';
import { settleTrophies } from './stats.js';
import { trophySheet } from './shelf.js';

const app = document.getElementById('app');
// The home screen is a few shelves. Only games that are ready show up.
const GAMES = {
  sudoku: { name: 'Rage Doku', ready: true },
  picture: { name: 'Picture Rage', ready: true },
  brain: { name: 'Brain Rage', ready: true },
  pour: { name: 'Pour Decisions', ready: true },
  shot: { name: 'Espresso Yourself', ready: true },
  grind: { name: 'Golden Grind', ready: true },
  screw: { name: 'Screw Loose', ready: true },
  cube: { name: 'Sugar Cube Smash', ready: true },
  quack: { name: 'Quackdown', ready: true },
  brick: { name: 'Brick Rage', ready: true },
  pin: { name: 'Pin Panic', ready: true },
  drive: { name: 'Drive-Thru Rage', ready: true },
  peaks: { name: 'Rage Peaks', ready: true },
  hold: { name: 'Hold Your Rage', ready: true },
  mug: { name: 'Mug Shot', ready: true },
  sparkle: { name: 'Picture Rage Sparkle', ready: true },
};
// The coffee games that open the same way: each has open, has (a game going) and info.
const CAFE = {
  pour: { open: openPour, has: hasPour, info: pourInfo },
  shot: { open: openShot, has: hasShot, info: shotInfo },
  brain: { open: openBrain, has: hasBrain, info: brainInfo },
  grind: { open: openGrind, has: hasGrind, info: grindInfo },
  cube: { open: openCube, has: hasCube, info: cubeInfo },
  screw: { open: openScrew, has: hasScrew, info: screwInfo },
  quack: { open: openQuack, has: hasQuack, info: quackInfo },
  brick: { open: openBrick, has: hasBrick, info: brickInfo },
  pin: { open: openPin, has: hasPin, info: pinInfo },
  drive: { open: openDrive, has: hasDrive, info: driveInfo },
  peaks: { open: openPeaks, has: hasPeaks, info: peaksInfo },
  hold: { open: openHold, has: hasHold, info: holdInfo },
  mug: { open: openMug, has: hasMug, info: mugInfo },
  sparkle: { open: openSparkle, has: hasSparkle, info: sparkleInfo },
};
const SHELVES = [
  { name: 'Brain Brews', games: ['sudoku', 'picture', 'sparkle', 'brain'] },
  { name: 'Sort and Merge', games: ['pour', 'shot', 'grind', 'screw'] },
  { name: 'Quick Rage', games: ['cube', 'quack', 'brick', 'pin', 'drive', 'peaks', 'hold', 'mug'] },
];

// Which game the Continue card offers: the last one played if it is still going.
function contCard() {
  const playing = hasGame(), c = S.sudoku.cur, d = today(), pp = currentPic();
  const card = (go, pic, w, small, b, em) => `<button class="cont" data-go="${go}"><img src="${pic}" width="${w}" height="84" alt=""><span><small>${small}</small><b>${b}</b><em>${em}</em></span></button>`;
  const opts = {
    picture: () => pp && card('picture', thumbPic(pp.id, 84), 84, 'Continue', 'Picture Rage', `Mystery picture · ${pictureProgress()}% done`),
    sudoku: () => playing && card('continue', miniBoard(c), 84, 'Continue', 'Rage Doku', `${c.daily ? 'Daily' : levelById(c.level).name} · ${progress(c)}% done`),
  };
  for (const k of Object.keys(CAFE)) opts[k] = () => CAFE[k].has() && card(k, tilePic(k), 120, 'Continue', GAMES[k].name, CAFE[k].info());
  const first = opts[S.last] && opts[S.last]();
  if (first) return first;
  for (const k of ['sudoku', 'picture', ...Object.keys(CAFE)]) { const h = opts[k](); if (h) return h; }
  return '';
}
// Today's dailies: a big card when there is nothing to continue, a slim strip under the
// Continue card otherwise.
function dailyCard(big) {
  const n = doneOn().length, all = DAILY_GAMES.length, k = streakNow();
  const line = n >= all ? 'Every daily done. See you tomorrow!' : `${n} of ${all} done${k ? ` · ${k} day streak` : ` · +${DAILY.ducks} bonus ducks each`}`;
  if (big) return `<button class="cont dcard" data-go="dailies"><img src="${heroPic('dacius', n ? 'happy' : 'idle')}" width="64" height="84" alt=""><span><small>${dayLabel()}</small><b>Today's dailies</b><em>${line}</em></span></button>`;
  return `<button class="dstrip" data-go="dailies">${img(iconPic('sun'), 24, 24)}<span><b>Today's dailies</b><em>${line}</em></span></button>`;
}
// Every game's daily, with a check on the ones done today.
function dailies() {
  const n = doneOn().length, k = streakNow(), next = DAILY_GAMES.find(id => !isDailyDone(id));
  sheet(`<h2>Today's dailies <small class="sub">${dayLabel()} · ${n} of ${DAILY_GAMES.length} done</small></h2>
    <p class="dnote">${k ? `${k} day streak. ` : ''}Each daily gives ${DAILY.ducks} bonus ducks. Keep a streak going for more: +1 at 3 days, +2 at 7 days.</p>
    <div class="dgrid">${DAILY_GAMES.map(id => `<button class="dg${isDailyDone(id) ? ' done' : ''}${id === next ? ' next' : ''}" data-d="${id}"><img src="${tilePic(id)}" width="120" height="84" alt="">${isDailyDone(id) ? `<i>${img(iconPic('check'), 20, 20)}</i>` : ''}<b>${GAMES[id].name}</b></button>`).join('')}</div>`,
  sh => sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.tap(); openDaily(b.dataset.d); }));
}
// Start (or go back to) a game's daily. A normal level in progress waits until the daily is done.
function openDaily(id) {
  closeSheet(true);
  const d = today();
  if (id === 'sudoku') return openSudoku(app, home, { daily: d });
  if (id === 'picture') return openPicture(app, home, { daily: true });
  if (id === 'brain' || id === 'shot') return CAFE[id].open(app, home, { daily: true });
  const g = store(id);
  if (g.cur && dailyOf(g.cur) === d && !g.cur.won) return CAFE[id].open(app, home);
  holdCur(g);
  CAFE[id].open(app, home, { d: g.diff, lv: dailyLv(d) });
}
// After a daily: her own levels in that game.
function openMine(id) {
  closeSheet(true);
  if (id === 'sudoku') return hasGame() ? openSudoku(app, home) : pickLevel(true, app, home);
  if (id === 'picture') return hasPicture() ? openPicture(app, home) : album(app, home);
  if (CAFE[id].has()) return CAFE[id].open(app, home);
  if (id === 'shot' || id === 'brain') return CAFE[id].open(app, home);
  CAFE[id].open(app, home, { d: store(id).diff });
}
HOOK.open = (id, o = {}) => o.daily ? openDaily(id) : openMine(id);
HOOK.mine = openMine;
// A daily left unfinished from an earlier day is dropped, and her own level comes back.
function dropOldDailies() {
  const d = today();
  for (const id of DAILY_GAMES) {
    const g = S[id]; if (!g) continue;
    const day = dailyOf(g.cur);
    if (day && day !== d) { g.cur = null; unholdCur(g); }
    if (id === 'shot' && g.day && g.day.daily !== d) g.day = null;
  }
  const pg = S.picture.games;
  for (const k of Object.keys(pg)) if (pg[k].daily && pg[k].daily !== d) delete pg[k].daily;
  save();
}

function home() {
  const again = !!app.querySelector('.home'); // a refresh of home (shop, settings) skips the entrance
  closeSheet(true);
  dropOldDailies();
  const cont = contCard(), scene = cafeScene();
  let n = 0; // tiles rise in one after another
  const tile = id => `<button class="tile" data-game="${id}" style="--i:${n++}"><img src="${tilePic(id)}" width="120" height="84" alt=""><b>${GAMES[id].name}</b></button>`;
  app.innerHTML = `
  <div class="scr home${again ? ' still' : ''}">
    <header class="hhead">
      <button class="ducks" data-go="shop" aria-label="Duck Shop">${img(duckPic(26), 26, 26)}<b>${S.ducks}</b><small>Shop</small></button>
      <span class="hbtns"><button class="ib" data-go="trophies" aria-label="Trophies and stats">${img(iconPic('trophy'), 26, 26)}</button>
      <button class="ib" data-go="settings" aria-label="Settings">${img(iconPic('gear'), 26, 26)}</button></span>
    </header>
    <div class="logo"><b>DACIUS RAGE <em>3</em></b><span>Fast &amp; Rageous: Tokyo Brain Drift</span></div>
    ${scene}
    ${cont}${dailyCard(!cont)}
    ${SHELVES.map(sh => { const ready = sh.games.filter(id => GAMES[id].ready); return ready.length ? `<h3 class="shelf">${sh.name}</h3><div class="tiles">${ready.map(tile).join('')}</div>` : ''; }).join('')}
  </div>`;
}

app.addEventListener('click', e => {
  if (!app.querySelector('.home')) return;
  const b = e.target.closest('[data-go],[data-game]');
  if (!b) return;
  sfx.tap();
  const go = b.dataset.go, game = b.dataset.game;
  if (go === 'continue') openSudoku(app, home);
  else if (go === 'dailies') dailies();
  else if (go === 'trophies') trophySheet();
  else if (go === 'cafe') duckShop(home, 'decor');
  else if (go === 'new') pickLevel(true, app, home);
  else if (go === 'settings') settings();
  else if (go === 'shop') duckShop(home);
  else if (go === 'picture') openPicture(app, home);
  else if (CAFE[go || game]) CAFE[go || game].open(app, home);
  else if (game === 'picture') { if (hasPicture()) openPicture(app, home); else album(app, home); }
  else if (game === 'sudoku') { if (hasGame()) openSudoku(app, home); else pickLevel(true, app, home); }
});

function settings() {
  const row = (k, label) => `<button class="row" data-s="${k}"><span>${label}</span><i class="sw${S.settings[k] ? ' on' : ''}"></i></button>`;
  sheet(`<h2>Settings</h2>
    ${row('sound', 'Sound')}${row('vib', 'Vibration')}${row('mistakes', 'Show wrong numbers in red')}${row('big', 'Bigger numbers')}
    <button class="big ghost danger" data-s="reset">Reset everything</button>`, sh => {
    sh.querySelectorAll('.row').forEach(r => r.onclick = () => { const k = r.dataset.s; S.settings[k] = !S.settings[k]; r.querySelector('.sw').classList.toggle('on', S.settings[k]); save(); });
    const rb = sh.querySelector('[data-s=reset]');
    rb.onclick = () => {
      if (rb.dataset.sure) { resetAll(); setHat(null); closeSheet(); home(); toast('Everything is reset.'); return; }
      rb.dataset.sure = 1; rb.textContent = 'Tap again to reset everything';
    };
  });
}

// Dacius wears the hat she picked in the Duck Shop.
setHat(hats().on);

// Press feedback: the button under the finger dips right away (CSS .prs), instead of waiting
// for iPhone's late :active. A scroll or lift lets it spring back.
const PRESS = '.ib, .tb, .k, .tile, .cont, .big, .lv, .ch, .dstrip, .dg, .cafe, .thumb, .ducks, .sb, .stock, .gem, .hat, .cpiece, .seg button, .guess button';
let pressed = null;
const unpress = () => { if (pressed) { pressed.classList.remove('prs'); pressed = null; } };
document.addEventListener('pointerdown', e => {
  unpress();
  const b = e.target && e.target.closest ? e.target.closest(PRESS) : null;
  if (b && !b.disabled) { pressed = b; b.classList.add('prs'); }
}, { capture: true, passive: true });
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, unpress, { capture: true, passive: true });
document.addEventListener('touchstart', () => {}, { passive: true }); // lets iPhone Safari show :active at all

// first touch unlocks sound on iPhone
window.addEventListener('pointerdown', unlock, { once: false, passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
// When a new version takes over, reload once so the newest games show on this open.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

export function start() {
  const load = document.getElementById('load');
  settleTrophies(); // count what she did before trophies existed, without a pile of toasts
  home();
  if (load) { load.classList.add('out'); setTimeout(() => load.remove(), 500); }
  setTimeout(refillQueue, 1500);
}
start();
if (location.search.includes('debug')) window.__dr3 = { S, home, openSudoku: o => openSudoku(app, home, o), openPicture: o => openPicture(app, home, o), openPour: o => openPour(app, home, o), openShot: o => openShot(app, home, o), openBrain: o => openBrain(app, home, o), open: (k, o) => CAFE[k].open(app, home, o), openDaily, dailies, trophySheet, duckShop: t => duckShop(home, t) };
