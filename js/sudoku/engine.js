// Rage Doku engine: no DOM here, so the test harness can run it in Node.
// A grid is 81 numbers, 0 = empty. Candidates are 9-bit masks (bit d-1 = digit d).
import { rng, shuffle } from '../rng.js';

export const ALL = 0x1ff;
export const POP = new Uint8Array(512);
for (let m = 1; m < 512; m++) POP[m] = POP[m >> 1] + (m & 1);
export const bit = d => 1 << (d - 1);
export const digits = m => { const out = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d); return out; };
const lowDigit = m => 32 - Math.clz32(m & -m);

export const ROW = i => (i / 9) | 0, COL = i => i % 9, BOX = i => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);
// 27 units: rows 0-8, columns 9-17, boxes 18-26.
export const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push([...Array(9)].map((_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push([...Array(9)].map((_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) UNITS.push([...Array(9)].map((_, k) => (((b / 3) | 0) * 3 + ((k / 3) | 0)) * 9 + (b % 3) * 3 + (k % 3)));
export const PEERS = [], SEES = new Uint8Array(81 * 81);
for (let i = 0; i < 81; i++) {
  const s = new Set();
  for (const u of [UNITS[ROW(i)], UNITS[9 + COL(i)], UNITS[18 + BOX(i)]]) for (const j of u) if (j !== i) s.add(j);
  PEERS.push([...s]);
  for (const j of s) SEES[i * 81 + j] = 1;
}

// ---- brute-force solver: counts solutions up to `limit` ----
export function countSolutions(g, limit = 2, out = null) {
  const grid = Uint8Array.from(g), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
  const empties = [];
  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (!v) { empties.push(i); continue; }
    const b = bit(v), r = ROW(i), c = COL(i), x = BOX(i);
    if ((rows[r] | cols[c] | boxes[x]) & b) return 0;
    rows[r] |= b; cols[c] |= b; boxes[x] |= b;
  }
  let count = 0;
  const rec = () => {
    let best = -1, bestMask = 0, bestN = 10;
    for (const i of empties) {
      if (grid[i]) continue;
      const m = ALL & ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]), n = POP[m];
      if (!n) return;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
    }
    if (best < 0) { count++; if (out && count === 1) out.set(grid); return; }
    const r = ROW(best), c = COL(best), x = BOX(best);
    for (let m = bestMask; m; m &= m - 1) {
      const b = m & -m;
      grid[best] = lowDigit(b); rows[r] |= b; cols[c] |= b; boxes[x] |= b;
      rec();
      grid[best] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[x] &= ~b;
      if (count >= limit) return;
    }
  };
  rec();
  return count;
}
export function solve(g) { const out = new Uint8Array(81); return countSolutions(g, 1, out) ? out : null; }

// A random full grid.
export function makeFull(r) {
  const grid = new Uint8Array(81), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
  const rec = i => {
    if (i === 81) return true;
    const ro = ROW(i), c = COL(i), x = BOX(i), m = ALL & ~(rows[ro] | cols[c] | boxes[x]);
    for (const d of shuffle(digits(m), r)) {
      const b = bit(d);
      grid[i] = d; rows[ro] |= b; cols[c] |= b; boxes[x] |= b;
      if (rec(i + 1)) return true;
      grid[i] = 0; rows[ro] &= ~b; cols[c] &= ~b; boxes[x] &= ~b;
    }
    return false;
  };
  rec(0);
  return grid;
}

// ---- candidates from a board (only the numbers that are there) ----
export function candidates(board) {
  const cand = new Uint16Array(81);
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    let used = 0;
    for (const p of PEERS[i]) if (board[p]) used |= bit(board[p]);
    cand[i] = ALL & ~used;
  }
  return cand;
}

// ---- human-style solver, used to grade puzzles and to find hints ----
// Level 1: singles. Level 2: locked candidates, pairs. Level 3: triples, X-wing, XY-wing. 4: needs more.
function findSingle(grid, cand) {
  for (let i = 0; i < 81; i++) if (!grid[i] && POP[cand[i]] === 1) return { cell: i, digit: lowDigit(cand[i]), kind: 'naked' };
  for (let u = 0; u < 27; u++) {
    const cells = UNITS[u];
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      let at = -1, n = 0, placed = false;
      for (const i of cells) { if (grid[i] === d) { placed = true; break; } if (!grid[i] && cand[i] & b) { at = i; n++; } }
      if (!placed && n === 1) return { cell: at, digit: d, kind: 'hidden', unit: u };
    }
  }
  return null;
}
function combos(arr, n, start = 0, pick = [], out = []) {
  if (pick.length === n) { out.push(pick.slice()); return out; }
  for (let k = start; k < arr.length; k++) { pick.push(arr[k]); combos(arr, n, k + 1, pick, out); pick.pop(); }
  return out;
}
function elim(cand, i, mask) { if (cand[i] & mask) { cand[i] &= ~mask; return true; } return false; }

