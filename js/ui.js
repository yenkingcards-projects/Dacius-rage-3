// Shared screen pieces: toasts and the bottom sheet.
const $ = s => document.querySelector(s);
// A label that never spills out of its box: CSS sizes it from the box width and the
// longest word (--w) or the whole name (--n), see .fit in style.css (Ben: "Cappuccino" spilled).
export const longest = s => Math.max(1, ...String(s).split(/\s+/).map(w => w.length));
export const fit = (s, tag = 'b', cls = '') => `<${tag} class="fit${cls ? ' ' + cls : ''}" style="--w:${longest(s)};--n:${String(s).length}">${s}</${tag}>`;
export function setFit(el, s) { el.textContent = s; el.classList.add('fit'); el.style.setProperty('--w', longest(s)); el.style.setProperty('--n', String(s).length); }

export function toast(msg, ms = 2200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}
let onClose = null;
export function sheet(html, bind, close) {
  const sh = $('#sheet'), shade = $('#shade');
  sh.innerHTML = html; sh.classList.remove('hidden'); shade.classList.remove('hidden');
  onClose = close || null;
  shade.onclick = () => closeSheet(); // not closeSheet itself: the click event would skip the close callback
  if (bind) bind(sh);
}
export function closeSheet(skipCallback = false) {
  $('#sheet').classList.add('hidden'); $('#shade').classList.add('hidden'); $('#sheet').innerHTML = '';
  const f = onClose; onClose = null; if (f && !skipCallback) f();
}
export const sheetOpen = () => !$('#sheet').classList.contains('hidden');
