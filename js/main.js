// Dacius Rage 3: Fast & Rageous. Boot, home screen and settings.
import { S, save, resetAll, today } from './save.js';
import { unlock, sfx } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { heroPic, duckPic, iconPic, tilePic, img } from './art.js';
import { openSudoku, closeSudoku, hasGame, progress, miniBoard, pickLevel, refillQueue } from './sudoku/game.js';
import { levelById } from './sudoku/engine.js';
import { openPicture, closePicture, album, hasPicture, currentPic, pictureProgress, thumbPic } from './picture/game.js';

const app = document.getElementById('app');
const GAMES = [
  { id: 'sudoku', name: 'Rage Doku', tile: 'sudoku', ready: true },
  { id: 'brain', name: 'Brain Rage', tile: 'brain' },
  { id: 'picture', name: 'Picture Rage', tile: 'picture', ready: true },
  { id: 'quack', name: 'Quackdown', tile: 'quack' },
  { id: 'pour', name: 'Pour Decisions', tile: 'pour' },
];

function home() {
  closeSheet(true);
  const c = S.sudoku.cur, playing = hasGame(), d = today();
  const pp = currentPic();
  const cont = pp && (S.last === 'picture' || !playing)
    ? `<button class="cont" data-go="picture"><img src="${thumbPic(pp.id, 84)}" width="84" height="84" alt=""><span><small>Continue</small><b>Picture Rage</b><em>Mystery picture · ${pictureProgress()}% done</em></span></button>`
    : playing
    ? `<button class="cont" data-go="continue"><img src="${miniBoard(c)}" width="84" height="84" alt=""><span><small>Continue</small><b>Rage Doku</b><em>${c.daily ? 'Daily' : levelById(c.level).name} · ${progress(c)}% done</em></span></button>`
    : S.sudoku.daily[d]
      ? `<button class="cont" data-go="new"><img src="${heroPic('dacius', 'happy')}" width="64" height="84" alt=""><span><small>Daily done</small><b>New puzzle</b><em>Streak: ${S.sudoku.streak.n} day${S.sudoku.streak.n === 1 ? '' : 's'}</em></span></button>`
      : `<button class="cont" data-go="daily"><img src="${heroPic('dacius', 'idle')}" width="64" height="84" alt=""><span><small>Today</small><b>Daily puzzle</b><em>Rage Doku · +2 bonus ducks</em></span></button>`;
  app.innerHTML = `
  <div class="scr home">
    <header class="hhead">
      <span class="ducks">${img(duckPic(26), 26, 26)}<b>${S.ducks}</b></span>
      <button class="ib" data-go="settings" aria-label="Settings">${img(iconPic('gear'), 26, 26)}</button>
    </header>
    <div class="logo"><b>DACIUS RAGE <em>3</em></b><span>Fast &amp; Rageous: Tokyo Brain Drift</span></div>
    ${cont}
    <div class="tiles">
      ${GAMES.map(g => `<button class="tile${g.ready ? '' : ' soon'}" data-game="${g.id}"><img src="${tilePic(g.tile)}" width="120" height="84" alt=""><b>${g.name}</b>${g.ready ? '' : '<small>Soon</small>'}</button>`).join('')}
    </div>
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
  else if (go === 'picture') openPicture(app, home);
  else if (game === 'picture') { if (hasPicture()) openPicture(app, home); else album(app, home); }
  else if (game === 'sudoku') { if (hasGame()) openSudoku(app, home); else pickLevel(true, app, home); }
  else if (game) toast('Coming soon. Dacius is still building it.');
});

function settings() {
  const row = (k, label) => `<button class="row" data-s="${k}"><span>${label}</span><i class="sw${S.settings[k] ? ' on' : ''}"></i></button>`;
  sheet(`<h2>Settings</h2>
    ${row('sound', 'Sound')}${row('vib', 'Vibration')}${row('mistakes', 'Show wrong numbers in red')}${row('big', 'Bigger numbers')}
    <button class="big ghost danger" data-s="reset">Reset everything</button>`, sh => {
    sh.querySelectorAll('.row').forEach(r => r.onclick = () => { const k = r.dataset.s; S.settings[k] = !S.settings[k]; r.querySelector('.sw').classList.toggle('on', S.settings[k]); save(); });
    const rb = sh.querySelector('[data-s=reset]');
    rb.onclick = () => {
      if (rb.dataset.sure) { resetAll(); closeSheet(); home(); toast('Everything is reset.'); return; }
      rb.dataset.sure = 1; rb.textContent = 'Tap again to reset everything';
    };
  });
}

// first touch unlocks sound on iPhone
window.addEventListener('pointerdown', unlock, { once: false, passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

export function start() {
  const load = document.getElementById('load');
  home();
  if (load) { load.classList.add('out'); setTimeout(() => load.remove(), 500); }
  setTimeout(refillQueue, 1500);
}
start();
if (location.search.includes('debug')) window.__dr3 = { S, home, openSudoku: o => openSudoku(app, home, o), openPicture: o => openPicture(app, home, o) };
