// Shared screen pieces: toasts and the bottom sheet.
const $ = s => document.querySelector(s);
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
  shade.onclick = closeSheet;
  if (bind) bind(sh);
}
export function closeSheet(skipCallback = false) {
  $('#sheet').classList.add('hidden'); $('#shade').classList.add('hidden'); $('#sheet').innerHTML = '';
  const f = onClose; onClose = null; if (f && !skipCallback) f();
}
export const sheetOpen = () => !$('#sheet').classList.contains('hidden');
