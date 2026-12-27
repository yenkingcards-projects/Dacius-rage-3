// Shared pieces for the Rage Cafe coffee games: difficulty picker, beans, progress,
// Dacius walking on, and the win card. Each game keeps S[game] = { diff, lv, best, cur }.
import { S, save } from './save.js';
import { heroPic, beanPic, duckPic, iconPic, img, HEROES } from './art.js';
import { sfx, buzz, tone } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { charge } from './rage.js';
import { DAILY_GAMES, markDaily, isDailyDone, isDailyLv, lvDay, dailyLine, dayLabel } from './daily.js';
import { record, earned } from './stats.js';
import { HELPERS } from './games.js';
import { tough } from './ramp.js';
import { fireworks, flyDucks, middle, quiet } from './fx.js';

// main.js fills these in, so a win card can jump to another game (the next daily).
export const HOOK = { open: null, mine: null, zoom: null };

export const DIFFS = [
  { id: 'decaf', name: 'Decaf', cls: 'chill', ducks: 1 },
  { id: 'drip', name: 'Drip', cls: 'warm', ducks: 1 },
  { id: 'double', name: 'Double Shot', cls: 'spicy', ducks: 2 },
  { id: 'rage', name: 'Full Rage', cls: 'rage', ducks: 3 },
];
export const diffById = id => DIFFS.find(d => d.id === id) || DIFFS[0];
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const pick = a => a[(Math.random() * a.length) | 0];

export function store(game) {
  if (!S[game]) S[game] = {};
  const g = S[game];
  g.diff = g.diff || 'decaf';
  g.lv = { decaf: 1, drip: 1, double: 1, rage: 1, ...g.lv };
  g.best = { decaf: {}, drip: {}, double: {}, rage: {}, ...g.best };
  if (g.cur === undefined) g.cur = null;
  return g;
}
export const beansIn = (g, d) => Object.values(g.best[d] || {}).reduce((a, b) => a + b, 0);

// The difficulty picker. lines: { decaf: 'what it means', ... }
export function diffSheet(title, game, lines, onPick) {
  const g = store(game);
  sheet(`<h2>${title}</h2>
    ${DIFFS.map(d => `<button class="lv ${d.cls}" data-d="${d.id}"><b>${d.name}</b><small>Level ${g.lv[d.id]} · ${lines[d.id]}</small><em>${img(beanPic(18), 18, 18)} ${beansIn(g, d.id)}</em></button>`).join('')}`,
  sh => sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.tap(); closeSheet(true); g.diff = b.dataset.d; save(); const go = () => onPick(g.diff, g.lv[g.diff]); HOOK.zoom ? HOOK.zoom(game, go) : go(); }));
}

// Who storms in to Rage in each game: the Dacius Rage 1 champions take turns (Ben asked, Dec 20 2026).
// Each game's helper is set in games.js.
export { HELPERS };
export const helperOf = game => HELPERS[game] || 'dacius';
export const helperName = game => HEROES[helperOf(game)].name;
// the game a screen belongs to, from its class (scr pour, scr brick, ...)
export function gameOf(node) {
  const scr = node && node.closest ? node.closest('.scr') : document.querySelector('#app .scr');
  return scr ? [...scr.classList].find(c => HELPERS[c]) || '' : '';
}

