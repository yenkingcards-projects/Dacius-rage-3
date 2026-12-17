// Brain Rage question makers. Every question is generated so the answer comes out clean,
// with wrong choices built from the usual slips. Questions are plain data (saved mid-round).
// Levels: w = Warm-up, c = Classic, b = Brainy.

export const LEVELS = [
  { id: 'w', name: 'Warm-up', cls: 'chill', ducks: 1 },
  { id: 'c', name: 'Classic', cls: 'warm', ducks: 2 },
  { id: 'b', name: 'Brainy', cls: 'spicy', ducks: 3 },
];
export const levelById = id => LEVELS.find(l => l.id === id) || LEVELS[0];
export const ROUND = 10;

// ---- little helpers ----
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pk = (r, a) => a[Math.floor(r() * a.length)];
const nz = (r, a, b) => { let v = 0; while (!v) v = ri(r, a, b); return v; };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const M = n => n < 0 ? '−' + -n : String(n); // real minus sign
export const fr = (a, b) => `<span class="fr"><b>${a}</b><b>${b}</b></span>`;
const sup = (s, p) => `${s}<sup>${p}</sup>`;
const rt = s => `√<span class="ov">${s}</span>`;
// "3x + 5", "x − 2", "−x"
function lin(a, b, v = 'x') {
  const t = a === 1 ? v : a === -1 ? '−' + v : M(a) + v;
  return b ? `${t} ${b > 0 ? '+' : '−'} ${Math.abs(b)}` : t;
}
const signed = n => (n < 0 ? ' − ' : ' + ') + Math.abs(n);

