// Word Brew engine: a grid of letters with café words hidden in straight lines.
// Each level picks a menu (a theme) and hides some of its words. Easy cups only run right and
// down; Full Rage can run any of the 8 ways, backwards too. Spare squares are filled with letters
// and checked so no rude word turns up by chance.
import { rng, hash, shuffle } from '../rng.js';
import { ramp, step } from '../ramp.js';

export const MENUS = [
  { name: 'Coffee Bar', words: ['LATTE', 'MOCHA', 'ESPRESSO', 'CREMA', 'FOAM', 'BREW', 'ROAST', 'BEANS', 'DRIP', 'DECAF', 'SHOT', 'GRIND', 'MUG', 'STEAM'] },
  { name: 'Bake Case', words: ['DONUT', 'MUFFIN', 'SCONE', 'COOKIE', 'BAGEL', 'PRETZEL', 'CAKE', 'PIE', 'TART', 'CRUMB', 'BUTTER', 'SUGAR', 'ICING', 'ROLL'] },
  { name: 'The Champions', words: ['DACIUS', 'TWOBEARD', 'BARNOLD', 'QUEEN', 'BEAR', 'CHAMPION', 'RAGE', 'ARMOR', 'HERO', 'SHIELD', 'CROWN', 'FLAME', 'QUEST', 'BRAVE'] },
  { name: 'Duck Pond', words: ['DUCK', 'QUACK', 'POND', 'FEATHER', 'WADDLE', 'SPLASH', 'BILL', 'NEST', 'EGG', 'GOLDEN', 'KING', 'FLOAT', 'RIPPLE', 'REEDS'] },
  { name: 'Cozy Morning', words: ['SUNRISE', 'BLANKET', 'SLIPPERS', 'TOAST', 'HONEY', 'JAM', 'COCOA', 'WINDOW', 'CANDLE', 'BOOK', 'NAP', 'YAWN', 'PAJAMAS', 'KETTLE'] },
  { name: 'Tokyo Drift', words: ['TOKYO', 'DRIFT', 'TURBO', 'NEON', 'RACE', 'GEAR', 'TIRES', 'BOOST', 'ENGINE', 'SPEED', 'CORNER', 'NITRO', 'GARAGE', 'ROAD'] },
  { name: 'Spice Shelf', words: ['CINNAMON', 'VANILLA', 'NUTMEG', 'GINGER', 'CLOVE', 'CARAMEL', 'MAPLE', 'MINT', 'HAZELNUT', 'PUMPKIN', 'SPICE', 'SYRUP', 'CHAI', 'COCONUT'] },
  { name: 'Game Night', words: ['PUZZLE', 'CARDS', 'DICE', 'BOARD', 'SCORE', 'LEVEL', 'TROPHY', 'WINNER', 'TURN', 'BONUS', 'COMBO', 'STREAK', 'DAILY', 'PLAYER'] },
  { name: 'Garden Patio', words: ['TULIP', 'DAISY', 'ROSE', 'FERN', 'BLOOM', 'PETAL', 'SEED', 'SPROUT', 'GARDEN', 'BEE', 'BREEZE', 'PATIO', 'LILY', 'IVY'] },
  { name: 'Cafe Crew', words: ['BARISTA', 'APRON', 'TIP', 'ORDER', 'COUNTER', 'MENU', 'TABLE', 'SAUCER', 'NAPKIN', 'TRAY', 'SPOON', 'STRAW', 'LID', 'SLEEVE'] },
];
// Ben (Dec 22 2026): words only ran one way for a whole level, so it was no puzzle. Now every level
// mixes directions (no two words share a way until every way has been used), words cross and share
// letters, look-alike decoys (a word missing its end, or with one letter wrong) hide in the filler,
// and harder levels keep some words secret: only the first letter and the length show.
// Each difficulty starts at its own size and climbs with the level (ramp.js).
const E = [[0, 1], [1, 0]], SLANT = [[1, 1], [-1, 1]], BACK = [[0, -1], [-1, 0]], BACKSLANT = [[-1, -1], [1, -1]];
const ALL = [...E, ...SLANT, ...BACK, ...BACKSLANT];
const BASE = {
  //        grid      words      ways in play from the start, then by ramp   decoys    secret words
  decaf: { n: [8, 10], w: [6, 9], ways: [[...E, [1, 1]], [...E, ...SLANT, ...BACK], ALL], decoy: [1, 4], hide: [0, 1] },
  drip: { n: [9, 11], w: [7, 10], ways: [[...E, ...SLANT], [...E, ...SLANT, ...BACK], ALL], decoy: [2, 6], hide: [0, 2] },
  double: { n: [10, 12], w: [8, 12], ways: [[...E, ...SLANT, ...BACK], ALL, ALL], decoy: [3, 8], hide: [0, 3] },
  rage: { n: [11, 12], w: [10, 13], ways: [ALL, ALL, ALL], decoy: [5, 10], hide: [1, 4] },
};
export function cfg(d, lv = 1) {
  const B = BASE[d] || BASE.decaf, t = ramp(lv);
  return { n: Math.min(12, step(...B.n, t)), words: Math.min(13, step(...B.w, t)), dirs: B.ways[t < 0.25 ? 0 : t < 0.6 ? 1 : 2],
    decoys: step(...B.decoy, t), hide: step(...B.hide, t), cross: 0.3 + 0.5 * Math.min(1, t) };
}
const RAGE_DIRS = ALL;
// Filler letters lean on common ones, so the grid reads like real words without giving any away.
const FILL = 'AAEEEIIOOUUBCDDGHLLMNNPRRSSTTWY';
// Words that must never show up by accident, any direction (checked after filling).
// Only runs that use at least one filler square count (BUTTER is fine, a stray BUTT is not).
// Kept scrambled (each letter moved 13 places) so the words never sit in the code as is.
const ROT = w => w.replace(/[A-Z]/g, ch => String.fromCharCode((ch.charCodeAt(0) - 52) % 26 + 65));
export const RUDE = 'NFF SHPX FUVG QNZA URYY PENC CVFF QVPX PBPX PHAG GVG SNT FRK ANMV FYHG OHGG OBBO CBBC XVYY QVR'.split(' ').map(ROT);

