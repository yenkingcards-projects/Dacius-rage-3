// No word spills out of its box (Ben: "Cappuccino" spilled out of the tiles).
// The CSS sizes each label from its box width (container units) and its longest word.
// Here every label is measured with a wide bold font at every box size a phone can show.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { page, ok, wait } from './dom.mjs';
import { TIERS, tierAt } from '../js/shot/engine.js';
import { ITEMS } from '../js/grind/engine.js';
import { NAMES } from '../js/mug/engine.js';
import { LEVELS as PINS } from '../js/pin/engine.js';
import { SPARKS } from '../js/sparkle/engine.js';
import { longest, fit } from '../js/ui.js';

const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
const { createCanvas } = req('@napi-rs/canvas');
const g = createCanvas(10, 10).getContext('2d');
// DejaVu Sans Bold is wider than the iPhone's own font, so passing here means passing there.
const width = (s, px) => { g.font = `bold ${px}px DejaVu Sans`; return g.measureText(s).width; };
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const rule = sel => { const m = css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{[^}]*font-size:\\s*min\\((\\d+)px,\\s*calc\\(100cqw \\* var\\(--\\w+, ([\\d.]+)\\) / var\\(--(\\w)\\)\\)\\)')); return m && { base: +m[1], k: +m[2], by: m[3] }; };

const tiers = [...TIERS.slice(1).map(t => t.name), ...[0, 1, 2, 3, 4, 5].map(k => tierAt(TIERS.length + k).name)];
const grinds = ITEMS.slice(1).map(t => t.name);

// tiles: every word must fit across the box at every tile size from a tiny phone to a tablet
function tiles(sel, names, from, to, room = 0.9, lines = 3) {
  const R = rule(sel); if (!R) { ok(false, `${sel} has a fitted font size`); return; }
  const bad = [];
  for (const name of names) for (let W = from; W <= to; W += 2) {
    const fs = Math.min(R.base, W * R.k / longest(name));
    for (const word of name.split(/\s+/)) if (width(word, fs) > W * room) bad.push(`${name} at ${W}px: "${word}" is ${width(word, fs).toFixed(0)}px`);
    if (name.split(/\s+/).length > lines) bad.push(`${name} has more than ${lines} lines`);
  }
  ok(!bad.length, `${sel}: ${names.length} names fit their boxes from ${from}px to ${to}px wide` + (bad.length ? '\n  ' + [...new Set(bad)].slice(0, 6).join('\n  ') : ''));
}
tiles('.st b.fit', tiers, 56, 120);           // 2048 tiles: a 4x4 board from a small phone to a tablet
tiles('.gc i b.fit', grinds, 44, 90);         // Daily Grind cells: 5 across
tiles('.ladder small.fit', [...tiers, 'Brew to find out'], 56, 120, 0.9, 4);

// goal bars: the whole name on one line beside the picture and counters
{
  const R = rule('.goal span b.fit'), bad = [];
  if (!R) ok(false, 'the goal names have a fitted font size');
  else for (const name of [...grinds, ...tiers, ...NAMES, ...SPARKS.map(s => s.name)]) for (let G = 288; G <= 480; G += 8) {
    const content = G - 24 - 4, room = content - 36 - 10 - 10 - 60; // picture, two gaps and the counter
    const fs = Math.min(R.base, content * R.k / name.length);
    if (width(name, fs) > room) bad.push(`${name} in a ${G}px bar: ${width(name, fs).toFixed(0)} > ${room}px`);
  }
  ok(R && !bad.length, 'goal bar names stay on one line and fit beside the counters' + (bad.length ? '\n  ' + [...new Set(bad)].slice(0, 6).join('\n  ') : ''));
}
{
  const bad = [];
  for (const p of PINS) for (let G = 288; G <= 480; G += 8) {
    const content = G - 28, fs = Math.min(11, content * 0.62 / p.name.length);
    if (width(p.name.toUpperCase(), fs) + p.name.length > content - 70) bad.push(p.name);
  }
  ok(!bad.length, 'Pin Panic level names fit the goal bar' + (bad.length ? ': ' + [...new Set(bad)].join(', ') : ''));
}

// and the games really use the fitted labels
const { $, $$, S, dr3, errors } = await page();
ok(/--w:10/.test(fit('Cappuccino')) && longest('Golden Rage Statue') === 6, 'fit() tags a label with its longest word');
dr3.openShot(); await wait(100);
ok($$('.st b').length && $$('.st b').every(b => b.classList.contains('fit') && b.style.getPropertyValue('--w')), '2048 tiles use fitted labels');
ok($('.bign').classList.contains('fit'), 'the biggest-coffee name is fitted');
dr3.home(); await wait(20);
$('[data-game="grind"]').click(); $('#sheet [data-d="decaf"]').click(); await wait(100);
ok($$('.gc i b').length && $$('.gc i b').every(b => b.classList.contains('fit')) && $('.ggoal b.fit'), 'Daily Grind cells and goal use fitted labels');
ok(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

const { fail } = await import('./dom.mjs');
console.log(fail ? `\n${fail} label check(s) failed` : '\nall label checks passed');
process.exit(fail ? 1 : 0);
