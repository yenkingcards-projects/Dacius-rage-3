// All art is drawn in code (no image files, no system emoji). Pictures are drawn once into a
// canvas at 2x and cached as data URLs for <img> tags.
import { relight } from './matter.js';
export const INK = '#20140c';
const cache = new Map();
const GLAZE = { gloss: .55, grain: .35 }, RUBBER = { gloss: .75, grain: .15, sss: .9, bump: 1.15 }, METALLIC = { gloss: 1, grain: .5, sss: 0, rim: .8 }, FIRE = { gloss: .25, grain: 0, sss: 1, rim: 0, bump: .6 }, SCENE = { gloss: .4, grain: .4, bump: .5, sss: .25, size: 130 };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// mat: what it is made of (matter.js relight); false for flat things like button icons
function snap(key, w, h, draw, mat = GLAZE) {
  if (!cache.has(key)) {
    const c = mk(w * 2, h * 2), g = c.getContext('2d');
    g.scale(2, 2); g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g, w, h); if (mat) relight(c, { size: Math.min(w, h) * 2, ...mat });
    cache.set(key, c.toDataURL());
  }
  return cache.get(key);
}
export function img(src, w, h, cls = '') { return `<img class="${cls}" src="${src}" width="${w}" height="${h}" alt="" draggable="false">`; }

// ---- small drawing helpers ----
function circ(g, x, y, r, fill, line = INK, lw = 2) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function ell(g, x, y, rx, ry, fill, line = INK, lw = 2, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function rrect(g, x, y, w, h, r, fill, line = INK, lw = 2) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function line(g, pts, c = INK, lw = 2) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }

