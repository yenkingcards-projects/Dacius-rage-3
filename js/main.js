// Dacius Rage 3: Fast & Rageous. Boot, home screen and settings.
import { S, save, resetAll, today, newer } from './save.js';
import { unlock, sfx } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { heroPic, duckPic, iconPic, tilePic, img, setHat } from './art.js';
import { cafeScene, shopState } from './shop.js';
import { duckShop, hats } from './shop.js';
import { HOOK, store, holdCur, unholdCur } from './cafe.js';
import { DAILY_GAMES, dailyLv, isDailyDone, doneOn, streakNow, dailyOf, dayLabel, DAILY } from './daily.js';
import { settleTrophies } from './stats.js';
import { trophySheet } from './shelf.js';
import { bookButton, grimoireSheet } from './grimoire.js';
import { GAMES, SHELVES, byId } from './games.js';
import { scene, refresh, scrolled } from './scene.js';
import { tuneMusic } from './music.js';
import { quiet } from './fx.js';
import { materials } from './matter.js';

const app = document.getElementById('app');

// ---- games: every game is its own module, listed once in games.js ----
// Each one loads on its own, so a game with a mistake in it just stays off the shelf while every
// other game (and her save) keeps working. Every call into a game goes through run(), which
// catches a slip, says so kindly and goes back home.
const LIVE = {}, BROKEN = {}, MODS = {};
async function loadGames() {
  await Promise.all(GAMES.map(async g => {
    try {
      const m = await g.load(), api = m && m.default;
      if (!api || typeof api.open !== 'function' || typeof api.has !== 'function' || typeof api.info !== 'function') throw new Error('its default export needs open, has and info');
      LIVE[g.id] = api; MODS[g.id] = m;
    } catch (e) { BROKEN[g.id] = e; console.error(`[dr3] ${g.name} did not load:`, e); }
  }));
  // games that bring their own look (games.js css: true)
  for (const g of GAMES) if (g.css && LIVE[g.id] && !document.querySelector(`link[data-css="${g.id}"]`)) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `css/games/${g.id}.css`; l.dataset.css = g.id; document.head.appendChild(l);
  }
}
const ready = () => GAMES.filter(g => LIVE[g.id]);
function run(id, f, fallback) {
  const api = LIVE[id]; if (!api) return fallback;
  try { return f(api); } catch (e) {
    console.error(`[dr3] ${byId[id].name}:`, e);
    return fallback;
  }
}
// Open a game; if it trips on the way in, home comes back and the rest stay playable.
// A saved level that no longer opens would lock the game for good, so it is put down and the game opens fresh.
function openGame(id, opts, again) {
  if (!LIVE[id]) return toast(`${byId[id] ? byId[id].name : 'That game'} is taking a break. Your other games are fine.`, 2600);
  try { LIVE[id].open(app, leave, opts); } catch (e) {
    const g = S[id];
    if (!again && g && (!opts || opts.daily) && (g.cur || g.at)) { console.warn(`[dr3] ${byId[id].name}: the saved level did not open:`, e); if (g.at) { delete g.games[g.at]; g.at = null; } else g.cur = null; save(); home(); return openGame(id, opts, true); }
    console.error(`[dr3] ${byId[id].name} did not open:`, e);
    home(); toast(`${byId[id].name} hit a snag. Your other games are fine.`, 2800);
  }
}
const hasGoing = id => !!run(id, a => a.has(), false);

