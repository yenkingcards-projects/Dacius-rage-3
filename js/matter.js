// What things are made of. Every surface here starts as a height map grown from noise, turned into
// slopes (a normal map) and a shine map (roughness), then lit by one lamp up on the left. That is
// done once, on the processor, into small tiles and pictures, so a phone only ever draws images:
// no WebGL, nothing to compute while she plays. docs/GRAPHICS.md says what each effect is.
//   relight(canvas)   gives a flat drawing a body: relief, shine, soft shade, glow-through, rim, film curve
//   materials()       bakes wood, linen, ceramic, sugar, metal, paper, stone and water light into CSS
//                     variables (--m-wood, --s-wood ...) that css/matter.css lays over boards and pieces
const TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

// ---- noise that repeats without a seam ----
const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function vn(u, v, px, py, s) { // u, v in 0..1; px, py = how many cells across the tile
  u *= px; v *= py; const x = Math.floor(u), y = Math.floor(v); let a = u - x, b = v - y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const x0 = ((x % px) + px) % px, y0 = ((y % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const p = hash(x0, y0, s), q = hash(x1, y0, s), r = hash(x0, y1, s), t = hash(x1, y1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
const fbm = (u, v, px, py, s, n = 4) => { let a = .5, t = 0; for (let i = 0; i < n; i++) { t += a * vn(u, v, px, py, s + i); px *= 2; py *= 2; a *= .5; } return t; };

// ---- the film curve (ACES), scaled so cream stays cream ----
const aces = x => x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), TOP = aces(.86);
const FILM = (() => { const t = new Uint8ClampedArray(1024); for (let i = 0; i < 1024; i++) { const l = Math.pow(i / 512, 2.2); t[i] = 255 * Math.pow(clamp(aces(l * .74) / TOP), 1 / 2.2); } return t; })();
// v is 0..255 and may run over for hot highlights
export const film = v => FILM[v <= 0 ? 0 : v >= 510 ? 1023 : (v * 2.0078) | 0];
export function grade(c, sat = 1.06) { // the film curve over a whole painted picture
  try {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], e = d[i + 1], b = d[i + 2], l = r * .3 + e * .59 + b * .11; d[i] = film((l + (r - l) * sat) * 1.06); d[i + 1] = film((l + (e - l) * sat) * 1.06); d[i + 2] = film((l + (b - l) * sat) * 1.06); }
    g.putImageData(im, 0, 0);
  } catch { /* no pixels here (a test page): the flat picture stays */ }
  return c;
}

function blur(a, w, h, r) { // a soft box blur, twice
  r = Math.max(1, Math.round(r)); const t = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -r; x <= r; x++) s += x >= 0 && x < w ? a[o + x] : 0; for (let x = 0; x < w; x++) { t[o + x] = s * k; const p = x + r + 1, q = x - r; s += (p < w ? a[o + p] : 0) - (q >= 0 ? a[o + q] : 0); } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += y >= 0 && y < h ? t[y * w + x] : 0; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; const p = y + r + 1, q = y - r; s += (p < h ? t[p * w + x] : 0) - (q >= 0 ? t[q * w + x] : 0); } }
  }
  return a;
}
// The lamp, up and to the left, and the halfway direction for its shine.
const LX = -.5, LY = -.62, LZ = .605, HX = LX / 1.79, HY = LY / 1.79, HZ = (LZ + 1) / 1.79;

