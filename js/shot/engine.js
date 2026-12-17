// Espresso Yourself engine: slide the counter and matching coffees merge into the next one up.
// A board is an array of N*N cells, each null or { id, t } where t is the tier (1 = Bean).
export const TIERS = [null,
  { name: 'Bean', c: '#d9b384' }, { name: 'Grounds', c: '#b07a4a' }, { name: 'Espresso', c: '#7a4424' },
  { name: 'Cortado', c: '#c0602e' }, { name: 'Latte', c: '#f3e0b8' }, { name: 'Mocha', c: '#8a4a3a' },
  { name: 'Frappe', c: '#f2b632' }, { name: 'Affogato', c: '#fff4dc' }, { name: 'Cold Brew', c: '#4a8ae0' },
  { name: 'Coffee Pot', c: '#d84a80' }, { name: 'Golden Rage Mug', c: '#ffd23a' },
];
export const DIFF_SET = {
  decaf: lv => ({ N: 5, target: Math.min(7, 4 + ((lv - 1) / 3 | 0)), p2: .08 }),
  drip: lv => ({ N: 4, target: Math.min(7, 5 + ((lv - 1) / 3 | 0)), p2: .1 }),
  double: lv => ({ N: 4, target: Math.min(8, 6 + ((lv - 1) / 4 | 0)), p2: .15 }),
  rage: lv => ({ N: 4, target: Math.min(8, 7 + ((lv - 1) / 5 | 0)), p2: .25 }),
};
// cell index of the k-th cell in line l, counting from the edge the tiles slide toward
function at(dir, l, k, N) {
  if (dir === 'left') return l * N + k;
  if (dir === 'right') return l * N + (N - 1 - k);
  if (dir === 'up') return k * N + l;
  return (N - 1 - k) * N + l;
}
// Returns { grid, moved, slides: [{id, to, gone}], merged: [id], best }
export function slide(grid, N, dir) {
  const out = new Array(N * N).fill(null), slides = [], merged = [];
  let moved = false, best = 0;
  for (let l = 0; l < N; l++) {
    let w = 0, last = null, lastAt = -1;
    for (let k = 0; k < N; k++) {
      const i = at(dir, l, k, N), tl = grid[i];
      if (!tl) continue;
      if (last && !last.m && last.t === tl.t) {
        last.t++; last.m = true; merged.push(last.id);
        slides.push({ id: tl.id, to: lastAt, gone: true });
        best = Math.max(best, last.t); moved = true;
      } else {
        const to = at(dir, l, w++, N), nt = { id: tl.id, t: tl.t };
        out[to] = nt; last = nt; lastAt = to;
        slides.push({ id: tl.id, to, gone: false });
        if (to !== i) moved = true;
      }
    }
  }
  for (const c of out) if (c) delete c.m;
  return { grid: out, moved, slides, merged, best };
}
export function canMove(grid, N) {
  for (let i = 0; i < N * N; i++) {
    if (!grid[i]) return true;
    const x = i % N;
    if (x < N - 1 && grid[i + 1] && grid[i + 1].t === grid[i].t) return true;
    if (i + N < N * N && grid[i + N] && grid[i + N].t === grid[i].t) return true;
  }
  return false;
}
export function spawn(grid, nextId, p2, r = Math.random) {
  const open = []; grid.forEach((c, i) => { if (!c) open.push(i); });
  if (!open.length) return -1;
  const i = open[(r() * open.length) | 0];
  grid[i] = { id: nextId, t: r() < p2 ? 2 : 1 };
  return i;
}
export const topTier = grid => grid.reduce((m, c) => Math.max(m, c ? c.t : 0), 0);
// Moves a good player needs, used for beans: each new tile adds about 1.1 beans of coffee.
export const parMoves = target => Math.ceil((1 << (target - 1)) / 1.1 * 1.25) + 4;
