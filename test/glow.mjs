// The "Tokyo After Dark" layer (docs/PRD.md): backdrop, particles, music, moods. It must be safe
// everywhere, saved offline, switchable, and never leak into the games.
import { readFileSync, readdirSync } from 'node:fs';
import { page, ok, wait, done } from './dom.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const { $, errors, S, dr3 } = await page();
const { GAMES } = await import('../js/games.js');
const FX = await import('../js/fx.js'), SC = await import('../js/scene.js'), MU = await import('../js/music.js');

// files
const sw = read('sw.js');
for (const f of ['js/scene.js', 'js/fx.js', 'js/music.js', 'css/glow.css']) ok(sw.includes(f), `${f} is saved for offline play`);
ok(read('index.html').includes('css/glow.css'), 'index.html loads glow.css');

// a mood colour for every game, bright enough to glow on the night
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
const night = read('css/glow.css').match(/--night:\s*(#[0-9a-f]{6})/i)[1];
ok(lum(night) < .02, 'the night stays dark, so pieces stand out');
const dull = GAMES.filter(g => !/^#[0-9a-f]{6}$/i.test(g.mood || '') || (lum(g.mood) + .05) / (lum(night) + .05) < 3);
ok(!dull.length, 'every game has a mood that shows on the night' + (dull.length ? ': ' + dull.map(g => g.id) : ''));

// leaks: a rule that starts with one of these piece names hits every game that uses the name
const leaks = [];
for (const [f, names] of [['css/style.css', ['mug', 'sc']]]) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/([^{}]+)\{/g)) for (const s of m[1].split(',')) for (const n of names) if (new RegExp(`^\\s*\\.${n}(?![\\w-])`).test(s)) leaks.push(s.trim());
}
ok(!leaks.length, 'Pour mugs and Sparkle squares keep their styles to themselves' + (leaks.length ? ': ' + leaks : ''));

// effects never throw, whatever they get
let threw = '';
const x = document.createElement('canvas').getContext('2d');
for (const [n, f] of Object.entries({
  burst: () => FX.burst(10, 10, { n: 400 }), ring: () => FX.ring(5, 5), word: () => FX.word(9, 9, 'Hi'), twinkle: () => FX.twinkle(5, 5), popNone: () => FX.popAt([], '#ffffff'),
  fireworks: () => FX.fireworks(3), ribbon: () => { for (const p of [[], [[1, 1]], [[1, 1], [1, 1], [1, 1]], [[0, 0], [9, 9], [20, 5]]]) FX.ribbon(x, p, 20, '255,1,1', 1); },
  scenes: () => { for (const g of GAMES) SC.scene(g.id, true); SC.scene('home', true); SC.scrolled(200); }, music: () => MU.tuneMusic(),
})) try { f(); } catch (e) { threw += `${n}: ${e.message}; `; }
ok(!threw, 'effects, scenes and music are safe to call ' + threw);
await wait(400);
ok(SC.snowing(new Date(2026, 11, 25)) && !SC.snowing(new Date(2026, 6, 1)), 'it snows in December only');

// switches
ok(S.settings.live === true && S.settings.music === true, 'moving background and music start on');
S.settings.live = false; S.settings.music = false; SC.refresh(); MU.tuneMusic();
dr3.open('grind', { d: 'decaf', lv: 1 }); await wait(80);
ok($('.scr.grind'), 'games open with both switched off');
ok(document.documentElement.style.getPropertyValue('--mood') === GAMES.find(g => g.id === 'grind').mood, 'the screen takes the game\'s colour');
done('glow', errors);