// ---- the champions (same look as the Dacius Rage 1 champions) ----
// Chunky chibi pixel art: big shouting head, barrel chest plate, dome pauldrons with trim,
// belt, emblem, boots, and a dark 1px outline. Drawn at 32x36 pixels, then scaled up crisp.
const BOOT = '#2a1a1c';
export const HEROES = {
  dacius: { name: 'Dacius', a: '#b8241a', aHi: '#ec4a36', aLo: '#7a140c', t: '#e3a83a', tHi: '#ffe08a', tLo: '#8a5418', skin: '#eba57c', skinLo: '#c27650', hair: '#2a1610', hairHi: '#55301c', hairStyle: 'short', beard: 'stub', stub: '#9a6a52', emblem: 'flame', boots: BOOT },
  twobeard: { name: 'Twobeard', a: '#2a5ac8', aHi: '#5a9aff', aLo: '#183a8a', t: '#e3a83a', tHi: '#ffe08a', tLo: '#8a5418', skin: '#eba57c', skinLo: '#c27650', hair: '#5a3418', hairHi: '#8a5a2a', hairStyle: 'short', beard: 'two', stub: '#b8401a', emblem: 'gem', core: '#4ac8ff', boots: '#1a2a3a' },
  wheresscuba: { name: 'Wheresscuba', a: '#2a2a30', aHi: '#5a5a66', aLo: '#141418', t: '#e8e8ee', tHi: '#ffffff', tLo: '#8a8a96', skin: '#e8b88a', skinLo: '#c08a5a', hair: '#141414', hairHi: '#3a3a3a', hairStyle: 'mullet', beard: 'none', emblem: 'cat', boots: '#d8303a' },
  barnold: { name: 'Barnold', a: '#2a8a3a', aHi: '#4ac85a', aLo: '#145a20', t: '#e8e8e8', tHi: '#ffffff', tLo: '#8a9a8a', skin: '#7a4a2a', skinLo: '#5a3218', hair: '#141010', hairHi: '#2e2420', hairStyle: 'buzz', beard: 'none', mustache: true, emblem: 'eagle', boots: '#1a1a1a' },
  thrillhouse: { name: 'Thrillhouse', a: '#a0a8b4', aHi: '#e0e6ee', aLo: '#5a6270', t: '#5ad8ff', tHi: '#c0f4ff', tLo: '#2a6a8a', skin: '#eba57c', skinLo: '#c27650', hair: '#5a3a20', hairHi: '#8a5a32', hairStyle: 'spiky', beard: 'stub', stub: '#8a6a52', emblem: 'gem', core: '#3ae07a', boots: '#3a3a44' },
  bbear: { name: 'BBear', a: '#3a6ab0', aHi: '#6a9ad8', aLo: '#22427a', t: '#ff8a1a', tHi: '#ffc06a', tLo: '#a04a0a', skin: '#f0c09a', skinLo: '#d0966a', hair: '#f4d35e', hairHi: '#fff0a0', hairStyle: 'short', beard: 'none', emblem: 'butterfly', wings: true, smile: true, paint: true, boots: '#6a4a2a' },
  queenl: { name: 'Queen L', a: '#7a3ab0', aHi: '#a86ae0', aLo: '#4a1a7a', t: '#f2c03a', tHi: '#fff0a0', tLo: '#9a6a10', skin: '#f5c8a0', skinLo: '#d09a70', hair: '#3a1a10', hairHi: '#6a3a20', hairStyle: 'mullet', beard: 'none', emblem: 'gem', core: '#ff6ab0', crown: true, smile: true, boots: '#3a1a4a' },
};
const PX = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const EL = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
const PG = (g, pts, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
function champHead(g, K, face) { // face: 'angry' | 'calm' | 'smile'; head centred x=16, y 0..16
  const hs = K.hairStyle;
  if (K.smile && face === 'angry') face = 'smile'; // BBear and Queen L never frown
  if (hs === 'mullet') { PX(g, 8, 6, 3, 11, K.hair); PX(g, 21, 6, 3, 11, K.hair); PX(g, 9, 14, 14, 3, K.hair); }
  if (hs === 'buzz') { EL(g, 16, 5.5, 7, 4, K.hair); PX(g, 12, 2, 6, 1, K.hairHi); }
  else { EL(g, 16, 5, 7.5, 5, K.hair); PX(g, 12, 0, 6, 1, K.hairHi); PX(g, 10, 2, 2, 1, K.hairHi); }
  if (hs === 'spiky') { PG(g, [8, 6, 9, -1, 14, 3], K.hair); PG(g, [11, 3, 15, -3, 19, 3], K.hair); PG(g, [17, 3, 22, -2, 23, 5], K.hair); PX(g, 14, -1, 2, 1, K.hairHi); }
  EL(g, 16, 9.5, 6.5, 6, K.skin); EL(g, 21, 10, 1.6, 4.5, K.skinLo);
  PX(g, 9, 9, 1, 3, K.skinLo); PX(g, 22, 9, 1, 3, K.skinLo);
  if (K.beard === 'stub' || K.beard === 'two') EL(g, 16, 13.2, 6, 2.6, K.stub);
  if (K.beard === 'two') { PG(g, [10.5, 13, 15, 14, 12.5, 20.5], K.stub); PG(g, [21.5, 13, 17, 14, 19.5, 20.5], K.stub); PX(g, 12, 19, 1, 1, K.hair); PX(g, 19, 19, 1, 1, K.hair); }
  if (face === 'angry') {
    PG(g, [9.5, 5, 15.5, 7.5, 15.5, 9.2, 9.5, 7.2], K.hair); PG(g, [22.5, 5, 16.5, 7.5, 16.5, 9.2, 22.5, 7.2], K.hair);
    PX(g, 11, 9, 3, 1, '#fff'); PX(g, 18, 9, 3, 1, '#fff'); PX(g, 13, 9, 1, 1, '#111'); PX(g, 18, 9, 1, 1, '#111');
    PX(g, 15, 10, 2, 2, K.skinLo);
    EL(g, 16, 13.4, 3.2, 2.4, '#4a0606'); PX(g, 14, 11, 4, 1, '#fff'); PX(g, 15, 15, 2, 1, '#c8403a');
  } else {
    PX(g, 11, 7, 4, 1, K.hair); PX(g, 17, 7, 4, 1, K.hair);
    PX(g, 12, 9, 2, 2, '#fff'); PX(g, 18, 9, 2, 2, '#fff'); PX(g, 13, 9, 1, 2, '#111'); PX(g, 18, 9, 1, 2, '#111');
    PX(g, 15, 10, 2, 2, K.skinLo);
    if (face === 'smile') { EL(g, 16, 12.8, 4, 2.2, '#7a2a1a'); PX(g, 13, 11, 7, 1.4, '#fff'); PX(g, 15, 14, 3, 1, '#e86a6a'); PX(g, 11, 11, 1, 1, '#7a2a1a'); PX(g, 20, 11, 1, 1, '#7a2a1a'); }
    else { PX(g, 14, 13, 4, 1, '#7a2a1a'); PX(g, 13, 12, 1, 1, '#7a2a1a'); PX(g, 18, 12, 1, 1, '#7a2a1a'); }
  }
  if (K.mustache) { PG(g, [11, 12.5, 16, 10.6, 21, 12.5, 19, 12, 16, 11.8, 13, 12], K.hair); PX(g, 12, 11.5, 8, 1, K.hair); }
  if (K.crown) { PG(g, [10, 2, 10, -2, 12.5, 0, 16, -3, 19.5, 0, 22, -2, 22, 2], K.t); PX(g, 15, -1, 2, 1, K.core); }
}
function champPauldron(g, K, x) { EL(g, x, 15, 5.5, 5, K.t); EL(g, x, 14, 5.5, 4.5, K.a); EL(g, x - 1.5, 12.5, 2.5, 1.6, K.aHi); PX(g, x, 16, 1, 1, K.tHi); }
function champEmblem(g, K) {
  const e = K.emblem;
  if (e === 'cat') {
    PG(g, [12.4, 18.5, 12.8, 14.6, 15, 17], '#fff'); PG(g, [19.6, 18.5, 19.2, 14.6, 17, 17], '#111');
    EL(g, 16, 19.5, 4, 3.4, '#fff'); EL(g, 14, 19.6, 2, 3.2, '#111');
    PX(g, 13.5, 19, 1, 1, '#ffe23a'); PX(g, 17.5, 19, 1, 1, '#111'); PX(g, 15.5, 20.5, 1, 1, '#ff8aa0');
  } else if (e === 'eagle') {
    PG(g, [9.5, 16.5, 16, 19.5, 22.5, 16.5, 20, 21, 16, 23, 12, 21], '#fff'); PG(g, [14.5, 21.5, 16, 24.5, 17.5, 21.5], '#fff');
    EL(g, 16, 17.6, 1.6, 1.5, '#fff'); PX(g, 17, 17.6, 1.5, 1, '#ffcf3a'); PX(g, 15.5, 17, 1, 1, '#111');
  } else if (e === 'butterfly') {
    for (const sx of [-1, 1]) { EL(g, 16 + sx * 3, 18, 3, 2.6, '#ff8a1a'); EL(g, 16 + sx * 2.5, 21.4, 2, 1.8, '#ff8a1a'); PX(g, 16 + sx * 3 - 0.5, 18, 1, 1, '#1a1a1a'); }
    PX(g, 15.5, 16.5, 1, 6.5, '#1a1a1a');
  } else { EL(g, 16, 19, 3.6, 3.6, K.t); EL(g, 16, 19, 2.2, 2.2, e === 'gem' ? K.core : '#ff6a1a'); PX(g, 15, 18, 2, 2, K.tHi); }
}
function champWings(g, f) { // BBear's monarch wings, folded small enough to fit the 32px sprite
  const k = f ? 0.48 : 0.56, FORE = [5, 16, 9, 8, 16, 2, 23, -1, 27, 0, 28, 4, 26, 10, 22, 16, 17, 19, 8, 19], HIND = [6, 17, 18, 18, 24, 20, 25, 25, 22, 30, 17, 32, 12, 30, 8, 25];
  for (const sx of [-1, 1]) {
    const pts = a => a.map((v, i) => (i % 2 ? v : 16 + sx * v * k));
    PG(g, pts(FORE), '#1a1a1a'); PG(g, pts(HIND), '#1a1a1a');
    PG(g, pts([10, 9.5, 16, 4, 20, 2.5, 18, 6, 11, 12]), '#ffb44a'); PG(g, pts([13, 16, 21, 11, 19, 15, 15, 17.5]), '#ff8a1a'); PG(g, pts([12, 23.5, 21, 23.5, 20, 27, 14, 26]), '#ff8a1a');
  }
}
// arms: 'down' at the sides, 'up' two fists in the air (rage, cheering)
function champBody(g, K, arms) {
  if (arms === 'up') {
    for (const x of [1, 26]) { PX(g, x + 1, 5, 4, 10, K.aLo); PX(g, x + 1, 9, 4, 1, K.t); PX(g, x, 1, 6, 5, K.a); PX(g, x, 1, 6, 1, K.aHi); PX(g, x + 1, 4, 4, 1, K.aLo); }
  } else {
    PX(g, 3, 18, 5, 5, K.aLo); PX(g, 3, 20, 5, 1, K.t); PX(g, 2, 22, 6, 3, K.a); PX(g, 2, 22, 6, 1, K.aHi);
    PX(g, 24, 18, 5, 5, K.aLo); PX(g, 24, 20, 5, 1, K.t); PX(g, 24, 22, 6, 3, K.a); PX(g, 24, 22, 6, 1, K.aHi);
  }
  EL(g, 16, 19, 9, 7, K.a); EL(g, 12.5, 16.5, 4, 2.6, K.aHi); PX(g, 8, 22, 16, 2, K.aLo);
  if (K.paint) { PX(g, 11, 14, 2, 9, K.aLo); PX(g, 19, 14, 2, 9, K.aLo); for (const [x, y, c] of [[10, 21, '#ff5ab0'], [21, 17, '#3ac8ff'], [12, 17, '#ffe23a'], [20, 22, '#5ae05a']]) PX(g, x, y, 2, 1, c); }
  champEmblem(g, K);
  PX(g, 8, 24, 16, 3, K.tLo); PX(g, 8, 24, 16, 1, K.t); PX(g, 14, 24, 4, 3, K.tHi); PX(g, 15, 25, 2, 1, K.tLo);
  champPauldron(g, K, 6); champPauldron(g, K, 26);
  PX(g, 10, 13, 12, 3, K.tLo); PX(g, 10, 13, 12, 1, K.t);
}
function champLegs(g, K, f) {
  const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0;
  for (const [x, l] of [[9, a], [17, b]]) {
    PX(g, x, 26, 6, 4, K.a); PX(g, x, 26, 2, 4, K.aHi); PX(g, x + 1, 28, 4, 1, K.t);
    PX(g, x - 1, 30 - l, 8, 3, K.boots); PX(g, x, 30 - l, 6, 1, 'rgba(255,255,255,.27)');
  }
}
// Snap alpha to on/off (crisp pixels), then add a dark 1px outline around the shape.
function crispOutline(c, col = [20, 4, 4]) {
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] < 110 ? 0 : 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // drop lone stray pixels
    const i = (y * w + x) * 4 + 3; if (!a[i]) continue;
    let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && a[(Y * w + X) * 4 + 3]) n++; }
    if (n < 2) a[i] = 0;
  }
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3];
  const edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) edge.push((y * w + x) * 4);
  for (const i of edge) { a[i] = col[0]; a[i + 1] = col[1]; a[i + 2] = col[2]; a[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c;
}
// A champion, 64 wide x 84 tall, feet at the bottom.
// pose: 'idle' | 'walk1' | 'walk2' | 'rage' | 'happy'
// Dacius's hats from the Duck Shop. main.js says which one he wears; only Dacius wears one.
export const HATS = [
  { id: 'shades', name: 'Cool shades', cost: 8 },
  { id: 'beanie', name: 'Cozy beanie', cost: 10 },
  { id: 'cap', name: 'Barista cap', cost: 12 },
  { id: 'party', name: 'Party hat', cost: 15 },
  { id: 'mug', name: 'Mug hat', cost: 20 },
  { id: 'crown', name: 'Gold crown', cost: 30 },
];
let HAT = null;
export function setHat(h) { HAT = HATS.some(x => x.id === h) ? h : null; }
export const wornHat = () => HAT;
function drawHat(g, h) { // head centred x=16, hair top at y 0; keep the top at y -2 or lower
  if (h === 'shades') {
    PX(g, 10, 8.4, 5, 2.6, '#111'); PX(g, 17, 8.4, 5, 2.6, '#111'); PX(g, 15, 8.8, 2, 1, '#111'); PX(g, 9, 8.6, 1, 1, '#111'); PX(g, 22, 8.6, 1, 1, '#111');
    PX(g, 11, 8.8, 1.5, 1, '#7ad0ff'); PX(g, 18, 8.8, 1.5, 1, '#7ad0ff');
  } else if (h === 'beanie') {
    PX(g, 8, 1, 16, 4, '#d8402a'); EL(g, 16, 1.5, 7.6, 3.4, '#d8402a'); PX(g, 12, -1, 2, 2, '#f06a4a');
    PX(g, 7.5, 4, 17, 2.2, '#f6e6c8'); for (let x = 9; x < 24; x += 3) PX(g, x, 4, 1, 2.2, '#d8c49a');
    EL(g, 16, -1.2, 2, 1.4, '#fff7e8');
  } else if (h === 'cap') {
    PX(g, 8, 2.5, 16, 3, '#2a6ad0'); EL(g, 16, 2.6, 7.8, 3.6, '#2a6ad0'); PX(g, 18, 4.6, 9, 1.6, '#16449a');
    EL(g, 13, 2.6, 1.5, 1.1, '#f6c94a'); PX(g, 12.5, 2.5, 1, .4, '#8a5418'); PX(g, 15.5, -1.2, 1, 1, '#ffe08a');
  } else if (h === 'party') {
    PG(g, [10, 4, 16, -1.5, 22, 4], '#ff6ab0'); PG(g, [12.6, 1.6, 14, .2, 18, .2, 19.4, 1.6], '#ffe23a');
    PX(g, 10.5, 3, 11, 1, '#fff'); PX(g, 13, 2.4, 1, 1, '#7ad0ff'); PX(g, 18, 2.4, 1, 1, '#7ad0ff'); EL(g, 16, -1.6, 1.4, 1.1, '#7ad0ff');
  } else if (h === 'mug') {
    PX(g, 11, -1, 9, 5, '#fff1d6'); PX(g, 11.6, -1, 7.8, 1.2, '#4a2614'); PX(g, 13, -1, 3, .6, '#c98c52');
    PX(g, 20, 0, 2.5, 1, '#fff1d6'); PX(g, 21.5, 0, 1, 3, '#fff1d6'); PX(g, 20, 2.4, 2.5, 1, '#fff1d6'); PX(g, 11, 3.2, 9, .8, '#d8c09a');
    PX(g, 13, 1, 1, 1.4, '#e8603a'); PX(g, 15, .6, 1, 1.8, '#e8603a');
  } else if (h === 'crown') {
    PG(g, [10, 3, 10, -1, 12.5, 1, 16, -2, 19.5, 1, 22, -1, 22, 3], '#f2c03a'); PX(g, 15, 0, 2, 1.4, '#3ad0f0'); PX(g, 10.5, 2, 11, .9, '#ffe08a');
    PX(g, 11, .4, 1, 1, '#e8402a'); PX(g, 20, .4, 1, 1, '#3aa030');
  }
}

// Outfits for Dacius's friends from the Duck Shop: a new set of armour colours each.
// A friend whose outfit she bought visits her café wearing it.
export const FITS = {
  twobeard: { name: 'Holiday sweater', cost: 15, pal: { a: '#c8302a', aHi: '#f0604a', aLo: '#8a1a14', t: '#f6f0e0', tHi: '#ffffff', tLo: '#2a8a3a', core: '#3ae07a' } },
  wheresscuba: { name: 'Scuba suit', cost: 15, pal: { a: '#1a7a9a', aHi: '#3ac0e0', aLo: '#0e4a60', t: '#ffcf3a', tHi: '#fff0a0', tLo: '#a07a10', boots: '#ffcf3a' } },
  barnold: { name: 'Tuxedo', cost: 18, pal: { a: '#26262e', aHi: '#50505c', aLo: '#121216', t: '#f4f4f4', tHi: '#ffffff', tLo: '#9a9aa6' } },
  thrillhouse: { name: 'Racing suit', cost: 18, pal: { a: '#e8402a', aHi: '#ff7a5a', aLo: '#a0200e', t: '#ffe23a', tHi: '#fff6b0', tLo: '#a08a10', core: '#2a2a2a' } },
  bbear: { name: 'Cozy pajamas', cost: 20, pal: { a: '#f08ac0', aHi: '#ffc0e0', aLo: '#c0508a', t: '#fff4fa', tHi: '#ffffff', tLo: '#d8a0c0' } },
  queenl: { name: 'Royal gold', cost: 25, pal: { a: '#e0a020', aHi: '#ffd060', aLo: '#a06a10', t: '#7a3ab0', tHi: '#a86ae0', tLo: '#4a1a7a' } },
};
export function heroPic(id = 'dacius', pose = 'idle', hatArg, fit = false) {
  const hat = id === 'dacius' ? (hatArg === undefined ? HAT : hatArg) : null, dress = fit && FITS[id];
  const key = `hero:${id}:${pose}${hat ? ':' + hat : ''}${dress ? ':fit' : ''}`;
  if (cache.has(key)) return cache.get(key);
  const K = dress ? { ...HEROES[id], ...dress.pal } : HEROES[id] || HEROES.dacius, P = mk(34, 40), g = P.getContext('2d', { willReadFrequently: true });
  const rage = pose === 'rage', happy = pose === 'happy', f = pose === 'walk1' ? 1 : pose === 'walk2' ? 2 : 0;
  g.translate(1, 3 + (f ? -1 : 0)); // room for the outline, the crown and a little walk bob
  if (K.wings) champWings(g, f);
  champLegs(g, K, f);
  champBody(g, K, rage || happy ? 'up' : 'down');
  champHead(g, K, rage ? 'angry' : happy ? 'smile' : 'calm');
  if (hat) drawHat(g, hat);
  crispOutline(P);
  // scale up 4x, crisp, feet on the bottom edge of the 64x84 picture (drawn at 2x like the rest)
  const c = mk(128, 168), o = c.getContext('2d');
  o.fillStyle = 'rgba(0,0,0,.22)'; o.beginPath(); o.ellipse(64, 162, 40, 6, 0, 0, Math.PI * 2); o.fill();
  const src = g.getImageData(0, 0, 34, 40).data, out = o.getImageData(0, 0, 128, 168), d = out.data;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 34; x++) {
    const i = (y * 34 + x) * 4; if (!src[i + 3]) continue;
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) {
      const X = x * 4 - 4 + xx, Y = y * 4 + 4 + yy; // 4x, feet at the bottom
      if (X < 0 || X >= 128 || Y < 0 || Y >= 168) continue;
      const j = (Y * 128 + X) * 4; d[j] = src[i]; d[j + 1] = src[i + 1]; d[j + 2] = src[i + 2]; d[j + 3] = 255;
    }
  }
  o.putImageData(out, 0, 0);
  cache.set(key, c.toDataURL());
  return cache.get(key);
}

