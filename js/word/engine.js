// Word Brew engine: a grid of letters with café words hidden in straight lines.
// Each level picks a menu (a theme) and hides some of its words. Easy cups only run right and
// down; Full Rage can run any of the 8 ways, backwards too. Spare squares are filled with letters
// and checked so no rude word turns up by chance.
import { rng, hash, shuffle } from '../rng.js';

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
const CFG = {
  decaf: { n: 7, words: 5, dirs: [[0, 1], [1, 0]] },
  drip: { n: 8, words: 6, dirs: [[0, 1], [1, 0], [1, 1]] },
  double: { n: 9, words: 7, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]] },
  rage: { n: 10, words: 8, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] },
};
export const cfg = d => CFG[d] || CFG.decaf;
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
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of CFG.rage.dirs) for (const w of RUDE) {
    let hit = true, fill = false;
    for (let k = 0; k < w.length && hit; k++) { const y = r + dr * k, x = c + dc * k; if (y < 0 || x < 0 || y >= n || x >= n || grid[y * n + x] !== w[k]) hit = false; else if (!filler || filler[y * n + x]) fill = true; }
    if (hit && fill) return true;
  }
  return false;
}

export function makeLevel(d, lv) {
  const C = cfg(d);
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`word:${d}:${lv}:${tryN}`)), n = C.n;
    const menu = MENUS[hash(`wmenu:${lv}`) % MENUS.length];
    const pool = shuffle(menu.words.filter(w => w.length <= n), r).sort((a, b) => b.length - a.length);
    const grid = new Array(n * n).fill(''), words = [];
    for (const w of pool) {
      if (words.length >= C.words) break;
      let done = false;
      for (let t = 0; t < 200 && !done; t++) {
        const [dr, dc] = C.dirs[(r() * C.dirs.length) | 0];
        const r0 = (r() * n) | 0, c0 = (r() * n) | 0, re = r0 + dr * (w.length - 1), ce = c0 + dc * (w.length - 1);
        if (re < 0 || ce < 0 || re >= n || ce >= n) continue;
        let fits = true, shared = 0;
        for (let k = 0; k < w.length; k++) { const g = grid[(r0 + dr * k) * n + c0 + dc * k]; if (g && g !== w[k]) { fits = false; break; } if (g) shared++; }
        if (!fits || shared > 1) continue;
        const cells = [];
        for (let k = 0; k < w.length; k++) { const i = (r0 + dr * k) * n + c0 + dc * k; grid[i] = w[k]; cells.push(i); }
        words.push({ w, cells, key: cells.join(','), rev: cells.slice().reverse().join(',') });
        done = true;
      }
    }
    if (words.length < C.words && tryN < 20) continue;
    const filler = grid.map(g => !g);
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = FILL[(r() * FILL.length) | 0];
    if (rude(grid, n, filler) && tryN < 60) continue;
    words.sort((a, b) => a.w.localeCompare(b.w));
    return { n, grid, words, menu: menu.name };
  }
}
// How many times a word can be read in the grid (any of the 8 ways).
export function count(L, w) {
  const n = L.n; let k = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of CFG.rage.dirs) {
    let ok = true;
    for (let j = 0; j < w.length && ok; j++) { const y = r + dr * j, x = c + dc * j; if (y < 0 || x < 0 || y >= n || x >= n || L.grid[y * n + x] !== w[j]) ok = false; }
    if (ok) k++;
  }
  return w.length > 1 && [...w].reverse().join('') === w ? k / 2 : k;
}
