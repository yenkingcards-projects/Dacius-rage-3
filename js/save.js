// Everything she has done, kept in localStorage after every move.
import { IDS } from './games.js';
const KEY = 'dr3-save-v1', SPARE = 'dr3-save-ok';
const fresh = () => ({
  v: 1, ducks: 0, last: null, hats: { own: [], on: null }, lore: { read: [] },
  settings: { sound: true, vib: true, mistakes: true, big: false, live: true, music: true },
  sudoku: { cur: null, queue: {}, stats: {}, daily: {}, streak: { last: null, n: 0 } },
  picture: { at: null, games: {}, done: {} },
  // every other game keeps its own slot S[id] (cafe.js store fills it in)
  ...Object.fromEntries(IDS.filter(id => id !== 'sudoku' && id !== 'picture').map(id => [id, null])),
});
const text = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, t) => { try { localStorage.setItem(k, t); return true; } catch { return false; } }; // private mode or full: keep playing
function read(raw) {
  const s = JSON.parse(raw), f = fresh(); if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('not a save');
  return { ...f, ...s, ducks: Math.max(0, Math.floor(+s.ducks) || 0), settings: { ...f.settings, ...s.settings }, sudoku: { ...f.sudoku, ...s.sudoku }, picture: { ...f.picture, ...s.picture } };
}
let seen = null; // the save as this page last read or wrote it
function load() { // the save as it was at the last good start is kept beside it, in case the newest one cannot be read
  const raw = seen = text(KEY);
  if (raw) try { const s = read(raw); put(SPARE, raw); return s; } catch { try { return read(text(SPARE)); } catch { /* start over */ } }
  return fresh();
}
export const S = load();
export function save() { const t = JSON.stringify(S); if (put(KEY, t)) seen = t; }
// Has another tab saved since this one last did? Then this page is out of date.
export const newer = () => { const t = text(KEY); return !!t && t !== seen; };
export function resetAll() { const f = fresh(); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, f); save(); }
export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