function lockedCandidates(grid, cand) {
  let ch = false;
  for (let b = 0; b < 9; b++) {
    const box = UNITS[18 + b];
    for (let d = 1; d <= 9; d++) {
      const m = bit(d), at = box.filter(i => !grid[i] && cand[i] & m);
      if (at.length < 2) continue;
      const r = ROW(at[0]), c = COL(at[0]);
      if (at.every(i => ROW(i) === r)) for (const i of UNITS[r]) if (BOX(i) !== b) ch = elim(cand, i, m) || ch;
      if (at.every(i => COL(i) === c)) for (const i of UNITS[9 + c]) if (BOX(i) !== b) ch = elim(cand, i, m) || ch;
    }
  }
  if (ch) return true;
  for (let u = 0; u < 18; u++) {
    for (let d = 1; d <= 9; d++) {
      const m = bit(d), at = UNITS[u].filter(i => !grid[i] && cand[i] & m);
      if (at.length < 2) continue;
      const b = BOX(at[0]);
      if (at.every(i => BOX(i) === b)) for (const i of UNITS[18 + b]) if (!at.includes(i)) ch = elim(cand, i, m) || ch;
    }
  }
  return ch;
}
function nakedSubset(grid, cand, n) {
  let ch = false;
  for (const cells of UNITS) {
    const open = cells.filter(i => !grid[i] && POP[cand[i]] >= 2 && POP[cand[i]] <= n);
    if (open.length < n) continue;
    for (const set of combos(open, n)) {
      let u = 0; for (const i of set) u |= cand[i];
      if (POP[u] !== n) continue;
      for (const i of cells) if (!grid[i] && !set.includes(i)) ch = elim(cand, i, u) || ch;
      if (ch) return true;
    }
  }
  return ch;
}
function hiddenSubset(grid, cand, n) {
  for (const cells of UNITS) {
    const open = cells.filter(i => !grid[i]);
    const free = []; for (let d = 1; d <= 9; d++) if (!cells.some(i => grid[i] === d)) free.push(d);
    if (free.length <= n) continue;
    for (const ds of combos(free, n)) {
      let m = 0; for (const d of ds) m |= bit(d);
      const at = open.filter(i => cand[i] & m);
      if (at.length !== n) continue;
      if (!ds.every(d => at.some(i => cand[i] & bit(d)))) continue;
      let ch = false;
      for (const i of at) if (cand[i] & ~m) { cand[i] &= m; ch = true; }
      if (ch) return true;
    }
  }
  return false;
}
function xWing(grid, cand) {
  for (let d = 1; d <= 9; d++) {
    const m = bit(d);
    for (const [base, cross, pos] of [[0, 9, COL], [9, 0, ROW]]) {
      const lines = [];
      for (let k = 0; k < 9; k++) {
        const at = UNITS[base + k].filter(i => !grid[i] && cand[i] & m);
        if (at.length === 2) lines.push([k, pos(at[0]), pos(at[1])]);
      }
      for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
        const A = lines[a], B = lines[b];
        if (A[1] !== B[1] || A[2] !== B[2]) continue;
        let ch = false;
        for (const p of [A[1], A[2]]) for (const i of UNITS[cross + p]) {
          const line = base === 0 ? ROW(i) : COL(i);
          if (line !== A[0] && line !== B[0] && !grid[i]) ch = elim(cand, i, m) || ch;
        }
        if (ch) return true;
      }
    }
  }
  return false;
}
function xyWing(grid, cand) {
  for (let p = 0; p < 81; p++) {
    if (grid[p] || POP[cand[p]] !== 2) continue;
    const wings = PEERS[p].filter(i => !grid[i] && POP[cand[i]] === 2 && POP[cand[i] & cand[p]] === 1);
    for (let a = 0; a < wings.length; a++) for (let b = a + 1; b < wings.length; b++) {
      const x = wings[a], y = wings[b], cx = cand[x], cy = cand[y];
      if ((cx & cand[p]) === (cy & cand[p])) continue;
      const z = cx & cy & ~cand[p];
      if (POP[z] !== 1) continue;
      let ch = false;
      for (let i = 0; i < 81; i++) if (i !== x && i !== y && !grid[i] && SEES[i * 81 + x] && SEES[i * 81 + y]) ch = elim(cand, i, z) || ch;
      if (ch) return true;
    }
  }
  return false;
}

