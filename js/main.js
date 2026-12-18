// Dacius Rage 3: Fast & Rageous. Boot, home screen and settings.
import { S, save, resetAll, today } from './save.js';
import { unlock, sfx } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { heroPic, duckPic, iconPic, tilePic, img, setHat } from './art.js';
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
  return S.sudoku.daily[d]
    ? card('new', heroPic('dacius', 'happy'), 64, 'Daily done', 'New puzzle', `Streak: ${S.sudoku.streak.n} day${S.sudoku.streak.n === 1 ? '' : 's'}`)
    : card('daily', heroPic('dacius', 'idle'), 64, 'Today', 'Daily puzzle', 'Rage Doku · +2 bonus ducks');
}

function home() {
  closeSheet(true);
  const tile = id => `<button class="tile" data-game="${id}"><img src="${tilePic(id)}" width="120" height="84" alt=""><b>${GAMES[id].name}</b></button>`;
  app.innerHTML = `
  <div class="scr home">
    <header class="hhead">
      <button class="ducks" data-go="shop" aria-label="Duck Shop">${img(duckPic(26), 26, 26)}<b>${S.ducks}</b><small>Shop</small></button>
      <button class="ib" data-go="settings" aria-label="Settings">${img(iconPic('gear'), 26, 26)}</button>
    </header>
    <div class="logo"><b>DACIUS RAGE <em>3</em></b><span>Fast &amp; Rageous: Tokyo Brain Drift</span></div>
    ${contCard()}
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
  else if (go === 'daily') openSudoku(app, home, { daily: today() });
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
  home();
  if (load) { load.classList.add('out'); setTimeout(() => load.remove(), 500); }
  setTimeout(refillQueue, 1500);
}
start();
if (location.search.includes('debug')) window.__dr3 = { S, home, openSudoku: o => openSudoku(app, home, o), openPicture: o => openPicture(app, home, o), openPour: o => openPour(app, home, o), openShot: o => openShot(app, home, o), openBrain: o => openBrain(app, home, o), open: (k, o) => CAFE[k].open(app, home, o) };