// Which game the Continue card offers: the last one played if it is still going.
function contCard() {
  const card = id => run(id, a => {
    if (!a.has()) return '';
    const c = a.cont ? a.cont() : { pic: tilePic(id), w: 120 };
    return `<button class="cont" data-go="${id}"><img src="${c.pic}" width="${c.w}" height="84" alt=""><span><small>Continue</small><b>${byId[id].name}</b><em>${a.info()}</em></span></button>`;
  }, '');
  if (S.last && LIVE[S.last]) { const h = card(S.last); if (h) return h; }
  for (const g of ready()) { const h = card(g.id); if (h) return h; }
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
  const list = DAILY_GAMES.filter(id => LIVE[id]);
  const n = doneOn().length, k = streakNow(), next = list.find(id => !isDailyDone(id));
  sheet(`<h2>Today's dailies <small class="sub">${dayLabel()} · ${n} of ${DAILY_GAMES.length} done</small></h2>
    <p class="dnote">${k ? `${k} day streak. ` : ''}Each daily gives ${DAILY.ducks} bonus ducks. Keep a streak going for more: +1 at 3 days, +2 at 7 days.</p>
    <div class="dgrid">${list.map(id => `<button class="dg${isDailyDone(id) ? ' done' : ''}${id === next ? ' next' : ''}" data-d="${id}"><img src="${tilePic(id)}" width="120" height="84" alt="">${isDailyDone(id) ? `<i>${img(iconPic('check'), 20, 20)}</i>` : ''}<b>${byId[id].name}</b></button>`).join('')}</div>`,
  sh => sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.tap(); openDaily(b.dataset.d); }));
}
// Start (or go back to) a game's daily. A normal level in progress waits until the daily is done.
// 'level' games (games.js) get a seeded level number; 'own' games make their own daily.
function openDaily(id) {
  closeSheet(true);
  const api = LIVE[id];
  if (!api) return openGame(id);
  if (api.daily) return run(id, a => a.daily(app, leave));
  if (byId[id].daily === 'own') return openGame(id, { daily: true });
  const g = store(id), d = today();
  if (g.cur && dailyOf(g.cur) === d && !g.cur.won) return openGame(id);
  holdCur(g);
  openGame(id, { d: g.diff, lv: dailyLv(d) });
}
// After a daily: her own levels in that game.
function openMine(id) {
  closeSheet(true);
  const api = LIVE[id];
  if (api && api.mine) return run(id, a => a.mine(app, leave));
  if (byId[id].daily === 'own' || hasGoing(id)) return openGame(id);
  openGame(id, { d: store(id).diff });
}
HOOK.open = (id, o = {}) => o.daily ? openDaily(id) : openMine(id);
HOOK.mine = openMine;
// A daily left unfinished from an earlier day is dropped, and her own level comes back.
function dropOldDailies() {
  const d = today();
  for (const id of DAILY_GAMES) {
    const g = S[id];
    if (g) { const day = dailyOf(g.cur); if (day && day !== d) { g.cur = null; unholdCur(g); } }
    run(id, a => a.dropOld && a.dropOld(d));
  }
  save();
}