// Light a flat drawing as if it were solid. The ink lines are the valleys: each part between them
// swells up, so a duck gets a round head, a wing and a beak without anyone modelling one.
//   bump how round, gloss how shiny, grain how rough the skin, sss light coming through thin edges,
//   rim the cool light from the neon behind, size = the picture's own scale in pixels
export function relight(c, o = {}) {
  const { bump = 1, gloss = .5, grain = .5, sss = .5, rim = .5, ev = 1.05, size = Math.min(c.width, c.height) } = o;
  try {
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, n = w * h;
    const body = new Float32Array(n), big = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { const l = Math.max(d[j], d[j + 1], d[j + 2]) / 255; big[i] = body[i] = d[j + 3] / 255 * step(.16, .4, l); }
    const small = blur(Float32Array.from(body), w, h, size * .018); blur(big, w, h, size * .052);
    const S = size * .11 * bump, T = size * .02 * bump;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4; if (d[j + 3] < 8) continue;
      const l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, v = y < h - 1 ? i + w : i, b = body[i];
      const sp = hash(x, y, 5) - .5, sq = hash(y, x, 9) - .5; // skin: a fine grain in the slope
      let nx = (big[l] - big[r]) * S + (small[l] - small[r]) * T + sp * .16 * grain, ny = (big[u] - big[v]) * S + (small[u] - small[v]) * T + sq * .16 * grain;
      const k = 1 / Math.sqrt(nx * nx + ny * ny + 1), nz = k; nx *= k; ny *= k;
      const nl = nx * LX + ny * LY + nz * LZ, dif = clamp((nl + .35) / 1.35) / .707; // wrapped: soft on the dark side
      const thin = 1 - clamp(big[i] * 1.25), rough = .75 + sp * .9 * grain;
      const nh = Math.max(0, nx * HX + ny * HY + nz * HZ), spec = (Math.pow(nh, 46) - .1) * 1.15 * gloss * rough + (Math.pow(nh, 9) - .37) * .16 * gloss;
      const back = clamp(nx * .75 + ny * .3 + .1), fres = Math.pow(1 - nz, 1.35) * back * rim; // cool, on the far edge
      const ao = 1 - (1 - clamp(small[i] * 1.12)) * .34;                                   // dark in the creases
      const lit = (1 + (dif - 1) * .85 * b) * (1 + (ao - 1) * b), through = thin * b * sss * (.35 + .65 * clamp(-nl + .5));
      const R = d[j], B = d[j + 2], s = Math.max(0, spec) * 255 * b;
      const warm = clamp((R - B) / 120) * b, G = d[j + 1] * (1 - warm * (.02 + .36 * clamp(1 - lit))); // gold and orange go deeper in the shade, never green
      d[j] = film((R * lit + s + fres * (105 + 90 * warm) * b + through * (R * .34 + 26)) * ev);
      d[j + 1] = film((G * lit + s * .98 + fres * 150 * b + through * G * .2) * ev);
      d[j + 2] = film((B * lit + s * .92 + fres * (235 - 110 * warm) * b + through * B * .06) * ev);
    }
    g.putImageData(im, 0, 0);
  } catch { /* no pixels here (a test page): the flat picture stays */ }
  return c;
}