// The angry rubber duck (raid score from DR2, now the reward mark).
export function duckPic(size = 24, gold = true) {
  return snap('duck:' + size + gold, size, size, g => drawDuck(g, size, gold), RUBBER);
}
const DUCK_COLS = { true: ['#ffe56a', '#f29a16', '#f2a81e', '#fff4a8', '#ffc82a'], false: ['#9ad0ff', '#3a7ae0', '#2a5ab0', '#dff0ff', '#6aa8f0'], pink: ['#ffb0d0', '#e85a9a', '#d04a88', '#ffe0ee', '#f08ab8'],
  green: ['#b4ec8a', '#3aa030', '#2a8020', '#e4ffd0', '#7ad050'], purple: ['#d8b8ff', '#8a4ad8', '#6a2ab8', '#f0e4ff', '#b080f0'], red: ['#ffb090', '#e8402a', '#b82a18', '#ffe0d4', '#f07a5a'] };
function drawDuck(g, size, gold) {
  {
    const k = size / 96, ink = '#1b0d06', C = DUCK_COLS[gold] || DUCK_COLS.true;
    g.save(); g.scale(k, k);
    g.beginPath(); g.moveTo(14, 58); g.bezierCurveTo(10, 84, 40, 90, 60, 86); g.bezierCurveTo(80, 83, 90, 70, 86, 54);
    g.bezierCurveTo(84, 46, 78, 46, 74, 50); g.bezierCurveTo(70, 56, 58, 58, 50, 56); g.bezierCurveTo(36, 54, 22, 46, 14, 58); g.closePath();
    let gr = g.createLinearGradient(0, 46, 0, 88); gr.addColorStop(0, C[0]); gr.addColorStop(1, C[1]);
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke();
    g.beginPath(); g.moveTo(34, 64); g.bezierCurveTo(40, 80, 60, 80, 66, 68); g.bezierCurveTo(56, 72, 44, 70, 34, 64); g.fillStyle = C[2]; g.fill(); g.lineWidth = 4; g.stroke();
    g.beginPath(); g.arc(58, 32, 22, 0, 7); gr = g.createRadialGradient(52, 24, 4, 58, 32, 24); gr.addColorStop(0, C[3]); gr.addColorStop(1, C[4]);
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.moveTo(74, 34); g.quadraticCurveTo(92, 30, 94, 40); g.quadraticCurveTo(86, 48, 72, 44); g.closePath(); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 5; g.stroke();
    g.beginPath(); g.arc(64, 30, 4.5, 0, 7); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(54, 20); g.lineTo(72, 26); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(48, 22, 5, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    g.restore();
  }
}

// ---- button icons, 28x28, drawn in cream so they sit on dark buttons ----
const IC = '#fff8ec';
const ICONS = {
  back: g => { line(g, [[17, 6], [9, 14], [17, 22]], IC, 4); },
  dots: g => { for (const y of [7, 14, 21]) circ(g, 14, y, 2.4, IC, null); },
  gear: g => { g.save(); g.translate(14, 14); for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.fillStyle = IC; g.fillRect(-2.5, -11, 5, 5); } g.restore(); circ(g, 14, 14, 7.5, IC, null); circ(g, 14, 14, 3, '#3b2a1e', null); },
  undo: g => { g.beginPath(); g.arc(15, 16, 7, Math.PI * 1.05, Math.PI * 2.6); g.strokeStyle = IC; g.lineWidth = 3.4; g.stroke(); g.beginPath(); g.moveTo(3, 12); g.lineTo(10, 7); g.lineTo(10, 16); g.closePath(); g.fillStyle = IC; g.fill(); },
  pencil: g => { g.save(); g.translate(14, 14); g.rotate(Math.PI / 4); rrect(g, -3.5, -11, 7, 17, 1.5, IC, null); g.beginPath(); g.moveTo(-3.5, 6); g.lineTo(0, 12); g.lineTo(3.5, 6); g.closePath(); g.fillStyle = '#f2c03a'; g.fill(); g.fillStyle = '#e86a8a'; g.fillRect(-3.5, -11, 7, 3.5); g.restore(); },
  eraser: g => { g.save(); g.translate(14, 15); g.rotate(-Math.PI / 5); rrect(g, -10, -5, 20, 10, 3, IC, null); g.fillStyle = '#e86a8a'; g.fillRect(1, -5, 9, 10); g.restore(); },
  sound: g => { g.fillStyle = IC; g.fillRect(4, 11, 5, 6); g.beginPath(); g.moveTo(9, 11); g.lineTo(15, 6); g.lineTo(15, 22); g.lineTo(9, 17); g.fill(); g.beginPath(); g.arc(16, 14, 5, -.8, .8); g.strokeStyle = IC; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.arc(16, 14, 9, -.8, .8); g.stroke(); },
  check: g => { line(g, [[6, 14], [12, 20], [22, 8]], IC, 4); },
  fill: g => { rrect(g, 5, 5, 18, 18, 3, IC, null); },
  cross: g => { line(g, [[7, 7], [21, 21]], IC, 4); line(g, [[21, 7], [7, 21]], IC, 4); },
  restart: g => { g.beginPath(); g.arc(14, 15, 8, Math.PI * .1, Math.PI * 1.75); g.strokeStyle = IC; g.lineWidth = 3.4; g.stroke(); g.beginPath(); g.moveTo(24, 4); g.lineTo(24, 13); g.lineTo(15, 11); g.closePath(); g.fillStyle = IC; g.fill(); },
  cup: g => { g.beginPath(); g.arc(20, 15, 4.5, -Math.PI / 2, Math.PI / 2); g.strokeStyle = IC; g.lineWidth = 3; g.stroke(); rrect(g, 5, 8, 15, 15, [2, 2, 6, 6], IC, null); line(g, [[9, 6], [10, 3]], IC, 2); line(g, [[14, 6], [15, 3]], IC, 2); },
  bulb: g => { circ(g, 14, 11, 8, '#ffd84a', null); g.fillStyle = '#ffd84a'; g.fillRect(10, 14, 8, 5); rrect(g, 9.5, 19, 9, 3, 1, IC, null); rrect(g, 11, 23, 6, 2.6, 1, IC, null); circ(g, 11, 9, 2.4, '#fff6c8', null); },
  grid: g => { for (const x of [4, 15]) for (const y of [4, 15]) rrect(g, x, y, 9, 9, 2, IC, null); },
  trophy: g => { for (const sx of [-1, 1]) circ(g, 14 + sx * 7.5, 8.5, 3.4, null, '#ffd23a', 2.4); g.beginPath(); g.moveTo(7, 4); g.lineTo(21, 4); g.lineTo(20, 12); g.quadraticCurveTo(14, 19, 8, 12); g.closePath(); g.fillStyle = '#ffd23a'; g.fill(); g.fillStyle = '#ffd23a'; g.fillRect(12.5, 15, 3, 5); rrect(g, 8, 20, 12, 5, 1.5, IC, null); g.fillStyle = '#fff6c8'; g.fillRect(10, 6, 2, 5); },
  sun: g => { circ(g, 14, 14, 6, '#ffd23a', null); g.strokeStyle = '#ffd23a'; g.lineWidth = 2.6; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(14 + Math.cos(a) * 9, 14 + Math.sin(a) * 9); g.lineTo(14 + Math.cos(a) * 12.5, 14 + Math.sin(a) * 12.5); g.stroke(); } },
  book: g => { rrect(g, 3, 4, 22, 20, 2, '#d9a45e', null); rrect(g, 5, 5, 9, 17, 2, IC, null); rrect(g, 14, 5, 9, 17, 2, IC, null); line(g, [[14, 5], [14, 22]], '#8e5a35', 1.5); for (const y of [9, 13, 17]) { line(g, [[7, y], [11, y]], '#9a6d45', 1.1); line(g, [[17, y], [21, y]], '#9a6d45', 1.1); } },
  chart: g => { for (const [x, h] of [[5, 8], [12, 14], [19, 19]]) rrect(g, x, 24 - h, 5, h, 1.5, IC, null); },
};
// Trophies for the trophy shelf: bronze, silver or gold; locked ones are a dim shadow.
const METAL = { 1: ['#e8a060', '#b0642a', '#7a3e14'], 2: ['#eef2f6', '#a8b2bc', '#5e6872'], 3: ['#fff0a0', '#f2b632', '#9a6a10'] };
export function trophyPic(tier = 1, size = 48, locked = false) {
  return snap(`trophy:${tier}:${size}:${locked ? 1 : 0}`, size, size, g => {
    g.scale(size / 48, size / 48);
    const [hi, mid, lo] = locked ? ['#5a4a40', '#4a3c34', '#3a2e28'] : METAL[tier] || METAL[1], ink = locked ? '#2a1e18' : INK;
    rrect(g, 13, 38, 22, 7, 2, lo, ink, 2.4); rrect(g, 17, 33, 14, 6, 2, mid, ink, 2.4);
    g.beginPath(); g.moveTo(10, 6); g.lineTo(38, 6); g.lineTo(36, 18); g.quadraticCurveTo(24, 34, 12, 18); g.closePath();
    const gr = g.createLinearGradient(10, 0, 38, 0); gr.addColorStop(0, hi); gr.addColorStop(.6, mid); gr.addColorStop(1, lo);
    g.fillStyle = gr; g.fill(); g.strokeStyle = ink; g.lineWidth = 2.6; g.stroke();
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(24 + sx * 15, 13, 5.5, 0, Math.PI * 2); g.strokeStyle = ink; g.lineWidth = 5; g.stroke(); g.strokeStyle = mid; g.lineWidth = 2.6; g.stroke(); }
    g.fillStyle = mid; g.fillRect(21.5, 27, 5, 7); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(21.5, 27, 5, 7);
    if (!locked) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(15, 9, 3, 9); }
    else { g.fillStyle = '#8a7a6a'; g.font = '900 15px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 24, 16); }
  }, locked ? false : METALLIC);
}
export function iconPic(name, size = 28) {
  return snap('icon:' + name + size, size, size, g => { g.scale(size / 28, size / 28); (ICONS[name] || ICONS.dots)(g); }, false);
}

