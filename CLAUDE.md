# Dacius Rage 3: Fast & Rageous: Tokyo Brain Drift

Casual puzzle games in the Dacius Rage universe. Made for Ben's wife: she should
like these more than her other phone games.

## Rules
- Fewest buttons, least clutter. One home screen, big tiles, one big card (Continue, or Today's dailies when nothing is in progress).
- Family friendly. No swearing. Dacius is grumpy-funny, never mean.
- Call that hero "Wheresscuba", never "Kenny".
- Original designs only. No copied games, characters or art. No system emoji: all art is drawn in code (js/art.js).
- Light and fast. Plain HTML + CSS + ES modules, no build step, no frameworks.
- Update the DOM in place. Never rebuild a board or button bar on a timer (DR2 iPhone bug).
- Batch work into one push. Run the tests before every push.

## Run
- `python3 -m http.server 8642`, open http://localhost:8642
- `?debug` exposes `window.__dr3` = { S, home, openSudoku, open(game, opts), openDaily, dailies, trophySheet, duckShop(tab), ... }

## Tests (Node 22)
- `cd test && npm install` (jsdom + @napi-rs/canvas)
- `node test/sudoku.mjs 150` puzzle maker: unique solution, levels, hints
- `node test/ui.mjs` full play-through in jsdom
- `node test/picture.mjs` every picture solves by line logic, plus a Picture Rage play-through
- `node test/brain.mjs` 9000 Brain Rage questions checked for clean text and right answers, answer spread (no answer over 9%) and no repeats in a round, a hint for every topic + play-through with Rage, hints, scratch paper scrolling and the weekly fake-out timer
- `node test/merge.mjs` Golden Grind, Sugar Cube Smash, Screw Loose: level checks + play-through (test/dom.mjs is the shared headless page)
- `node test/arcade.mjs` Quackdown, Brick Rage, Pin Panic: engine checks (every Pin Panic level solved by its own order, and has a losing order) + play-through
- `node test/road.mjs` Drive-Thru Rage, Rage Peaks, Hold Your Rage, Mug Shot: every lot, deal, hill run and order checked + play-through
- `node test/sparkle.mjs` Picture Rage Sparkle: every picture and level checked + play-through
- `node test/coffee.mjs` Pour Decisions levels all solvable + 2048 slide rules + play-through of both coffee games
- `node test/contrast.mjs` game pieces stand out (Brick Rage, Pin Panic, Mug Shot, Drive-Thru, Rage Peaks palettes; cream rings on tiles and screws) + the Rage meter charges to FULL
- `node test/labels.mjs` every tile, menu board and goal-bar name fits its box at every phone size (measured with a wide bold font)
- `node test/extras.mjs` dailies (every level game builds a daily level for two months of days; streak math; a daily keeps her own level safe), undo in 6 games, trophies and stats, the bigger Duck Shop (café, mugs, outfits)
- `node test/polish.mjs` Rage helpers (every game has a champion), press feedback, iPhone haptics clean up, win card rays/confetti (none on a loss), premium keyframes never animate layout, sw.js lists every js file
- `node test/structure.mjs` every game in js/games.js has its file, helper, tile, contract and offline copy; games don't import each other; game styles don't touch shared pieces; a broken game (file fails, bad save, open throws) leaves home and the other games working
- `node test/five.mjs` Triple Treat, Word Brew, Latte Lines, Foam Pop, Mug Memory: every counter, grid, tray, cup and table checked (treat orders replayed, words readable and no rude filler, full-board line answers, foam autopilot clears every cup, exact memory pairs) + play-throughs with Rage and dailies
- `node test/more.mjs` Macaron Mayhem, Grinder Gulp, Sprinkle Shot, Pastry Push, Sugar Sand: autopilots win every tray, floor, picture and jar, every counter replays its build order, exact bottle syrup + play-throughs with undo, Rage and dailies
- `node test/glow.mjs` the Tokyo After Dark layer: offline files, every mood shows on the night, effects never throw, switches work, no style leaks
- `node test/make-icons.mjs` redraws icons/ and favicon.ico
- If node_modules lives elsewhere, set `DR3_DEPS=/path/to/dir`.

## Files
- index.html, manifest.webmanifest, sw.js (saved copy first for instant opens, refreshed in the background; bump VERSION on every deploy and add new files to FILES). A new VERSION saves every file fresh and takes over; main.js reloads the page once when it does.
- css/style.css: shared look (warm wood + cream) and most games; css/games/<id>.css: a game's own look, loaded at start for games with `css: true` (Rage Peaks and the ten Dec 21 games). `.pstage` is the shared play area.
- js/games.js: the game list. Order, shelf, helper, trophy words and how each game loads. Imports nothing.
- js/scene.js: the living backdrop (#sky canvas under #app): neon Tokyo street on home (snow in December, silver sedan drifts by), blurred city through wet glass in a game's `mood` colour (games.js). 30 fps cap; STILL games get one still picture.
- js/fx.js: one particle canvas (#fx) for all games: burst, ring, word, popAt, fireworks, flyDucks, ribbon (light trail on a game's own canvas). onCanvas() turns canvas spots into screen spots. Never throws into a game.
- js/music.js: lo-fi cafe music made in code; plays on the audio.js bus.
- css/glow.css: loaded after style.css: night palette, neon, glass panels, wood grain (--grain), cut-in, tile zoom.
- js/main.js: home screen, game tiles, settings. Loads each game on its own (import()); one that fails to load is left off home, and every call into a game goes through run(), so a game that throws goes home with a toast instead of blanking the app
- js/art.js: heroes (DR1 champion pixel style: 32x36 sprite, crisp outline, scaled 4x), ducks, icons, tiles, flames
- js/rage.js: the Rage charge meter (tap fast while Dacius storms in; fill it for FULL RAGE)
- js/save.js: localStorage `dr3-save-v1`
- js/audio.js, js/ui.js (toasts, bottom sheets), js/rng.js (seeded RNG)
- js/sudoku/engine.js: generator, solver, human-technique grader, hints
- js/sudoku/game.js: Rage Doku screen, Rage power-ups, win card, daily puzzle
- js/picture/pics.js: Picture Rage pictures (letter rows, '.' empty) and packs
- js/picture/solver.js: clues, line solver, next Rage step
- js/picture/game.js: Picture Rage screen, drag fill/cross, Rage, album, colour reveal
- js/cafe.js: shared coffee-game kit: difficulties (Decaf, Drip, Double Shot, Full Rage), beans, ducks, win card, won() (dailies + stats for every win), undo helpers, holdCur/unholdCur
- js/daily.js: daily levels and the streak (S.daily); js/stats.js: stats and trophies (S.stats, S.trophies); js/shelf.js: the trophy shelf + stats sheet; js/shop.js: Duck Shop and the café scene
- js/pour/engine.js, js/pour/game.js: Pour Decisions (coffee sort): seeded levels, solver, mugs screen
- js/brain/engine.js, js/brain/game.js, js/brain/hints.js: Brain Rage (math): 5 decks (Numbers, Algebra, Trig, Calculus, Math History) x 3 levels, 10-question rounds (first 2 one level easier), keypad or 4 choices, SVG figures, scratch paper
- js/grind/: Golden Grind (merge 2 coffee cups up a tier, grinder drops new cups, burnt beans block spots until a merge next to them)
- js/cube/: Sugar Cube Smash (block out on 8x8, drag or tap-tap pieces, clear N lines)
- js/screw/: Screw Loose (panels held by coloured screws, mugs of 3, tray; every level is checked by replaying the order it was built from). Gravity: a panel on its last screw swings like a pendulum and stops covering what's under it; with no screws left it falls off. Screw buttons use class `.bolt` (`.sw` is the settings switch).
- js/quack/: Quackdown (duck match-3, 7x8 pond, duck orders, latte foam; 4 in a line = Rage Duck, 5 = Golden Duck)
- js/brick/: Brick Rage (canvas brick breaker in a 360x540 box: saucer, coffee bean ball, sugar cubes, 2-hit cups, tin cans; drops: big saucer, triple bean)
- js/pin/: Pin Panic (hand-made grid levels: walls, pins, gold, hot coffee, cream, raccoon, King Quackers' tub; cream + coffee = foam; coffee scares the raccoon; every second lap is mirrored; difficulty = share of gold the king wants)
- js/drive/: Drive-Thru Rage (mug jam on a dark espresso counter: each mug slides the way its handle points; tapping a free mug sends a barista hand in to grip the handle and pull it off (Ben asked for this, Dec 2026); Rage tosses mugs with no hand; engine still calls them cars; levels built backwards so the reverse order clears them; moves = mugs + spare)
- js/peaks/: Rage Peaks (three-peaks solitaire, coffee suits: bean, cup, flame, duck; a solver checks every deal; Decaf/Drip wrap King to Ace). Full-screen felt table (css/games/peaks.css): the board scales to the space with container units (--W, --cw), cards are `.pk` (never `.card`, which is the shared win card), J/Q/K show Wheresscuba, Queen L and Dacius, played and drawn cards fly to the pile (WAAPI, skipped for reduced motion), newly opened cards flip, clearing a peak tips gets a "Peak!" burst. PAL is exported for test/contrast.mjs.
- js/hold/: Hold Your Rage (canvas glider: hold to dive, let go to fly, land on downhills; time limit measured against holding all the time, never tighter than the autopilot)
- js/sparkle/: Picture Rage Sparkle (gem-by-number: pick a numbered gem, tap or drag its squares; wrong taps are slips, wrong squares while dragging are skipped)
- js/mug/: Mug Shot (pottery wheel: carve-only clay rows vs an order slip; match = overlap over union; carving too far ruins the piece)
- js/treat/: Triple Treat (tile triples: café treats piled in layers, a treat is free when nothing higher overlaps it; 7-spot tray, three of a kind clear; levels built from a removal order and replayed by check(); Rage grabs the treats that finish a triple, even buried ones). Own css, classes tt*.
- js/word/: Word Brew (word search: a themed menu of café words hidden in a letter grid that grows with the level; words are spread over every allowed direction (Decaf right, down and slanted, then backwards; Full Rage all 8 ways) and cross each other; look-alike decoys (cut-short or one-letter-off words) sit in the filler; later levels have secret words shown only as a first letter (wbsecret); filler is checked against a scrambled blocklist so no rude word appears; drag or tap first and last letter; Rage circles the longest word). Own css, classes wb*.
- js/lines/: Latte Lines (connect pairs of syrup cups with ribbons that can't cross AND fill every square to win; trays grow with the level (Decaf 5 to 7, Full Rage up to 10 by 10) with fewer syrups for the size, so ribbons run long; levels cut from one random path through every square, kept in L.sol; drawing over a ribbon cuts it; beans 3, or 2 with Rage; Rage lays a ribbon from the answer). Own css, classes ll*.
- js/foam/: Foam Pop (canvas bubble shooter in a 360x540 cup: drag to aim, release to shoot, Swap button; 3+ pop, hanging foam drops; harder cups creep down after a few shots that pop nothing; the rAF loop runs only while something moves; Rage blasts the lowest rows). Own css, classes fp*.
- js/blast/: Macaron Mayhem (7x8 tap-blast tray: tap 2+ touching macarons; 5 = Steam Rocket (row or column), 7 = Grump Bomb; sugar crates break beside a pop, double crates take two; fill the order in the moves; one button per cell moved with --x/--y, refills fall in). Own css, classes mb*.
- js/gulp/: Grinder Gulp (full-screen canvas over a big café block, many screens wide: street with vans and a kiosk, counter, dining room, patio; camera follows and zooms out as the grinder grows; drag anywhere for a joystick; things up to 86% of its size drop in; three bean marks on a progress bar (shares of the block's mass); win at the third mark, or at time-up with one mark; minimap top right; things that fit glow). Engine simulate(L) checks a bot reaches every mark in time. Own css, classes gy*.
- js/sprinkle/: Sprinkle Shot (canvas 20x20 sprinkle picture with a belt round it; tap a line's front syrup bottle, it rides once round squirting the first sprinkle it sees if it's its colour; leftovers wait on the shelf; a bottle back to a full shelf = stuck; the bottles hold exactly each colour's sprinkles). Own css, classes ss*.
- js/push/: Pastry Push (drag a pastry box, it slides square by square after the finger; at a door of its colour it fits through, it leaves; taped boxes wait for N others; pillars; levels built backwards so L.order always works; undo). Own css, classes pp*.
- js/sand/: Sugar Sand (canvas 36x54 grain jar: drag one of three sugar blocks over the jar, it pours and piles like sand; a colour patch touching both walls sparkles away; make the goal's sparkles before the pile reaches the line; grains move the same way every time). Own css, classes sg*.
- js/memo/: Mug Memory (memory pairs on flip-over coasters showing the DR1 champions and café things; tables grow with the level; on later levels every L.swap misses two face-down coasters swap places (shuffleSome, .mmswap); Rage peeks at every coaster and matches a pair). Own css, classes mm*.
- js/shot/engine.js, js/shot/game.js: Espresso Yourself (coffee 2048): endless, no levels or difficulty; score, best score, biggest coffee ever; tiers keep going past the Golden Rage Mug

Home screen: games sit on shelves (Brain Brews, Sort and Merge, Quick Rage). Only ready games show; an empty shelf hides.
Coffee games: each level gives 1-3 beans (finish, under par, no Rage). 3 beans = +1 duck.

## Difficulty curve (Ben asked, Dec 22 2026: games were too easy, no puzzle to solve)
js/ramp.js: ramp(lv) climbs 0 to 1 over 30 levels; every 7th level is a Tough level (+0.18, a red Tough badge in levelHead); dailies play like levels 10 to 22. Engines keep their level-1 table (CFG) and a level-30 table (HARD); cfg(d, lv) = tune(CFG, HARD, d, lv) blends them (whole numbers stay whole, true/false switch halfway). Every level game uses it: grids, boards, counters and orders get bigger, colours and kinds more, moves, slack and helps fewer. Pour Decisions hides lower layers from Drip level 22 and Double level 12 (and Tough levels just before). When changing a HARD table, run the game's tests: they replay its autopilot or check solvability at late levels too.

## Adding a game
1. Make `js/<id>/game.js` (plus engine.js if it has levels). Import only shared files (../cafe.js, ../ui.js, ../art.js ...), never another game's folder.
2. Export a default contract: `export default { open, has, info }`. open(app, home, opts) builds the screen (opts.daily, opts.d = difficulty); has() says a game is in progress; info() is the Continue card line. Optional: cont() { pic, w } for the Continue picture, daily(app, home), mine(app, home), dropOld(day), idle().
3. Add one entry to GAMES in js/games.js: id, name, shelf, helper (a DR1 champion in art.js HEROES), word/daily/third if they differ from the defaults, css: true if it has its own style file, load: () => import('./<id>/game.js'). Saves, dailies, trophies, stats, the Rage helper and home all read from it.
4. Add its tile to TILES in js/art.js, its files to FILES in sw.js, and bump VERSION.
5. Own styles go in css/games/<id>.css under `.scr.<id>`. Use new class names for pieces; never style a shared class (card, win, sheet, toast, actor, say, confetti ...) inside the game.
6. Add a play-through test, new button classes to PRESS in main.js, and run every test (test/structure.mjs checks steps 1 to 5).

## Rage Doku Rage button (3 charges, +1 every 9 correct numbers)
1. Wrong number on board: Dacius stomps it off.
2. Empty box picked: Dacius shows its top 2 guesses (one right). Tap one to place it.
3. Nothing picked: he fills the notes of the easiest box and flashes it.
4. All 3 charges, nothing picked, no wrong numbers: Full Rage fills every note.

## Picture Rage Rage button (3 charges, +1 every 12 right squares)
1. Wrong squares on the grid: Dacius clears them.
2. Otherwise he solves the line that gives the most sure squares.
3. If no line helps, he fills one random right square.
New pictures must pass test/picture.mjs (solvable by line logic alone, max 15x15).

## Pour Decisions Rage (once per level)
Adds a to-go cup (an extra empty mug) and shows every hidden layer (Full Rage hides lower layers).
Drink colours must stand out on the cream mug (no white or near-white); test/coffee.mjs checks contrast and that no two drinks look alike. Filled layers get a dark edge (.mug i.f).

## Espresso Yourself Rage (once per game)
Sweeps every Bean off the counter (Grounds if there are no Beans). When the counter is stuck after Rage the game ends: ducks = biggest tier minus 5 (Mocha 1, Frappe 2, ...).

## Brain Rage Rage (2 per round)
On a 4-choice question it knocks out 2 wrong answers. On a keypad question it opens the scratch paper and writes the first step in red. Beans: 1, 2 at 7 right, 3 at 9 right; 3 beans = +1 duck.
- Layout: once answered, the Next button takes the Rage button's spot (.tools.answered) and the explanation lies over the answer area (.aw > .feedback, absolute), so nothing moves.
- Equations: every equation in a question is wrapped in E() (engine.js), which puts it on its own centred line; it shrinks to fit (fitEq). test/brain.mjs fails if math shows up in the words outside an E().
- Hint (math decks only, not Math History): costs 1 duck (HINT_COST) and shows that topic's formula card (hints.js: unit circle, SOHCAHTOA triangle, derivative and integral rules, quadratic formula...). Once bought it is free for the rest of the round (cur.hints). Every engine topic must map to a hint (test checks).
- Scratch paper: a tall page (PAPER, about 3 screens) in a scrolling window. One finger or pencil writes; two fingers or the rail on the right scroll. Opening it adds .scratching: the question card moves to the top, smaller, and the paper fills the rest.
- Variety: makeRound never repeats a question or an answer in a round and avoids the same kind of question twice in 3. Trig deck has SOHCAHTOA, special triangles, Pythagoras, trig values/unit circle, sine graphs, triangle angles, triangle area, identities, distance, radians.
- Fake-out timer: once a week (weekKey, Monday start; S.brain.prank), the first time she sits on a Calculus question for BRAIN.prankMs (2 min) a shaking timer pops up, Dacius runs in ("Quick, hurry, do the maths!"), blows it up, then says "JK, there is no timer." Answering still works during it; Rage waits.

## Golden Grind / Sugar Cube Smash / Screw Loose Rage (once per level)
Golden touch: the biggest cup goes up one tier. Sugar smash: the most crowded 3x3 is cleared. Screw Loose: 2 more tray spots. Quackdown: clears every duck of the colour the order needs most. Brick Rage: fireball bean for 6 s (brings one bean back if you ran out). Pin Panic: scares raccoons off and cools all coffee into foam. Drive-Thru: tosses the mug that frees the most others (+2 moves if out). Rage Peaks: the pile goes wild, the next open card fits. Hold Your Rage: rocket boost, and +8 s if the coffee went cold. Mug Shot: trims extra clay 60% of the way to the slip (no third bean). Picture Rage Sparkle: fills every gem of the colour with the most squares left. Macaron Mayhem: a quake clears a row and column (FULL: three of each), +5 moves if out. Grinder Gulp: overdrive, the grinder gulps things 1.6x bigger for 6 s (FULL: 2x for 9 s), +12 s if out of time. Sprinkle Shot: every shelf bottle (or each line's front) squirts all its syrup at its colour anywhere (FULL: +2 shelf spots). Pastry Push: carries the box most in the way out, tape and all (FULL: two). Sugar Sand: scoops the top 10 rows (FULL: 16) and turns the next block into rainbow Rage Sugar that joins any colour (FULL: two blocks).
New cafe games plug into main.js CAFE (open, has, info) and use cafe.js levelHead, levelMenu, loseCard.

## Rage charge (every Rage in every game)
When Dacius storms in, a meter pops up: tap fast to fill it before time runs out (RAGE.ms, RAGE.need taps; Ben asked for fewer taps, so it is 5). No taps still gives the normal Rage. FULL RAGE adds a bonus on top: Rage Doku and Picture Rage refund the charge (Rage Doku also stomps every wrong number, or shows only the right guess); Pour 2 to-go cups; 2048 also sweeps the next tier; Golden Grind 2 cups up; Sugar Cube 2 patches; Screw Loose 3 spots; Quackdown 2 colours; Brick Rage 10 s fire + 2 extra beans; Pin Panic gives Rage back; Drive-Thru tosses 2 mugs; Rage Peaks 2 wild cards; Hold Your Rage bigger boost + 12 s; Mug Shot trims twice; Sparkle 2 colours; Brain Rage refunds the charge.

## Rage helpers (Ben asked, Dec 20 2026)
The Dacius Rage 1 champions take turns storming in for Rage (cafe.js HELPERS, helperOf, helperName): Dacius (Rage Doku, Sugar Cube Smash, Mug Shot), Queen L (Picture Rage, Rage Peaks), BBear (Sparkle, Hold Your Rage), Twobeard (Brain Rage, Golden Grind, Pin Panic), Wheresscuba (Pour Decisions, Quackdown), Barnold (Espresso Yourself, Brick Rage), Thrillhouse (Screw Loose, Drive-Thru, Foam Pop). Dec 21 games: Barnold (Triple Treat, Sprinkle Shot), Queen L (Word Brew, Sugar Sand), Wheresscuba (Latte Lines), BBear (Mug Memory), Dacius (Macaron Mayhem), Twobeard (Grinder Gulp), Thrillhouse (Pastry Push). walkIn finds the game from the screen class (scr pour ...), stores el.who, adds speed lines (.run), a landing squash (.land), a name tag (.tag, .named) and a FULL glow (.full); stormIn adds a shock ring. The Brain Rage fake-out timer is always Dacius. Win cards and the Duck Shop still show Dacius; buyRage shows the game's helper. Text that names the helper uses helperName(game), never a hard-coded name. Pronoun-free lines for helpers.

## Tokyo After Dark (Dec 25 2026, docs/PRD.md)
- New game: give it a `mood: '#hex'` in games.js (test/glow.mjs checks it shows on the night), call fx.js where things match or break, and put its board in the glow list of css/glow.css.
- FULL RAGE plays cutIn(helper) (cafe.js) before the bonus. Tiles grow into games with a View Transition (morph/enter/leave in main.js); without support it just opens.
- Settings: Music and Moving background. Reduced motion holds everything still.
- Piece class names in style.css are shared by all games: scope them (`.mugs .mug`, `.sgrid .sc`).

## Look and motion
Every playable piece must stand out on a phone in daylight: light pieces on dark, dark on light, or a cream ring (--ring) around them. test/contrast.mjs checks it; add new palettes as an exported PAL and a check there.
Motion uses springs (--spring, --soft in style.css): new things spring in, removed things pop out.
Premium feel (Dec 20 2026): main.js puts .prs on the button under a finger at pointerdown (iPhone shows :active late inside scrolling screens) and a no-op touchstart lets :active work at all; buttons dip with scale/translate and spring back. Add new button classes to PRESS in main.js and the two press rules in style.css. audio.js buzz gives iPhone haptics by clicking a hidden switch label (Safari 18+), Android uses vibrate; sfx.tap and sfx.place tick too. Every new .scr glides in (scrin); home tiles rise one after another (--i), and home refreshing itself (.still) skips it. Win cards: sun rays, title spring, beans land one by one with notes, confetti (cafe.js confetti, also on Rage Doku and Picture Rage wins); loseCard passes lose: true for a plain card. The "Premium motion" block only animates transform, scale, translate, rotate and opacity (test/polish.mjs checks). Sugar Cube's drag ghost moves by transform; Golden Grind cups lift (.lift) the moment a finger lands. Respect prefers-reduced-motion. Spring keyframes animate the separate `scale`/`rotate` properties, never `transform`, because many pieces keep their position in an inline transform (2048 tiles, dragged cups, screw panels). test/coffee.mjs guards this and swipes the 2048 board.

## Dailies (Ben asked, Dec 20 2026)
- One daily per game per day (DAILY_GAMES, 16). Home shows a Today's dailies card (big when nothing is in progress, a slim strip under Continue otherwise) that opens the list.
- Level games: a daily is just level DAILY.base (1000) + days since Jan 1 2026, so engines need no change. finishLevel skips best/level progress for it. Before a daily starts, her own level waits in g.held (holdCur) and comes back after the win (unholdCur). Stale dailies are dropped on home.
- Rage Doku, Picture Rage, Brain Rage and Espresso Yourself have their own daily (seeded from daySeed(game, date)). Espresso's daily goal: brew a Frappe.
- Each daily = 2 bonus ducks; the first daily of the day adds the streak bonus (+1 at 3 days, +2 at 7). Win card shows the streak and offers Next daily (or Play my levels).
- Every win goes through cafe.js won() so dailies, stats and trophies stay in one place. Old saves are backfilled once (statsState mig).

## Undo
Undo button in Golden Grind, Screw Loose, Drive-Thru, Sugar Cube Smash, Rage Peaks, Quackdown, Macaron Mayhem, Pastry Push (plus Pour, Rage Doku, Picture Rage had it already). snapUndo before a move saves only the parts it changes (cur.hist, 40 max). Rage and Start over clear the history. Action games (Brick, Pin, Hold, Mug, Sparkle, 2048) have no undo.

## Trophies and stats
Trophy button on home opens one sheet with two tabs. 95 trophies (stats.js TROPHIES): 17 general (wins, streaks, dailies, ducks, shop, days played) + 3 per game. Bronze/silver/gold cups drawn in art.js trophyPic. "Almost there" lists the 3 closest. Stats tab: levels won, day streak, trophies, days played, best streak, dailies, ducks earned, favorite game, per-game rows.

## Next games
Every game on Ben's list is built (Dec 18, 2026). Five more added Dec 21, 2026 (Triple Treat, Word Brew, Latte Lines, Foam Pop, Mug Memory), each with Rage, daily, trophies, stats; test/five.mjs. Five more later on Dec 21 modeled on top-charting mobile styles (Macaron Mayhem tap-blast, Grinder Gulp hole swallow, Sprinkle Shot belt shooter, Pastry Push slide-to-door, Sugar Sand sand drop), all original; test/more.mjs.

## Spending ducks
- Rage again: when a level's Rage is used up (or Rage Doku / Picture Rage / Brain Rage are out of charges), tapping Rage offers one more for RAGE_COST (2) ducks (cafe.js buyRage). It never brings back the no-Rage bean.
- Duck Shop: tap the duck count on home. Hats for Dacius (art.js HATS: shades 8, beanie 10, cap 12, party 15, mug 20, crown 30), drawn on his pixel head. Bought hats are free to swap; S.hats = { own, on }. setHat() tells art.js; only Dacius wears one.
- Duck Shop tabs: Hats, Café (art.js DECOR: plant, clock, rug, lights, board, shelf, neon, coffee machine), Mugs (MUGS: Pour Decisions mug colours, all light so drinks stand out; set as --cup on .scr.pour), Friends (FITS: an outfit per friend; dressed friends hang out in the café). S.shop = { decor: { own }, mugs: { own, on }, fits: { own } }.
- The café scene (shop.js cafeScene) shows on home under the logo once she owns any café thing or outfit; tapping it opens the Café tab.
- Brain Rage formula hint: 1 duck.

## Labels never spill
Names in tiles and boxes go through fit() / setFit() (ui.js): the box is a size container and the font shrinks with the box width and the longest word, so words only wrap at spaces. Goal-bar names stay on one line. New name lists must pass test/labels.mjs.

## Picture games
Picture Rage and Sparkle hold the finished picture for ADMIRE.ms (3.2 s, cafe.js admire) before the win card; a tap skips ahead.
