// Stats and trophies. Every game reports a finished level here (record), and trophies unlock
// from these numbers. Save: S.stats = { games: { id: { won, perfect, calm, daily, best, top } },
// days, lastDay, ducks }, S.trophies = { id: 'YYYY-MM-DD' }.
import { S, save, today } from './save.js';
import { dailyState, streakNow, DAILY_GAMES } from './daily.js';
import { toast } from './ui.js';
import { sfx } from './audio.js';

// Game names, the same as the home tiles (main.js reads these too).
export const NAMES = {
  sudoku: 'Rage Doku', picture: 'Picture Rage', sparkle: 'Picture Rage Sparkle', brain: 'Brain Rage',
  pour: 'Pour Decisions', shot: 'Espresso Yourself', grind: 'Golden Grind', screw: 'Screw Loose',
  cube: 'Sugar Cube Smash', quack: 'Quackdown', brick: 'Brick Rage', pin: 'Pin Panic',
  drive: 'Drive-Thru Rage', peaks: 'Rage Peaks', hold: 'Hold Your Rage', mug: 'Mug Shot',
};
const blank = () => ({ won: 0, perfect: 0, calm: 0, daily: 0, best: 0, top: 0 });

export function statsState() {
  if (!S.stats || typeof S.stats !== 'object') S.stats = {};
  const T = S.stats;
  if (!T.games) T.games = {};
  for (const k of ['days', 'ducks']) if (typeof T[k] !== 'number') T[k] = 0;
  if (!S.trophies || typeof S.trophies !== 'object') S.trophies = {};
  if (!T.mig) { T.mig = 1; backfill(T); }
  return T;
}
// Levels she beat before stats existed still count (from the saved beans and puzzle counts).
function backfill(T) {
  const add = (id, won, perfect) => { if (!won) return; const g = T.games[id] || (T.games[id] = blank()); g.won += won; g.perfect += perfect; };
  for (const id of DAILY_GAMES) {
    const s = S[id];
    if (!s || !s.best || id === 'brain') continue;
    let won = 0, perfect = 0;
    for (const d of Object.values(s.best)) for (const b of Object.values(d || {})) { if (b > 0) won++; if (b === 3) perfect++; }
    add(id, won, perfect);
  }
  if (S.brain && S.brain.best) { let w = 0, p = 0; for (const d of Object.values(S.brain.best)) for (const b of Object.values(d || {})) { if (b > 0) w++; if (b === 3) p++; } add('brain', w, p); }
  if (S.sudoku && S.sudoku.stats) add('sudoku', Object.values(S.sudoku.stats).reduce((a, s) => a + (s.done || 0), 0), 0);
  if (S.picture && S.picture.done) add('picture', Object.values(S.picture.done).reduce((a, s) => a + (s.n || 0), 0), 0);
  if (S.shot) { const g = T.games.shot || (T.games.shot = blank()); g.best = S.shot.best || 0; g.top = S.shot.top || 0; }
}
export const gameStats = id => { const T = statsState(); return T.games[id] || (T.games[id] = blank()); };

// A level, round or game is finished.
// r = { won, beans (0-3), rage (Rage was used), daily, score, top, ducks }
export function record(game, r = {}) {
  const T = statsState(), g = gameStats(game), d = today();
  if (T.lastDay !== d) { T.lastDay = d; T.days++; }
  if (r.won !== false) {
    g.won++;
    if (r.beans === 3) g.perfect++;
    if (!r.rage) g.calm++;
    if (r.daily) g.daily++;
  }
  if (r.score) g.best = Math.max(g.best, r.score);
  if (r.top) g.top = Math.max(g.top, r.top);
  if (r.ducks) T.ducks += r.ducks;
  save();
  return checkTrophies();
}
// Ducks earned outside a level (daily bonuses) still count toward duck trophies.
export function earned(n) { if (n > 0) { statsState().ducks += n; save(); } }

export const totalWins = () => Object.values(statsState().games).reduce((a, g) => a + g.won, 0);
export function favorite() {
  let best = null, n = 0;
  for (const [id, g] of Object.entries(statsState().games)) if (g.won > n) { n = g.won; best = id; }
  return best;
}
const gamesWon = () => Object.values(statsState().games).filter(g => g.won > 0).length;
const shopCount = () => {
  const own = k => (S.shop && S.shop[k] && S.shop[k].own) || [];
  return ((S.hats && S.hats.own) || []).length + own('decor').length + own('mugs').length + own('fits').length;
};