export function grade(puzzle) {
  const grid = Uint8Array.from(puzzle), cand = candidates(grid);
  let level = 1;
  for (;;) {
    let open = 0;
    for (let i = 0; i < 81; i++) if (!grid[i]) { open++; if (!cand[i]) return { level: 4, solved: false, broken: true }; }
    if (!open) return { level, solved: true };
    const s = findSingle(grid, cand);
    if (s) {
      grid[s.cell] = s.digit; cand[s.cell] = 0;
      for (const p of PEERS[s.cell]) cand[p] &= ~bit(s.digit);
      continue;
    }
    if (lockedCandidates(grid, cand) || nakedSubset(grid, cand, 2) || hiddenSubset(grid, cand, 2)) { level = Math.max(level, 2); continue; }
    if (nakedSubset(grid, cand, 3) || hiddenSubset(grid, cand, 3) || xWing(grid, cand) || xyWing(grid, cand)) { level = 3; continue; }
    return { level: 4, solved: false };
  }
}

// The easiest box to fill next on her board (wrong numbers already taken out by the caller).
export function easiestBox(board, solution) {
  const cand = candidates(board);
  const s = findSingle(board, cand);
  if (s && solution[s.cell] === s.digit) return { ...s, cand: cand[s.cell] };
  // no single right now: the empty box with the fewest candidates
  let best = -1;
  for (let i = 0; i < 81; i++) if (!board[i] && (best < 0 || POP[cand[i]] < POP[cand[best]])) best = i;
  return best < 0 ? null : { cell: best, digit: solution[best], kind: 'fewest', cand: cand[best] };
}

// Two guesses for a box: the right one plus the likeliest wrong one, in random order.
export function topTwo(board, solution, i, r = Math.random) {
  const cand = candidates(board)[i], right = solution[i];
  const others = digits(cand & ~bit(right));
  const pool = others.length ? others : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d !== right);
  const wrong = pool[(r() * pool.length) | 0];
  return r() < .5 ? [right, wrong] : [wrong, right];
}

// ---- puzzle generator ----
export const LEVELS = [
  { id: 'chill', name: 'Chill', ducks: 2, maxLevel: 1, minLevel: 1, target: [38, 41], accept: 42 },
  { id: 'warm', name: 'Warm', ducks: 3, maxLevel: 1, minLevel: 1, target: [30, 32], accept: 34 },
  { id: 'spicy', name: 'Spicy', ducks: 5, maxLevel: 2, minLevel: 2, target: [22, 22], accept: 30 },
  { id: 'rage', name: 'Full Rage', ducks: 8, maxLevel: 3, minLevel: 3, target: [17, 17], accept: 30 },
];
export const levelById = id => LEVELS.find(l => l.id === id) || LEVELS[0];

export function generate(levelId, seed) {
  const L = levelById(levelId);
  let fallback = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const r = rng((seed + attempt * 7919) >>> 0);
    // Full Rage: if logic-only puzzles keep missing, the last tries may need one deeper trick.
    const cap = L.minLevel >= 3 && attempt >= 50 ? 4 : L.maxLevel;
    const sol = makeFull(r), puz = Uint8Array.from(sol);
    const target = L.target[0] + ((r() * (L.target[1] - L.target[0] + 1)) | 0);
    let givens = 81;
    const pairs = shuffle([...Array(41)].map((_, i) => i), r);
    for (const i of pairs) {
      if (givens <= target) break;
      const j = 80 - i, both = i !== j;
      const a = puz[i], b = puz[j];
      puz[i] = 0; puz[j] = 0;
      const ok = countSolutions(puz) === 1 && (cap >= 4 || grade(puz).level <= cap);
      if (ok) givens -= both ? 2 : 1;
      else { puz[i] = a; puz[j] = b; }
    }
    const g = grade(puz).level;
    const out = { level: L.id, seed, givens: Array.from(puz), solution: Array.from(sol), grade: g, count: givens };
    if (g >= L.minLevel && g <= cap && givens <= L.accept) return out;
    if (!fallback || Math.abs(g - L.minLevel) < Math.abs(fallback.grade - L.minLevel)) fallback = out;
  }
  return fallback;
}