export const at = (L, r, c) => L.grid[r * L.n + c];
// The squares on the line from (r1,c1) to (r2,c2), or null if it isn't straight.
export function line(n, r1, c1, r2, c2) {
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1), len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (r1 !== r2 && c1 !== c2 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return null;
  const out = [];
  for (let k = 0; k <= len; k++) { const r = r1 + dr * k, c = c1 + dc * k; if (r < 0 || c < 0 || r >= n || c >= n) return null; out.push([r, c]); }
  return out;
}
// Which hidden word (index) these squares spell, either way round, or -1. found: words already
// found are skipped. Any copy of the word counts, not just the one the level hid.
export function wordAt(L, cells, found = []) {
  if (!cells || cells.length < 2) return -1;
  const s = cells.map(([r, c]) => at(L, r, c)).join(''), b = [...s].reverse().join('');
  return L.words.findIndex((w, i) => !found[i] && (w.w === s || w.w === b));
}
// Does a rude word show up anywhere, any way, using a filler square?
export function rude(grid, n, filler) {
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of RAGE_DIRS) for (const w of RUDE) {
    let hit = true, fill = false;
    for (let k = 0; k < w.length && hit; k++) { const y = r + dr * k, x = c + dc * k; if (y < 0 || x < 0 || y >= n || x >= n || grid[y * n + x] !== w[k]) hit = false; else if (!filler || filler[y * n + x]) fill = true; }
    if (hit && fill) return true;
  }
  return false;
}