// Turn an answer and some wrong tries into 4 shuffled choices.
function mc(r, ans, wrong, more) {
  const out = [String(ans)];
  for (const w of wrong) { const s = String(w); if (out.length < 4 && !out.includes(s)) out.push(s); }
  let guard = 0;
  while (out.length < 4 && more && guard++ < 60) { const s = String(more()); if (!out.includes(s)) out.push(s); }
  const n = Number(ans);
  for (let k = 1; out.length < 4 && Number.isFinite(n) && k < 20; k++) for (const d of [k, -k]) { const s = String(n + d); if (out.length < 4 && !out.includes(s)) out.push(s); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return { choices: out, ans: out.indexOf(String(ans)) };
}
const near = (r, n, spread = 3) => () => n + nz(r, -spread, spread);

// ---- Numbers ----
const PRIMES = []; for (let n = 2; n < 400; n++) if (PRIMES.every(p => n % p)) PRIMES.push(n);
const isPrime = n => PRIMES.includes(n);
const smallFactor = n => PRIMES.find(p => n % p === 0);

function mult(lv, r) {
  const [a, b] = lv === 'w' ? [ri(r, 2, 9), ri(r, 2, 9)] : lv === 'c' ? [ri(r, 6, 12), ri(r, 6, 12)] : [ri(r, 12, 25), ri(r, 3, 9)];
  const p = a * b, tens = a - a % 10;
  return { topic: 'Times tables', q: `${a} × ${b} = ?`, key: true, a: p, meta: { a, b },
    why: `${a} × ${b} = ${p}`,
    step: lv === 'b' && tens ? `${a} × ${b} = ${tens} × ${b} + ${a - tens} × ${b} = ${tens * b} + ${(a - tens) * b}` : `${b} groups of ${a}. Start from ${a} × ${b - 1} = ${a * (b - 1)}, then add ${a}.` };
}
function prime(lv, r) {
  const max = { w: 50, c: 100, b: 200 }[lv];
  const ps = PRIMES.filter(p => p >= 11 && p < max), cs = [];
  for (let n = 21; n < max; n += 2) if (n % 5 && !isPrime(n)) cs.push(n);
  const p = pk(r, ps), wrong = [];
  while (wrong.length < 3) { const c = pk(r, cs); if (!wrong.includes(c)) wrong.push(c); }
  const c0 = wrong[0], f = smallFactor(c0);
  return { topic: 'Primes', q: 'Which one is prime?', ...mc(r, p, wrong), meta: { p },
    why: `${p} has no factors but 1 and itself. ${c0} = ${f} × ${c0 / f}.`, step: 'Try dividing each one by 3, 7, 11 and 13.' };
}
function sqroot(lv, r) {
  if (lv === 'w') { const n = ri(r, 3, 15); return { topic: 'Square roots', q: `${rt(n * n)} = ?`, ...mc(r, n, [n + 1, n - 1, n * 2, Math.round(n * n / 2)]), why: `${n} × ${n} = ${n * n}`, step: `Which number times itself makes ${n * n}?` }; }
  if (lv === 'c') {
    const a = ri(r, 2, 6), b = pk(r, [2, 3, 5, 6, 7]);
    const f = (x, y) => `${x}${rt(y)}`;
    return { topic: 'Square roots', q: `Simplify ${rt(a * a * b)}`, ...mc(r, f(a, b), [f(b, a), f(a * a, b), f(a + 1, b), f(a, b + 1)]),
      why: `${a * a * b} = ${a * a} × ${b}, and ${rt(a * a)} = ${a}`, step: `Find the biggest square that divides ${a * a * b}.` };
  }
  const n = ri(r, 2, 10);
  return { topic: 'Cube roots', q: `∛${n * n * n} = ?`, ...mc(r, n, [n + 1, n - 1, n * n, 3 * n]), why: `${n} × ${n} × ${n} = ${n ** 3}`, step: `Which number times itself 3 times makes ${n ** 3}?` };
}
function pairCoprime(r, lo, hi) { let m, n; do { m = ri(r, lo, hi); n = ri(r, lo, hi); } while (m === n || gcd(m, n) !== 1); return [m, n]; }
function gcf(lv, r) {
  const g = lv === 'w' ? ri(r, 2, 6) : lv === 'c' ? ri(r, 4, 15) : ri(r, 12, 36);
  const [m, n] = pairCoprime(r, 2, lv === 'w' ? 6 : lv === 'c' ? 9 : 11), A = g * m, B = g * n;
  return { topic: 'Greatest common factor', q: `GCF of ${A} and ${B}?`, ...mc(r, g, [g * 2, Math.floor(g / 2) || g + 2, g * Math.min(m, n), Math.abs(A - B)], near(r, g, 4)), meta: { A, B, g },
    why: `${A} = ${g} × ${m} and ${B} = ${g} × ${n}`, step: `Both are divisible by ${smallFactor(g)}. Start there.` };
}
function lcd(lv, r) {
  const k = lv === 'w' ? ri(r, 1, 3) : lv === 'c' ? ri(r, 2, 6) : ri(r, 3, 8);
  const [p, q] = pairCoprime(r, 2, lv === 'b' ? 7 : 5), a = k * p, b = k * q, l = k * p * q;
  const num = d => { let n; do n = ri(r, 1, d - 1); while (gcd(n, d) !== 1); return n; };
  return { topic: 'Least common denominator', q: `LCD of ${fr(num(a), a)} and ${fr(num(b), b)}?`, ...mc(r, l, [a * b, l * 2, a + b, Math.max(a, b)], near(r, l, 6)), meta: { a, b, l },
    why: k > 1 ? `${a} = ${k} × ${p} and ${b} = ${k} × ${q}, so the LCD is ${k} × ${p} × ${q} = ${l}` : `${a} and ${b} share no factors, so the LCD is ${a} × ${b} = ${l}`,
    step: `List multiples of ${Math.max(a, b)} until one divides by ${Math.min(a, b)}.` };
}
function factor(lv, r) {
  const pool = lv === 'w' ? [2, 3, 5] : lv === 'c' ? [2, 3, 5, 7] : [2, 3, 5, 7, 11];
  const cnt = lv === 'w' ? ri(r, 2, 3) : lv === 'c' ? ri(r, 3, 4) : ri(r, 4, 5);
  const fs = []; for (let i = 0; i < cnt; i++) fs.push(pk(r, pool));
  const show = list => { const c = {}; list.forEach(p => { c[p] = (c[p] || 0) + 1; }); return Object.keys(c).map(Number).sort((x, y) => x - y).map(p => c[p] > 1 ? sup(p, c[p]) : p).join(' × '); };
  const N = fs.reduce((x, y) => x * y, 1);
  const swap = () => { const f = fs.slice(), i = ri(r, 0, f.length - 1); f[i] = pk(r, pool.filter(p => p !== f[i])); return show(f); };
  return { topic: 'Prime factors', q: `Prime factorization of ${N}?`, ...mc(r, show(fs), [swap(), show([...fs, 2]), swap()], swap), meta: { N, fs },
    why: `${show(fs)} = ${N}`, step: `${N} ÷ ${smallFactor(N)} = ${N / smallFactor(N)}. Keep dividing by primes.` };
}

// ---- Algebra ----
function solveX(lv, r) {
  if (lv === 'w') { const a = ri(r, 2, 5), x = ri(r, 2, 9); return { topic: 'Solve for x', q: `${a * x} = ${a}x`, key: true, a: x, meta: { L: [0, a * x], R: [a, 0] }, why: `Divide both sides by ${a}: x = ${x}`, step: `Divide both sides by ${a}.` }; }
  if (lv === 'c') {
    const a = ri(r, 2, 7), x = nz(r, -5, 10), b = nz(r, -9, 12), c = a * x + b;
    return { topic: 'Solve for x', q: `${lin(a, b)} = ${M(c)}`, key: true, a: x, meta: { L: [a, b], R: [0, c] },
      why: `${a}x = ${M(c - b)}, so x = ${M(x)}`, step: `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on both sides.` };
  }
  const x = nz(r, -6, 9); let a, c; do { a = ri(r, 2, 9); c = ri(r, 1, 8); } while (a === c);
  const b = nz(r, -12, 12), d = a * x + b - c * x;
  return { topic: 'Solve for x', q: `${lin(a, b)} = ${lin(c, d)}`, key: true, a: x, meta: { L: [a, b], R: [c, d] },
    why: `${a - c}x = ${M(d - b)}, so x = ${M(x)}`, step: `Subtract ${c === 1 ? '' : c}x from both sides, then get the numbers on one side.` };
}
function slope(lv, r) {
  if (lv === 'w') {
    const m = nz(r, -5, 5), b = nz(r, -9, 9), askM = r() < .5, ans = askM ? m : b;
    return { topic: 'Slope and intercept', q: `y = ${lin(m, b)}. What is the ${askM ? 'slope' : 'y-intercept'}?`, ...mc(r, M(ans), [M(askM ? b : m), M(-ans), M(ans + 1), M(ans - 1)]),
      why: `In y = mx + b, m is the slope and b is the y-intercept.`, step: 'Match it to y = mx + b.' };
  }
  if (lv === 'c') {
    const m = nz(r, -4, 4), x1 = ri(r, -3, 3), dx = ri(r, 1, 4), y1 = ri(r, -5, 5), x2 = x1 + dx, y2 = y1 + m * dx;
    return { topic: 'Slope', q: `Slope of the line through (${M(x1)}, ${M(y1)}) and (${M(x2)}, ${M(y2)})?`, ...mc(r, M(m), [M(-m), M(m + 1), M(m - 1), M(m * 2)]),
      why: `(${M(y2)} − ${M(y1)}) ÷ (${M(x2)} − ${M(x1)}) = ${M(m * dx)} ÷ ${dx} = ${M(m)}`, step: 'Slope = change in y ÷ change in x.' };
  }
  const m = nz(r, -5, 5), x0 = nz(r, -4, 4), y0 = ri(r, -8, 8), b = y0 - m * x0;
  return { topic: 'Line through a point', q: `A line has slope ${M(m)} and goes through (${M(x0)}, ${M(y0)}). Find b in y = mx + b.`, ...mc(r, M(b), [M(y0 + m * x0), M(-b), M(b + m), M(b - m)], () => M(b + nz(r, -4, 4))),
    why: `${M(y0)} = ${M(m)} × ${M(x0)} + b, so b = ${M(b)}`, step: `Put x = ${M(x0)} and y = ${M(y0)} into y = ${M(m)}x + b.` };
}
function quad(lv, r) {
  let p, q;
  do {
    if (lv === 'w') { p = ri(r, 1, 6); q = ri(r, 1, 6); }
    else if (lv === 'c') { p = nz(r, -6, 6); q = ri(r, 1, 8); }
    else { p = nz(r, -9, 9); q = nz(r, -9, 9); }
  } while (p === q);
  const s = p + q, prod = p * q;
  const eq = `x² ${s ? (s > 0 ? '− ' : '+ ') + (Math.abs(s) === 1 ? '' : Math.abs(s)) + 'x ' : ''}${prod > 0 ? '+ ' : '− '}${Math.abs(prod)} = 0`;
  const pair = (u, v) => { const [lo, hi] = u < v ? [u, v] : [v, u]; return `x = ${M(lo)} or ${M(hi)}`; };
  return { topic: 'Roots of a quadratic', q: eq, ...mc(r, pair(p, q), [pair(-p, -q), pair(-p, q), pair(p, -q)], () => pair(p + nz(r, -2, 2), q)), meta: { p, q },
    why: `It factors as (x ${p > 0 ? '−' : '+'} ${Math.abs(p)})(x ${q > 0 ? '−' : '+'} ${Math.abs(q)})`, step: `Find two numbers that multiply to ${M(prod)} and add to ${M(s)}.` };
}
function vertex(lv, r) {
  const up = lv !== 'b', h = lv === 'w' ? ri(r, 1, 3) : nz(r, -4, 4), k = ri(r, -6, 6);
  const b = up ? -2 * h : 2 * h, c = up ? h * h + k : k - h * h;
  const f = `y = ${up ? '' : '−'}x² ${b > 0 ? '+' : '−'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}x${c ? signed(c) : ''}`;
  const pt = (x, y) => `(${M(x)}, ${M(y)})`;
  return { topic: up ? 'Minimum point' : 'Maximum point', q: `Where is the ${up ? 'lowest' : 'highest'} point of ${f}?`, fig: { kind: 'parab', s: up ? 1 : -1, h, k },
    ...mc(r, pt(h, k), [pt(-h, k), pt(h, -k || k + 2), pt(h, c), pt(k, h)], () => pt(h + nz(r, -2, 2), k)),
    why: `x = −b ÷ 2a = ${M(h)}, then y = ${M(k)}`, step: `The turning point is at x = −b ÷ (2a) = ${M(-b)} ÷ ${up ? 2 : -2}.` };
}

// ---- Triangles and trig ----
const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]];
function soh(lv, r) {
  if (lv === 'w') {
    const [o, a, h] = pk(r, [[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17]]), fn = pk(r, ['sin', 'cos', 'tan']);
    const R = { sin: fr(o, h), cos: fr(a, h), tan: fr(o, a) };
    return { topic: 'SOHCAHTOA', q: `${fn} A = ?`, fig: { kind: 'tri', v: o, h: a, hyp: h, ang: 'A' }, ...mc(r, R[fn], [R.sin, R.cos, R.tan, fr(h, o), fr(h, a)]),
      why: `SOH CAH TOA: ${fn} = ${{ sin: 'opposite ÷ hypotenuse', cos: 'adjacent ÷ hypotenuse', tan: 'opposite ÷ adjacent' }[fn]}`, step: 'Opposite is across from A. Hypotenuse is the long side.' };
  }
  if (lv === 'c') {
    const H = 2 * ri(r, 2, 10), half = H / 2, askOpp = r() < .5;
    const ans = askOpp ? String(half) : `${half}${rt(3)}`;
    return { topic: 'Special triangles', q: `The hypotenuse is ${H} and angle A is 30°. Find the side marked x.`, fig: { kind: 'tri', v: askOpp ? 'x' : '', h: askOpp ? '' : 'x', hyp: H, ang: '30°' },
      ...mc(r, ans, askOpp ? [`${half}${rt(3)}`, H, `${half}${rt(2)}`] : [half, `${H}${rt(3)}`, `${half}${rt(2)}`]),
      why: askOpp ? `sin 30° = 1/2, so x = ${H} × 1/2 = ${half}` : `cos 30° = √3/2, so x = ${H} × √3/2 = ${half}√3`, step: askOpp ? 'Opposite = hypotenuse × sin 30°.' : 'Adjacent = hypotenuse × cos 30°.' };
  }
  const k = ri(r, 1, 6), kind = pk(r, ['30', '60', '45']);
  const fig = kind === '45' ? { kind: 'tri', v: k, h: k, hyp: '', ang: 'A' } : kind === '30' ? { kind: 'tri', v: k, h: `${k}${rt(3)}`, hyp: '', ang: 'A' } : { kind: 'tri', v: `${k}${rt(3)}`, h: k, hyp: '', ang: 'A' };
  return { topic: 'Find the angle', q: 'How big is angle A?', fig, ...mc(r, kind + '°', ['30°', '45°', '60°', '90°']),
    why: kind === '45' ? 'Equal legs means tan A = 1, so A = 45°' : `tan A = ${kind === '30' ? '1/√3, so A = 30°' : '√3, so A = 60°'}`, step: 'Work out tan A = opposite ÷ adjacent.' };
}
function pyth(lv, r) {
  const base = lv === 'w' ? [3, 4, 5] : lv === 'c' ? pk(r, TRIPLES.slice(0, 3)) : pk(r, TRIPLES.slice(3));
  const k = lv === 'w' ? ri(r, 1, 4) : lv === 'c' ? ri(r, 1, 2) : 1;
  const [a, b, c] = base.map(x => x * k), askHyp = lv === 'w' || r() < .5;
  return askHyp
    ? { topic: 'Pythagorean theorem', q: `The legs are ${a} and ${b}. Find the hypotenuse.`, fig: { kind: 'tri', v: a, h: b, hyp: '?' }, key: true, a: c, meta: { a, b, c },
      why: `${a}² + ${b}² = ${a * a + b * b} = ${c}²`, step: `${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}. Now take the square root.` }
    : { topic: 'Pythagorean theorem', q: `The hypotenuse is ${c} and one leg is ${a}. Find the other leg.`, fig: { kind: 'tri', v: a, h: '?', hyp: c }, key: true, a: b, meta: { a, b, c },
      why: `${c}² − ${a}² = ${c * c - a * a} = ${b}²`, step: `${c}² − ${a}² = ${c * c} − ${a * a} = ${c * c - a * a}. Now take the square root.` };
}
const TRIGV = { 0: '0', 1: fr(1, 2), 2: fr(rt(2), 2), 3: fr(rt(3), 2), 4: '1' };
function trigName(v) { const k = [0, .5, Math.SQRT1_2, Math.sqrt(3) / 2, 1].findIndex(x => Math.abs(Math.abs(v) - x) < 1e-9); return (v < -1e-9 ? '−' : '') + TRIGV[k]; }
function sines(lv, r) {
  if (lv === 'w') {
    const d = pk(r, [0, 30, 45, 60, 90]), fn = pk(r, ['sin', 'cos']), v = Math[fn](d * Math.PI / 180);
    const ans = trigName(v);
    return { topic: 'Trig values', q: `${fn} ${d}° = ?`, ...mc(r, ans, Object.values(TRIGV).filter(s => s !== ans).sort(() => r() - .5)),
      why: `${fn} ${d}° = ${ans}`, step: 'Picture the 30-60-90 and 45-45-90 triangles with hypotenuse 1.' };
  }
  if (lv === 'c') {
    const [n, dd] = pk(r, [[1, 6], [1, 4], [1, 3], [1, 2], [2, 3], [3, 4], [5, 6], [1, 1], [7, 6], [5, 4], [4, 3], [3, 2]]), fn = pk(r, ['sin', 'cos']);
    const v = Math[fn](n * Math.PI / dd), ans = trigName(v), ang = `${n === 1 ? '' : n}π${dd === 1 ? '' : '/' + dd}`;
    const pool = []; for (const s of ['0', '1', fr(1, 2), fr(rt(2), 2), fr(rt(3), 2)]) { pool.push(s); if (s !== '0') pool.push('−' + s); }
    return { topic: 'Trig values', q: `${fn}(${ang}) = ?`, ...mc(r, ans, [ans.startsWith('−') ? ans.slice(1) : '−' + ans, ...pool.filter(s => s !== ans).sort(() => r() - .5)]),
      why: `${fn}(${ang}) = ${ans}`, step: `${ang} is ${Math.round(n * 180 / dd)}°. Find it on the unit circle.` };
  }
  if (r() < .5) {
    const k = pk(r, [2, 3, 4, 6]), g = gcd(2, k), num = 2 / g, den = k / g;
    const per = (nn, dn) => `${nn === 1 ? '' : nn}π${dn === 1 ? '' : '/' + dn}`;
    return { topic: 'Sine graphs', q: `What is the period of y = sin(${k}x)?`, ...mc(r, per(num, den), [`${k}π`, '2π', per(1, k), per(4, k), 'π']),
      why: `Period = 2π ÷ ${k} = ${per(num, den)}`, step: 'The period of sin(kx) is 2π ÷ k.' };
  }
  const A = ri(r, 2, 9), k = ri(r, 2, 5);
  return { topic: 'Sine graphs', q: `How high does y = ${A} sin(${k}x) reach?`, ...mc(r, A, [k, A * k, 1, A + k]), why: `sin never goes above 1, so the top is ${A} × 1 = ${A}`, step: 'sin(anything) is at most 1.' };
}

