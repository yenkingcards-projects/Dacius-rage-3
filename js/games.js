// The one list of games. Everything that needs "every game" (home shelves, dailies, trophies,
// stats, Rage helpers, the save) reads it from here, so adding a game is one entry here plus
// its own folder. This file imports nothing, so any shared file can use it.
//
// Each entry:
//   id      folder name in js/ and the class on its screen (.scr <id>); also its save slot S[id]
//   name    the name on its tile, dailies and trophies
//   shelf   which home shelf (index into SHELVES)
//   mood    its colour: the city lights behind it and the glow of its tile
//   helper  the Dacius Rage 1 champion who storms in for its Rage (art.js HEROES)
//   word    what one win is called in trophies: 'levels' (default), 'puzzles', 'rounds'
//   daily   'level' (default): a daily is a seeded level number (cafe.js store/diff/lv)
//           'own': the game makes its own daily when opened with { daily: true }
//   third   its third trophy: 'perfect' (default, 3 beans 10 times), 'master' (win 50), 'score'
//   css     true: the game brings its own css/games/<id>.css (loaded at boot)
//   load    () => import of its game.js. Its default export is the game's contract:
//           { open(app, home, opts), has(), info(), cont?(), daily?(app, home), mine?(app, home), dropOld?(day) }
//           See CLAUDE.md "Adding a game".
export const SHELVES = ['Brain Brews', 'Sort and Merge', 'Quick Rage'];

export const GAMES = [
  { id: 'sudoku', name: 'Rage Doku', shelf: 0, mood: '#ff9a4a', helper: 'dacius', word: 'puzzles', daily: 'own', third: 'master', load: () => import('./sudoku/game.js') },
  { id: 'picture', name: 'Picture Rage', shelf: 0, mood: '#ff5a7a', helper: 'queenl', word: 'puzzles', daily: 'own', third: 'master', load: () => import('./picture/game.js') },
  { id: 'sparkle', name: 'Picture Rage Sparkle', shelf: 0, mood: '#b06aff', helper: 'bbear', word: 'puzzles', load: () => import('./sparkle/game.js') },
  { id: 'word', name: 'Word Brew', shelf: 0, mood: '#4ad0a0', helper: 'queenl', word: 'puzzles', css: true, load: () => import('./word/game.js') },
  { id: 'lines', name: 'Latte Lines', shelf: 0, mood: '#4aa8ff', helper: 'wheresscuba', word: 'puzzles', css: true, load: () => import('./lines/game.js') },
  { id: 'memo', name: 'Mug Memory', shelf: 0, mood: '#ff5a4a', helper: 'bbear', css: true, load: () => import('./memo/game.js') },
  { id: 'push', name: 'Pastry Push', shelf: 0, mood: '#ffb03a', helper: 'thrillhouse', css: true, load: () => import('./push/game.js') },
  { id: 'brain', name: 'Brain Rage', shelf: 0, mood: '#6a7aff', helper: 'twobeard', word: 'rounds', daily: 'own', load: () => import('./brain/game.js') },
  { id: 'pour', name: 'Pour Decisions', shelf: 1, mood: '#ff6ab0', helper: 'wheresscuba', load: () => import('./pour/game.js') },
  { id: 'shot', name: 'Espresso Yourself', shelf: 1, mood: '#e8a050', helper: 'barnold', daily: 'own', third: 'score', load: () => import('./shot/game.js') },
  { id: 'grind', name: 'Golden Grind', shelf: 1, mood: '#ffc83a', helper: 'twobeard', load: () => import('./grind/game.js') },
  { id: 'screw', name: 'Screw Loose', shelf: 1, mood: '#5ac8d8', helper: 'thrillhouse', load: () => import('./screw/game.js') },
  { id: 'treat', name: 'Triple Treat', shelf: 1, mood: '#ff8ac0', helper: 'barnold', css: true, load: () => import('./treat/game.js') },
  { id: 'sprinkle', name: 'Sprinkle Shot', shelf: 1, mood: '#ffd24a', helper: 'barnold', css: true, load: () => import('./sprinkle/game.js') },
  { id: 'sand', name: 'Sugar Sand', shelf: 1, mood: '#ff7ad8', helper: 'queenl', css: true, load: () => import('./sand/game.js') },
  { id: 'cube', name: 'Sugar Cube Smash', shelf: 2, mood: '#8ac8ff', helper: 'dacius', load: () => import('./cube/game.js') },
  { id: 'quack', name: 'Quackdown', shelf: 2, mood: '#30c0e8', helper: 'wheresscuba', load: () => import('./quack/game.js') },
  { id: 'brick', name: 'Brick Rage', shelf: 2, mood: '#ff7a3a', helper: 'barnold', load: () => import('./brick/game.js') },
  { id: 'pin', name: 'Pin Panic', shelf: 2, mood: '#7a9aff', helper: 'twobeard', load: () => import('./pin/game.js') },
  { id: 'drive', name: 'Drive-Thru Rage', shelf: 2, mood: '#ff5a5a', helper: 'thrillhouse', load: () => import('./drive/game.js') },
  { id: 'peaks', name: 'Rage Peaks', shelf: 2, mood: '#d84a3a', helper: 'queenl', css: true, load: () => import('./peaks/game.js') },
  { id: 'hold', name: 'Hold Your Rage', shelf: 2, mood: '#ff9a5a', helper: 'bbear', load: () => import('./hold/game.js') },
  { id: 'mug', name: 'Mug Shot', shelf: 2, mood: '#e0885a', helper: 'dacius', load: () => import('./mug/game.js') },
  { id: 'foam', name: 'Foam Pop', shelf: 2, mood: '#5ae0d0', helper: 'thrillhouse', css: true, load: () => import('./foam/game.js') },
  { id: 'blast', name: 'Macaron Mayhem', shelf: 2, mood: '#ff6a9a', helper: 'dacius', css: true, load: () => import('./blast/game.js') },
  { id: 'gulp', name: 'Grinder Gulp', shelf: 2, mood: '#a8d85a', helper: 'twobeard', css: true, load: () => import('./gulp/game.js') },
];
for (const g of GAMES) { g.word = g.word || 'levels'; g.daily = g.daily || 'level'; g.third = g.third || 'perfect'; }

export const IDS = GAMES.map(g => g.id);
export const byId = Object.fromEntries(GAMES.map(g => [g.id, g]));
export const NAMES = Object.fromEntries(GAMES.map(g => [g.id, g.name]));
export const HELPERS = Object.fromEntries(GAMES.map(g => [g.id, g.helper]));
