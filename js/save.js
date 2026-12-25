// Everything she has done, kept in localStorage after every move.
import { IDS } from './games.js';
const KEY = 'dr3-save-v1';
const fresh = () => ({
  v: 1, ducks: 0, last: null, hats: { own: [], on: null }, lore: { read: [] },
  settings: { sound: true, vib: true, mistakes: true, big: false, live: true, music: true },
  sudoku: { cur: null, queue: {}, stats: {}, daily: {}, streak: { last: null, n: 0 } },
  picture: { at: null, games: {}, done: {} },
  // every other game keeps its own slot S[id] (cafe.js store fills it in)
  ...Object.fromEntries(IDS.filter(id => id !== 'sudoku' && id !== 'picture').map(id => [id, null])),
});
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw), f = fresh();
    return { ...f, ...s, settings: { ...f.settings, ...s.settings }, sudoku: { ...f.sudoku, ...s.sudoku }, picture: { ...f.picture, ...s.picture } };
  } catch { return fresh(); }
}
export const S = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode or full: keep playing */ } }
export function resetAll() { const f = fresh(); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, f); save(); }
export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
