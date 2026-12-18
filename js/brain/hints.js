// Brain Rage formula hints. A hint costs 1 duck and stays open for the rest of the round.
// Each topic maps to one formula card; pictures are drawn as SVG here, no image files.
import { fr } from './engine.js';

export const HINT_COST = 1;
const rt = s => `√<span class="ov">${s}</span>`;
const sup = (s, p) => `${s}<sup>${p}</sup>`;
const row = (a, b = '') => `<div class="hrow"><b>${a}</b>${b ? `<span>${b}</span>` : ''}</div>`;

// SOH CAH TOA triangle with the sides named from angle A.
const SOH_SVG = `<svg viewBox="0 0 240 132" class="hfig"><path d="M34 112 L206 112 L34 18 Z" class="tri"/><path d="M34 98 h14 v14" class="thin"/>
  <path d="M176 112 A 30 30 0 0 1 181 97" class="thin"/><text x="168" y="104" class="ang" text-anchor="end">A</text>
  <text x="26" y="70" text-anchor="end">opposite</text><text x="120" y="128" text-anchor="middle">adjacent</text><text x="128" y="56">hypotenuse</text></svg>`;

// Unit circle: 16 angles in degrees and radians, with first-quarter coordinates.
function unitCircle() {
  const C = 160, R = 108, out = [];
  const angs = [[0, '0'], [30, 'π/6'], [45, 'π/4'], [60, 'π/3'], [90, 'π/2'], [120, '2π/3'], [135, '3π/4'], [150, '5π/6'], [180, 'π'], [210, '7π/6'], [225, '5π/4'], [240, '4π/3'], [270, '3π/2'], [300, '5π/3'], [315, '7π/4'], [330, '11π/6']];
  const Q1 = { 0: '(1, 0)', 30: '(√3/2, 1/2)', 45: '(√2/2, √2/2)', 60: '(1/2, √3/2)', 90: '(0, 1)', 180: '(−1, 0)', 270: '(0, −1)' };
  for (const [d, rad] of angs) {
    const t = d * Math.PI / 180, x = C + R * Math.cos(t), y = C - R * Math.sin(t);
    const lx = C + (R + 30) * Math.cos(t), ly = C - (R + 30) * Math.sin(t);
    out.push(`<line x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="spoke"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="dot"/>`);
    out.push(`<text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="middle" class="deg">${d}°</text><text x="${lx.toFixed(1)}" y="${(ly + 10).toFixed(1)}" text-anchor="middle" class="rad">${rad}</text>`);
    if (Q1[d]) {
      const cx = C + (R - 34) * Math.cos(t), cy = C - (R - 34) * Math.sin(t);
      out.push(`<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" class="xy">${Q1[d]}</text>`);
    }
  }
  return `<svg viewBox="-6 -6 332 332" class="hfig uc"><circle cx="${C}" cy="${C}" r="${R}" class="ring"/>
    <line x1="${C - R - 8}" y1="${C}" x2="${C + R + 8}" y2="${C}" class="axis"/><line x1="${C}" y1="${C - R - 8}" x2="${C}" y2="${C + R + 8}" class="axis"/>
    ${out.join('')}<text x="${C + 40}" y="${C - 40}" class="quad">I</text></svg>`;
}

