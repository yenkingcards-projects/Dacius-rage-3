// Shared pieces for the Rage Cafe coffee games: difficulty picker, beans, progress,
// Dacius walking on, and the win card. Each game keeps S[game] = { diff, lv, best, cur }.
import { S, save } from './save.js';
import { heroPic, beanPic, duckPic, iconPic, img } from './art.js';
import { sfx, buzz } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';
import { charge } from './rage.js';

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
  sh => sh.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.tap(); closeSheet(true); g.diff = b.dataset.d; save(); onPick(b.dataset.d, g.lv[b.dataset.d]); }));
}

// Dacius storms on at (tx, ty) inside the stage and says his line, then leaves.
// Dacius runs in from the right edge and stops at (tx, ty).
export async function walkIn(el, tx, ty) {
  const a = el.actor, sw = el.stage.getBoundingClientRect().width || 360;
  a.classList.remove('hidden', 'leave');
  a.style.transition = 'none'; a.style.transform = `translate(${sw + 10}px, ${ty}px)`; a.offsetWidth;
  a.style.transition = 'transform .6s cubic-bezier(.3,.7,.4,1)'; a.style.transform = `translate(${tx}px, ${ty}px)`;
  let f = 0; const step = setInterval(() => { el.dac.src = heroPic('dacius', f++ % 2 ? 'walk1' : 'walk2'); }, 110);
  el.say.classList.remove('show');
  await wait(620); clearInterval(step);
}
export async function stormIn(el, tx, ty, line) {
  const sw = el.stage.getBoundingClientRect().width || 360;
  sfx.grr();
  await walkIn(el, tx, ty);
  el.dac.src = heroPic('dacius', 'rage');
  // tap tap tap: wind him up for a FULL RAGE
  const r = await charge(el.stage, el.dac);
  sfx.stomp(); if (r.full) { sfx.win(); buzz([30, 30, 60]); }
  el.stage.classList.add(r.full ? 'quake' : 'shake'); setTimeout(() => el.stage.classList.remove('shake', 'quake'), r.full ? 620 : 380);
  if (r.full) flash(el.stage);
  el.say.textContent = r.full ? 'FULL RAGE! ' + line : line; el.say.classList.toggle('left', tx > sw / 2); el.say.classList.add('show');
  return r;
}
// a bright burst behind Dacius for a FULL RAGE
export function flash(stage) {
  const f = document.createElement('div'); f.className = 'rflash'; stage.appendChild(f);
  setTimeout(() => f.remove(), 700);
}
export async function stormOut(el, delay = 1600) {
  await wait(delay);
  el.dac.src = heroPic('dacius', 'idle'); el.say.classList.remove('show'); el.actor.classList.add('leave');
  await wait(450); el.actor.classList.add('hidden');
}
export const actorHtml = '<div class="actor hidden"><div class="say"></div><img class="dac" alt="" draggable="false"></div>';

// Let the finished picture sit on screen before the win card (Ben asked: a few seconds to look).
// Resolves after ADMIRE.ms, or sooner if they tap. A small "Tap to go on" pill shows after a beat.
// Spend ducks: one more Rage when this level's Rage is used up.
export const RAGE_COST = 2;
export function buyRage(onBuy) {
  sfx.tap();
  if (S.ducks < RAGE_COST) { toast(`Rage is used up. Another one costs ${RAGE_COST} ducks, and you have ${S.ducks}.`, 2800); return; }
  sheet(`<h2>Rage again? <small class="sub">You have ${S.ducks} duck${S.ducks === 1 ? '' : 's'}</small></h2>
    <div class="buyrage">${img(heroPic('dacius', 'rage'), 64, 84)}<p>Dacius is tired, but ducks wake him right up.</p></div>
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

// Finish a level: save beans and ducks, move to the next level, show the card.
export function finishLevel(game, d, lv, beans) {
  const g = store(game), diff = diffById(d);
  const prev = g.best[d][lv] || 0;
  g.best[d][lv] = Math.max(prev, beans);
  const ducks = diff.ducks + (beans === 3 ? 1 : 0);
  S.ducks += ducks;
  if (g.lv[d] === lv) g.lv[d] = lv + 1;
  g.cur = null; save();
  return ducks;
}
export function winCard(root, { title, line, beans, ducks, next, home, again, nextLabel, againLabel }) {
  sfx.win(); buzz([40, 60, 40]);
  const ov = document.createElement('div');
  ov.className = 'win';
  ov.innerHTML = `<div class="card">
      <img class="dance" src="${heroPic('dacius', beans ? 'happy' : 'rage')}" width="64" height="84" alt="">
      <h2>${title}</h2>
      ${line ? `<p>${line}</p>` : ''}
      ${beans ? `<p class="beans">${[1, 2, 3].map(k => img(beanPic(34, k <= beans), 34, 34)).join('')}</p>` : ''}
      ${ducks ? `<p class="gain">${img(duckPic(30), 30, 30)} +${ducks}</p>` : ''}
      ${next ? `<button class="big" data-w="next">${nextLabel || 'Next level'}</button>` : ''}
      ${again ? `<button class="big${next ? ' ghost' : ''}" data-w="again">${againLabel || 'Try again'}</button>` : ''}
      <button class="big ghost" data-w="home">Home</button>
    </div>`;
  root.querySelector('.scr').appendChild(ov);
  const on = (k, f) => { const b = ov.querySelector(`[data-w=${k}]`); if (b && f) b.onclick = () => { sfx.tap(); ov.remove(); f(); }; };
  on('next', next); on('again', again); on('home', home);
  return ov;
}

// The shared level header and the ... menu for the level-based cafe games.
export function levelHead(title, d, lv) {
  return `<header class="top">
      <button class="ib" data-a="back" aria-label="Back">${img(iconPic('back'), 26, 26)}</button>
      <h1>${title} <small>${diffById(d).name} · Level ${lv}</small></h1>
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
  sfx.wrong();
  return winCard(root, { title, line, beans: 0, ducks: 0, again, home });
}