// ---- trophies: tier 1 bronze, 2 silver, 3 gold. need() gives [have, want] for the progress bar ----
const T_ = (id, name, line, tier, need, game = null) => ({ id, name, line, tier, need, game });
const n = v => Math.max(0, v | 0);
export const TROPHIES = [
  T_('first', 'First Sip', 'Win any level', 1, () => [totalWins(), 1]),
  T_('wins25', 'Regular', 'Win 25 levels in any game', 1, () => [totalWins(), 25]),
  T_('wins100', 'Cafe Royalty', 'Win 100 levels', 2, () => [totalWins(), 100]),
  T_('wins500', 'Legend of the Bean', 'Win 500 levels', 3, () => [totalWins(), 500]),
  T_('daily1', 'Good Morning', 'Beat a daily', 1, () => [dailyState().total, 1]),
  T_('streak3', 'On a Roll', 'Play a daily 3 days in a row', 1, () => [Math.max(streakNow(), n(dailyState().streak.best)), 3]),
  T_('streak7', 'Week of Rage', 'Play a daily 7 days in a row', 2, () => [Math.max(streakNow(), n(dailyState().streak.best)), 7]),
  T_('streak30', 'Monthly Mug', 'Play a daily 30 days in a row', 3, () => [Math.max(streakNow(), n(dailyState().streak.best)), 30]),
  T_('dailies50', 'Morning Person', 'Beat 50 dailies', 2, () => [dailyState().total, 50]),
  T_('fullmenu', 'Full Menu', 'Beat every daily in one day', 3, () => [Math.max(0, ...Object.values(dailyState().done).map(l => l.length)), DAILY_GAMES.length]),
  T_('taste', 'Taste Tester', 'Win in 8 different games', 1, () => [gamesWon(), 8]),
  T_('allgames', 'Tried Them All', 'Win in every game', 2, () => [gamesWon(), DAILY_GAMES.length]),
  T_('ducks100', 'Duck Collector', 'Earn 100 ducks', 1, () => [statsState().ducks, 100]),
  T_('ducks500', 'Duck Tycoon', 'Earn 500 ducks', 2, () => [statsState().ducks, 500]),
  T_('shop1', 'Dressed Up', 'Buy something in the Duck Shop', 1, () => [shopCount(), 1]),
  T_('shop10', 'Big Spender', 'Own 10 things from the Duck Shop', 2, () => [shopCount(), 10]),
  T_('days7', 'Cafe Regular', 'Play on 7 different days', 1, () => [statsState().days, 7]),
];
// Three small goals for every game.
for (const id of DAILY_GAMES) {
  const g = () => gameStats(id), nm = NAMES[id];
  if (id === 'shot') {
    TROPHIES.push(T_('shot-frappe', 'Frappe Fan', 'Brew a Frappe in Espresso Yourself', 1, () => [g().top >= 7 ? 1 : 0, 1], id));
    TROPHIES.push(T_('shot-gold', 'Golden Mug', 'Brew the Golden Rage Mug', 3, () => [g().top >= 11 ? 1 : 0, 1], id));
    TROPHIES.push(T_('shot-5k', 'Five Thousand Sips', 'Score 5,000 in one game', 2, () => [g().best, 5000], id));
    continue;
  }
  const word = id === 'brain' ? 'rounds' : id === 'sudoku' || id === 'picture' || id === 'sparkle' ? 'puzzles' : 'levels';
  TROPHIES.push(T_(id + '-10', `${nm} Fan`, `Win 10 ${word} of ${nm}`, 1, () => [g().won, 10], id));
  TROPHIES.push(T_(id + '-calm', `Cool Head: ${nm}`, `Win 10 ${word} with no Rage`, 2, () => [g().calm, 10], id));
  if (id === 'sudoku' || id === 'picture') TROPHIES.push(T_(id + '-50', `${nm} Master`, `Win 50 ${word}`, 3, () => [g().won, 50], id));
  else TROPHIES.push(T_(id + '-perfect', `Perfect ${nm}`, `Get 3 beans 10 times`, 3, () => [g().perfect, 10], id));
}
export const hasTrophy = id => !!(statsState(), S.trophies[id]);
export const progressOf = t => { const [a, b] = t.need(); return Math.min(1, Math.max(0, a) / b); };

// Unlock anything newly earned, toast it, and return the new ones.
let quiet = false;
export function checkTrophies() {
  statsState();
  const got = [];
  for (const t of TROPHIES) if (!S.trophies[t.id] && progressOf(t) >= 1) { S.trophies[t.id] = today(); got.push(t); }
  if (got.length) {
    save();
    if (!quiet) {
      setTimeout(() => sfx.good && sfx.good(), 200);
      got.slice(0, 2).forEach((t, k) => setTimeout(() => toast(`Trophy: ${t.name}!`, 2600), 300 + k * 900));
      if (got.length > 2) setTimeout(() => toast(`+${got.length - 2} more trophies on your shelf`, 2600), 2100);
    }
  }
  return got;
}
// On first open after this update, give trophies already earned without a pile of toasts.
export function settleTrophies() { quiet = true; try { checkTrophies(); } finally { quiet = false; } }
