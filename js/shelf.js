// The trophy shelf and the stats page: one sheet with two tabs, opened from the trophy
// button on the home screen.
import { S } from './save.js';
import { trophyPic, tilePic, img } from './art.js';
import { sfx } from './audio.js';
import { sheet } from './ui.js';
import { TROPHIES, NAMES, statsState, gameStats, totalWins, favorite, progressOf, hasTrophy } from './stats.js';
import { DAILY_GAMES, dailyState, streakNow } from './daily.js';
import { byId } from './games.js';

const num = n => Number(n || 0).toLocaleString('en-US');
const short = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function row(t) {
  const got = hasTrophy(t.id), [a, b] = t.need();
  return `<div class="tro${got ? ' got' : ''}">
    ${img(trophyPic(t.tier, 44, !got), 44, 44)}
    <span><b>${t.name}</b><small>${t.line}</small>
    ${got ? `<em>Won ${short(S.trophies[t.id])}</em>` : `<i class="bar"><s style="width:${Math.round(progressOf(t) * 100)}%"></s></i><em>${num(Math.min(a, b))} of ${num(b)}</em>`}</span>
  </div>`;
}
function trophyTab() {
  const groups = [{ name: 'Everyday', list: TROPHIES.filter(t => !t.game) }, ...DAILY_GAMES.map(id => ({ name: NAMES[id], list: TROPHIES.filter(t => t.game === id) }))];
  // trophies she is closest to come first, so the next goal is easy to see
  const near = TROPHIES.filter(t => !hasTrophy(t.id) && progressOf(t) > 0).sort((x, y) => progressOf(y) - progressOf(x)).slice(0, 3);
  return `${near.length ? `<h3 class="tgrp">Almost there</h3>${near.map(row).join('')}` : ''}
    ${groups.map(g => `<h3 class="tgrp">${g.name}</h3>${g.list.map(row).join('')}`).join('')}`;
}
function statsTab() {
  const T = statsState(), D = dailyState(), fav = favorite();
  const played = DAILY_GAMES.filter(id => gameStats(id).won > 0);
  return `<div class="bigstats">
      <span><b>${num(totalWins())}</b><small>Levels won</small></span>
      <span><b>${streakNow()}</b><small>Day streak</small></span>
      <span><b>${Object.keys(S.trophies).length}</b><small>Trophies</small></span>
    </div>
    <div class="facts">
      <span><small>Days played</small><b>${num(T.days)}</b></span>
      <span><small>Best streak</small><b>${num(D.streak.best)}</b></span>
      <span><small>Dailies done</small><b>${num(D.total)}</b></span>
      <span><small>Ducks earned</small><b>${num(T.ducks)}</b></span>
    </div>
    <div class="fav">${fav ? `${img(tilePic(fav), 60, 42)}<span><small>Favorite game</small><b>${NAMES[fav]}</b></span>` : '<span><small>Favorite game</small><b>Win a level to find out</b></span>'}</div>
    ${played.length ? `<h3 class="tgrp">Every game</h3><div class="gstats">${played.map(id => {
      const g = gameStats(id), score = byId[id].third === 'score';
      return `<div><b>${NAMES[id]}</b><span>${score ? `Best ${num(g.best)}` : `${num(g.won)} won`}</span><span>${score ? `${num(g.won)} games` : `${num(g.perfect)} perfect`}</span></div>`;
    }).join('')}</div>` : ''}`;
}

export function trophySheet(tab = 'tro') {
  sfx.tap();
  const all = TROPHIES.length, got = TROPHIES.filter(t => hasTrophy(t.id)).length;
  const html = t => `<h2>${t === 'tro' ? 'Trophies' : 'Stats'} <small class="sub">${got} of ${all} trophies</small></h2>
    <div class="seg"><button data-t="tro"${t === 'tro' ? ' class="on"' : ''}>Trophies</button><button data-t="stats"${t === 'stats' ? ' class="on"' : ''}>Stats</button></div>
    <div class="tbody">${t === 'tro' ? trophyTab() : statsTab()}</div>`;
  const wire = sh => sh.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sfx.tap(); sh.innerHTML = html(b.dataset.t); sh.scrollTop = 0; wire(sh); });
  sheet(html(tab), wire);
}
