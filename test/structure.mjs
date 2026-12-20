// Structure: each game is its own module, so changing or breaking one never takes down another,
// and adding a game is one entry in js/games.js plus its folder. (Ben asked, Dec 20 2026.)
// DR3_DEPS=/path/with/node_modules node test/structure.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { ok, page, done, wait } from './dom.mjs';
import { GAMES, byId, SHELVES } from '../js/games.js';
import { HEROES, TILES } from '../js/art.js';

const root = new URL('../', import.meta.url).pathname;
const read = f => readFileSync(root + f, 'utf8');
const sw = read('sw.js');

// ---- the registry: every game has what the shared screens need ----
{
  ok(new Set(GAMES.map(g => g.id)).size === GAMES.length, `${GAMES.length} games, no id used twice`);
  for (const g of GAMES) {
    const where = `js/${g.id}/game.js`;
    ok(existsSync(root + where) && sw.includes(`'${where}'`), `${g.name}: ${where} exists and is saved offline`);
    ok(HEROES[g.helper] && SHELVES[g.shelf] && g.name, `${g.name}: has a shelf and a champion helper`);
    ok(!TILES || TILES[g.id], `${g.name}: has its own home tile art`);
    if (g.css) ok(existsSync(root + `css/games/${g.id}.css`) && sw.includes(`'css/games/${g.id}.css'`), `${g.name}: its own style file exists and is saved offline`);
  }
}

// ---- game folders don't reach into each other, and shared code doesn't import games ----
{
  const ids = new Set(GAMES.map(g => g.id)), allowed = ['sparkle -> picture/pics.js'];
  const bad = [];
  for (const id of ids) for (const f of readdirSync(root + `js/${id}`).filter(f => f.endsWith('.js'))) {
    for (const [, dir, file] of read(`js/${id}/${f}`).matchAll(/from '\.\.\/([a-z]+)\/([\w.]+)'/g)) if (dir !== id && !allowed.includes(`${id} -> ${dir}/${file}`)) bad.push(`${id}/${f} -> ${dir}/${file}`);
  }
  ok(!bad.length, `games only import shared code${bad.length ? ': ' + bad.join(', ') : ''}`);
  const shared = readdirSync(root + 'js').filter(f => f.endsWith('.js'));
  const reach = shared.filter(f => /from '\.\/[a-z]+\/game\.js'/.test(read('js/' + f)));
  ok(!reach.length, `shared files never import a game directly${reach.length ? ': ' + reach.join(', ') : ''}`);
}

// ---- game styles can't restyle shared pieces (the old Rage Peaks win card bug) ----
{
  const sharedCls = ['card', 'win', 'dance', 'beans', 'gain', 'rays', 'confetti', 'dline', 'actor', 'say', 'dac', 'tag', 'big', 'sheet', 'toast'];
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '');
  const files = [['css/style.css', strip(read('css/style.css'))], ...readdirSync(root + 'css/games').map(f => ['css/games/' + f, strip(read('css/games/' + f))])];
  const bad = [];
  for (const [f, css] of files) for (const g of GAMES) {
    for (const m of css.matchAll(new RegExp(`\\.${g.id}\\b[^{}]*\\{`, 'g'))) {
      const sel = m[0];
      for (const c of sharedCls) if (new RegExp(`\\s\\.${c}(?![\\w-])`).test(sel)) bad.push(`${f}: ${sel.trim().slice(0, 60)}`);
    }
  }
  ok(!bad.length, `no game style targets a shared class${bad.length ? ': ' + bad.join(' | ') : ''}`);
}

// ---- a game with its own style file uses its own class names, so shared rules can't reach its pieces ----
{
  const css = read('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const starts = new Set();
  for (const [, sel] of css.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)) for (const part of sel.split(',')) { const m = part.match(/^\s*(?::where\(|:is\()?\.([\w-]+)/); if (m) starts.add(m[1]); }
  const shared = ['scr', 'goal', 'tools', 'tb', 't3', 'tip', 'pips', 'rage', 'stock', 'actor', 'dac', 'say', 'pstage'];
  for (const g of GAMES.filter(g => g.css)) {
    const used = new Set();
    for (const f of readdirSync(root + `js/${g.id}`).filter(f => f.endsWith('.js'))) for (const [, list] of read(`js/${g.id}/${f}`).matchAll(/class(?:Name)?\s*=\s*["'`]([^"'`]*)/g)) for (const c of list.split(/\s+/)) if (c && !c.includes('$')) used.add(c);
    for (const [, c] of read(`js/${g.id}/game.js`).matchAll(/img\([^)]*,\s*'([\w-]+)'\)/g)) used.add(c);
    const clash = [...used].filter(c => starts.has(c) && !shared.includes(c));
    ok(!clash.length, `${g.name}: its pieces don't share a class with another game's style${clash.length ? ': ' + clash.join(', ') : ''}`);
  }
}

// ---- a broken game stays out of the way ----
const realBrick = byId.brick.load;
byId.brick.load = () => Promise.reject(new Error('test: Brick Rage file is broken'));
const quiet = console.error; console.error = () => {};
const { $, $$, errors, dr3 } = await page();
await wait(50);
const contract = (g, api) => ok(api && ['open', 'has', 'info'].every(k => typeof api[k] === 'function'), `${g.name}: exports open, has and info`);
for (const g of GAMES) contract(g, g.id === 'brick' ? (await realBrick()).default : dr3.LIVE[g.id]);
ok(dr3.BROKEN.brick && !dr3.LIVE.brick, 'a game whose file fails is left out');
ok(!$('[data-game="brick"]') && $('[data-game="pin"]') && $('[data-game="sudoku"]'), 'home still shows every other game');
$('[data-game="pin"]').click(); await wait(30);
const pick = $('#sheet [data-d="decaf"]');
if (pick) { pick.click(); await wait(30); }
ok($('.scr.pin'), 'another game still opens and plays');
dr3.home(); await wait(20);

// a game that throws while drawing its home card, or while opening, doesn't blank the app
dr3.LIVE.pin.info = () => { throw new Error('test: bad save'); };
dr3.LIVE.pin.has = () => { throw new Error('test: bad save'); };
dr3.home(); await wait(20);
ok($('.home') && $('[data-game="sudoku"]'), 'home still draws when one game\'s save is bad');
dr3.LIVE.cube.open = () => { throw new Error('test: open breaks'); };
$('[data-game="cube"]').click(); await wait(30);
ok($('.home') && /snag/i.test(document.body.textContent), 'a game that fails to open goes back home with a gentle note');
console.error = quiet;
byId.brick.load = realBrick;
done('structure', errors);