// A champion runs in from the right edge and stops at (tx, ty) inside the stage, with speed
// lines behind, lands with a squash and shows a name tag. who: hero id (default: this game's).
export async function walkIn(el, tx, ty, who) {
  who = who || helperOf(gameOf(el.stage)); el.who = who;
  const a = el.actor, sw = el.stage.getBoundingClientRect().width || 360;
  let tag = a.querySelector('.tag');
  if (!tag) { tag = document.createElement('b'); tag.className = 'tag'; a.appendChild(tag); }
  tag.textContent = HEROES[who].name;
  a.classList.remove('hidden', 'leave', 'land', 'full', 'named'); a.classList.add('run');
  a.style.transition = 'none'; a.style.transform = `translate(${sw + 10}px, ${ty}px)`; a.offsetWidth;
  a.style.transition = 'transform .55s cubic-bezier(.2,.8,.3,1)'; a.style.transform = `translate(${tx}px, ${ty}px)`;
  let f = 0; el.dac.src = heroPic(who, 'walk1'); const step = setInterval(() => { el.dac.src = heroPic(who, f++ % 2 ? 'walk1' : 'walk2'); }, 95);
  el.say.classList.remove('show');
  await wait(560); clearInterval(step);
  a.classList.remove('run'); a.classList.add('land', 'named'); buzz(10);
}
// A Rage takes a few seconds. If another level was started meanwhile (menu, a daily), it must not land
// on that one: hand the charge back to the level it was for and stop there (busy starts fresh with a level).
export const NEVER = new Promise(() => {});
export async function stormIn(el, tx, ty, line) {
  const own = S[gameOf(el.stage)], on = own && own.cur;
  const sw = el.stage.getBoundingClientRect().width || 360;
  sfx.grr();
  await walkIn(el, tx, ty);
  el.dac.src = heroPic(el.who, 'rage');
  // tap tap tap: wind him up for a FULL RAGE
  const r = await charge(el.stage, el.dac);
  if (r.full) await cutIn(el.who);
  if (on && !on.won && own.cur !== on) { if (on.rage >= 0) on.rage++; else on.used = false; save(); return NEVER; }
  sfx.stomp(); if (r.full) { sfx.win(); buzz([30, 30, 60]); el.actor.classList.add('full'); }
  el.stage.classList.add(r.full ? 'quake' : 'shake'); setTimeout(() => el.stage.classList.remove('shake', 'quake'), r.full ? 620 : 380);
  if (r.full) flash(el.stage);
  shock(el.stage, tx + 32, ty + 80);
  el.say.textContent = r.full ? 'FULL RAGE! ' + line : line; el.say.classList.toggle('left', tx > sw / 2); el.say.classList.add('show');
  return r;
}
// FULL RAGE: a slanted anime panel slashes across the screen with the champion up close, speed lines
// and their name. Just for show, so it is skipped for reduced motion.
export async function cutIn(who = 'dacius') {
  if (quiet()) return;
  const h = HEROES[who] || HEROES.dacius, c = document.createElement('div'); c.className = 'cutin';
  c.style.setProperty('--a', h.a); c.style.setProperty('--hi', h.aHi);
  c.innerHTML = `<i class="band"><i class="zoomlines"></i><img src="${heroPic(who, 'rage')}" alt="" draggable="false"><b>${h.name}</b><em>FULL RAGE</em></i>`;
  document.body.appendChild(c); sfx.whoosh(); buzz([10, 40, 20]);
  setTimeout(() => c.remove(), 1150); await wait(CUT.ms);
}
export const CUT = { ms: 880 }; // tests shorten this
// a bright burst behind the hero for a FULL RAGE
export function flash(stage) {
  const f = document.createElement('div'); f.className = 'rflash'; stage.appendChild(f);
  setTimeout(() => f.remove(), 700);
}
// a ring that bursts out under the hero when the Rage lands
export function shock(stage, x, y) {
  const r = document.createElement('i'); r.className = 'shock'; r.style.left = x + 'px'; r.style.top = y + 'px';
  stage.appendChild(r); setTimeout(() => r.remove(), 600);
}
export async function stormOut(el, delay = 1600) {
  await wait(delay);
  el.dac.src = heroPic(el.who || 'dacius', 'idle'); el.say.classList.remove('show'); el.actor.classList.remove('named', 'full'); el.actor.classList.add('leave');
  await wait(450); el.actor.classList.add('hidden');
}
export const actorHtml = '<div class="actor hidden"><div class="say"></div><img class="dac" alt="" draggable="false"></div>';

// Let the finished picture sit on screen before the win card (Ben asked: a few seconds to look).
// Resolves after ADMIRE.ms, or sooner if they tap. A small "Tap to go on" pill shows after a beat.
// Spend ducks: one more Rage when this level's Rage is used up.
export const RAGE_COST = 2;
export function buyRage(onBuy) {
  sfx.tap();
  const who = helperOf(gameOf()), name = HEROES[who].name;
  if (S.ducks < RAGE_COST) { toast(`Rage is used up. Another one costs ${RAGE_COST} ducks, and you have ${S.ducks}.`, 2800); return; }
  sheet(`<h2>Rage again? <small class="sub">You have ${S.ducks} duck${S.ducks === 1 ? '' : 's'}</small></h2>
    <div class="buyrage">${img(heroPic(who, 'rage'), 64, 84)}<p>${name} is worn out. A couple of ducks gets the Rage going again.</p></div>
    <button class="big" data-m="buy">${img(duckPic(22), 22, 22)} Rage again for ${RAGE_COST} ducks</button>
    <button class="big ghost" data-m="no">Not now</button>`, sh => {
    sh.querySelector('[data-m=buy]').onclick = () => {
      if (S.ducks < RAGE_COST) return closeSheet(true);
      S.ducks -= RAGE_COST; save(); closeSheet(true); sfx.good && sfx.good(); onBuy();
    };
    sh.querySelector('[data-m=no]').onclick = () => closeSheet(true);
  });
}