// ---- Calculus ----
function limits(lv, r) {
  if (lv === 'w') { const a = ri(r, 1, 4), b = ri(r, 1, 6), v = a * a + a * b; return { topic: 'Limits', q: `lim<sub>x→${a}</sub> (x² + ${b}x) = ?`, ...mc(r, v, [v + 1, a * a + b, a + b, v - a]), why: `Plug in ${a}: ${a * a} + ${a * b} = ${v}`, step: `Nothing breaks at x = ${a}, so plug it in.` }; }
  if (lv === 'c') { const a = ri(r, 2, 9); return { topic: 'Limits', q: `lim<sub>x→${a}</sub> ${fr(`x² − ${a * a}`, `x − ${a}`)} = ?`, ...mc(r, 2 * a, [0, a, a * a, 'Does not exist']), why: `x² − ${a * a} = (x − ${a})(x + ${a}). Cancel, then plug in: ${a} + ${a} = ${2 * a}`, step: `Factor the top: (x − ${a})(x + ${a}).` }; }
  const k = ri(r, 2, 7);
  const L = pk(r, [
    { q: `lim<sub>x→0</sub> ${fr(`sin(${k}x)`, 'x')}`, a: String(k), w: ['0', '1', fr(1, k)], why: `sin(${k}x)/x = ${k} × sin(${k}x)/(${k}x), and sin(u)/u → 1`, step: `Multiply top and bottom by ${k}.` },
    { q: 'lim<sub>n→∞</sub> (1 + 1/n)<sup>n</sup>', a: 'e', w: ['1', '∞', '2'], why: 'That is how e is defined, about 2.718', step: 'This limit has a famous name.' },
    { q: `lim<sub>x→0</sub> ${fr(sup('e', 'x') + ' − 1', 'x')}`, a: '1', w: ['0', 'e', '∞'], why: 'It is the slope of eˣ at 0, which is e⁰ = 1', step: 'This is the derivative of eˣ at x = 0.' },
    { q: `lim<sub>x→0</sub> ${fr('1 − cos x', 'x')}`, a: '0', w: ['1', fr(1, 2), '∞'], why: '1 − cos x shrinks like x²/2, faster than x', step: 'Near 0, 1 − cos x is about x²/2.' },
  ]);
  return { topic: 'Famous limits', q: L.q + ' = ?', ...mc(r, L.a, L.w), why: L.why, step: L.step };
}
function deriv(lv, r) {
  if (lv === 'w') {
    const a = ri(r, 1, 5), n = ri(r, 2, 4), k = ri(r, 1, 3), v = a * n * k ** (n - 1);
    return { topic: 'Derivatives', q: `f(x) = ${a === 1 ? '' : a}${sup('x', n)}. What is f′(${k})?`, ...mc(r, v, [a * k ** n, a * n * k ** n, a * (n - 1) * k ** (n - 1), v + a], near(r, v, 5)),
      why: `f′(x) = ${a * n}${n - 1 === 1 ? 'x' : sup('x', n - 1)}, so f′(${k}) = ${v}`, step: 'Power rule: bring the power down, then lower it by 1.' };
  }
  const a = ri(r, 1, 4), f = `f(x) = x³ − ${3 * a * a === 1 ? '' : 3 * a * a}x`;
  if (lv === 'c') return { topic: 'Max and min', q: `Where does ${f} have a local maximum?`, ...mc(r, `x = −${a}`, [`x = ${a}`, 'x = 0', `x = ${3 * a}`]),
    why: `f′(x) = 3x² − ${3 * a * a} = 0 at x = ±${a}. f″(−${a}) is negative, so x = −${a} is the top.`, step: 'Set f′(x) = 3x² − ' + 3 * a * a + ' equal to 0.' };
  const top = 2 * a ** 3;
  return { topic: 'Max and min', q: `What is the largest value of ${f} on [−${2 * a}, ${a}]?`, ...mc(r, top, [-top, 0, a ** 3, 4 * a ** 3]),
    why: `Check x = −${2 * a}, −${a}, ${a}: f = ${M(-top)}, ${top}, ${M(-top)}. The largest is ${top}.`, step: 'Check the ends of the interval and where f′(x) = 0.' };
}
function integ(lv, r) {
  if (lv === 'w') {
    if (r() < .5) { const c = ri(r, 2, 9), k = ri(r, 2, 6); return { topic: 'Area under a curve', q: `∫<sub>0</sub><sup>${k}</sup> ${c} dx = ?`, fig: { kind: 'area', fn: 'c', p: c, lo: 0, hi: k }, ...mc(r, c * k, [c + k, c * k + c, k], near(r, c * k, 4)), why: `A rectangle ${k} wide and ${c} tall: ${c * k}`, step: 'The area is a rectangle: width × height.' }; }
    const k = 2 * ri(r, 1, 5); return { topic: 'Area under a curve', q: `∫<sub>0</sub><sup>${k}</sup> x dx = ?`, fig: { kind: 'area', fn: 'x', lo: 0, hi: k }, ...mc(r, k * k / 2, [k * k, k, k * k / 4 || 3], near(r, k * k / 2, 4)), why: `A triangle: ½ × ${k} × ${k} = ${k * k / 2}`, step: 'The area is a triangle: ½ × base × height.' };
  }
  if (lv === 'c') {
    if (r() < .5) { const k = pk(r, [3, 6]), v = k ** 3 / 3; return { topic: 'Area under a curve', q: `∫<sub>0</sub><sup>${k}</sup> x² dx = ?`, fig: { kind: 'area', fn: 'x2', lo: 0, hi: k }, ...mc(r, v, [k ** 3, k * k, 2 * k], near(r, v, 6)), why: `x³/3 from 0 to ${k} = ${k ** 3}/3 = ${v}`, step: 'The antiderivative of x² is x³/3.' }; }
    const k = ri(r, 1, 5); return { topic: 'Area under a curve', q: `∫<sub>0</sub><sup>${k}</sup> 3x² dx = ?`, fig: { kind: 'area', fn: 'x3', lo: 0, hi: k }, ...mc(r, k ** 3, [3 * k * k, k ** 3 / 3 % 1 ? k * k : k ** 3 / 3, 6 * k], near(r, k ** 3, 5)), why: `x³ from 0 to ${k} = ${k ** 3}`, step: 'The antiderivative of 3x² is x³.' };
  }
  const k = ri(r, 2, 6), a = ri(r, 2, 9);
  const I = pk(r, [
    { q: `∫<sub>1</sub><sup>e</sup> ${fr(1, 'x')} dx`, fig: { kind: 'area', fn: 'inv', lo: 1, hi: Math.E }, a: '1', w: ['e', 'e − 1', '0'], why: 'ln x from 1 to e: ln e − ln 1 = 1 − 0 = 1', step: 'The antiderivative of 1/x is ln x.' },
    { q: '∫<sub>0</sub><sup>π</sup> sin x dx', fig: { kind: 'area', fn: 'sin', lo: 0, hi: Math.PI }, a: '2', w: ['0', '1', 'π'], why: '−cos x from 0 to π: 1 − (−1) = 2', step: 'The antiderivative of sin x is −cos x.' },
    { q: `∫<sub>0</sub><sup>${k}</sup> (2x + 1) dx`, fig: { kind: 'area', fn: 'lin', lo: 0, hi: k }, a: String(k * k + k), w: [String(k * k), String(2 * k + 1), String(k * k + 1)], why: `x² + x from 0 to ${k} = ${k * k} + ${k} = ${k * k + k}`, step: 'The antiderivative of 2x + 1 is x² + x.' },
    { q: `∫<sub>0</sub><sup>ln ${a}</sup> ${sup('e', 'x')} dx`, fig: { kind: 'area', fn: 'exp', lo: 0, hi: Math.log(a) }, a: String(a - 1), w: [String(a), String(a + 1), 'ln ' + a], why: `eˣ from 0 to ln ${a}: ${a} − 1 = ${a - 1}`, step: 'eˣ is its own antiderivative.' },
  ]);
  return { topic: 'Integrals', q: I.q + ' = ?', fig: I.fig, ...mc(r, I.a, I.w), why: I.why, step: I.step };
}
function diffeq(lv, r) {
  if (lv === 'w') { const c = ri(r, 1, 9); return { topic: 'Differential equations', q: `dy/dx = 2x and y(0) = ${c}. What is y?`, ...mc(r, `y = x² + ${c}`, [`y = 2x² + ${c}`, `y = 2x + ${c}`, `y = x² + ${c + 1}`]), why: `Integrate 2x to get x² + C. y(0) = ${c} makes C = ${c}.`, step: 'Integrate both sides, then use y(0) to find C.' }; }
  if (lv === 'c') {
    let c, k; do { c = ri(r, 2, 9); k = ri(r, 2, 5); } while (c === k);
    const ex = (base, p) => `y = ${base}${sup('e', p)}`;
    return { topic: 'Differential equations', q: `dy/dx = ${k}y and y(0) = ${c}. What is y?`, ...mc(r, ex(c, k + 'x'), [ex(k, c + 'x'), ex(c, 'x'), `y = ${c}${sup('x', k)}`]),
      why: `Growth at rate ${k} means y = C${sup('e', k + 'x')}, and y(0) = ${c} gives C = ${c}.`, step: `Try y = C${sup('e', k + 'x')}.` };
  }
  const a = ri(r, 1, 8);
  return { topic: 'Differential equations', q: `dy/dx = −y and y(0) = ${2 * a}. What is y(ln 2)?`, ...mc(r, a, [2 * a, 4 * a, 0]), why: `y = ${2 * a}${sup('e', '−x')}, and ${sup('e', '−ln 2')} = 1/2, so y = ${a}`, step: `y = ${2 * a}${sup('e', '−x')}. Put in x = ln 2.` };
}