const H = {
  times: { title: 'Times tables', body: row('a × b = b × a', 'Swap them if one way is easier.') + row('a × 9 = a × 10 − a', 'Example: 7 × 9 = 70 − 7 = 63') + row('a × 12 = a × 10 + a × 2') + row('Split big ones', '14 × 6 = 10 × 6 + 4 × 6') },
  primes: { title: 'Prime numbers', body: row('A prime has exactly 2 factors', '1 and itself.') + row('Test small primes only', 'Try 2, 3, 5, 7, 11, 13 up to the square root.') + row('Divisible by 3', 'when its digits add up to a multiple of 3.') + row('Primes under 50', '2 3 5 7 11 13 17 19 23 29 31 37 41 43 47') },
  roots: { title: 'Roots', body: row(`${rt('a × b')} = ${rt('a')} × ${rt('b')}`) + row(`${rt('n')}² = n`) + row('Squares', '1 4 9 16 25 36 49 64 81 100 121 144 169 196 225') + row('Cubes', '1 8 27 64 125 216 343 512 729 1000') },
  gcf: { title: 'Common factors and multiples', body: row('GCF', 'The biggest number that divides both.') + row('LCD', 'The smallest number both divide into.') + row('GCF × LCM = a × b') + row('Shortcut', 'Factor both into primes, then compare.') },
  factor: { title: 'Prime factors', body: row('Factor tree', 'Split into any two factors, keep going until all are prime.') + row('Example', '60 = 6 × 10 = 2 × 3 × 2 × 5 = 2² × 3 × 5') },
  solve: { title: 'Solving for x', body: row('Do the same to both sides') + row('ax + b = c', `x = ${fr('c − b', 'a')}`) + row('ax + b = cx + d', `x = ${fr('d − b', 'a − c')}`) },
  slope: { title: 'Lines', body: row('y = mx + b', 'm is the slope, b is where it crosses the y-axis.') + row('Slope', `m = ${fr('y₂ − y₁', 'x₂ − x₁')}`) + row('Find b', 'b = y − m·x using a point on the line.') },
  quad: { title: 'Quadratics', body: row('Quadratic formula', `x = ${fr(`−b ± ${rt('b² − 4ac')}`, '2a')}`) + row('Factoring', '(x − p)(x − q) = 0 means x = p or x = q') + row('Hint', 'p + q = −b and p × q = c when a = 1.') },
  vertex: { title: 'Lowest and highest points', body: row('y = a(x − h)² + k', 'The turning point is (h, k).') + row('y = ax² + bx + c', `The turning point is at x = ${fr('−b', '2a')}`) + row('a > 0 opens up, a < 0 opens down') },
  soh: { title: 'SOH CAH TOA', fig: SOH_SVG, body: row('sin A', 'Opposite ÷ Hypotenuse') + row('cos A', 'Adjacent ÷ Hypotenuse') + row('tan A', 'Opposite ÷ Adjacent') },
  special: { title: 'Special triangles', fig: SOH_SVG, body: row('30-60-90', `sides 1 : ${rt(3)} : 2 (short side across from 30°)`) + row('45-45-90', `sides 1 : 1 : ${rt(2)}`) + row('sin 30° = 1/2', `cos 30° = ${rt(3)}/2, tan 45° = 1`) },
  angle: { title: 'Finding an angle', fig: SOH_SVG, body: row('tan A = opposite ÷ adjacent') + row(`tan 30° = 1/${rt(3)}`, `tan 45° = 1, tan 60° = ${rt(3)}`) },
  pyth: { title: 'Pythagorean theorem', body: row('a² + b² = c²', 'c is the long side across from the right angle.') + row('Missing leg', 'b² = c² − a²') + row('Common triples', '3-4-5, 5-12-13, 8-15-17, 7-24-25 (and their multiples)') },
  circle: { title: 'Unit circle', fig: unitCircle(), body: row('A point on the circle is (cos θ, sin θ)') + row('Signs', 'Quadrant I all +, II sin +, III tan +, IV cos +') + row('π radians = 180°') },
  sinegraph: { title: 'Sine graphs', body: row('y = A sin(kx)') + row('Height', 'The top is A, the bottom is −A.') + row('Period', `2π ÷ k`) },
  angles: { title: 'Triangle angles', body: row('A + B + C = 180°') + row('Right triangle', 'The other two add up to 90°.') + row('Isosceles', 'The two base angles are equal.') },
  area: { title: 'Triangle area', body: row('Area = ½ × base × height') + row('Right triangle', 'The two legs are the base and height.') + row('Need a leg?', 'Use a² + b² = c² first.') },
  ident: { title: 'Trig identities', fig: SOH_SVG, body: row('sin²A + cos²A = 1') + row(`tan A = ${fr('sin A', 'cos A')}`) + row('Shortcut', 'Draw a right triangle with the sides you know, then find the third.') },
  dist: { title: 'Distance between points', body: row(`d = ${rt('(x₂ − x₁)² + (y₂ − y₁)²')}`) + row('It is Pythagoras', 'Across is one leg, up or down is the other.') },
  radians: { title: 'Degrees and radians', body: row('π radians = 180°') + row('Radians to degrees', 'multiply by 180 ÷ π (swap π for 180°)') + row('Degrees to radians', 'multiply by π ÷ 180') },
  limits: { title: 'Limits', body: row('First, plug it in', 'If nothing breaks, that is the answer.') + row('0/0? Factor and cancel', 'x² − a² = (x − a)(x + a)') + row(`lim ${fr('sin x', 'x')} = 1`, 'as x → 0') + row(`lim (1 + ${fr(1, 'n')})${sup('', 'n')} = e`, 'as n → ∞') + row(`lim ${fr(sup('e', 'x') + ' − 1', 'x')} = 1`, `1 − cos x ≈ ${fr('x²', 2)} near 0`) },
  deriv: { title: 'Derivative rules', body: row(`(${sup('x', 'n')})′ = n${sup('x', 'n−1')}`, 'Power rule') + row('(f · g)′ = f′g + fg′', 'Product rule') + row('f(g(x))′ = f′(g(x)) · g′(x)', 'Chain rule') + row(`(${sup('e', 'x')})′ = ${sup('e', 'x')}`, '(sin x)′ = cos x, (cos x)′ = −sin x') },
  maxmin: { title: 'Max and min', body: row('Set f′(x) = 0', 'Those x values are where it turns.') + row('f″ < 0 is a top, f″ > 0 is a bottom') + row('On an interval', 'Also check both ends.') + row(`(${sup('x', 'n')})′ = n${sup('x', 'n−1')}`) },
  integ: { title: 'Integral rules', body: row(`∫ ${sup('x', 'n')} dx = ${fr(sup('x', 'n+1'), 'n+1')}`) + row(`∫ ${fr(1, 'x')} dx = ln x`, `∫ ${sup('e', 'x')} dx = ${sup('e', 'x')}`) + row('∫ sin x dx = −cos x', '∫ cos x dx = sin x') + row('∫ from a to b', 'F(b) − F(a)') },
  diffeq: { title: 'Differential equations', body: row('dy/dx = f(x)', 'Integrate both sides, then use the start value for C.') + row('dy/dx = ky', `y = C${sup('e', 'kx')}`) + row('y(0) gives C') },
};
const TOPIC = {
  'Times tables': 'times', 'Primes': 'primes', 'Square roots': 'roots', 'Cube roots': 'roots', 'Greatest common factor': 'gcf', 'Least common denominator': 'gcf', 'Prime factors': 'factor',
  'Solve for x': 'solve', 'Slope and intercept': 'slope', 'Slope': 'slope', 'Line through a point': 'slope', 'Roots of a quadratic': 'quad', 'Minimum point': 'vertex', 'Maximum point': 'vertex',
  'SOHCAHTOA': 'soh', 'Special triangles': 'special', 'Find the angle': 'angle', 'Pythagorean theorem': 'pyth', 'Trig values': 'circle', 'Sine graphs': 'sinegraph',
  'Triangle angles': 'angles', 'Triangle area': 'area', 'Trig identities': 'ident', 'Distance between points': 'dist', 'Degrees and radians': 'radians',
  'Limits': 'limits', 'Famous limits': 'limits', 'Derivatives': 'deriv', 'Chain rule': 'deriv', 'Product rule': 'deriv', 'Max and min': 'maxmin',
  'Area under a curve': 'integ', 'Integrals': 'integ', 'Differential equations': 'diffeq',
};
// Which hint fits a question, or null (Math History has none).
export function hintFor(q) { const id = TOPIC[q && q.topic]; return id ? { id, ...H[id] } : null; }
export const HINT_IDS = Object.keys(H);
export function hintHtml(h) { return `<div class="hint"><h3>${h.title}</h3>${h.fig || ''}<div class="hbody">${h.body}</div></div>`; }
