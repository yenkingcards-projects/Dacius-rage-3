// Contrast: every playable piece must stand out from what it sits on (phone in daylight).
// Checks the game palettes, the cream rings on tiles and screws, and that the Rage meter charges.
import { readFileSync } from 'node:fs';
import { page, ok, done, wait } from './dom.mjs';

const { $, errors } = await page();
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = h => hex(h).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const need = (game, a, b, min, what) => { const r = ratio(a, b); ok(r >= min, `${game}: ${what} stands out (${r.toFixed(2)} vs ${min})`); };

const brick = (await import('../js/brick/game.js')).PAL;
need('Brick Rage', brick.ball, brick.bg, 7, 'the bean on the dark table');
need('Brick Rage', brick.ball, brick.bgTop, 7, 'the bean at the top');
need('Brick Rage', brick.fire, brick.bg, 4.5, 'a fire bean');
for (const k of ['cup1', 'cup2', 'steel']) need('Brick Rage', brick[k], brick.bg, 3, `a ${k} brick`);

const pin = (await import('../js/pin/game.js')).PAL;
need('Pin Panic', pin.wall, pin.bg, 3, 'the walls');
need('Pin Panic', pin.coffee, pin.bg, 7, 'hot coffee');
need('Pin Panic', pin.creamEdge, pin.bg, 1.8, 'the cream edge');
need('Pin Panic', pin.cream, pin.wall, 3, 'cream against a wall');

const mug = (await import('../js/mug/game.js')).PAL;
need('Mug Shot', mug.slipUnder, mug.wall, 7, 'the order line (dark under-stroke)');
need('Mug Shot', mug.slip, mug.slipUnder, 6, 'the order line (bright dash)');
need('Mug Shot', mug.clay, mug.wall, 1.5, 'the clay');

const drv = (await import('../js/drive/game.js')).PAL, { COLORS } = await import('../js/drive/engine.js');
need('Drive-Thru Rage', drv.rim, drv.counter, 7, 'the cream rim of a mug');
for (const c of COLORS) need('Drive-Thru Rage', c, drv.counter, 3, `a ${c} mug`);
need('Drive-Thru Rage', drv.art, drv.coffee, 7, 'the latte-art arrow');
need('Drive-Thru Rage', drv.crema, drv.coffee, 3, 'the crema ring');
need('Drive-Thru Rage', drv.skin, drv.counter, 7, 'the grabbing hand');
need('Drive-Thru Rage', drv.sleeve, drv.counter, 3, 'the sleeve');

const tt = (await import('../js/treat/game.js')).PAL;
need('Triple Treat', tt.tile, tt.counter, 7, 'a treat tile on the counter');
need('Triple Treat', tt.dim, tt.counter, 3, 'a covered treat');
need('Triple Treat', tt.tile, tt.slot, 7, 'a treat in the tray');
const wb = (await import('../js/word/game.js')).PAL;
need('Word Brew', wb.ink, wb.paper, 7, 'the letters');
for (const m of wb.marks) need('Word Brew', wb.ink, m, 7, `a letter under the ${m} marker`);
const ll = (await import('../js/lines/game.js')).PAL;
for (const c of ll.syrups) need('Latte Lines', c, ll.tray, 3.5, `a ${c} syrup ribbon`);
const fp = (await import('../js/foam/game.js')).PAL;
for (const c of fp.bubbles) need('Foam Pop', c, fp.cup, 3.5, `a ${c} bubble`);
need('Foam Pop', fp.aim, fp.cup, 7, 'the aim dots');
need('Foam Pop', fp.line, fp.cup, 3, 'the spill line');
const mm = (await import('../js/memo/game.js')).PAL;
need('Mug Memory', mm.face, mm.table, 7, 'a coaster face');
need('Mug Memory', mm.ring, mm.back, 2.5, 'the gold ring on a coaster back');

const mb = (await import('../js/blast/game.js')).PAL;
for (const c of mb.macs) need('Macaron Mayhem', c, mb.tray, 3.5, `a ${c} macaron`);
need('Macaron Mayhem', mb.crate, mb.tray, 7, 'a sugar crate');
need('Macaron Mayhem', mb.bombRing, mb.bomb, 3, 'the Grump Bomb ring');
const gy = (await import('../js/gulp/game.js')).PAL;
for (const [k, c] of Object.entries(gy.items)) if (k !== 'bean') need('Grinder Gulp', c, gy.floor, 2.5, `a ${k} on the floor`);
need('Grinder Gulp', gy.beanEdge, gy.floor, 7, 'the cream edge of a bean');
need('Grinder Gulp', gy.rim, gy.floor, 3, 'the grinder rim');
need('Grinder Gulp', gy.rim, gy.hole, 7, 'the rim around the dark hole');
const ss = (await import('../js/sprinkle/game.js')).PAL;
for (const c of ss.syrups) need('Sprinkle Shot', c, ss.frame, 3.5, `a ${c} sprinkle`);
const pp = (await import('../js/push/game.js')).PAL;
for (const c of pp.boxes) need('Pastry Push', c, pp.counter, 3.5, `a ${c} pastry box`);
need('Pastry Push', pp.tape, pp.counter, 7, 'the tape');
const sg = (await import('../js/sand/game.js')).PAL;
for (const c of sg.sugars) need('Sugar Sand', c, sg.jar, 3.5, `${c} sugar`);
need('Sugar Sand', sg.line, sg.jar, 3, 'the full line');
const pk = (await import('../js/peaks/game.js')).PAL;
need('Rage Peaks', pk.face, pk.felt, 7, 'a card face on the felt');
need('Rage Peaks', pk.ring, pk.felt, 7, 'the cream ring on a card back');
need('Rage Peaks', pk.ink, pk.face, 7, 'a black rank');
need('Rage Peaks', pk.red, pk.face, 4.5, 'a red rank');
need('Rage Peaks', pk.gold, pk.felt, 4.5, 'the gold draw count');

const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
ok(/\.st::before[^}]*box-shadow:\s*0 0 0 2px var\(--ring\)/.test(css), '2048 tiles carry a cream ring');
ok(/\.bolt[^{]*\{[^}]*box-shadow:[^}]*var\(--ring\)/.test(css), 'screws carry a cream ring');
ok(/\.qc\s*\{[^}]*var\(--pad\)/.test(css), 'duck cells sit on a light pad');
ok(!/\.sw\s*\{[^}]*border-radius:\s*50%/.test(css), 'screw style no longer clashes with the settings switch');
ok(/prefers-reduced-motion/.test(css), 'animations calm down for reduced motion');

// Rage meter: tapping fills it to FULL RAGE before time runs out; no taps still resolves.
const { charge, RAGE } = await import('../js/rage.js');
const stage = document.createElement('div'); document.body.appendChild(stage);
RAGE.ms = 2000;
let p = charge(stage, null), box = $('.rmeter');
for (let i = 0; i < RAGE.need; i++) box.tap();
let r = await p;
ok(r.full && r.taps === RAGE.need, 'tapping the Rage meter reaches FULL RAGE');
RAGE.ms = 60;
r = await charge(stage, null);
ok(!r.full && r.taps === 0, 'no taps still gives normal Rage');
await wait(320);
ok(!$('.rmeter'), 'the meter goes away after');
done('contrast', errors);