export const ADMIRE = { ms: 3200, pill: 700 };
export function admire(scr) {
  return new Promise(res => {
    let done = false;
    const pill = document.createElement('div'); pill.className = 'admire'; pill.textContent = 'Tap to go on';
    const end = () => { if (done) return; done = true; clearTimeout(t1); clearTimeout(t2); pill.remove(); scr.removeEventListener('pointerdown', end, true); res(); };
    const t1 = setTimeout(() => scr.isConnected && scr.appendChild(pill), ADMIRE.pill);
    const t2 = setTimeout(end, ADMIRE.ms);
    setTimeout(() => scr.addEventListener('pointerdown', end, true), 400);
  });
}

// A level, round or game was won: count it for stats and trophies, and pay the daily bonus.
// winCard (next) shows the daily line and offers the next daily. Returns the daily result or null.
let LAST = null;
export function won(game, { beans = 0, rage = false, daily = null, score = 0, top = 0, ducks = 0, card = true } = {}) {
  let r = null;
  if (daily) { r = markDaily(game, daily); if (r.ducks) S.ducks += r.ducks; }
  record(game, { won: true, beans, rage, daily: !!daily, score, top, ducks: ducks + (r ? r.ducks : 0) });
  LAST = card ? { game, r } : null;
  save();
  return r;
}
// The next daily she has not done today, after this game in the list (or null).
export function nextDaily(game) {
  const i = DAILY_GAMES.indexOf(game);
  for (let k = 1; k <= DAILY_GAMES.length; k++) { const id = DAILY_GAMES[(i + k) % DAILY_GAMES.length]; if (id !== game && !isDailyDone(id)) return id; }
  return null;
}
// A daily keeps her normal level safe: it waits in g.held and comes back after.
export function holdCur(g) { if (g && g.cur && !g.cur.won && !g.cur.over && !g.cur.daily && !isDailyLv(g.cur.lv)) g.held = g.cur; }
export function unholdCur(g) { if (!g) return; if (g.held) g.cur = g.held; delete g.held; }

// Finish a level: save beans and ducks, move to the next level, show the card.
// A daily level (level number from daily.js) leaves her normal progress alone.
export function finishLevel(game, d, lv, beans) {
  const g = store(game), diff = diffById(d), c = g.cur || {}, daily = lvDay(lv);
  if (!daily) {
    const prev = g.best[d][lv] || 0;
    g.best[d][lv] = Math.max(prev, beans);
    if (g.lv[d] === lv) g.lv[d] = lv + 1;
  }
  const ducks = diff.ducks + (beans === 3 ? 1 : 0);
  S.ducks += ducks;
  g.cur = null;
  if (daily) unholdCur(g);
  won(game, { beans, rage: !!c.used, daily, ducks });
  return ducks;
}

// Undo for the puzzle games: snapshots of the parts of cur that a move changes.
// Rage and Start over clear them (Rage is a gift, not a move to take back).
export const UNDO_MAX = 40;
export function snapUndo(cur, keys) {
  const s = {}; for (const k of keys) s[k] = cur[k];
  (cur.hist || (cur.hist = [])).push(JSON.parse(JSON.stringify(s)));
  if (cur.hist.length > UNDO_MAX) cur.hist.shift();
}
export function dropUndo(cur) { if (cur.hist) cur.hist.pop(); }
export function popUndo(cur) { const s = cur.hist && cur.hist.pop(); if (!s) return false; Object.assign(cur, s); return true; }
export const undoTool = () => `<button class="tb" data-a="undo">${img(iconPic('undo'), 26, 26)}<span>Undo</span></button>`;
export function paintUndo(root, cur) { const b = root.querySelector('[data-a=undo]'); if (b) b.classList.toggle('off', !(cur.hist && cur.hist.length)); }