// ---- the surfaces: h = height, r = shine, both 0..1, over one tile ----
const N = 288;
const SURF = {
  wood: [1.5, .5, (u, v) => { const w = fbm(u, v, 2, 3, 11, 3), y = v * 9 + w * 2.1, ring = Math.pow(.5 + .5 * Math.sin(y * TAU), .6), pore = vn(u, v, 7, 96, 4) * .6 + vn(u, v, 18, 144, 5) * .4, gap = step(.72, .9, pore); return [ring * .34 + pore * .4 + w * .2 - gap * .3, .55 - gap * .5 + ring * .25]; }],
  linen: [1.7, .16, (u, v) => { const a = u * 48, b = v * 48, j = (vn(u, v, 12, 48, 1) - .5) * .5, k = (vn(u, v, 48, 12, 2) - .5) * .5, over = (Math.floor(a) + Math.floor(b)) & 1, x = (a + j) % 1, y = (b + k) % 1, t = over ? Math.sin(Math.abs(x) * Math.PI) : Math.sin(Math.abs(y) * Math.PI); return [t * .55 + fbm(u, v, 24, 24, 6, 3) * .55, .3 + t * .3]; }],
  ceramic: [1.1, .95, (u, v) => { const p = fbm(u, v, 5, 5, 21, 3), q = vn(u, v, 34, 34, 8), pit = step(.9, .97, vn(u, v, 72, 72, 3)); return [p * 1.1 + q * .22 - pit * .3, .85 - pit * .6]; }],
  sugar: [2.4, 1.25, (u, v) => { const a = vn(u, v, 96, 96, 2), b = vn(u, v, 60, 60, 7), s = hash((u * 144) | 0, (v * 144) | 0, 3); return [a * .5 + b * .55 + (s > .9 ? .4 : 0), .4 + (s > .93 ? 1.4 : 0)]; }],
  metal: [1.2, .8, (u, v) => [vn(u, v, 4, 144, 2) * .4 + vn(u, v, 10, 96, 5) * .35 + fbm(u, v, 3, 3, 9, 2) * .7, .5 + vn(u, v, 3, 72, 4) * .5]],
  paper: [1.2, .1, (u, v) => { const f = fbm(u, v, 9, 9, 3, 5), k = vn(u, v, 72, 72, 12), fib = vn(u, v, 14, 96, 14) * vn(u, v, 96, 18, 15); return [f * .9 + k * .24 + fib * .3, .3]; }],
  stone: [1.5, .7, (u, v) => { const f = fbm(u, v, 6, 6, 31, 5), vein = Math.abs(fbm(u, v, 3, 3, 41, 4) - .47), s = hash((u * 144) | 0, (v * 144) | 0, 8); return [f * 1.2 - (1 - step(.0, .03, vein)) * .16 + (s > .985 ? .4 : 0), .45 + f * .6]; }],
};
const baked = {};
export const surface = id => baked[id] ||= id === 'water' ? [caustics(192, 1), caustics(192, 5)] : bake(id);
export const ready = id => baked[id]; // the tiles if they are baked already, so nobody has to wait
function bake(id) { // two tiles: the grain under the lamp, and the glints a second light picks out
  const [bump, gloss, f] = SURF[id], H = new Float32Array(N * N), R = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b] = f(x / N, y / N); H[y * N + x] = a; R[y * N + x] = b; }
  const A = mk(N, N), B = mk(N, N), a = A.getContext('2d'), b = B.getContext('2d'), ia = a.createImageData(N, N), ib = b.createImageData(N, N), p = ia.data, q = ib.data;
  const FLAT = Math.pow(HZ, 24), hx = .56 / 1.79, hy = -.3 / 1.79, hz = 1.62 / 1.79, FLAT2 = Math.pow(hz, 24);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = i * 4, l = y * N + (x + N - 1) % N, r = y * N + (x + 1) % N, u = ((y + N - 1) % N) * N + x, v = ((y + 1) % N) * N + x;
    const cav = (H[l] + H[r] + H[u] + H[v]) / 4 - H[i]; // a dip gathers shade
    let nx = (H[l] - H[r]) * bump * 2.2, ny = (H[u] - H[v]) * bump * 2.2; const k = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= k; ny *= k;
    const t = (nx * LX + ny * LY + k * LZ - LZ) * .62 + (Math.pow(Math.max(0, nx * HX + ny * HY + k * HZ), 24) - FLAT) * .5 * gloss * R[i] - Math.max(0, cav) * 1.4 + (H[i] - .5) * .1;
    const e = (Math.pow(Math.max(0, nx * hx + ny * hy + k * hz), 24) - FLAT2 * .9) * gloss * R[i] + (nx * .56 - ny * .1) * .35;
    if (t > 0) { p[j] = 255; p[j + 1] = 244; p[j + 2] = 224; p[j + 3] = clamp(t) * 255; } else { p[j] = 22; p[j + 1] = 10; p[j + 2] = 14; p[j + 3] = clamp(-t * 1.1) * 255; }
    q[j] = 255; q[j + 1] = 236; q[j + 2] = 214; q[j + 3] = clamp(e) * 255;
  }
  a.putImageData(ia, 0, 0); b.putImageData(ib, 0, 0); return [A, B];
}
// Light on the bottom of a pond: rays bend at the waves and pile up in bright lines.
export function caustics(n = 256, seed = 1) {
  const c = mk(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), sum = new Float32Array(n * n), M = n * 2;
  const wave = (u, v) => Math.sin((u * 2 + v) * TAU + seed) * .3 + Math.sin((u - v * 3) * TAU + seed * 2.1) * .22 + fbm(u, v, 4, 4, seed * 17, 3) * 2.1, e = 1 / 256;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const u = x / M, v = y / M, z = wave(u, v), X = (u - (wave(u + e, v) - z) / e * .0085 + 2) % 1 * n, Y = (v - (wave(u, v + e) - z) / e * .0085 + 2) % 1 * n;
    const x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    sum[(y0 % n) * n + x0 % n] += (1 - a) * (1 - b); sum[(y0 % n) * n + x1] += a * (1 - b); sum[y1 * n + x0 % n] += (1 - a) * b; sum[y1 * n + x1] += a * b;
  }
  for (let i = 0, j = 0; i < n * n; i++, j += 4) { const v = clamp(Math.pow(sum[i] / 4 * .52, 1.7) - .1, 0, 1); im.data[j] = 236; im.data[j + 1] = 255; im.data[j + 2] = 246; im.data[j + 3] = v * 235; }
  g.putImageData(im, 0, 0); return c;
}
// Mist: soft banks of noise that wrap left to right and fade out above and below.
export function mist(w = 256, h = 128, seed = 3) {
  const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) { const v = y / h, f = Math.sin(v * Math.PI); for (let x = 0; x < w; x++) { const u = x / w, q = fbm(u, v, 3, 2, seed, 5), a = step(.32, .72, q) * f * f, j = (y * w + x) * 4; im.data[j] = im.data[j + 1] = im.data[j + 2] = 255; im.data[j + 3] = a * 200; } }
  g.putImageData(im, 0, 0); return c;
}

