// Premium feel (Ben asked, Dec 20 2026): Rage helpers from Dacius Rage 1, press feedback,
// haptics, win card confetti, light motion, and the offline file list.
// DR3_DEPS=/path/with/node_modules node test/polish.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { ok, wait, page, done } from './dom.mjs';
import { HEROES, heroPic } from '../js/art.js';
import { HELPERS, helperOf, helperName } from '../js/cafe.js';
import { DAILY_GAMES } from '../js/daily.js';

// ---- every game has a champion helper, and the friends get real turns ----
{
  ok(DAILY_GAMES.every(g => HELPERS[g] && HEROES[HELPERS[g]]), 'every game has a Dacius Rage 1 champion as its Rage helper');
  const used = new Set(Object.values(HELPERS));
  ok(used.size === Object.keys(HEROES).length, `all ${Object.keys(HEROES).length} champions help somewhere (${[...used].join(', ')})`);
  ok(helperOf('sudoku') === 'dacius' && helperName('pour') === 'Wheresscuba' && !Object.values(HEROES).some(h => /kenny/i.test(h.name)), 'Dacius keeps Rage Doku; Wheresscuba is never called Kenny');
}

// ---- motion stays light: new keyframes never animate layout ----
{
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* ---- Premium motion'), css.indexOf('@media (prefers-reduced-motion'));
  const frames = [...block.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?\}\s*)\}/g)].map(m => m[1]);
  const layout = frames.filter(f => /(^|[\s{;])(left|top|right|bottom|width|height|margin|padding)\s*:/.test(f));
  ok(frames.length >= 10 && !layout.length, `premium keyframes move only transform, scale, translate, rotate and opacity (${frames.length} checked)`);
  ok(/prefers-reduced-motion/.test(css), 'reduced motion still turns animations off');
}

// ---- the offline copy lists every file the game needs ----
{
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = JSON.parse(sw.match(/const FILES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const root = new URL('../', import.meta.url).pathname, js = [];
  const walk = d => { for (const f of readdirSync(root + d)) { const p = d + '/' + f; if (statSync(root + p).isDirectory()) walk(p); else if (f.endsWith('.js')) js.push(p); } };
  walk('js');
  const missing = js.filter(f => !files.includes(f));
  ok(!missing.length, `sw.js saves every game file for offline play${missing.length ? ': missing ' + missing.join(', ') : ''}`);
  ok(/cache: 'reload'/.test(sw) && /return hit;/.test(sw), 'sw.js opens from the saved copy and saves fresh files on a new version');
}

const { w, $, $$, tool, errors, S, dr3 } = await page();

// ---- press feedback: the button dips the moment a finger lands ----
{
  const t = $('.tile');
  t.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  const on = t.classList.contains('prs');
  w.dispatchEvent(new w.Event('pointerup', { bubbles: true }));
  ok(on && !t.classList.contains('prs'), 'a home tile dips on touch and springs back on release');
  ok($$('.home .tile').every((x, i) => x.style.getPropertyValue('--i') === String(i)), 'home tiles rise in one after another');
}

// ---- haptics on iPhone (no navigator.vibrate): a switch tick, nothing left behind ----
{
  const { buzz } = await import('../js/audio.js');
  S.settings.vib = true;
  buzz(10); buzz([30, 30, 60]);
  await wait(250);
  ok(!document.head.querySelector('label') && !document.body.querySelector('input[switch]'), 'iPhone haptic ticks clean up after themselves');
}

// ---- Rage helper storms in with a name tag ----
{
  dr3.open('pour', { d: 'drip', lv: 3 });
  await wait(50);
  ok(!!$('.scr.pour'), 'Pour Decisions opens');
  tool('rage');
  await wait(420);
  const actor = $('.actor'), dac = $('.actor .dac');
  ok(actor.classList.contains('run') && [heroPic('wheresscuba', 'walk1'), heroPic('wheresscuba', 'walk2')].includes(dac.src), 'Wheresscuba runs in for Pour Decisions');
  await wait(400);
  ok($('.actor .tag') && $('.actor .tag').textContent === 'Wheresscuba' && actor.classList.contains('named'), 'the helper lands with a name tag');
  await wait(2600);
  ok(actor.classList.contains('hidden'), 'the helper leaves again');
}

// ---- win card: rays, confetti, beans that land one by one; a loss stays plain ----
{
  const { winCard, loseCard } = await import('../js/cafe.js');
  const root = document.createElement('div'); root.innerHTML = '<div class="scr"></div>'; document.body.appendChild(root);
  winCard(root, { title: 'Nice', line: 'x', beans: 2, ducks: 1, home: () => {} });
  ok(root.querySelector('.win .rays') && root.querySelector('.confetti i b') && root.querySelectorAll('.beans img.got').length === 2, 'a win gets sun rays, confetti and two glowing beans');
  await wait(2100);
  ok(!root.querySelector('.confetti'), 'the confetti cleans itself up');
  root.querySelector('.win').remove();
  loseCard(root, 'Oops', 'y', () => {}, () => {});
  ok(root.querySelector('.win.lose') && !root.querySelector('.confetti') && !root.querySelector('.rays'), 'a loss has no confetti or rays');
  root.remove();
}

done('polish', errors);