// Try to lay word w along direction dir. Returns the cells or null. Prefers spots that cross
// words already down (share letters), as often as cross says.
function place(grid, n, w, dir, r, cross) {
  const [dr, dc] = dir, spots = [];
  for (let r0 = 0; r0 < n; r0++) for (let c0 = 0; c0 < n; c0++) {
    const re = r0 + dr * (w.length - 1), ce = c0 + dc * (w.length - 1);
    if (re < 0 || ce < 0 || re >= n || ce >= n) continue;
    let fits = true, shared = 0;
    for (let k = 0; k < w.length; k++) { const g = grid[(r0 + dr * k) * n + c0 + dc * k]; if (g && g !== w[k]) { fits = false; break; } if (g) shared++; }
    if (fits && shared < w.length - 1) spots.push([r0, c0, shared]);
  }
  if (!spots.length) return null;
  const crossing = spots.filter(s => s[2] > 0);
  const from = crossing.length && r() < cross ? crossing : spots.filter(s => s[2] === 0).length ? spots.filter(s => s[2] === 0) : spots;
  const [r0, c0] = from[(r() * from.length) | 0];
  return Array.from({ length: w.length }, (_, k) => (r0 + dr * k) * n + c0 + dc * k);
}
// A look-alike: the word with its last letter or two cut off, or with one letter swapped.
function decoyOf(w, r) {
  if (w.length >= 5 && r() < 0.55) return w.slice(0, w.length - 1 - ((r() * 2) | 0));
  const i = 1 + ((r() * (w.length - 1)) | 0), ch = FILL[(r() * FILL.length) | 0];
  return ch === w[i] ? w.slice(0, -1) : w.slice(0, i) + ch + w.slice(i + 1);
}

export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`word:${d}:${lv}:${tryN}`)), n = C.n;
    const menu = MENUS[hash(`wmenu:${lv}`) % MENUS.length];
    const pool = shuffle(menu.words.filter(w => w.length <= n), r).slice(0, C.words).sort((a, b) => b.length - a.length);
    const grid = new Array(n * n).fill(''), words = [];
    // a bag of ways: each word takes a different way until every way in play has had a turn
    let bag = [];
    for (const w of pool) {
      let cells = null;
      for (let t = 0; t < 12 && !cells; t++) {
        if (!bag.length) bag = shuffle(C.dirs.slice(), r);
        const dir = bag.pop();
        cells = place(grid, n, w, dir, r, C.cross);
        if (!cells) bag.unshift(dir);
      }
      if (!cells) break;
      cells.forEach((i, k) => { grid[i] = w[k]; });
      words.push({ w, cells, key: cells.join(','), rev: cells.slice().reverse().join(',') });
    }
    if (words.length < C.words && tryN < 40) continue;
    // decoys go in empty squares only, so they never break a real word
    const filler = grid.map(g => !g);
    let decoys = 0;
    for (let k = 0; k < C.decoys * 4 && decoys < C.decoys; k++) {
      const src = words[(r() * words.length) | 0].w, dw = decoyOf(src, r), dir = ALL[(r() * ALL.length) | 0];
      const spot = place(grid.map((g, i) => filler[i] && !g ? '' : g || '#'), n, dw, dir, r, 0);
      if (!spot || spot.some(i => !filler[i] || grid[i])) continue;
      spot.forEach((i, j) => { grid[i] = dw[j]; });
      decoys++;
    }
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = FILL[(r() * FILL.length) | 0];
    if (rude(grid, n, filler) && tryN < 60) continue;
    // a decoy must never spell a whole menu word by accident (that would be a free find)
    if (tryN < 60 && words.some(w => count({ n, grid }, w.w) > 1)) continue;
    words.sort((a, b) => a.w.localeCompare(b.w));
    // secret words: the longest ones show only their first letter and length
    const secret = words.map((w, i) => i).sort((a, b) => words[b].w.length - words[a].w.length).slice(0, C.hide);
    for (const i of secret) words[i].hide = true;
    return { n, grid, words, menu: menu.name, decoys };
  }
}
// What the word list shows for word w: the word, or for a secret word its first letter and dots.
export const label = w => w.hide ? w.w[0] + '·'.repeat(w.w.length - 1) : w.w;
// How many times a word can be read in the grid (any of the 8 ways).
export function count(L, w) {
  const n = L.n; let k = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of RAGE_DIRS) {
    let ok = true;
    for (let j = 0; j < w.length && ok; j++) { const y = r + dr * j, x = c + dc * j; if (y < 0 || x < 0 || y >= n || x >= n || L.grid[y * n + x] !== w[j]) ok = false; }
    if (ok) k++;
  }
  return w.length > 1 && [...w].reverse().join('') === w ? k / 2 : k;
}
