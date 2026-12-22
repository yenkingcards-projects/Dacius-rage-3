// Picture Rage Sparkle engine: gem-by-number pictures. Every square gets a gem; pick a colour,
// then tap or drag the squares with that colour's number. The palette is numbered from the
// most used colour down. Every second lap through the pictures is mirrored.
import { COLORS } from '../picture/pics.js';
import { tune } from '../ramp.js';

export const GEMS = { ...COLORS, c: '#fff1d6', l: '#bfe0ff', h: '#c8ecac', e: '#ffd6e2', v: '#fffdf8' };
export const SPARKS = [
  { id: 'latte', name: 'Latte Love', art: ['lllvllvlllll', 'llvllvllllll', 'lllvllvlllll', 'lbbbbbbbbbll', 'lvvvvvvvvvvv', 'lvvrrvrrvvlv', 'lvvrrrrrvvlv', 'lvvvrrrvvvvv', 'lvvvvrvvvvll', 'llvvvvvvvlll', 'lsssssssssll', 'llllllllllll'] },
  { id: 'kitty', name: 'Kitty', art: ['hhhhhhhhhhhh', 'hohhhhhhhhoh', 'hophhhhhhpoh', 'hooooooooooh', 'hooooooooooh', 'hookoooookoh', 'vooooppoooov', 'vooookkoooov', 'hooooooooooh', 'hhoooooooohh', 'hhhoooooohhh', 'hhhhhhhhhhhh'] },
  { id: 'duck', name: 'Rage Duck', art: ['llllllllllll', 'llllyyyyllll', 'lllrrrrrrlll', 'llryykyyylll', 'lllyyyyyyool', 'llllyyyyylll', 'lyyyyyyyyyll', 'yyyyyyyyyyyl', 'yyyyyyyyyyyl', 'lyyyyyyyyyll', 'uuuuuuuuuuuu', 'lulululululu'] },
  { id: 'molar', name: 'Happy Molar', art: ['uuuuuuuuuuuu', 'uuvvvuuvvvuu', 'uvvvvvvvvvvu', 'uvvvvvvvvvvu', 'uvvkvvvvkvvu', 'uvpvvvvvvpvu', 'uvvvkvvkvvvu', 'uvvvvkkvvvvu', 'uuvvvvvvvvuu', 'uuvvvuuvvvuu', 'uuvvuuuuvvuu', 'uuuuuuuuuuuu'] },
  { id: 'flower', name: 'Sunflower', art: ['llllyyyyllll', 'llyyyyyyyyll', 'lyyybbbbyyyl', 'lyybbbbbbyyl', 'lyybbbbbbyyl', 'lyyybbbbyyyl', 'llyyyyyyyyll', 'lllllgglllll', 'llggggglllll', 'lllllgggggll', 'lllllgglllll', 'hhhhhhhhhhhh'] },
  { id: 'donut', name: 'Sprinkle Donut', art: ['cccccccccccc', 'cccttttttccc', 'cctpppppptcc', 'ctpupppypptc', 'ctpgpccpuptc', 'ctppccccpptc', 'ctypccccpgtc', 'ctppuccpyptc', 'ctppgpppuptc', 'ccttttttttcc', 'cccccccccccc', 'cccccccccccc'] },
  { id: 'lungs', name: 'Lungs', art: ['llllllllllll', 'lllllsslllll', 'lllllsslllll', 'llpplsslppll', 'lpppsllspppl', 'lppspllpsppl', 'lppppllppppl', 'lppppllppppl', 'lppppllppppl', 'lppplllllppl', 'llpplllllppl', 'llllllllllll'] },
  { id: 'berry', name: 'Strawberry', art: ['cccccggccccc', 'cccggggggccc', 'ccrrggggrrcc', 'crrrrrrrrrrc', 'crryrrrryrrc', 'crrrrryrrrrc', 'cryrrrrrryrc', 'ccrrryrrrrcc', 'ccrrrrrryrcc', 'cccrrrrrrccc', 'ccccrrrrcccc', 'cccccrrccccc'] },
];
const D = ['decaf', 'drip', 'double', 'rage'];
// What each difficulty gives you: a glow on the squares of the picked colour, and how many
// slips the skill bean allows.
export const CFG = {
  decaf: { glow: true, tint: true, slips: 6 },
  drip: { glow: true, tint: false, slips: 4 },
  double: { glow: false, tint: false, slips: 2 },
  rage: { glow: false, tint: false, slips: 0 },
};
// Level 30: fewer slips allowed, and Drip stops tinting the colours.
const HARD = { decaf: { slips: 4 }, drip: { slips: 2 }, double: { slips: 1 }, rage: { slips: 0 } };
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);

export function makeLevel(d, lv) {
  const n = SPARKS.length, k = (lv - 1 + D.indexOf(d) * 2) % n, lap = Math.floor((lv - 1) / n);
  const P = SPARKS[k], art = lap % 2 ? P.art.map(r => [...r].reverse().join('')) : P.art;
  const W = art[0].length, H = art.length, flat = art.join('');
  const count = {};
  for (const ch of flat) count[ch] = (count[ch] || 0) + 1;
  const keys = Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b));
  const pal = keys.map(ch => ({ ch, color: GEMS[ch], n: count[ch] }));
  const cells = [...flat].map(ch => keys.indexOf(ch));
  return { id: P.id, name: P.name + (lap % 2 ? ' (mirrored)' : ''), W, H, pal, cells };
}
export const leftOf = (L, placed, k) => L.cells.reduce((a, c, i) => a + (c === k && !placed[i] ? 1 : 0), 0);
// Rage: the colour with the most squares still to fill.
export function rageColour(L, placed) {
  let best = -1, bn = 0;
  L.pal.forEach((_, k) => { const n = leftOf(L, placed, k); if (n > bn) { bn = n; best = k; } });
  return best;
}