// Confetti for a win: a burst of paper bits that fly up and tumble down. Pure CSS motion
// (transform and opacity only), removed after two seconds.
const CONF = ['#e8402a', '#f2c03a', '#3aa030', '#2a8ad8', '#ff8ac0', '#fff8ec', '#a86ae0'];
export function confetti(host, n = 30) {
  if (!host || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  const R = (a, b) => a + Math.random() * (b - a);
  let h = '';
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1;
    h += `<i style="--dx:${(side * R(8, 48)).toFixed(1)}vw;--up:${(-R(16, 40)).toFixed(1)}vh;--r:${R(-540, 540).toFixed(0)}deg;--d:${R(1.15, 1.8).toFixed(2)}s"><b style="--c:${CONF[k % CONF.length]}"${k % 3 ? '' : ' class="o"'}></b></i>`;
  }
  const box = document.createElement('div'); box.className = 'confetti'; box.innerHTML = h;
  host.appendChild(box); setTimeout(() => box.remove(), 2000);
  fireworks(7);
  // the ducks she won fly up out of the dark onto the card
  setTimeout(() => {
    const g = host.querySelector('.win .gain'); if (!g || !g.isConnected) return;
    const k = Math.min(8, parseInt(g.textContent.replace(/[^0-9]/g, ''), 10) || 0), [x, y] = middle(g.querySelector('img') || g);
    flyDucks(k, [window.innerWidth / 2, window.innerHeight + 30], [x, y], i => { tone(700 + i * 90, .07, 'triangle', .06); buzz(6); });
  }, 950);
}
// The beans on a win card land one by one, each with a rising note.
function beanNotes(ov, beans) {
  for (let k = 0; k < beans; k++) setTimeout(() => { if (ov.isConnected) { tone(660 + k * 220, .12, 'triangle', .09); buzz(8); } }, 330 + k * 180);
}

export function winCard(root, { title, line, beans, ducks, next, home, again, nextLabel, againLabel, lose = false }) {
  if (lose) sfx.wrong(); else { sfx.win(); buzz([40, 60, 40]); }
  // a daily: show the streak, count the bonus, and offer the next daily (or her own levels)
  const L = LAST; LAST = null;
  let dline = '';
  if (L && L.r) {
    dline = dailyLine(L.r); ducks = (ducks || 0) + L.r.ducks;
    const nd = nextDaily(L.game);
    if (nd && HOOK.open) { next = () => HOOK.open(nd, { daily: true }); nextLabel = 'Next daily'; }
    else if (HOOK.mine) { next = () => HOOK.mine(L.game); nextLabel = 'Play my levels'; }
    if (L.r.all) dline = 'Every daily done today!';
  }
  const ov = document.createElement('div');
  ov.className = 'win' + (lose ? ' lose' : '');
  ov.innerHTML = `<div class="card">
      ${lose ? '' : '<i class="rays"></i>'}
      <img class="dance" src="${heroPic('dacius', beans ? 'happy' : 'rage')}" width="64" height="84" alt="">
      <h2>${title}</h2>
      ${line ? `<p>${line}</p>` : ''}
      ${dline ? `<p class="dline">${dline}</p>` : ''}
      ${beans ? `<p class="beans">${[1, 2, 3].map(k => img(beanPic(34, k <= beans), 34, 34, k <= beans ? 'got' : '')).join('')}</p>` : ''}
      ${ducks ? `<p class="gain">${img(duckPic(30), 30, 30)} +${ducks}</p>` : ''}
      ${next ? `<button class="big" data-w="next">${nextLabel || 'Next level'}</button>` : ''}
      ${again ? `<button class="big${next ? ' ghost' : ''}" data-w="again">${againLabel || 'Try again'}</button>` : ''}
      <button class="big ghost" data-w="home">Home</button>
    </div>`;
  const scr = root.querySelector('.scr'); scr.appendChild(ov);
  if (!lose) { confetti(scr); beanNotes(ov, beans || 0); }
  const on = (k, f) => { const b = ov.querySelector(`[data-w=${k}]`); if (b && f) b.onclick = () => { sfx.tap(); ov.remove(); f(); }; };
  on('next', next); on('again', again); on('home', home);
  return ov;
}

// "Level 7", or "Daily, Sun, Dec 20" for a daily level.
export const lvName = lv => isDailyLv(lv) ? `Daily, ${dayLabel(lvDay(lv))}` : `Level ${lv}`;
// The shared level header and the ... menu for the level-based cafe games.
export function levelHead(title, d, lv) {
  return `<header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>${title} <small>${diffById(d).name} · ${lvName(lv)}${tough(lv) && !isDailyLv(lv) ? ' <b class="tough">Tough</b>' : ''}</small></h1>
      <button class="ib" data-a="menu" aria-label="Menu">${img(iconPic('dots'), 26, 26)}</button>
    </header>`;
}
export function levelMenu(title, onDiff, onRestart) {
  sfx.tap();
  sheet(`<h2>${title}</h2>
    <button class="big" data-m="diff">Change difficulty</button>
    <button class="big ghost" data-m="restart">Start this level over</button>`, sh => {
    sh.querySelector('[data-m=diff]').onclick = () => { closeSheet(true); onDiff(); };
    sh.querySelector('[data-m=restart]').onclick = () => { closeSheet(); onRestart(); };
  });
}
// Out of moves: a card with Try again and Home, no beans.
export function loseCard(root, title, line, again, home) {
  return winCard(root, { title, line, beans: 0, ducks: 0, again, home, lose: true });
}