// The flame for the Rage button, 40x40.
export function flamePic(size = 40) {
  return snap('flame' + size, size, size, g => {
    g.scale(size / 40, size / 40);
    const f = (s, c) => { g.beginPath(); g.moveTo(20, 4 + (1 - s) * 18); g.bezierCurveTo(30 * s + 20 * (1 - s), 14, 34 * s + 20 * (1 - s), 26, 20, 36); g.bezierCurveTo(6 * s + 20 * (1 - s), 26, 10 * s + 20 * (1 - s), 14, 20, 4 + (1 - s) * 18); g.fillStyle = c; g.fill(); };
    f(1, '#ffb43a'); f(.68, '#ffe27a'); f(.36, '#fffbe0');
    g.beginPath(); g.moveTo(20, 4); g.bezierCurveTo(30, 14, 34, 26, 20, 36); g.bezierCurveTo(6, 26, 10, 14, 20, 4); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke();
  }, FIRE);
}

// ---- game tile pictures, 120x84 ----
export const TILES = {
  sudoku: g => {
    rrect(g, 24, 6, 72, 72, 6, '#fff8ec');
    g.strokeStyle = 'rgba(32,20,12,.35)'; g.lineWidth = 1;
    for (let k = 1; k < 9; k++) { const v = 24 + k * 8; line(g, [[v, 7], [v, 77]], k % 3 ? 'rgba(32,20,12,.25)' : INK, k % 3 ? 1 : 2); line(g, [[25, 6 + k * 8], [95, 6 + k * 8]], k % 3 ? 'rgba(32,20,12,.25)' : INK, k % 3 ? 1 : 2); }
    g.font = '900 7px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const nums = [[0, 0, 5], [1, 2, 3], [3, 1, 7], [4, 4, 9], [6, 3, 1], [7, 7, 4], [8, 5, 2], [2, 6, 8], [5, 8, 6], [7, 1, 3]];
    for (const [r, c, d] of nums) { g.fillStyle = r === 4 && c === 4 ? '#e8402a' : INK; g.fillText(d, 28 + c * 8, 10.5 + r * 8); }
  },
  picture: g => {
    const heart = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    rrect(g, 28, 8, 64, 68, 6, '#fff8ec');
    heart.forEach((row, r) => [...row].forEach((ch, c) => { g.fillStyle = ch === 'X' ? '#e8402a' : 'rgba(32,20,12,.08)'; g.fillRect(36 + c * 7, 22 + r * 7, 6, 6); }));
  },
  pour: g => {
    const mug = (x, cols) => {
      g.beginPath(); g.arc(x + 26, 50, 7, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#fff8ec'; g.lineWidth = 3; g.stroke();
      rrect(g, x, 26, 26, 48, [3, 3, 9, 9], 'rgba(255,248,236,.9)');
      cols.forEach((c, k) => { g.fillStyle = c; g.fillRect(x + 2, 62 - k * 11, 22, 11); });
      rrect(g, x, 26, 26, 48, [3, 3, 9, 9], null);
    };
    mug(14, ['#3a2014', '#c41e3a', '#3a2014']); mug(47, ['#e89a12', '#e89a12', '#d84a80']); mug(80, ['#d84a80', '#3a2014']);
    g.beginPath(); g.moveTo(56, 22); g.quadraticCurveTo(70, 2, 88, 22); g.strokeStyle = '#3a2014'; g.lineWidth = 4; g.stroke();
  },
  shot: g => {
    const t = (x, y, c, lab) => { rrect(g, x, y, 34, 34, 7, c); g.fillStyle = INK; g.font = '900 9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, x + 17, y + 17, 29); }; // maxWidth: the word never spills off its tile
    rrect(g, 20, 4, 80, 76, 10, '#5a4232');
    t(24, 8, '#d9b384', 'Bean'); t(62, 8, '#d9b384', 'Bean'); t(24, 42, '#c0602e', 'Shot'); t(62, 42, '#ffd84a', 'Mocha');
  },
  quack: g => {
    for (const [x, y, s, c] of [[6, 30, 46, false], [70, 30, 46, 'pink'], [34, 8, 56, true]]) { g.save(); g.translate(x, y); drawDuck(g, s, c); g.restore(); }
  },
  grind: g => {
    // two cups merging into a golden one
    const cupAt = (x, y, k, gold) => { g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.arc(30, 22, 6, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], gold ? '#ffd23a' : '#fff8ec'); g.fillStyle = '#3a2014'; g.fillRect(10, 15, 18, 5); rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], null); g.restore(); };
    cupAt(2, 34, 1.1, false); cupAt(76, 34, 1.1, false); cupAt(30, -4, 1.6, true);
    for (const [x, y] of [[30, 16], [96, 18], [62, 6], [22, 70], [100, 70]]) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 1.5, y - 1.5); g.lineTo(x + 5, y); g.lineTo(x + 1.5, y + 1.5); g.lineTo(x, y + 5); g.lineTo(x - 1.5, y + 1.5); g.lineTo(x - 5, y); g.lineTo(x - 1.5, y - 1.5); g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); }
  },
  cube: g => {
    rrect(g, 22, 4, 76, 76, 8, '#6a4a32');
    const C = ['#fff8ec', '#ffd0dc', '#d8ecff', '#fff0b0'];
    const on = ['XX..X', 'XXX.X', '..XXX', 'XXXXX', 'X.XX.'];
    on.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'X') rrect(g, 27 + c * 14, 9 + r * 14, 12, 12, 2.5, r === 3 ? '#ffe27a' : C[(r + c) % 4], INK, 1.5); }));
  },
  screw: g => {
    g.save(); g.translate(60, 42); g.rotate(-0.25); rrect(g, -50, -14, 100, 28, 6, '#c8783a'); g.restore();
    g.save(); g.translate(60, 42); g.rotate(0.5); rrect(g, -40, -12, 80, 24, 6, '#8ac0a0'); g.restore();
    for (const [x, y, c] of [[24, 46, '#e8402a'], [96, 32, '#3a7ae0'], [44, 18, '#f2c03a'], [78, 66, '#4ab040']]) { circ(g, x, y, 8, c); line(g, [[x - 4, y - 4], [x + 4, y + 4]], INK, 2.4); }
  },
  brick: g => {
    rrect(g, 14, 4, 92, 76, 8, '#3a2014');
    const C = ['#fff8ec', '#ffc0d4', '#bfe0ff', '#fff0a0'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if ((r + c) % 4 !== 3) rrect(g, 19 + c * 17, 10 + r * 11, 15, 9, 2, C[(r + c) % 4], INK, 1.5);
    ell(g, 62, 56, 6, 5, '#6a3a1c');
    ell(g, 52, 72, 22, 5, '#fff8ec');
  },
  drive: g => {
    rrect(g, 16, 4, 88, 76, 8, '#3a2618');
    // Mugs from above: handle on the side each one slides toward, cream rim, coffee inside.
    const mug = (x, y, w, h, c, d) => {
      const hx = d === 'r' ? x + w - 2 : d === 'l' ? x - 8 : x + w / 2 - 6, hy = d === 'd' ? y + h - 2 : d === 'u' ? y - 8 : y + h / 2 - 6;
      rrect(g, hx, hy, d === 'r' || d === 'l' ? 10 : 12, d === 'u' || d === 'd' ? 10 : 12, 5, null, INK, 5); rrect(g, hx, hy, d === 'r' || d === 'l' ? 10 : 12, d === 'u' || d === 'd' ? 10 : 12, 5, null, c, 2.5);
      rrect(g, x, y, w, h, 6, c, '#fff1d6', 4); rrect(g, x, y, w, h, 6, null, INK, 2);
      rrect(g, x + 4, y + 4, w - 8, h - 8, 4, '#4a2614', INK, 1.5);
    };
    mug(22, 10, 30, 16, '#e8402a', 'r'); mug(70, 12, 16, 30, '#3a7ae0', 'd'); mug(26, 38, 16, 32, '#f2c03a', 'u'); mug(54, 56, 38, 16, '#4ab040', 'l'); mug(90, 14, 10, 26, '#d84a80', 'd');
  },
  peaks: g => {
    const card = (x, y, r, up) => { g.save(); g.translate(x, y); g.rotate(r); rrect(g, -11, -15, 22, 30, 4, up ? '#fff8ec' : '#c0392b', INK, 2); if (!up) rrect(g, -7, -11, 14, 22, 2, '#e8604a'); g.restore(); };
    g.beginPath(); g.moveTo(8, 80); g.lineTo(36, 22); g.lineTo(60, 52); g.lineTo(84, 14); g.lineTo(112, 80); g.closePath(); g.fillStyle = '#6a8ab0'; g.fill();
    card(36, 30, -0.1, false); card(84, 24, 0.1, false); card(48, 52, 0.05, true); card(72, 50, -0.08, true); card(60, 66, 0, true);
    g.font = '900 13px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('K', 60, 62); g.fillStyle = '#c0392b'; g.fillText('A', 48, 48);
  },
  hold: g => {
    const sky = g.createLinearGradient(0, 0, 0, 84); sky.addColorStop(0, '#ff9a4a'); sky.addColorStop(1, '#ffe0a0'); g.fillStyle = sky; g.fillRect(4, 4, 112, 76);
    g.beginPath(); g.moveTo(4, 80); for (let x = 4; x <= 116; x += 4) g.lineTo(x, 58 + 14 * Math.cos((x - 20) / 18)); g.lineTo(116, 80); g.closePath(); g.fillStyle = '#7a4424'; g.fill();
    g.beginPath(); for (let x = 4; x <= 116; x += 4) g.lineTo(x, 58 + 14 * Math.cos((x - 20) / 18)); g.strokeStyle = '#fff4dc'; g.lineWidth = 5; g.stroke();
    g.save(); g.translate(40, 14); g.rotate(-0.35); drawDuck(g, 34, 'red'); g.restore();
    line(g, [[22, 40], [36, 34]], 'rgba(255,255,255,.8)', 2.5); line(g, [[18, 32], [32, 27]], 'rgba(255,255,255,.8)', 2.5);
  },
  sparkle: g => {
    rrect(g, 20, 4, 80, 76, 8, '#2a1a3a');
    const cols = ['#ff5a7a', '#ffd23a', '#7ad0ff', '#c8ecac', '#ffd6e2', '#ffffff'];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const on = (x + y * 2) % 7 !== 3, c = cols[(x * 3 + y) % cols.length];
      if (!on) continue;
      const cx = 32 + x * 11.2, cy = 14 + y * 11.2;
      g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 5, cy); g.closePath();
      g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
      circ(g, cx - 1.5, cy - 1.5, 1.3, 'rgba(255,255,255,.85)');
    }
    for (const [x, y, r] of [[96, 12, 6], [24, 72, 5]]) { line(g, [[x - r, y], [x + r, y]], '#fff', 2); line(g, [[x, y - r], [x, y + r]], '#fff', 2); }
  },
  mug: g => {
    rrect(g, 20, 4, 80, 76, 8, '#f4e2c4');
    ell(g, 60, 72, 40, 8, '#9aa4ae');
    g.beginPath(); g.moveTo(42, 18); g.bezierCurveTo(30, 34, 34, 56, 44, 68); g.lineTo(76, 68); g.bezierCurveTo(86, 56, 90, 34, 78, 18); g.closePath();
    const cl = g.createLinearGradient(32, 0, 88, 0); cl.addColorStop(0, '#8a4a2a'); cl.addColorStop(0.42, '#e09a6a'); cl.addColorStop(1, '#7a3a1c'); g.fillStyle = cl; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    line(g, [[54, 20], [50, 44], [55, 66]], 'rgba(80,30,10,.3)', 2);
    g.save(); g.translate(92, 40); g.rotate(0.4); ell(g, 0, 0, 12, 6, '#e8c08a', INK, 2); g.restore();
  },
  pin: g => {
    rrect(g, 20, 4, 80, 76, 8, '#f6e8d2');
    for (const [x, y] of [[34, 16], [44, 14], [54, 16], [39, 24], [49, 24]]) ell(g, x, y, 5, 4, '#ffd23a', INK, 1.5);
    rrect(g, 24, 30, 60, 7, 3, '#c8d0d8', INK, 1.5); circ(g, 86, 33, 6, '#d63a2a');
    rrect(g, 46, 62, 28, 14, 3, '#7ad0ff', INK, 1.5);
    g.save(); g.translate(46, 40); drawKing(g, 28); g.restore();
  },
  treat: g => {
    // three stacked treat tiles and a tray
    const tt = (x, y, f) => { rrect(g, x, y + 3, 26, 26, 6, '#b89a6e'); rrect(g, x, y, 26, 26, 6, '#fff8ec'); f(x + 13, y + 13); };
    const donut = (x, y) => { circ(g, x, y, 9, '#d08a4a'); ell(g, x, y - 1, 8, 6, '#ff7ab0', null); circ(g, x, y, 3, '#fff1d6'); };
    const muffin = (x, y) => { rrect(g, x - 7, y - 1, 14, 9, 2, '#e88a3a'); ell(g, x, y - 2, 10, 6, '#7a3c1c'); };
    const cookie = (x, y) => { circ(g, x, y, 9, '#e8b46a'); for (const [a, b] of [[-3, -3], [3, -1], [-1, 4]]) circ(g, x + a, y + b, 1.6, '#4a2410', null); };
    tt(18, 30, donut); tt(46, 30, muffin); tt(74, 30, cookie); tt(32, 14, donut); tt(60, 14, cookie);
    rrect(g, 14, 62, 92, 18, 6, '#6a4428'); for (let k = 0; k < 4; k++) rrect(g, 19 + k * 22, 65, 18, 12, 3, '#2a1a0e', null);
    g.save(); g.translate(28, 71); g.scale(.6, .6); donut(0, 0); g.restore(); g.save(); g.translate(50, 71); g.scale(.6, .6); donut(0, 0); g.restore();
  },
  word: g => {
    rrect(g, 22, 6, 76, 72, 8, '#fff8ec');
    g.font = '900 13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = ['MOCHA', 'ABREW', 'LATTE', 'TFOAM', 'ESHOT'];
    line(g, [[33, 42], [87, 42]], 'rgba(255,207,90,.85)', 11);
    line(g, [[33, 18], [33, 66]], 'rgba(138,224,112,.8)', 11);
    rows.forEach((w, r) => [...w].forEach((ch, c) => { g.fillStyle = INK; g.fillText(ch, 33 + c * 13.5, 18 + r * 12); }));
  },
  lines: g => {
    rrect(g, 24, 6, 72, 72, 8, '#3a2618');
    const cell = 14.4, P = (c, r) => [24 + c * cell + cell / 2, 6 + r * cell + cell / 2];
    const rib = (pts, col) => { line(g, pts.map(([c, r]) => P(c, r)), col, 7); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    rib([[0, 0], [0, 3], [2, 3]], '#ff6a4a'); rib([[1, 0], [4, 0], [4, 2]], '#ffd23a'); rib([[1, 1], [3, 1], [3, 2]], '#4ab0ff'); rib([[0, 4], [4, 4], [4, 3]], '#5ad06a');
    for (const [c, r, col] of [[0, 0, '#ff6a4a'], [2, 3, '#ff6a4a'], [1, 0, '#ffd23a'], [4, 2, '#ffd23a'], [1, 1, '#4ab0ff'], [3, 2, '#4ab0ff'], [0, 4, '#5ad06a'], [4, 3, '#5ad06a']]) { const [x, y] = P(c, r); circ(g, x, y, 5.6, col); }
  },
  foam: g => {
    rrect(g, 26, 4, 68, 76, 10, '#2a1a0e');
    const C = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) { circ(g, 33 + c * 11 + (r % 2 ? 5.5 : 0), 12 + r * 9.5, 5.2, C[(r * 3 + c * 2) % 5], INK, 1.5); }
    g.setLineDash([3, 4]); line(g, [[60, 66], [76, 38]], 'rgba(255,241,214,.8)', 2); g.setLineDash([]);
    g.beginPath(); g.moveTo(50, 66); g.lineTo(70, 66); g.lineTo(66, 78); g.lineTo(54, 78); g.closePath(); g.fillStyle = '#fff8ec'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    circ(g, 60, 62, 5.2, '#4ab0ff', INK, 1.5);
  },
  blast: g => {
    // a tray of macarons with a steam rocket
    rrect(g, 18, 6, 84, 72, 10, '#3a2618');
    const C = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0'];
    const mac = (x, y, c) => { ell(g, x, y + 3, 8, 5, c, INK, 1.5); rrect(g, x - 8, y - 1, 16, 3, 1.5, '#fff1d6', null); ell(g, x, y - 3, 8, 5, c, INK, 1.5); ell(g, x - 3, y - 4.5, 2.5, 1.2, 'rgba(255,255,255,.6)', null); };
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (!(r === 1 && c === 2)) mac(30 + c * 15, 18 + r * 16, C[(r * 2 + c * 3) % 5]);
    rrect(g, 52, 28, 16, 11, 4, '#fff1d6', INK, 1.5); line(g, [[56, 33], [64, 33]], '#ff5a4a', 3);
    ell(g, 72, 33, 4, 2.5, 'rgba(255,248,236,.8)', null); ell(g, 78, 32, 3, 2, 'rgba(255,248,236,.55)', null);
  },
  gulp: g => {
    // the café floor with the grinder hole swallowing a cup
    rrect(g, 10, 6, 100, 72, 10, '#6a4428');
    for (let y = 18; y < 78; y += 12) line(g, [[11, y], [109, y]], '#5a3820', 1.5);
    circ(g, 60, 46, 22, '#c8ccd4', INK, 2.5); circ(g, 60, 46, 19, '#120a04', null);
    for (let a = 0; a < 3; a++) line(g, [[60, 46], [60 + Math.cos(a * 2.1) * 13, 46 + Math.sin(a * 2.1) * 13]], 'rgba(200,204,212,.45)', 3);
    circ(g, 66, 40, 7, '#fff1d6', INK, 1.5); circ(g, 66, 40, 4.5, '#6a3a1a', null);
    for (const [x, y] of [[24, 22], [96, 26], [30, 66], [92, 62], [20, 44]]) ell(g, x, y, 3, 4.2, '#3a2010', INK, 1);
    ell(g, 96, 46, 9, 9, '#ff8ad0', INK, 1.5); circ(g, 96, 46, 3, '#6a4428', INK, 1);
  },
  sprinkle: g => {
    // a sprinkle heart in a frame, a belt round it, a syrup bottle riding it
    rrect(g, 22, 4, 76, 76, 6, '#4a3020');
    rrect(g, 30, 12, 60, 60, 3, '#2a1a0e', null);
    const heart = ['.XX.XX.', 'XPPXPPX', 'XPPPPPX', '.XPPPX.', '..XPX..', '...X...'];
    heart.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') rrect(g, 35 + c * 7.2, 20 + r * 7.2, 6, 6, 2, ch === 'X' ? '#ff5a4a' : '#ff8ad0', null); }));
    rrect(g, 44, 63, 14, 15, 4, '#4ab0ff', INK, 1.5); rrect(g, 48, 58, 6, 6, 1, '#4ab0ff', INK, 1.5);
    line(g, [[51, 62], [62, 50]], '#4ab0ff', 3);
  },
  push: g => {
    // a counter with coloured doors and pastry boxes
    rrect(g, 18, 8, 84, 68, 6, '#3a2618');
    rrect(g, 40, 4, 24, 6, 2, '#ff5a4a', INK, 1.5); rrect(g, 98, 30, 6, 22, 2, '#4ab0ff', INK, 1.5); rrect(g, 24, 74, 22, 6, 2, '#5ad06a', INK, 1.5);
    const bx = (x, y, w, h, c) => { rrect(g, x, y, w, h, 4, c, INK, 2); line(g, [[x + w / 2, y + 1], [x + w / 2, y + h - 1]], 'rgba(255,248,236,.85)', 2.5); line(g, [[x + 1, y + h / 2], [x + w - 1, y + h / 2]], 'rgba(255,248,236,.85)', 2.5); };
    bx(24, 14, 30, 16, '#ff5a4a'); bx(58, 14, 16, 30, '#ffd23a'); bx(78, 30, 16, 16, '#4ab0ff'); bx(24, 34, 16, 34, '#5ad06a'); bx(44, 50, 30, 16, '#ffd23a');
    rrect(g, 60, 52, 10, 12, 2, '#fff1d6', INK, 1);
  },
  sand: g => {
    // a jar of coloured sugar with a block falling in
    rrect(g, 30, 4, 60, 76, 10, '#2a1a0e');
    const C = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff'];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) { const top = 44 + Math.abs(6 - x) * .8; const py = 44 + y * 4.4; if (py < top) continue; g.fillStyle = C[((y >> 1) + (x > 6 ? 1 : 0)) % 4]; g.fillRect(32 + x * 4.4, py, 4.4, 4.4); }
    g.setLineDash([3, 3]); line(g, [[32, 26], [88, 26]], '#ff6a4a', 1.5); g.setLineDash([]);
    for (const [x, y] of [[0, 0], [1, 0], [1, 1]]) rrect(g, 52 + x * 8, 8 + y * 8, 8, 8, 1.5, '#ff8ad0', INK, 1.2);
    for (let k = 0; k < 6; k++) { g.fillStyle = '#ff8ad0'; g.fillRect(56 + (k % 3) * 3, 30 + k * 2.4, 2, 2); }
  },
  memo: g => {
    const back = (x, y) => { circ(g, x, y, 15, '#b8241a', INK, 2.5); circ(g, x, y, 11, null, '#f2c03a', 2); };
    const face = (x, y) => { circ(g, x, y, 15, '#fff8ec', INK, 2.5); };
    back(28, 24); face(60, 24); back(92, 24); face(28, 60); back(60, 60); back(92, 60);
    g.save(); g.translate(48, 10); drawDuck(g, 24, true); g.restore();
    g.save(); g.translate(16, 47); drawDuck(g, 24, true); g.restore();
  },
  brain: g => {
    g.font = '900 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = INK; g.strokeText('π', 44, 44); g.fillStyle = '#f2c03a'; g.fillText('π', 44, 44);
    g.font = 'italic 900 40px Georgia, serif'; g.strokeText('e', 80, 46); g.fillStyle = '#7ad0ff'; g.fillText('e', 80, 46);
  },
};
// King Quackers: the gold duck with a little crown.
function drawKing(g, size) {
  g.save(); g.translate(0, size * 0.18); drawDuck(g, size * 0.82, true); g.restore();
  const k = size / 96; g.save(); g.scale(k, k);
  g.beginPath(); g.moveTo(26, 26); g.lineTo(30, 6); g.lineTo(38, 18); g.lineTo(44, 2); g.lineTo(50, 18); g.lineTo(58, 6); g.lineTo(62, 26); g.closePath();
  g.fillStyle = '#ffd23a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.beginPath(); g.arc(44, 17, 4, 0, 7); g.fillStyle = '#d63a2a'; g.fill(); g.restore();
}
export function kingPic(size = 96) { return snap('king:' + size, size, size, g => drawKing(g, size)); }
// A coffee bean, the star of every level. Grey when not earned yet.
export function beanPic(size = 24, got = true) {
  return snap('bean:' + size + got, size, size, g => {
    g.scale(size / 24, size / 24);
    ell(g, 12, 12, 7.5, 10, got ? '#7a4424' : 'rgba(255,255,255,.18)', got ? INK : 'rgba(0,0,0,.35)', 2, .5);
    g.beginPath(); g.moveTo(9, 4.5); g.bezierCurveTo(14, 9, 9, 15, 15, 19.5); g.strokeStyle = got ? '#2a140a' : 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.stroke();
    if (got) { g.beginPath(); g.ellipse(8.5, 8, 1.6, 3, .5, 0, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); }
  });
}
// A little cup of whatever is brewing, for the coffee merge tiles.
export function cupPic(fill, size = 40, gold = false) {
  return snap('cup:' + fill + size + gold, size, size, g => {
    g.scale(size / 40, size / 40);
    g.beginPath(); g.arc(30, 22, 6, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.strokeStyle = gold ? '#ffe27a' : '#fff8ec'; g.lineWidth = 2.4; g.stroke();
    rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], gold ? '#ffd23a' : '#fff8ec');
    g.fillStyle = fill; g.fillRect(10, 15, 18, 5);
    rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], null);
    for (const x of [14, 20]) line(g, [[x, 9], [x + 2, 6], [x, 3]], 'rgba(255,255,255,.7)', 1.6);
  });
}

