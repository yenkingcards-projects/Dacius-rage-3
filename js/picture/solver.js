// Picture Rage logic: clues from a picture, a line solver, and the next step Rage can show.
// A line is an array of -1 (unknown), 0 (empty) or 1 (filled).

export function runs(cells) {
  const out = []; let n = 0;
  for (const v of cells) { if (v === 1) n++; else if (n) { out.push(n); n = 0; } }
  if (n) out.push(n);
  return out;
}
export function cluesOf(sol, w, h) {
  const rows = [], cols = [];
  for (let y = 0; y < h; y++) rows.push(runs(sol.slice(y * w, y * w + w)));
  for (let x = 0; x < w; x++) { const c = []; for (let y = 0; y < h; y++) c.push(sol[y * w + x]); cols.push(runs(c)); }
  return { rows, cols };
}

// Every cell that is the same in all ways the clue fits the line. null if nothing fits.
export function lineSolve(clue, line) {
  const L = line.length, k = clue.length;
  const pf = [0], pe = [0];
  for (let i = 0; i < L; i++) { pf.push(pf[i] + (line[i] === 1)); pe.push(pe[i] + (line[i] === 0)); }
  const anyFilled = (a, b) => pf[b] - pf[a] > 0, anyEmpty = (a, b) => pe[b] - pe[a] > 0;
  const memo = new Map();
  const moves = (pos, j) => {
    const out = [], len = clue[j];
    for (let s = pos; s + len <= L; s++) {
      if (anyFilled(pos, s)) break;
      if (anyEmpty(s, s + len)) continue;
      if (s + len < L && line[s + len] === 1) continue;
      out.push([s, s + len < L ? s + len + 1 : L]);
    }
    return out;
  };
  const F = (pos, j) => {
    const key = pos * 64 + j;
    if (memo.has(key)) return memo.get(key);
    let r = false;
    if (j === k) r = !anyFilled(pos, L);
    else for (const [, next] of moves(pos, j)) if (F(next, j + 1)) { r = true; break; }
    memo.set(key, r); return r;
  };
  if (!F(0, 0)) return null;
  const canFill = new Uint8Array(L), canEmpty = new Uint8Array(L), seen = new Set();
  const stack = [[0, 0]];
  while (stack.length) {
    const [pos, j] = stack.pop(), key = pos * 64 + j;
    if (seen.has(key)) continue; seen.add(key);
    if (j === k) { for (let i = pos; i < L; i++) canEmpty[i] = 1; continue; }
    const len = clue[j];
    for (const [s, next] of moves(pos, j)) {
      if (!F(next, j + 1)) continue;
      for (let i = pos; i < s; i++) canEmpty[i] = 1;
      for (let i = s; i < s + len; i++) canFill[i] = 1;
      if (s + len < L) canEmpty[s + len] = 1;
      stack.push([next, j + 1]);
    }
  }
  const out = new Array(L);
  for (let i = 0; i < L; i++) out[i] = canFill[i] && !canEmpty[i] ? 1 : canEmpty[i] && !canFill[i] ? 0 : -1;
  return out;
}

const rowIdx = (w, y) => Array.from({ length: w }, (_, x) => y * w + x);
const colIdx = (w, h, x) => Array.from({ length: h }, (_, y) => y * w + x);
export function lines(w, h, clues) {
  const out = [];
  for (let y = 0; y < h; y++) out.push({ kind: 'row', n: y, clue: clues.rows[y], idx: rowIdx(w, y) });
  for (let x = 0; x < w; x++) out.push({ kind: 'col', n: x, clue: clues.cols[x], idx: colIdx(w, h, x) });
  return out;
}

// Solve by lines only. Returns { state, solved, steps }.
export function solve(w, h, clues, start) {
  const state = start ? start.slice() : new Array(w * h).fill(-1), all = lines(w, h, clues);
  let changed = true, steps = 0;
  while (changed) {
    changed = false;
    for (const ln of all) {
      const res = lineSolve(ln.clue, ln.idx.map(i => state[i]));
      if (!res) return { state, solved: false, broken: true, steps };
      ln.idx.forEach((i, k) => { if (res[k] !== -1 && state[i] === -1) { state[i] = res[k]; changed = true; } });
    }
    steps++;
  }
  return { state, solved: state.every(v => v !== -1), steps };
}

// The one line where logic gives the most new squares right now.
export function nextStep(w, h, clues, state) {
  let best = null;
  for (const ln of lines(w, h, clues)) {
    const res = lineSolve(ln.clue, ln.idx.map(i => state[i]));
    if (!res) continue;
    const cells = [];
    ln.idx.forEach((i, k) => { if (res[k] !== -1 && state[i] === -1) cells.push({ i, v: res[k] }); });
    const fills = cells.filter(c => c.v === 1).length;
    if (cells.length && (!best || fills > best.fills || (fills === best.fills && cells.length > best.cells.length))) best = { ...ln, cells, fills };
  }
  return best;
}