// ---- hand them to the style sheet ----
let made = false;
export const tiles = () => Object.fromEntries([...Object.keys(SURF), 'water'].map(k => [k, () => surface(k)]));
// One surface per idle moment, so nothing stutters; the plain colours show until they land.
export function materials() {
  if (made || typeof document === 'undefined') return; made = true;
  try { const g = mk(2, 2).getContext('2d'); if (!g || !g.createImageData || !URL.createObjectURL || !HTMLCanvasElement.prototype.toBlob) return; } catch { return; }
  const T = tiles(), list = Object.keys(T), vars = [], idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 60);
  const CALM = { wood: .8, sugar: .5, paper: .42, stone: .8, ceramic: .62 }; // letters and colours come first, the grain second
  const calm = (c, k) => { if (!k) return c; const o = mk(c.width, c.height), g = o.getContext('2d'); g.globalAlpha = k; g.drawImage(c, 0, 0); return o; };
  const url = c => new Promise(ok => c.toBlob(b => ok(b ? URL.createObjectURL(b) : null)));
  const next = async () => {
    const id = list.shift();
    if (!id) { const st = document.createElement('style'); st.textContent = `:root{${vars.join(';')}}`; document.head.append(st); document.documentElement.classList.add('matter'); return; }
    try { const [a, b] = await Promise.all(T[id]().map(c => url(calm(c, CALM[id])))); if (a && b) vars.push(`--m-${id}:url(${a})`, `--s-${id}:url(${b})`); } catch { /* skip this one */ }
    idle(next);
  };
  idle(next);
}
// A picture made of shapes (an SVG) as a lit one: draws it to a canvas, gives it a body, hands back its address.
export function lightUp(src, size, o, done) {
  try {
    const i = new Image(); i.onload = () => { try { const c = mk(size, size); c.getContext('2d').drawImage(i, 0, 0, size, size); done(relight(c, o).toDataURL()); } catch { /* the flat one stays */ } };
    i.src = src;
  } catch { /* the flat one stays */ }
}
