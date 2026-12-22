// Pastry Push engine: pastry boxes sit on a counter with coloured doors in its edge. Drag a box
// around; when it reaches a door of its own colour that it fits through, it slides out.
// Taped boxes can't move until enough other boxes have gone. Clear the counter.
// Levels are built backwards: boxes come in through their doors one at a time and wander to a
// spot, so taking them out in the reverse order always works (kept in L.order for Rage and tests).
import { rng, hash } from '../rng.js';
import { tune } from '../ramp.js';

export const COLORS = ['#ff5a4a', '#ffd23a', '#5ad06a', '#4ab0ff', '#ff8ad0', '#b48aff'];
const CFG = {
  decaf: { w: 5, h: 6, boxes: [6, 7], colors: 3, posts: 0, tape: 0, big: 0.3 },
  drip: { w: 6, h: 7, boxes: [9, 10], colors: 4, posts: 1, tape: 0, big: 0.4 },
  double: { w: 6, h: 8, boxes: [11, 13], colors: 4, posts: 2, tape: 2, big: 0.45 },
  rage: { w: 7, h: 8, boxes: [14, 16], colors: 5, posts: 3, tape: 3, big: 0.5 },
};
// Level 30: a bigger counter, more boxes, more pillars and taped boxes that have to wait.
const HARD = {
  decaf: { w: 6, h: 7, boxes: [9, 11], colors: 4, posts: 1, tape: 1, big: 0.4 },
  drip: { w: 6, h: 8, boxes: [12, 14], colors: 4, posts: 2, tape: 2, big: 0.45 },
  double: { w: 7, h: 8, boxes: [14, 16], colors: 5, posts: 3, tape: 3, big: 0.5 },
  rage: { w: 7, h: 9, boxes: [17, 19], colors: 5, posts: 4, tape: 5, big: 0.55 },
};
export const cfg = (d, lv = 1) => tune(CFG, HARD, d, lv);
const SHAPES = [[1, 1], [1, 2], [2, 1], [2, 2], [1, 3], [3, 1]];

// Is the box (size w x h) free at (x, y)? others: boxes still on the counter (skip index i).
export function free(L, boxes, gone, i, x, y, w, h) {
  if (x < 0 || y < 0 || x + w > L.w || y + h > L.h) return false;
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (L.posts.includes(yy * L.w + xx)) return false;
  for (let j = 0; j < boxes.length; j++) {
    if (j === i || gone[j]) continue; const b = boxes[j];
    if (x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + h) return false;
  }
  return true;
}
// The door a box at (x, y) can leave by, or -1. A door is { side: 'top'|'bottom'|'left'|'right', at, len, c }.
export function exitAt(L, b, x, y) {
  for (let k = 0; k < L.doors.length; k++) {
    const d = L.doors[k]; if (d.c !== b.c) continue;
    if (d.side === 'top' && y === 0 && x >= d.at && x + b.w <= d.at + d.len) return k;
    if (d.side === 'bottom' && y + b.h === L.h && x >= d.at && x + b.w <= d.at + d.len) return k;
    if (d.side === 'left' && x === 0 && y >= d.at && y + b.h <= d.at + d.len) return k;
    if (d.side === 'right' && x + b.w === L.w && y >= d.at && y + b.h <= d.at + d.len) return k;
  }
  return -1;
}
// Every spot box i can slide to from where it is (one square at a time), as [x, y] with steps.
export function reach(L, boxes, gone, i, from = [boxes[i].x, boxes[i].y]) {
  const b = boxes[i], key = (x, y) => y * 64 + x, seen = new Map([[key(...from), 0]]), q = [from], out = [];
  while (q.length) {
    const [x, y] = q.shift(), s = seen.get(key(x, y)); out.push([x, y, s]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (seen.has(key(nx, ny)) || !free(L, boxes, gone, i, nx, ny, b.w, b.h)) continue;
      seen.set(key(nx, ny), s + 1); q.push([nx, ny]);
    }
  }
  return out;
}
// Can box i leave now (by sliding around), counting tape? Returns the spot it leaves from, or null.
export const taped = (b, out) => (b.tape || 0) > out;
export function way(L, boxes, gone, i, out) {
  if (taped(boxes[i], out)) return null;
  for (const [x, y] of reach(L, boxes, gone, i)) if (exitAt(L, boxes[i], x, y) >= 0) return [x, y];
  return null;
}
// Replay the answer: each box in L.order can reach a door of its colour in turn.
export function check(L) {
  const boxes = L.boxes.map(b => ({ ...b })), gone = boxes.map(() => false);
  let out = 0;
  for (const i of L.order) { if (!way(L, boxes, gone, i, out)) return false; gone[i] = true; out++; }
  return out === boxes.length;
}