export function tilePic(id) {
  return snap('tile:' + id, 120, 84, g => (TILES[id] || TILES.sudoku)(g), SCENE);
}

// ---- the café: a little room that fills up with what she buys in the Duck Shop ----
// Drawn at 360x140. Friends and Dacius stand in it as <img> tags on top (see shop.js).
export const DECOR = [
  { id: 'plant', name: 'Potted plant', cost: 8 },
  { id: 'clock', name: 'Wall clock', cost: 10 },
  { id: 'rug', name: 'Cozy rug', cost: 12 },
  { id: 'lights', name: 'String lights', cost: 14 },
  { id: 'board', name: 'Chalkboard menu', cost: 16 },
  { id: 'shelf', name: 'Duck shelf', cost: 20 },
  { id: 'neon', name: 'Neon RAGE sign', cost: 25 },
  { id: 'machine', name: 'Golden espresso machine', cost: 30 },
];
const DRAW_DECOR = {
  plant: g => {
    for (const [a, l] of [[-1.1, 22], [-0.6, 26], [0, 28], [0.6, 25], [1.1, 21]]) ell(g, 215 + Math.sin(a) * l * .55, 84 - Math.cos(a) * l * .7, 5, 11, '#3aa030', INK, 1.6, a);
    ell(g, 214, 72, 4, 9, '#6ad050', null, 0, -0.3);
    g.beginPath(); g.moveTo(204, 86); g.lineTo(226, 86); g.lineTo(222, 106); g.lineTo(208, 106); g.closePath(); g.fillStyle = '#d8643a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    rrect(g, 202, 83, 26, 6, 2, '#e8784a');
  },
  clock: g => { circ(g, 122, 30, 13, '#fff8ec', INK, 2.4); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line(g, [[122 + Math.cos(a) * 10, 30 + Math.sin(a) * 10], [122 + Math.cos(a) * 11.5, 30 + Math.sin(a) * 11.5]], INK, 1.4); } line(g, [[122, 30], [122, 22]], INK, 2); line(g, [[122, 30], [128, 33]], '#e8402a', 2); },
  rug: g => { ell(g, 120, 124, 82, 12, '#c0402a', INK, 2); ell(g, 120, 124, 66, 8, '#f2c03a', null); ell(g, 120, 124, 50, 5.5, '#c0402a', null); },
  lights: g => {
    g.beginPath(); g.moveTo(0, 6); for (let x = 0; x <= 360; x += 40) g.quadraticCurveTo(x + 20, 18, x + 40, 6); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    const cols = ['#ffe23a', '#ff6ab0', '#5ad8ff', '#8ae070', '#ff9a3a'];
    for (let x = 10, k = 0; x < 360; x += 20, k++) { const y = 6 + 12 * Math.sin(((x % 40) / 40) * Math.PI) * .75 + 3; circ(g, x, y, 5, 'rgba(255,240,180,.25)', null); ell(g, x, y, 2.6, 3.6, cols[k % 5], INK, 1.2); }
  },
  board: g => { rrect(g, 148, 20, 52, 42, 3, '#2a4a3a', '#7a5032', 4); g.fillStyle = '#fff8ec'; g.font = '900 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('MENU', 174, 33); for (const [y, w] of [[41, 34], [48, 28], [55, 32]]) line(g, [[174 - w / 2, y], [174 + w / 2, y]], 'rgba(255,248,236,.75)', 1.6); },
  shelf: g => { rrect(g, 96, 64, 50, 5, 1.5, '#8a5a32'); for (const x of [100, 116, 132]) { g.save(); g.translate(x, 50); drawDuck(g, 15, x === 116 ? 'pink' : x === 132 ? false : true); g.restore(); } },
  neon: g => {
    rrect(g, 252, 18, 92, 34, 8, 'rgba(20,6,10,.55)', INK, 2);
    g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,80,140,.35)'; g.strokeText('RAGE', 298, 36);
    g.lineWidth = 2.4; g.strokeStyle = '#ff5a9a'; g.strokeText('RAGE', 298, 36); g.fillStyle = '#ffd0e4'; g.fillText('RAGE', 298, 36);
  },
  machine: g => { rrect(g, 300, 58, 40, 26, 4, '#f2c03a', INK, 2); rrect(g, 306, 62, 28, 9, 2, '#ffe9a0', INK, 1.4); rrect(g, 316, 72, 8, 6, 1, '#4a2614', INK, 1.2); circ(g, 335, 66, 2.4, '#e8402a', null); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(303, 60, 3, 20); },
};
function cafeRoom(g) {
  g.fillStyle = '#7a5440'; g.fillRect(0, 0, 360, 104);
  for (let x = 0; x < 360; x += 24) { g.fillStyle = x % 48 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.04)'; g.fillRect(x, 0, 24, 78); }
  g.fillStyle = '#5a3a2a'; g.fillRect(0, 78, 360, 26); g.fillStyle = '#4a2e20'; g.fillRect(0, 78, 360, 3);
  g.fillStyle = '#8a5a3a'; g.fillRect(0, 104, 360, 36);
  for (let x = -20; x < 380; x += 36) line(g, [[x, 104], [x - 14, 140]], 'rgba(0,0,0,.18)', 1.4);
  line(g, [[0, 104], [360, 104]], INK, 2);
  rrect(g, 18, 18, 70, 52, 4, '#2a3a5a', '#e8d4b4', 4);
  g.fillStyle = '#ffe27a'; for (const [x, y] of [[30, 30], [62, 26], [74, 44], [44, 50]]) g.fillRect(x, y, 2, 2);
  circ(g, 72, 32, 6, '#fff6c8', null);
  line(g, [[53, 18], [53, 70]], '#e8d4b4', 3); line(g, [[18, 44], [88, 44]], '#e8d4b4', 3);
  rrect(g, 268, 84, 86, 40, 4, '#6a3a22', INK, 2); rrect(g, 264, 80, 94, 7, 2, '#c08a5a', INK, 2);
  rrect(g, 276, 94, 70, 22, 3, '#7a4a2e', null);
}
export function cafePic(own = []) {
  const key = 'cafe:' + DECOR.filter(d => own.includes(d.id)).map(d => d.id).join(',');
  return snap(key, 360, 140, g => {
    cafeRoom(g);
    for (const d of ['rug', 'clock', 'board', 'shelf', 'plant', 'neon', 'machine', 'lights']) if (own.includes(d)) DRAW_DECOR[d](g);
  }, { ...SCENE, size: 110 });
}
// One decor item on its own, for its shop button (a window onto that corner of the café).
const DECOR_BOX = { plant: [190, 54, 50, 56], clock: [100, 10, 44, 40], rug: [30, 100, 180, 40], lights: [0, 0, 120, 30], board: [140, 12, 68, 56], shelf: [90, 40, 62, 34], neon: [246, 12, 104, 46], machine: [292, 50, 56, 40] };
export function decorPic(id, w = 72, h = 54) {
  return snap(`decor:${id}:${w}`, w, h, g => {
    const [x, y, bw, bh] = DECOR_BOX[id], k = Math.min(w / bw, h / bh);
    g.fillStyle = '#7a5440'; g.fillRect(0, 0, w, h);
    g.translate((w - bw * k) / 2, (h - bh * k) / 2); g.scale(k, k); g.translate(-x, -y);
    if (id === 'rug') { g.fillStyle = '#8a5a3a'; g.fillRect(0, 100, 360, 40); }
    DRAW_DECOR[id](g);
  }, { ...SCENE, size: 110 });
}
// Pour Decisions mug colours from the Duck Shop. All light, so every drink still stands out.
export const MUGS = [
  { id: 'cream', name: 'Classic cream', cost: 0, c: '#fff8ec' },
  { id: 'mint', name: 'Mint', cost: 8, c: '#ddf6e8' },
  { id: 'blush', name: 'Blush pink', cost: 8, c: '#ffe2ee' },
  { id: 'sky', name: 'Sky blue', cost: 10, c: '#dcecff' },
  { id: 'lemon', name: 'Lemon', cost: 10, c: '#fff4c2' },
  { id: 'lilac', name: 'Lilac', cost: 12, c: '#ece2ff' },
  { id: 'gold', name: 'Gold rim', cost: 20, c: '#fff3d0', rim: '#f2b632' },
];
export function mugPic(id, size = 54) {
  const m = MUGS.find(x => x.id === id) || MUGS[0];
  return snap(`mugskin:${id}:${size}`, size, size, g => {
    g.scale(size / 54, size / 54);
    g.beginPath(); g.arc(40, 28, 8, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = m.c; g.lineWidth = 2.6; g.stroke();
    rrect(g, 10, 10, 28, 36, [4, 4, 12, 12], m.c, m.rim || INK, 3);
    rrect(g, 14, 30, 20, 12, [2, 2, 8, 8], '#8a4a24', null);
    rrect(g, 14, 22, 20, 7, 2, '#f2b632', null);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(13, 13, 3, 28);
  });
}
