// Triple Treat engine: café treats stacked in layers on the counter. A treat is free when nothing
// on a higher layer sits over it. Tap free treats into the 7-spot tray; three of a kind clear.
// Levels are built from a play order: treats are taken off one free treat at a time, and kinds are
// handed out along that order with only a few kinds "open" at once, so playing that order never
// needs more than 6 tray spots. check() replays it to prove every level can be won.
import { rng, hash, shuffle } from '../rng.js';
import { tune } from '../ramp.js';

export const TRAY = 7;
export const KINDS = ['croissant', 'donut', 'muffin', 'cookie', 'macaron', 'cupcake', 'roll', 'cake', 'pretzel', 'cherry', 'bean', 'duck'];
const CFG = {
  decaf: { cols: 5, rows: 5, layers: 2, fill: 0.85, kinds: 6, open: 2, n: 30 },
  drip: { cols: 5, rows: 6, layers: 3, fill: 0.8, kinds: 8, open: 2, n: 45 },
  double: { cols: 6, rows: 6, layers: 3, fill: 0.85, kinds: 10, open: 3, n: 54 },
  rage: { cols: 6, rows: 7, layers: 4, fill: 0.8, kinds: 12, open: 3, n: 66 },
};
// Level 30: deeper stacks, more kinds of treat, so the tray fills up unless you plan ahead.
const HARD = {
  decaf: { cols: 6, rows: 6, layers: 3, kinds: 9, n: 51 },
  drip: { cols: 6, rows: 7, layers: 4, kinds: 11, n: 69 },
  double: { cols: 7, rows: 7, layers: 4, kinds: 12, n: 81 },
  rage: { cols: 7, rows: 8, layers: 5, kinds: 12, n: 93 },
};
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);

// Tile A sits over tile B when it is higher and the two squares overlap (positions in half tiles).
export const over = (a, b) => a.z > b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
export const isFree = (tiles, gone, i) => !gone[i] && !tiles.some((t, j) => j !== i && !gone[j] && over(t, tiles[i]));
export const freeList = (tiles, gone) => tiles.map((_, i) => i).filter(i => isFree(tiles, gone, i));

// Put a treat in the tray: it joins the others of its kind. Three in a row clear.
// Returns { tray, cleared } (cleared: the kind that cleared, or null).
export function addTray(tray, k) {
  const t = tray.slice(), at = t.lastIndexOf(k);
  if (at >= 0) t.splice(at + 1, 0, k); else t.push(k);
  if (t.filter(x => x === k).length >= 3) return { tray: t.filter(x => x !== k), cleared: k, at: at >= 0 ? at - 1 : t.length - 3 };
  return { tray: t, cleared: null };
}

export function makeLevel(d, lv) {
  const C = cfg(d, lv), r = rng(hash(`treat:${d}:${lv}`));
  const want = C.n;
  // spots on each layer: layer z sits half a tile in on odd layers, so stacks look like little hills
  let tiles = [];
  for (let z = 0; z < C.layers; z++) {
    const off = z % 2, cols = C.cols - off, rows = C.rows - off, keep = C.fill - z * 0.12;
    for (let y = 0; y < rows; y++) for (let x = 0; x < Math.ceil(cols / 2); x++) {
      if (r() > keep) continue;
      // mirror left and right so the counter looks neat
      const a = { x: x * 2 + off, y: y * 2 + off, z }, bx = (cols - 1 - x) * 2 + off;
      tiles.push(a); if (bx !== a.x) tiles.push({ x: bx, y: a.y, z });
    }
  }
  // a top treat needs something under it, or it floats
  tiles = tiles.filter(t => t.z === 0 || tiles.some(u => u.z === t.z - 1 && Math.abs(u.x - t.x) < 2 && Math.abs(u.y - t.y) < 2));
  // trim from the top layers down to a multiple of 3 near the target size
  while (tiles.length > want || tiles.length % 3) {
    const top = tiles.map((t, i) => i).filter(i => !tiles.some(u => over(u, tiles[i])));
    tiles.splice(top[(r() * top.length) | 0], 1);
  }
  tiles.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  // the play order: take off a random free treat each time
  const gone = tiles.map(() => false), order = [];
  for (let s = 0; s < tiles.length; s++) {
    const f = freeList(tiles, gone), i = f[(r() * f.length) | 0];
    order.push(i); gone[i] = true;
  }
  // kinds along the order, at most C.open kinds waiting in the tray at once
  const kinds = shuffle(KINDS.slice(0, C.kinds), r), kindOf = new Array(tiles.length);
  const openK = [], need = {}; let next = 0, sum = 0;
  order.forEach((i, s) => {
    const rem = order.length - s, canOpen = openK.length < C.open && sum + 3 <= rem;
    let k;
    if (openK.length && (!canOpen || r() < 0.45)) k = openK[(r() * openK.length) | 0];
    else {
      k = kinds[next++ % kinds.length];
      for (let t = 0; openK.includes(k) && t < kinds.length; t++) k = kinds[next++ % kinds.length];
      openK.push(k); need[k] = 3; sum += 3;
    }
    kindOf[i] = k; sum--;
    if (--need[k] === 0) openK.splice(openK.indexOf(k), 1);
  });
  tiles.forEach((t, i) => { t.k = kindOf[i]; });
  let w = 0, h = 0; for (const t of tiles) { w = Math.max(w, t.x + 2); h = Math.max(h, t.y + 2); }
  return { tiles, order, w, h };
}
// Play the level in an order and say if it clears without the tray filling up.
export function check(L, order = L.order) {
  const gone = L.tiles.map(() => false);
  let tray = [];
  for (const i of order) {
    if (!isFree(L.tiles, gone, i)) return false;
    gone[i] = true; tray = addTray(tray, L.tiles[i].k).tray;
    if (tray.length >= TRAY) return false;
  }
  return !tray.length && gone.every(Boolean);
}
// For Rage: the kind to finish, and which treats on the counter finish it (top-most first).
export function rush(L, gone, tray) {
  const count = {}; for (const k of tray) count[k] = (count[k] || 0) + 1;
  let k = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  if (!k) { const f = freeList(L.tiles, gone); if (!f.length) return null; k = L.tiles[f[0]].k; }
  const have = count[k] || 0;
  const pickIdx = L.tiles.map((t, i) => i).filter(i => !gone[i] && L.tiles[i].k === k).sort((a, b) => L.tiles[b].z - L.tiles[a].z).slice(0, 3 - have);
  return { k, take: pickIdx, have };
}