export function makeLevel(d, lv) {
  const C = cfg(d, lv);
  for (let tryN = 0; ; tryN++) {
    const r = rng(hash(`push:${d}:${lv}:${tryN}`)), W = C.w, H = C.h, R = n => (r() * n) | 0;
    // doors: one or two per colour, spread around the edge without overlapping
    const doors = [], taken = { top: [], bottom: [], left: [], right: [] };
    const sides = ['top', 'bottom', 'left', 'right'];
    for (let c = 0; c < C.colors; c++) for (let k = 0; k < (c < 2 || r() < .4 ? 2 : 1); k++) {
      for (let t = 0; t < 30; t++) {
        const side = sides[R(4)], span = side === 'top' || side === 'bottom' ? W : H;
        const len = 1 + R(Math.min(3, span - 1)), at = R(span - len + 1);
        if (taken[side].some(([a, l]) => at < a + l + 1 && a < at + len + 1)) continue;
        taken[side].push([at, len]); doors.push({ side, at, len, c }); break;
      }
    }
    const L = { w: W, h: H, doors, posts: [], boxes: [] };
    // posts: counter pillars away from the edge
    for (let k = 0; k < C.posts; k++) { const x = 1 + R(W - 2), y = 1 + R(H - 2), i = y * W + x; if (!L.posts.includes(i)) L.posts.push(i); }
    const want = C.boxes[0] + R(C.boxes[1] - C.boxes[0] + 1), gone = [];
    for (let t = 0; t < 800 && L.boxes.length < want; t++) {
      const door = doors[R(doors.length)];
      let [w, h] = r() < C.big ? SHAPES[1 + R(SHAPES.length - 1)] : [1, 1];
      const along = door.side === 'top' || door.side === 'bottom' ? w : h;
      if (along > door.len) { [w, h] = [1, 1]; }
      // start in the doorway
      let x, y;
      const off = R(door.len - (door.side === 'top' || door.side === 'bottom' ? w : h) + 1);
      if (door.side === 'top') { x = door.at + off; y = 0; } else if (door.side === 'bottom') { x = door.at + off; y = H - h; }
      else if (door.side === 'left') { x = 0; y = door.at + off; } else { x = W - w; y = door.at + off; }
      const b = { x, y, w, h, c: door.c, tape: 0 }, i = L.boxes.length;
      L.boxes.push(b); gone.push(false);
      if (!free(L, L.boxes, gone, i, x, y, w, h)) { L.boxes.pop(); gone.pop(); continue; }
      // wander in: any reachable spot at least 2 slides in, not resting on a door it could leave by
      const spots = reach(L, L.boxes, gone, i).filter(([sx, sy, s]) => s >= 2 && exitAt(L, b, sx, sy) < 0);
      if (!spots.length) { L.boxes.pop(); gone.pop(); continue; }
      const far = spots.filter(s => s[2] >= 3);
      const pool = far.length && r() < .7 ? far : spots, [sx, sy] = pool[R(pool.length)];
      b.x = sx; b.y = sy;
    }
    if (L.boxes.length < C.boxes[0] && tryN < 40) continue;
    // she takes them out last-in first-out
    L.order = L.boxes.map((_, i) => i).reverse();
    // tape: a box that leaves k-th may wait for up to k others
    if (C.tape) {
      const can = L.order.map((i, k) => [i, k]).filter(([, k]) => k >= 2);
      for (let t = 0; t < C.tape && can.length; t++) { const [i, k] = can.splice(R(can.length), 1)[0]; L.boxes[i].tape = Math.min(3, 1 + R(k)); }
    }
    if (!check(L) && tryN < 40) continue;
    L.par = L.boxes.length + Math.ceil(L.boxes.length / 3);
    return L;
  }
}