// ---- Math history (hand-checked facts) ----
export const FACTS = [
  { lv: 'w', q: 'π is a circle’s circumference divided by its…', a: 'Diameter', w: ['Radius', 'Area', 'Center'], why: 'π = circumference ÷ diameter, about 3.14159.' },
  { lv: 'w', q: 'Pi Day is on which date?', a: 'March 14', w: ['March 3', 'April 14', 'January 31'], why: '3/14, like 3.14.' },
  { lv: 'w', q: 'Which scientist was born on Pi Day, March 14, 1879?', a: 'Albert Einstein', w: ['Isaac Newton', 'Marie Curie', 'Galileo Galilei'], why: 'Einstein was born in Ulm, Germany, on March 14, 1879.' },
  { lv: 'w', q: 'Who wrote the Elements, the most famous geometry book ever?', a: 'Euclid', w: ['Archimedes', 'Pythagoras', 'Aristotle'], why: 'Euclid wrote it in Alexandria around 300 BC.' },
  { lv: 'w', q: `Euler’s identity: ${sup('e', 'iπ')} + 1 = ?`, a: '0', w: ['1', '−1', 'π'], why: 'It links e, i, π, 1 and 0 in one line.' },
  { lv: 'w', q: 'The golden ratio is about…', a: '1.618', w: ['3.142', '2.718', '1.414'], why: 'The golden ratio is (1 + √5) ÷ 2 ≈ 1.618.' },
  { lv: 'w', q: 'The famous story says young Gauss added 1 + 2 + … + 100 in seconds. What is the sum?', a: '5050', w: ['5000', '10100', '5100'], why: '50 pairs that each make 101: 50 × 101 = 5050.' },
  { lv: 'w', q: 'Coordinates (x, y) are called Cartesian after which mathematician?', a: 'René Descartes', w: ['Blaise Pascal', 'Pierre de Fermat', 'Isaac Newton'], why: 'Descartes published the idea in 1637.' },
  { lv: 'c', q: 'Who first wrote the letter e for 2.718…?', a: 'Leonhard Euler', w: ['John Napier', 'Isaac Newton', 'Jacob Bernoulli'], why: 'Euler started using e for it around 1730.' },
  { lv: 'c', q: 'Who first used the symbol π for the circle number, in 1706?', a: 'William Jones', w: ['Leonhard Euler', 'Archimedes', 'Isaac Newton'], why: 'William Jones used it in 1706, and Euler made it popular.' },
  { lv: 'c', q: 'The integral sign ∫ is a stretched-out version of which letter?', a: 'S, for summa', w: ['I, for integral', 'f, for function', 'J, for Jacobi'], why: 'Leibniz drew a long S for “summa”, a sum.' },
  { lv: 'c', q: 'Who invented calculus around the same time as Isaac Newton?', a: 'Gottfried Leibniz', w: ['René Descartes', 'Leonhard Euler', 'Galileo Galilei'], why: 'Leibniz’s dy/dx and ∫ are the symbols we still use.' },
  { lv: 'c', q: 'The word “algebra” comes from a book by which Baghdad scholar?', a: 'al-Khwarizmi', w: ['Omar Khayyam', 'Ibn Sina', 'al-Kindi'], why: 'His book title used “al-jabr”. “Algorithm” comes from his name too.' },
  { lv: 'c', q: 'Who proved there are infinitely many primes, over 2,000 years ago?', a: 'Euclid', w: ['Pythagoras', 'Eratosthenes', 'Archimedes'], why: 'The proof is in Euclid’s Elements, Book IX.' },
  { lv: 'c', q: 'Eratosthenes made a prime number sieve and also measured…', a: 'The size of the Earth', w: ['The distance to the Moon', 'The speed of light', 'The height of the pyramids'], why: 'He compared shadows in two Egyptian cities.' },
  { lv: 'b', q: `Archimedes trapped π between 3 ${fr(10, 71)} and which fraction?`, a: fr(22, 7), w: [fr(355, 113), fr(25, 8), fr(19, 6)], why: 'He used polygons with 96 sides. 22/7 = 3 1/7.' },
  { lv: 'b', q: 'Who wrote rules for calculating with zero in the year 628?', a: 'Brahmagupta', w: ['Aryabhata', 'Bhaskara', 'Fibonacci'], why: 'Brahmagupta treated zero as a number with its own rules.' },
  { lv: 'b', q: 'Who wrote notes on Babbage’s Analytical Engine and is called the first computer programmer?', a: 'Ada Lovelace', w: ['Grace Hopper', 'Emmy Noether', 'Hypatia'], why: 'Her 1843 notes include a method to compute Bernoulli numbers.' },
  { lv: 'b', q: 'Who proved Fermat’s Last Theorem in the 1990s?', a: 'Andrew Wiles', w: ['Pierre de Fermat', 'Terence Tao', 'Grigori Perelman'], why: 'Wiles finished the proof in 1994, about 350 years after Fermat.' },
  { lv: 'b', q: 'Which people listed Pythagorean triples on the clay tablet Plimpton 322?', a: 'The Babylonians', w: ['The Egyptians', 'The Greeks', 'The Romans'], why: 'It is about 3,800 years old, long before Pythagoras.' },
  { lv: 'b', q: 'Hypatia taught mathematics and astronomy in which city around 400 AD?', a: 'Alexandria', w: ['Athens', 'Rome', 'Baghdad'], why: 'She led a school in Alexandria, Egypt.' },
  { lv: 'b', q: 'Euler’s Seven Bridges puzzle, which started graph theory, was set in which city?', a: 'Königsberg', w: ['Berlin', 'Vienna', 'Basel'], why: 'He showed in 1736 that no walk crosses each bridge once.' },
];

