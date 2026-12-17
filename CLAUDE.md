# Dacius Rage 3: Fast & Rageous: Tokyo Brain Drift

Casual puzzle games in the Dacius Rage universe. Made for Ben's wife: she should
like these more than her other phone games.

## Rules
- Fewest buttons, least clutter. One home screen, big tiles, one Continue card.
- Family friendly. No swearing. Dacius is grumpy-funny, never mean.
- Call that hero "Wheresscuba", never "Kenny".
- Original designs only. No copied games, characters or art. No system emoji: all art is drawn in code (js/art.js).
- Light and fast. Plain HTML + CSS + ES modules, no build step, no frameworks.
- Update the DOM in place. Never rebuild a board or button bar on a timer (DR2 iPhone bug).
- Batch work into one push. Run the tests before every push.

## Run
- `python3 -m http.server 8642`, open http://localhost:8642
- `?debug` exposes `window.__dr3` = { S, home, openSudoku }

## Tests (Node 22)
- `cd test && npm install` (jsdom + @napi-rs/canvas)
- `node test/sudoku.mjs 150` puzzle maker: unique solution, levels, hints
- `node test/ui.mjs` full play-through in jsdom
- `node test/make-icons.mjs` redraws icons/ and favicon.ico
- If node_modules lives elsewhere, set `DR3_DEPS=/path/to/dir`.

## Files
- index.html, manifest.webmanifest, sw.js (bump VERSION when files change)
- css/style.css: whole look (warm wood + cream)
- js/main.js: home screen, game tiles, settings
- js/art.js: heroes, ducks, icons, tiles, flames
- js/save.js: localStorage `dr3-save-v1`
- js/audio.js, js/ui.js (toasts, bottom sheets), js/rng.js (seeded RNG)
- js/sudoku/engine.js: generator, solver, human-technique grader, hints
- js/sudoku/game.js: Rage Doku screen, Rage power-ups, win card, daily puzzle

## Rage Doku Rage button (3 charges, +1 every 9 correct numbers)
1. Wrong number on board: Dacius stomps it off.
2. Empty box picked: Dacius shows its top 2 guesses (one right). Tap one to place it.
3. Nothing picked: he fills the notes of the easiest box and flashes it.
4. All 3 charges, nothing picked, no wrong numbers: Full Rage fills every note.

## Next games (see design doc)
Brain Rage (math + scratch pad), Picture Rage (nonograms), Quackdown (duck match-3), Pour Decisions.
