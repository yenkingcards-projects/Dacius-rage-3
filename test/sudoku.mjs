// Headless checks for the Rage Doku engine: node test/sudoku.mjs
import { LEVELS, generate, countSolutions, grade, solve, easiestBox, topTwo, candidates, PEERS } from '../js/sudoku/engine.js';
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } };
const valid = s => { for (let i = 0; i < 81; i++) for (const p of PEERS[i]) if (s[i] === s[p]) return false; return s.every(v => v >= 1 && v <= 9); };
const N = +(process.argv[2] || 6);
for (const L of LEVELS) {
  const times = [], grades = [], counts = [];
  for (let k = 0; k < N; k++) {
    const t0 = performance.now();
    const p = generate(L.id, 1000 + k * 31);
    times.push(performance.now() - t0);
    ok(valid(p.solution), `${L.id} solution valid`);
    ok(countSolutions(p.givens) === 1, `${L.id} unique`);
    ok(p.givens.every((v, i) => !v || v === p.solution[i]), `${L.id} givens match solution`);
    ok(String(solve(p.givens)) === String(Uint8Array.from(p.solution)), `${L.id} solve() matches`);
    grades.push(p.grade); counts.push(p.count);
    ok(p.grade >= L.minLevel, `${L.id} grade ${p.grade} >= ${L.minLevel}`);
    // determinism
    if (k === 0) ok(JSON.stringify(generate(L.id, 1000)) === JSON.stringify(p), `${L.id} same seed, same puzzle`);
  }
  const avg = times.reduce((a, b) => a + b) / N;
  console.log(L.id.padEnd(6), 'grades', grades.join(''), 'givens', counts.join(','), 'avg ms', avg.toFixed(0), 'max ms', Math.max(...times).toFixed(0));
}
// hints
const p = generate('warm', 42), board = p.givens.slice();
const e = easiestBox(board, p.solution);
ok(e && board[e.cell] === 0 && e.digit === p.solution[e.cell], 'easiestBox gives a right answer');
for (let i = 0; i < 81; i++) if (!board[i]) { const t = topTwo(board, p.solution, i); ok(t.includes(p.solution[i]) && t[0] !== t[1], 'topTwo has the right digit'); }
// solving by repeatedly taking the easiest box finishes a warm puzzle
let b = p.givens.slice(), steps = 0;
for (;;) { const s = easiestBox(b, p.solution); if (!s) break; b[s.cell] = s.digit; steps++; }
ok(String(b) === String(p.solution), 'hint chain solves the puzzle');
console.log(fail ? `${fail} failures` : 'all engine checks passed');
process.exit(fail ? 1 : 0);