// ---- moving between home and a game: the tile grows into the game, and the game shrinks back ----
// Uses view transitions where the browser has them; everywhere else the screens just swap.
let homeY = 0; // where home was scrolled to
const NAMED = 'viewTransitionName';
const tileOf = id => { const t = app.querySelector(`.home [data-game="${id}"]`), r = t && t.getBoundingClientRect(); return r && r.height && r.bottom > 0 && r.top < innerHeight ? t : null; };
function morph(from, swap, to) {
  if (!document.startViewTransition || quiet()) return swap();
  const root = document.documentElement; let end = null;
  root.classList.add('vt'); if (from) from.style[NAMED] = 'game';
  const vt = document.startViewTransition(() => {
    const was = app.firstElementChild;
    if (from) from.style[NAMED] = '';
    swap();
    if (app.firstElementChild === was) return vt && vt.skipTransition(); // only a picker opened: nothing to morph
    end = to(); if (end) end.style[NAMED] = 'game';
  });
  vt.ready.catch(() => {}); // skipped: the screens have already swapped
  vt.finished.catch(() => {}).finally(() => {
    root.classList.remove('vt'); if (end) end.style[NAMED] = '';
    const h = app.querySelector('.scr:not(.home) .top h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  });
}
// Into a game from its tile. HOOK.zoom lets the difficulty picker use it too.
const enter = (id, swap, from) => app.querySelector('.home') ? morph(from || tileOf(id), swap, () => app.querySelector('.scr')) : swap();
HOOK.zoom = enter;
// Back home from a game: every game gets this as its way out.
function leave() {
  const scr = app.querySelector('.scr'), g = scr && GAMES.find(x => scr.classList.contains(x.id));
  morph(scr, () => { home(); const h = app.querySelector('.home'); h.scrollTop = homeY; if (g && document.startViewTransition && !quiet()) h.classList.add('still'); }, () => g && tileOf(g.id));
}

function home() {
  const again = !!app.querySelector('.home'); // a refresh of home (shop, settings) skips the entrance
  closeSheet(true);
  dropOldDailies();
  const cont = contCard(), cafe = cafeScene();
  let n = 0; // tiles rise in one after another
  const tile = id => `<button class="tile" data-game="${id}" style="--i:${n++};--mood:${byId[id].mood}"><img src="${tilePic(id)}" width="120" height="84" alt=""><b>${byId[id].name}</b></button>`;
  app.innerHTML = `
  <div class="scr home${again ? ' still' : ''}">
    <header class="hhead">
      <button class="ducks" data-go="shop" aria-label="Duck Shop">${img(duckPic(26), 26, 26)}<b>${S.ducks}</b><small>Shop</small></button>
      <span class="hbtns">${bookButton()}<button class="ib" data-go="trophies" aria-label="Trophies and stats">${img(iconPic('trophy'), 26, 26)}</button>
      <button class="ib" data-go="settings" aria-label="Settings">${img(iconPic('gear'), 26, 26)}</button></span>
    </header>
    <div class="logo"><b>DACIUS RAGE <em>3</em></b><span>Fast &amp; Rageous: Tokyo Brain Drift</span></div>
    <div class="lane"></div>
    ${cafe}
    ${cont}${dailyCard(!cont)}
    ${SHELVES.map((name, k) => { const on = ready().filter(g => g.shelf === k).map(g => g.id); return on.length ? `<h3 class="shelf">${name}</h3><div class="tiles">${on.map(tile).join('')}</div>` : ''; }).join('')}
  </div>`;
  app.firstElementChild.addEventListener('scroll', e => scrolled(homeY = e.target.scrollTop), { passive: true });
  look();
}
// The night behind every screen, and the screen's colour. Watches #app, so games need no code for it.
function look() {
  const scr = app.querySelector('.scr'); if (!scr) return;
  const g = GAMES.find(x => scr.classList.contains(x.id));
  document.documentElement.style.setProperty('--mood', g ? g.mood : '#ff9a4a');
  scene(g ? g.id : 'home'); tuneMusic();
}
new window.MutationObserver(look).observe(app, { childList: true });

app.addEventListener('click', e => {
  if (!app.querySelector('.home')) return;
  const b = e.target.closest('[data-go],[data-game]');
  if (!b) return;
  sfx.tap();
  const go = b.dataset.go, game = b.dataset.game;
  if (go === 'dailies') dailies();
  else if (go === 'trophies') trophySheet();
  else if (go === 'grimoire') grimoireSheet();
  else if (go === 'cafe') duckShop(home, 'decor');
  else if (go === 'settings') settings();
  else if (go === 'shop') duckShop(home);
  else if (byId[go || game]) enter(go || game, () => openGame(go || game), b);
});

function settings() {
  const row = (k, label) => `<button class="row" data-s="${k}"><span>${label}</span><i class="sw${S.settings[k] ? ' on' : ''}"></i></button>`;
  sheet(`<h2>Settings</h2>
    ${row('sound', 'Sound')}${row('music', 'Music')}${row('vib', 'Vibration')}${row('mistakes', 'Show wrong numbers in red')}${row('big', 'Bigger numbers')}${row('live', 'Moving background')}
    <button class="big ghost danger" data-s="reset">Reset everything</button>`, sh => {
    sh.querySelectorAll('.row').forEach(r => r.onclick = () => { const k = r.dataset.s; S.settings[k] = !S.settings[k]; r.querySelector('.sw').classList.toggle('on', S.settings[k]); save(); if (k === 'live') refresh(); tuneMusic(); });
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
const PRESS = '.ib, .tb, .k, .tile, .cont, .big, .lv, .ch, .dstrip, .dg, .cafe, .thumb, .ducks, .sb, .stock, .gem, .hat, .cpiece, .seg button, .guess button, .peaksb .pk, .tttile, .mmcard, .mbm, .ssline, .ssslot, .sgpiece';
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
// Two tabs: a tab left open in the back must not save its old state over what the other one has done since.
document.addEventListener('visibilitychange', () => { const old = newer(); if (document.visibilityState === 'hidden') { if (!old) save(); } else if (old) location.reload(); });
// When a new version takes over, reload once so the newest games show on this open.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

export async function start() {
  const load = document.getElementById('load');
  await loadGames();
  settleTrophies(); // count what she did before trophies existed, without a pile of toasts
  home();
  if (load) { load.classList.add('out'); setTimeout(() => load.remove(), 500); }
  setTimeout(materials, 60); // bake wood, water, sugar... one at a time while nothing is happening
  setTimeout(() => { for (const g of ready()) run(g.id, a => a.idle && a.idle()); }, 1500); // quiet background work (Rage Doku fills its puzzle queue)
}
await start();
if (location.search.includes('debug')) {
  const at = (id, name) => o => MODS[id][name](app, home, o);
  window.__dr3 = { S, home, LIVE, BROKEN, MODS, openSudoku: at('sudoku', 'openSudoku'), openPicture: at('picture', 'openPicture'), openPour: at('pour', 'openPour'), openShot: at('shot', 'openShot'), openBrain: at('brain', 'openBrain'),
    open: (k, o) => LIVE[k].open(app, home, o), openDaily, dailies, trophySheet, duckShop: t => duckShop(home, t) };
  const [id, d, lv] = (new URLSearchParams(location.search).get('play') || '').split(':'); // ?debug&play=quack:drip:3 opens straight into a game
  if (LIVE[id]) window.__dr3.open(id, d ? { d, lv: +lv || 1 } : undefined);
}
