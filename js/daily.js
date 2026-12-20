// Daily levels: one fresh level per game per day, the same for everyone that day.
// Any daily done keeps the streak going. Each daily gives bonus ducks; the first one of the day
// also pays a streak bonus. Save: S.daily = { done: { 'YYYY-MM-DD': [game ids] }, streak: { last, n, best }, total }
import { S, save, today } from './save.js';
import { hash } from './rng.js';

export const DAILY = {
  base: 1000,         // cafe dailies are level base + day number: its own seed, never a normal level
  ducks: 2,           // bonus ducks for every daily
  keep: 40,           // days of history to keep in the save
};
// Every game has a daily, in the order the Daily sheet lists them.
export const DAILY_GAMES = ['sudoku', 'picture', 'sparkle', 'brain', 'pour', 'shot', 'grind', 'screw', 'cube', 'quack', 'brick', 'pin', 'drive', 'peaks', 'hold', 'mug'];

const DAY = 864e5;
export const yesterday = (d = today()) => today(new Date(new Date(d + 'T12:00:00').getTime() - DAY));
// Days since Jan 1, 2026 (local), for picking today's picture or level from a list.
export const dayNum = (d = today()) => Math.round((new Date(d + 'T12:00:00') - new Date('2026-01-01T12:00:00')) / DAY);
export const dateOf = n => today(new Date(new Date('2026-01-01T12:00:00').getTime() + n * DAY));
// Cafe dailies: today's level number, and the day a level number belongs to (null for normal levels).
export const dailyLv = (d = today()) => DAILY.base + dayNum(d);
export const isDailyLv = lv => typeof lv === 'number' && lv >= DAILY.base;
export const lvDay = lv => isDailyLv(lv) ? dateOf(lv - DAILY.base) : null;
// The day a saved game belongs to, for any game (cafe level number, or a daily date on cur).
export const dailyOf = c => !c ? null : c.daily || lvDay(c.lv);
export const daySeed = (game, d = today()) => hash(`dr3-daily:${game}:${d}`);

export function dailyState() {
  if (!S.daily || typeof S.daily !== 'object') S.daily = {};
  const D = S.daily;
  if (!D.done || typeof D.done !== 'object') D.done = {};
  if (!D.streak) D.streak = { last: null, n: 0, best: 0 };
  if (typeof D.total !== 'number') D.total = 0;
  // Rage Doku had its own daily and streak before: carry them over once
  if (!D.mig && S.sudoku && S.sudoku.daily) {
    D.mig = 1;
    const sk = S.sudoku.streak || {}; if (sk.n && !D.streak.last) D.streak = { last: sk.last, n: sk.n, best: sk.n };
    for (const d of Object.keys(S.sudoku.daily)) if (S.sudoku.daily[d] && !(D.done[d] || []).includes('sudoku')) (D.done[d] = D.done[d] || []).push('sudoku');
  }
  return D;
}
export const doneOn = (d = today()) => (dailyState().done[d] || []);
export const isDailyDone = (game, d = today()) => doneOn(d).includes(game);
// The streak as she sees it today: it only counts if the last daily was today or yesterday.
export function streakNow(d = today()) {
  const k = dailyState().streak;
  return k.last === d || k.last === yesterday(d) ? k.n : 0;
}
export function streakBonus(n) { return n >= 7 ? 2 : n >= 3 ? 1 : 0; }

// A daily was beaten. Returns { ducks, streak, first, all } (ducks = bonus to add).
// Old dailies (from a game left open past midnight) still count, but only on their own day.
export function markDaily(game, d = today()) {
  const D = dailyState(), list = D.done[d] || (D.done[d] = []);
  if (list.includes(game)) return { ducks: 0, streak: streakNow(), first: false, all: false };
  const first = !list.length;
  list.push(game); D.total++;
  const k = D.streak;
  if (k.last !== d) {
    if (d > (k.last || '')) { k.n = k.last === yesterday(d) ? k.n + 1 : 1; k.last = d; }
  }
  k.best = Math.max(k.best || 0, k.n);
  const ducks = DAILY.ducks + (first ? streakBonus(k.n) : 0);
  // trim old days
  const keys = Object.keys(D.done).sort();
  while (keys.length > DAILY.keep) delete D.done[keys.shift()];
  save();
  return { ducks, streak: k.n, first, all: list.length >= DAILY_GAMES.length };
}
// A short line for win cards: "Daily done · 4 day streak · +3 bonus ducks"
export function dailyLine(r) {
  return `Daily done · ${r.streak} day streak${r.ducks ? ` · +${r.ducks} bonus ducks` : ''}`;
}
// "Sun, Dec 20" for headers.
export function dayLabel(d = today()) {
  return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