export const DECKS = [
  { id: 'numbers', name: 'Numbers', line: 'Times tables, primes, GCF, roots', makers: { w: [mult, prime, sqroot, gcf], c: [mult, prime, gcf, lcd, factor, sqroot], b: [mult, prime, gcf, lcd, factor, sqroot] } },
  { id: 'algebra', name: 'Algebra', line: 'Solve for x, slopes, quadratics', makers: { w: [solveX, slope, quad, vertex], c: [solveX, slope, quad, vertex], b: [solveX, slope, quad, vertex] } },
  { id: 'trig', name: 'Triangles and Trig', line: 'SOHCAHTOA, Pythagoras, sine', makers: { w: [soh, pyth, sines], c: [soh, pyth, sines], b: [soh, pyth, sines] } },
  { id: 'calc', name: 'Calculus', line: 'Limits, derivatives, integrals', makers: { w: [limits, deriv, integ, diffeq], c: [limits, deriv, integ, diffeq], b: [limits, deriv, integ, diffeq] } },
  { id: 'history', name: 'Math History', line: 'Who, when and why', makers: null },
];
export const deckById = id => DECKS.find(d => d.id === id) || DECKS[0];

function fact(f, r) { return { topic: 'Math history', q: f.q, ...mc(r, f.a, f.w), why: f.why, step: '' }; }

// A round: 10 questions. Ben asked for easy ones in the mix, so the first 2 are a level easier.
export function makeRound(deckId, lv, r = Math.random) {
  const deck = deckById(deckId), easier = { w: 'w', c: 'w', b: 'c' }[lv], out = [];
  if (!deck.makers) {
    const order = { w: ['w', 'c', 'b'], c: ['c', 'w', 'b'], b: ['b', 'c', 'w'] }[lv];
    const pool = order.flatMap(l => FACTS.filter(f => f.lv === l).sort(() => r() - .5));
    return pool.slice(0, ROUND).map(f => fact(f, r));
  }
  let last = null;
  for (let i = 0; i < ROUND; i++) {
    const L = i < 2 ? easier : lv, list = deck.makers[L];
    let m; do m = pk(r, list); while (m === last && list.length > 1);
    last = m; out.push({ ...m(L, r), lv: L });
  }
  return out;
}

// Curves for the area pictures.
export const FN = {
  c: (x, p) => p, x: x => x, x2: x => x * x, x3: x => 3 * x * x, inv: x => 1 / x, sin: x => Math.sin(x), lin: x => 2 * x + 1, exp: x => Math.exp(x),
};
