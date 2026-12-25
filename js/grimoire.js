// Optional café stories; only opens after the player taps the book.
import { S, save } from './save.js';
import { totalWins } from './stats.js';
import { HEROES, heroPic, iconPic, img } from './art.js';
import { sheet, closeSheet } from './ui.js';
import { sfx } from './audio.js';
import { CHAPTERS, availableChapters } from './lore.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function loreState() {
  if (!S.lore || typeof S.lore !== 'object' || Array.isArray(S.lore)) S.lore = {};
  if (!Array.isArray(S.lore.read)) S.lore.read = [];
  return S.lore;
}
export function loreCounts() {
  const open = availableChapters(totalWins());
  return { open: open.length, total: CHAPTERS.length, unread: open.filter(c => !loreState().read.includes(c.id)).length };
}
export function bookButton() {
  const { unread } = loreCounts();
  return `<button class="ib gr-book" data-go="grimoire" aria-label="Café Grimoire${unread ? `, ${unread} unread ${unread === 1 ? 'page' : 'pages'}` : ''}">${img(iconPic('book'), 26, 26)}${unread ? `<i aria-hidden="true">${unread}</i>` : ''}</button>`;
}
export function refreshBookButton() {
  const b = document.querySelector('.home [data-go="grimoire"]');
  if (b) b.outerHTML = bookButton();
}
export function grimoireSheet() {
  const won = totalWins(), unlocked = availableChapters(won);
  const read = loreState().read;
  let current = null;
  function contents() {
    return `<div class="gr-head"><h2>Café Grimoire <small class="sub">${unlocked.length} of ${CHAPTERS.length} memories recovered</small></h2>
      <p>Stories from a book found beneath the café counter. Read whenever you want. Every puzzle win helps uncover a page, and previous wins already count.</p></div>
      <div class="gr-list">${CHAPTERS.map((c,i) => c.wins <= won
        ? `<button class="gr-entry" data-page="${c.id}"><span>${String(i+1).padStart(2,'0')}</span><b>${esc(c.title)}</b><small>${read.includes(c.id) ? 'Read again' : 'Unread'}</small></button>`
        : `<div class="gr-entry locked"><span>${String(i+1).padStart(2,'0')}</span><b>Unopened page</b><small>At ${c.wins} puzzle wins</small></div>`).join('')}</div>
      <button class="big ghost" data-gr="close">Back to the café</button>`;
  }
  function pageOf(c) {
    const i = CHAPTERS.indexOf(c), prev = i && CHAPTERS[i-1], next = CHAPTERS[i+1];
    return `<div class="gr-head"><h2>${esc(c.title)} <small class="sub">Memory ${i+1} of ${CHAPTERS.length}</small></h2></div>
      <article class="gr-record"><b>${esc(c.artifact)}</b><p>${esc(c.record)}</p></article>
      <div class="gr-voices">${c.lines.map(([who,s]) => `<div class="gr-line" style="--hero:${HEROES[who].aHi}">${img(heroPic(who,'idle'),40,52)}<div><b>${esc(HEROES[who].name)}</b><p>${esc(s)}</p></div></div>`).join('')}</div>
      <div class="gr-nav">${prev ? `<button class="big ghost" data-page="${prev.id}">Previous</button>` : ''}
        ${next && next.wins <= won ? `<button class="big" data-page="${next.id}">Next memory</button>` : ''}</div>
      ${next && next.wins > won ? `<p class="gr-next">The next page opens at ${next.wins} puzzle wins (${won} so far).</p>` : ''}
      <button class="big ghost" data-gr="index">All memories</button><button class="big ghost" data-gr="close">Back to the café</button>`;
  }
  function draw(sh) {
    sh.innerHTML = current ? pageOf(current) : contents();
    sh.scrollTop = 0;
    sh.querySelectorAll('[data-page]').forEach(b => b.onclick = () => {
      const c = unlocked.find(x => x.id === b.dataset.page); if (!c) return;
      sfx.tap(); current = c;
      if (!read.includes(c.id)) { read.push(c.id); save(); }
      draw(sh);
    });
    const idx = sh.querySelector('[data-gr="index"]');
    if (idx) idx.onclick = () => { sfx.tap(); current = null; draw(sh); };
    sh.querySelector('[data-gr="close"]').onclick = () => { sfx.tap(); closeSheet(); };
  }
  sheet('', draw, refreshBookButton);
}
