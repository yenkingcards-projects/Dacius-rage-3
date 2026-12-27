// The living backdrop: Tokyo at night, behind everything (docs/PRD.md).
//   home   a neon street in the rain (snow in December) with a wet road, and a silver sedan that
//          drifts past with Dacius at the wheel.
//   a game the same city out of focus through a wet café window, in that game's colour (games.js mood).
// One canvas (#sky) under #app. Scenery is painted once into layers; each frame only moves lights,
// weather, mist and the car. Scenery is developed like film once it is painted: bright parts bleed
// (bloom) and the whole picture goes through the ACES curve (matter.js). Capped at 30 frames a second, off while hidden, still in action games, and if
// anything here fails or runs slow it steps aside and the plain dark background shows.
import { S } from './save.js';
import { byId } from './games.js';
import { heroPic, duckPic, INK } from './art.js';
import { rng, hash } from './rng.js';
import { grade, relight, ready, mist } from './matter.js';
import { skin } from './paint.js';

const TAU = Math.PI * 2, FRAME = 1000 / 30;
// Action games keep every frame for themselves, and full-screen tables cover it: a still picture there.
const STILL = ['brick', 'foam', 'hold', 'sand', 'sprinkle', 'mug', 'pin', 'gulp', 'peaks'];
let cv = null, g = null, W = 0, H = 0, D = 1, mode = '', dead = false, raf = 0, last = 0, t0 = 0, slow = 0, road = 0;
let base = null, lamps = [], drops = [], bokeh = [], beads = [], car = null, nextCar = 0, smoke = [], pics = {}, fog = null, net = null, lite = false;

const calm = () => !S.settings.live || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export const snowing = (d = new Date()) => d.getMonth() === 11;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${rgb(h).join()},${a})`;

// ---- soft light sprites, one per colour ----
const glows = new Map();
function glow(c) {
  if (glows.has(c)) return glows.get(c);
  const s = mk(64, 64), x = s.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, rgba(c, 1)); r.addColorStop(.3, rgba(c, .45)); r.addColorStop(1, rgba(c, 0));
  x.fillStyle = r; x.fillRect(0, 0, 64, 64); glows.set(c, s); return s;
}
const light = (x, cx, cy, r, c, a = 1) => { x.globalAlpha = a; x.drawImage(glow(c), cx - r, cy - r, r * 2, r * 2); x.globalAlpha = 1; };

// ---- the film lab: bloom, then the film curve. The result is copied to a fresh canvas, so the one
// drawn every frame never has its pixels read back (that would move it off the graphics chip). ----
function develop(c, bloom = .5, sat = 1.1) {
  try {
    const a = mk(c.width / 6, c.height / 6), x = a.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, a.width, a.height);
    const im = x.getImageData(0, 0, a.width, a.height), d = im.data; // only what truly shines
    for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]), k = Math.max(0, m - 140) / 115; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    x.putImageData(im, 0, 0);
    const g2 = c.getContext('2d'); g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'lighter'; g2.imageSmoothingQuality = 'high';
    let b = a; for (const [k, v] of [[.5, .5], [.4, .42], [.5, .4]]) { const n = mk(b.width * k, b.height * k), y = n.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(b, 0, 0, n.width, n.height); b = n; g2.globalAlpha = bloom * v; g2.drawImage(b, 0, 0, c.width, c.height); }
    g2.restore(); g2.globalCompositeOperation = 'source-over'; grade(c, sat);
    const o = mk(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o;
  } catch { return c; }
}
const tinted = (c, col) => { const x = c.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; return c; };

// ---- neon: tubes drawn as strokes on a 10 x 10 grid (signs are pictures and simple katakana) ----
const SIGNS = {
  ka: [[[1, 3], [9, 3], [8, 9], [6.5, 8.6]], [[4.6, .8], [4.4, 5], [1.6, 9]]],
  fu: [[[1.4, 2], [8.6, 2], [7.6, 6], [3.4, 9.2]]],
  e: [[[2, 3.6], [8, 3.6]], [[5, 3.6], [5, 8.6]], [[1.2, 8.6], [8.8, 8.6]]],
  ko: [[[1.6, 2], [8.4, 2], [8.4, 8.6]], [[1.4, 8.6], [8.6, 8.6]]],
  bar: [[[5, 1], [5, 9]]],
  hi: [[[2.6, 1], [2.6, 8.4], [8.6, 8.4]], [[2.6, 4.8], [7.8, 3.4]]],
  cup: [[[1.4, 4], [1.8, 8.6], [6.4, 8.6], [6.8, 4], [1.4, 4]], [[6.8, 5], [8.8, 5], [8.6, 7.2], [6.6, 7.4]], [[3, 2.8], [3.4, 1.8], [2.8, .8]], [[5, 2.8], [5.4, 1.8], [4.8, .8]]],
  duck: [[[1, 5.4], [1.8, 8.6], [6.6, 8.8], [8, 6], [6.6, 5.4], [6.9, 3.4], [5.8, 1.6], [4, 2], [3.6, 4], [4.4, 5.6], [2.4, 6], [1, 5.4]], [[7, 3], [9, 3.4], [7, 4.2]]],
  flame: [[[5, .8], [7.6, 4.4], [7.8, 7], [6, 9.2], [4, 9.2], [2.2, 7], [2.8, 4.8], [4, 5.6], [5, .8]]],
  arrow: [[[5, 1], [5, 8.8]], [[2, 6], [5, 9], [8, 6]]],
};
function neon(x, id, px, py, s, c, on = 1) {
  const run = () => { for (const l of SIGNS[id]) { x.beginPath(); l.forEach(([a, b], i) => i ? x.lineTo(px + a * s / 10, py + b * s / 10) : x.moveTo(px + a * s / 10, py + b * s / 10)); x.stroke(); } };
  x.save(); x.lineCap = x.lineJoin = 'round';
  x.globalCompositeOperation = 'lighter';
  light(x, px + s / 2, py + s / 2, s * 1.25, c, .5 * on);
  x.strokeStyle = rgba(c, .28 * on); x.lineWidth = s * .3; run();
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = rgba(c, .35 + .65 * on); x.lineWidth = s * .14; run();
  x.strokeStyle = `rgba(255,250,245,${.9 * on})`; x.lineWidth = s * .05; run();
  x.restore();
}
function sign(x, ids, px, py, s, c) { // a tall sign box with its tubes
  const h = ids.length * s + s * .35;
  x.fillStyle = '#160c1e'; x.strokeStyle = rgba(c, .7); x.lineWidth = 1.5;
  x.beginPath(); x.roundRect(px - s * .15, py - s * .15, s * 1.3, h, s * .16); x.fill(); x.stroke();
  ids.forEach((id, i) => neon(x, id, px + s * .08, py + i * s + s * .06, s * .84, c));
  lamps.push({ x: px + s / 2, y: py + h / 2, r: s * 1.5, h, c, seed: px * 7 + py });
}

// ---- the street, painted once ----
const NEON = ['#ff4a8a', '#35d8ff', '#ffc23a', '#8a6aff', '#ff6a3a', '#4affb0'];
function block(x, r, bx, top, bw, bot, fill, win, lit, cell) { // one building with a grid of windows
  x.fillStyle = fill; x.fillRect(bx, top, bw, bot - top);
  for (let wy = top + cell; wy < bot - cell; wy += cell * 1.7) for (let wx = bx + cell * .7; wx < bx + bw - cell; wx += cell * 1.45) {
    if (r() > lit) continue;
    x.globalAlpha = .35 + r() * .65; x.fillStyle = win[(r() * win.length) | 0]; x.fillRect(wx, wy, cell * .8, cell);
  }
  x.globalAlpha = 1;
}
// Give a wall a body: moonlight along the side that faces the moon, shade across the rest, dark at the foot.
function wall(x, bx, top, bw, bot, mx, k) {
  const to = mx > bx + bw / 2 ? 1 : -1, near = to > 0 ? bx + bw : bx, far = to > 0 ? bx : bx + bw;
  const s = x.createLinearGradient(far, 0, near, 0); s.addColorStop(0, `rgba(8,3,18,${.55 * k})`); s.addColorStop(.6, 'rgba(8,3,18,0)'); s.addColorStop(1, `rgba(255,150,130,${.26 * k})`); x.fillStyle = s; x.fillRect(bx, top, bw, bot - top);
  const f = x.createLinearGradient(0, bot - 40, 0, bot); f.addColorStop(0, 'rgba(8,3,18,0)'); f.addColorStop(1, `rgba(8,3,18,${.6 * k})`); x.fillStyle = f; x.fillRect(bx, bot - 40, bw, 40);
  x.fillStyle = `rgba(255,206,170,${.75 * k})`; x.fillRect(near - (to > 0 ? 1.3 : 0), top, 1.3, bot - top); x.fillRect(bx, top, bw, 1.2);
}
function paintStreet(w, h, ry) {
  const c = mk(w * D, h * D), r = rng(77), snow = snowing(); let x = c.getContext('2d'); x.scale(D, D); lamps = [];
  const sky = x.createLinearGradient(0, 0, 0, ry);
  sky.addColorStop(0, '#130c30'); sky.addColorStop(.45, '#3a1b58'); sky.addColorStop(.8, '#8a2f68'); sky.addColorStop(1, '#e0684e');
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 7; i++) { x.globalAlpha = .2 + r() * .7; x.fillStyle = '#fff'; const s = r() < .12 ? 1.8 : 1; x.fillRect(r() * w, r() * ry * .5, s, s); }
  x.globalAlpha = 1;
  // the moon, low and huge behind the logo
  const mx = w * .7, my = ry * .46, mr = Math.min(62, w * .14);
  x.globalCompositeOperation = 'lighter'; light(x, mx, my, mr * 3, '#ff9a6a', .55); x.globalCompositeOperation = 'source-over';
  const m = x.createRadialGradient(mx - mr * .3, my - mr * .3, mr * .1, mx, my, mr); m.addColorStop(0, '#f0d2a0'); m.addColorStop(.6, '#d79a62'); m.addColorStop(1, '#8c4a3a');
  x.fillStyle = m; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
  for (const [a, b, s] of [[-.3, .1, .2], [.25, -.3, .14], [.2, .4, .24], [-.45, -.3, .1]]) { const cx = mx + a * mr, cy = my + b * mr, R = s * mr; x.fillStyle = 'rgba(255,226,180,.35)'; x.beginPath(); x.arc(cx + R * .09, cy + R * .09, R, 0, TAU); x.fill(); x.fillStyle = 'rgba(140,70,56,.5)'; x.beginPath(); x.arc(cx, cy, R * .97, 0, TAU); x.fill(); } // craters: a dark bowl with a lit far lip
  // moonlight in the damp air: wide soft shafts, cut off by the roofs in front
  const ray = mk(w / 8, ry / 8), X = x; x = ray.getContext('2d'); x.scale(1 / 8, 1 / 8);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * .4, wd = .05 + r() * .09, l = mr * (4 + r() * 4), q = x.createRadialGradient(mx, my, mr * .8, mx, my, l); q.addColorStop(0, 'rgba(255,196,150,.34)'); q.addColorStop(1, 'rgba(255,150,130,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + Math.cos(a - wd) * l, my + Math.sin(a - wd) * l); x.lineTo(mx + Math.cos(a + wd) * l, my + Math.sin(a + wd) * l); x.fill(); }
  x = X; x.globalCompositeOperation = 'lighter'; x.globalAlpha = .55; x.imageSmoothingQuality = 'high'; x.drawImage(ray, 0, 0, w, ry); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  // far skyline and the tower
  for (let bx = -6; bx < w;) { const bw = 16 + r() * 26, top = ry - 34 - r() * 74; block(x, r, bx, top, bw, ry, '#4a2058', ['#ffb27a', '#ff8a9a'], .3, 3); wall(x, bx, top, bw, ry, mx, .55); bx += bw + r() * 4; }
  const tx = w * .3, th = Math.min(ry * .74, 190), ty = ry - th;
  x.globalCompositeOperation = 'lighter'; light(x, tx, ty + th * .55, th * .55, '#ff6a3a', .4); x.globalCompositeOperation = 'source-over';
  const half = k => 2 + Math.pow(k, 2.2) * th * .16; // the legs flare out toward the ground
  x.lineCap = 'round';
  for (const side of [-1, 1]) { x.beginPath(); for (let k = 0; k <= 1.001; k += .05) x.lineTo(tx + side * half(k), ty + th * (.16 + k * .84)); x.strokeStyle = '#ff7a42'; x.lineWidth = 2.6; x.stroke(); }
  x.lineWidth = 1.1; x.strokeStyle = 'rgba(255,170,110,.85)';
  for (let k = 0; k < 1; k += .09) { const a = half(k), b = half(k + .09), y1 = ty + th * (.16 + k * .84), y2 = ty + th * (.16 + (k + .09) * .84); x.beginPath(); x.moveTo(tx - a, y1); x.lineTo(tx + b, y2); x.moveTo(tx + a, y1); x.lineTo(tx - b, y2); x.stroke(); }
  x.fillStyle = '#ffe9c8'; for (const [k, bh] of [[.3, 6], [.62, 8]]) { const a = half(k) + 5; x.fillRect(tx - a, ty + th * (.16 + k * .84), a * 2, bh); }
  x.strokeStyle = '#ffd0b0'; x.lineWidth = 2; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx, ty + th * .17); x.stroke();
  lamps.push({ x: tx, y: ty, r: 13, c: '#ff3a3a', blink: 1, seed: 3 });
  // haze between the layers
  const haze = x.createLinearGradient(0, ry - 90, 0, ry); haze.addColorStop(0, 'rgba(255,110,120,0)'); haze.addColorStop(1, 'rgba(255,120,110,.38)'); x.fillStyle = haze; x.fillRect(0, ry - 90, w, 90);
  // near buildings, taller at both sides so they frame the logo
  for (let bx = -10, k = 0; bx < w; k++) {
    const bw = 40 + r() * 34, mid = Math.abs((bx + bw / 2) / w - .5) * 2, top = ry - 44 - mid * mid * ry * .4 - r() * 24;
    block(x, r, bx, top, bw, ry, k % 2 ? '#1f1232' : '#26163a', ['#ffd890', '#ffb060', '#9ad8ff', '#ff9ac0'], .42, 5);
    skin(x, 'stone', .7, 96, .2, [bx, top, bw, ry - top]); wall(x, bx, top, bw, ry, mx, 1);
    if (snow) { x.fillStyle = '#e6ecff'; x.beginPath(); x.moveTo(bx - 1, top + 3); for (let q = 0; q <= 6; q++) x.lineTo(bx - 1 + (bw + 2) * q / 6, top - 2 - (q % 2) * 2.4); x.lineTo(bx + bw + 1, top + 3); x.fill(); }
    else if (k % 2) { x.strokeStyle = '#1f1232'; x.lineWidth = 2; x.beginPath(); x.moveTo(bx + bw * .3, top); x.lineTo(bx + bw * .3, top - 14); x.stroke(); }
    bx += bw + 1;
  }
  // neon signs down both sides
  const s = Math.max(19, Math.min(26, w * .056));
  sign(x, ['ka', 'fu', 'e'], w * .035, ry - 32 - s * 3.2, s, '#ff4a8a');
  sign(x, ['cup'], w * .19, ry - 32 - s * 1.35, s * 1.1, '#35d8ff');
  sign(x, ['ko', 'bar', 'hi', 'bar'], w - s * 1.6, ry - 32 - s * 4.2, s, '#35d8ff');
  sign(x, ['duck'], w - s * 3.7, ry - 32 - s * 1.5, s * 1.25, '#ffc23a');
  if (w > 620) { sign(x, ['flame'], w * .42, ry - 32 - s * 1.4, s * 1.1, '#ff6a3a'); sign(x, ['cup'], w * .6, ry - 32 - s * 1.4, s * 1.1, '#8a6aff'); }
  // shop fronts: a strip of warm light, doors, striped awnings, lanterns
  const sh = 26; x.fillStyle = '#140b1c'; x.fillRect(0, ry - sh, w, sh);
  for (let sx = 4, k = 0; sx < w; k++) {
    const sw = 34 + r() * 26, col = ['#ffd27a', '#ffb45a', '#ffe6b0', '#8ae0ff'][(r() * 4) | 0];
    const lg = x.createLinearGradient(0, ry - sh, 0, ry); lg.addColorStop(0, col); lg.addColorStop(1, rgba(col, .45)); x.fillStyle = lg; x.fillRect(sx, ry - sh + 7, sw - 6, sh - 8);
    x.fillStyle = 'rgba(30,14,30,.8)'; x.fillRect(sx + sw * .4, ry - sh + 7, 1.6, sh); x.fillRect(sx + 4 + r() * 8, ry - 11, 4, 9); x.beginPath(); x.arc(sx + sw * .64, ry - 13, 2.6, 0, TAU); x.fill(); x.fillRect(sx + sw * .64 - 3, ry - 11, 6, 10);
    const a = NEON[k % NEON.length]; for (let q = 0; q < sw - 3; q += 6) { x.fillStyle = (q / 6) % 2 ? '#fff0dc' : a; x.beginPath(); x.moveTo(sx - 1.5 + q, ry - sh); x.lineTo(sx + 4.5 + q, ry - sh); x.lineTo(sx + 4.5 + q, ry - sh + 7); x.arc(sx + 1.5 + q, ry - sh + 7, 3, 0, Math.PI); x.fill(); }
    sx += sw + 3;
  }
  const under = x.createLinearGradient(0, ry - sh + 6, 0, ry - sh + 14); under.addColorStop(0, 'rgba(20,6,20,.6)'); under.addColorStop(1, 'rgba(20,6,20,0)'); x.fillStyle = under; x.fillRect(0, ry - sh + 6, w, 9); // shade under the awnings
  x.globalCompositeOperation = 'lighter'; for (let sx = 20; sx < w; sx += 70) light(x, sx, ry - 8, 60, '#ff9a4a', .26); x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#5a4a70'; x.fillRect(0, ry - 2, w, 3); x.fillStyle = 'rgba(255,220,190,.6)'; x.fillRect(0, ry - 2, w, 1);
  // the wet road: the whole street upside down, stretched and broken into ripples, fading into the dark
  const rh = h - ry; x.fillStyle = '#120a1e'; x.fillRect(0, ry + 1, w, rh);
  const src = Math.min(ry, 230), out = Math.min(rh, src * 1.9);
  for (let y = 0; y < out; y += 2) {
    const k = y / out, sy = ry - 2 - k * src, dx = Math.sin(y * .42) * (.8 + k * 3) + Math.sin(y * .13 + Math.sin(y * .05) * 2) * 5 * k;
    x.globalAlpha = .62 * Math.pow(1 - k, 1.05); x.drawImage(c, 0, Math.max(0, sy) * D, w * D, 2 * D, dx, ry + 1 + y, w, 2.4);
  }
  x.globalAlpha = 1;
  // asphalt: rough where it is dry, a mirror where it is wet
  skin(x, 'stone', .85, 120, .35, [0, ry + 3, w, Math.min(rh, 420)]);
  for (let i = 0; i < 9; i++) { const px = r() * w, py = ry + 12 + r() * 120, pw = 40 + r() * 70, q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(10,5,22,.5)'); q.addColorStop(.7, 'rgba(10,5,22,.32)'); q.addColorStop(1, 'rgba(10,5,22,0)'); x.save(); x.translate(px, py); x.scale(pw, pw * .13); x.fillStyle = q; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); }
  // shop light falling out of the doors onto the road
  x.globalCompositeOperation = 'lighter';
  for (let sx = 26; sx < w; sx += 84) { const q = x.createLinearGradient(0, ry, 0, ry + 74); q.addColorStop(0, 'rgba(255,190,110,.3)'); q.addColorStop(1, 'rgba(255,150,90,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(sx - 10, ry + 2); x.lineTo(sx + 12, ry + 2); x.lineTo(sx + 44, ry + 74); x.lineTo(sx - 26, ry + 74); x.fill(); }
  x.globalCompositeOperation = 'source-over';
  // long streaks of sign light on the asphalt
  x.globalCompositeOperation = 'lighter';
  for (const l of lamps) if (!l.blink) { const sg = x.createLinearGradient(0, ry, 0, ry + 260); sg.addColorStop(0, rgba(l.c, .3)); sg.addColorStop(1, rgba(l.c, 0)); x.fillStyle = sg; x.fillRect(l.x - l.r * .5, ry + 2, l.r, 260); }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = 'rgba(255,240,220,.3)'; for (let q = 8; q < w; q += 54) { x.beginPath(); x.moveTo(q + 4, ry + 44); x.lineTo(q + 32, ry + 44); x.lineTo(q + 28, ry + 47); x.lineTo(q - 1, ry + 47); x.fill(); }
  const fade = x.createLinearGradient(0, ry + 60, 0, h); fade.addColorStop(0, 'rgba(24,15,32,0)'); fade.addColorStop(.55, 'rgba(24,15,32,.8)'); fade.addColorStop(1, '#180f20'); x.fillStyle = fade; x.fillRect(0, ry + 60, w, rh);
  return develop(c, .3);
}

// Going between home and a game would paint the same street again each time (about a quarter second of
// work): keep the last home street with its lamps, the tiny blurred one every game starts from, and the mist.
const kept = {};
const keep = (slot, key, make) => (kept[slot] && kept[slot].key === key ? kept[slot] : (kept[slot] = { key, pic: make(), lamps })).pic;
function homeStreet() { const c = keep('home', [W, H, D, road, snowing()].join(), () => paintStreet(W, H, road)); lamps = kept.home.lamps; return c; }
const fogOf = (w, h, seed, col) => { const m = keep('mist' + seed, '', () => mist(w, h, seed)), c = mk(w, h); c.getContext('2d').drawImage(m, 0, 0); return tinted(c, col); };
function blurred(w, h) {
  const d = D; D = 1; const st = paintStreet(w, h, h * .62); D = d;
  let a = mk(w / 6, h / 6), x = a.getContext('2d'); x.drawImage(st, 0, 0, a.width, a.height);
  for (const k of [18, 32]) { const b = mk(w / k, h / k); x = b.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, b.width, b.height); a = b; }
  return a;
}

// ---- a game's backdrop: the street squeezed tiny and blown up again (a cheap blur that works on
// every phone), washed in the game's colour, dark enough that every piece stands out ----
function paintGlass(w, h, tint) {
  const a = keep('glass', [w, h, snowing()].join(), () => blurred(w, h));
  const c = mk(w * D, h * D); let x = c.getContext('2d'); x.scale(D, D); x.imageSmoothingQuality = 'high';
  x.drawImage(a, 0, 0, w, h);
  x.fillStyle = 'rgba(16,9,22,.62)'; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'lighter';
  const wash = x.createRadialGradient(w * .5, h * .42, 0, w * .5, h * .42, h * .62); wash.addColorStop(0, rgba(tint, .24)); wash.addColorStop(1, rgba(tint, .03)); x.fillStyle = wash; x.fillRect(0, 0, w, h);
  // light leaning in from the top left, thick with steam
  { const sh = mk(w / 22, h / 22), k = x; x = sh.getContext('2d'); x.scale(1 / 22, 1 / 22);
    for (const [a, wd, o] of [[.02, .2, .15], [.34, .12, .1], [.6, .26, .085]]) { const q = x.createLinearGradient(w * a, 0, w * a + h * .32, h * .8); q.addColorStop(0, rgba(tint, o * 1.5)); q.addColorStop(.5, `rgba(255,220,190,${o * .55})`); q.addColorStop(1, 'rgba(255,220,190,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(w * a - w * .1, -10); x.lineTo(w * (a + wd) - w * .1, -10); x.lineTo(w * (a + wd * 2.2) + h * .22, h * .86); x.lineTo(w * a + h * .16, h * .86); x.fill(); }
    x = k; x.drawImage(sh, 0, 0, w, h); }
  x.globalCompositeOperation = 'source-over';
  const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(14,8,18,.55)'); v.addColorStop(.3, 'rgba(14,8,18,0)'); v.addColorStop(.7, 'rgba(14,8,18,0)'); v.addColorStop(1, 'rgba(14,8,18,.6)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  const dim = x.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, h * .6); dim.addColorStop(0, 'rgba(10,6,14,.34)'); dim.addColorStop(1, 'rgba(10,6,14,.1)'); x.fillStyle = dim; x.fillRect(0, 0, w, h); // quieter behind the pieces
  return develop(c, .25, .98);
}
function disc(c) { // one out-of-focus light: a flat soft disc with a brighter rim
  const k = 'disc' + c; if (glows.has(k)) return glows.get(k);
  const s = mk(96, 96), x = s.getContext('2d'), r = x.createRadialGradient(48, 48, 0, 48, 48, 46);
  r.addColorStop(0, rgba(c, .5)); r.addColorStop(.8, rgba(c, .62)); r.addColorStop(.93, rgba(c, .95)); r.addColorStop(1, rgba(c, 0));
  x.fillStyle = r; x.beginPath(); x.arc(48, 48, 47, 0, TAU); x.fill(); glows.set(k, s); return s;
}

// ---- the silver sedan, side on, nose to the left ----
function paintCar() {
  const c = mk(150 * 3, 62 * 3), x = c.getContext('2d'); x.scale(3, 3); x.lineJoin = 'round'; x.lineCap = 'round';
  const body = () => { x.beginPath(); x.moveTo(5, 40); x.quadraticCurveTo(5, 31, 16, 29); x.lineTo(42, 25); x.quadraticCurveTo(54, 11, 66, 10); x.lineTo(94, 10); x.quadraticCurveTo(106, 11, 115, 24); x.lineTo(139, 27); x.quadraticCurveTo(145, 29, 145, 38); x.lineTo(144, 46); x.lineTo(6, 46); x.closePath(); };
  body(); const b = x.createLinearGradient(0, 10, 0, 48); b.addColorStop(0, '#ffffff'); b.addColorStop(.38, '#dfe5ee'); b.addColorStop(.5, '#8e98aa'); b.addColorStop(.62, '#c9d1dd'); b.addColorStop(1, '#5c6578');
  x.fillStyle = b; x.fill(); x.strokeStyle = INK; x.lineWidth = 2.6; x.stroke();
  // city lights sliding over the bonnet and the side
  x.save(); body(); x.clip(); x.globalAlpha = .5; x.fillStyle = '#ff5a9a'; x.fillRect(0, 33, 150, 1.6); x.fillStyle = '#5ae0ff'; x.fillRect(0, 36, 150, 1); x.restore();
  x.beginPath(); x.moveTo(48, 25); x.quadraticCurveTo(57, 14, 67, 13.5); x.lineTo(79, 13.5); x.lineTo(79, 25); x.closePath(); x.fillStyle = '#ffdf9a'; x.fill(); x.lineWidth = 2; x.stroke();
  x.beginPath(); x.moveTo(83, 25); x.lineTo(83, 13.5); x.lineTo(93, 13.5); x.quadraticCurveTo(102, 15, 109, 25); x.closePath(); x.fillStyle = '#2a2440'; x.fill(); x.stroke();
  x.lineWidth = 1.4; x.beginPath(); x.moveTo(81, 26); x.lineTo(80, 44); x.moveTo(85, 30); x.lineTo(91, 30); x.moveTo(50, 26); x.lineTo(52, 44); x.stroke();
  x.fillStyle = '#fff7c8'; x.beginPath(); x.moveTo(7, 32); x.lineTo(19, 30); x.lineTo(17, 35); x.lineTo(6, 36); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#ff2a3a'; x.beginPath(); x.roundRect(136, 29, 8, 6, 2); x.fill(); x.stroke();
  x.fillStyle = '#3a4152'; x.fillRect(8, 43, 134, 4); x.fillStyle = INK; x.beginPath(); x.roundRect(112, 17, 26, 3, 1.5); x.fill(); x.fillRect(121, 19, 2.4, 6); x.fillRect(130, 19, 2.4, 7);
  for (const wx of [31, 119]) { x.fillStyle = '#1a1420'; x.beginPath(); x.arc(wx, 46, 13.4, Math.PI, 0); x.fill(); }
  relight(c, { gloss: .9, grain: .15, sss: .1, rim: 1, bump: .7 }); // rounded, waxed metal
  const o = mk(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o;
}
function wheel(px, py, a) {
  g.save(); g.translate(px, py); g.fillStyle = '#17121c'; g.beginPath(); g.arc(0, 0, 10.5, 0, TAU); g.fill(); g.strokeStyle = '#d6dce8'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 6.2, 0, TAU); g.stroke(); g.rotate(a);
  g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(0, 0); g.lineTo(Math.cos(k * TAU / 5) * 6, Math.sin(k * TAU / 5) * 6); } g.stroke(); g.restore();
}
const still = src => { const i = new Image(); i.src = src; return i; };
function drawCar(now, dt) {
  if (!car) { if (now < nextCar) return; car = { x: W + 60, v: 0 }; pics.dac = still(heroPic('dacius', 'rage')); return; }
  // fast in, a long sideways slide past the middle, then away
  const u = (car.x + 160) / (W + 220), slide = Math.max(0, 1 - Math.abs(u - .52) * 2.6), v = 520 - slide * 330;
  car.x -= v * dt; const k = Math.min(1, W / 390) * .95, y = road + 45, tilt = slide * .1;
  if (slide > .05 && smoke.length < 46) for (let i = 0; i < 2; i++) smoke.push({ x: car.x + (118 + Math.random() * 14) * k, y: y + 2, vx: 60 + Math.random() * 90, vy: -14 - Math.random() * 26, r: 5 + Math.random() * 6, t: 1 });
  // headlight beam and the red smear behind
  g.globalCompositeOperation = 'lighter';
  const bm = g.createLinearGradient(car.x, 0, car.x - 190, 0); bm.addColorStop(0, 'rgba(255,236,170,.5)'); bm.addColorStop(1, 'rgba(255,236,170,0)');
  g.fillStyle = bm; g.beginPath(); g.moveTo(car.x + 8, y - 16 * k); g.lineTo(car.x - 190, y - 32); g.lineTo(car.x - 190, y + 26); g.lineTo(car.x + 8, y - 9 * k); g.fill();
  const tl = g.createLinearGradient(car.x + 140 * k, 0, car.x + 140 * k + v * .4, 0); tl.addColorStop(0, 'rgba(255,40,60,.85)'); tl.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = tl; g.fillRect(car.x + 140 * k, y - 16 * k, v * .4, 4);
  light(g, car.x + 10 * k, y - 13 * k, 26, '#ffe9a0', .9); light(g, car.x + 140 * k, y - 14 * k, 22, '#ff3a4a', .9);
  light(g, car.x + 70 * k, y + 14, 84, '#b04aff', .45); // underglow on the wet road
  g.globalCompositeOperation = 'source-over';
  g.save(); g.globalAlpha = .3; g.translate(car.x + 30 * k, y + 20 * k); g.rotate(tilt); g.scale(k, -k * .8); g.translate(-30, -46 - 8); g.drawImage(pics.car, 0, 0, 150, 62); g.restore(); // itself, in the wet road
  g.save(); g.translate(car.x + 30 * k, y); g.rotate(-tilt); g.scale(k, k); g.translate(-30, -46 + Math.sin(now * .03) * .6);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(75, 56, 70, 5, 0, 0, TAU); g.fill();
  g.drawImage(pics.car, 0, 0, 150, 62);
  if (pics.dac.complete && pics.dac.naturalWidth) { g.save(); g.beginPath(); g.roundRect(55, 13, 23, 12.4, 3); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(pics.dac, 14, 0, 100, 74, 52, 11, 27, 20); g.restore(); }
  if (pics.duck.complete && pics.duck.naturalWidth) { g.save(); g.translate(84, 10); g.scale(-1, 1); g.drawImage(pics.duck, -9, -17 - Math.abs(Math.sin(now * .012)) * 2, 18, 18); g.restore(); }
  const a = -now * .03; wheel(31, 46, a); wheel(119, 46, a * 1.7); g.restore();
  if (car.x < -240) { car = null; nextCar = now + 9000 + Math.random() * 7000; }
}
function drawSmoke(dt) {
  for (const p of smoke) { p.t -= dt * .75; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 26; p.vx *= 1 - dt * 1.4; if (p.t > 0) light(g, p.x, p.y, p.r * 1.5, '#d8c4e6', .34 * p.t); }
  smoke = smoke.filter(p => p.t > 0);
}

// ---- layout and the frame loop ----
function setup() {
  W = window.innerWidth || 390; H = window.innerHeight || 780; if (!W || !H) return false;
  const home = mode === 'home'; D = home ? Math.min(2, window.devicePixelRatio || 1) : 1;
  cv.width = Math.round(W * D); cv.height = Math.round(H * D); g = cv.getContext('2d'); if (!g) return false;
  const r = rng(hash(mode)); drops = []; bokeh = []; beads = []; car = null; smoke = [];
  if (home) {
    const lane = document.querySelector('.lane'); // the gap home leaves under the logo: the road runs through it
    const box = lane && lane.getBoundingClientRect(), scr = document.querySelector('.home'); road = box && box.height ? box.top + (scr ? scr.scrollTop : 0) + box.height - 64 : H * .3;
    base = homeStreet();
    if (!pics.car) { pics.car = paintCar(); pics.duck = still(duckPic(36)); }
    fog = fogOf(256, 96, 3, '#ffa8b8');
    nextCar = performance.now() + 900;
    const n = snowing() ? 70 : 60; for (let i = 0; i < n; i++) drops.push({ x: r() * W, y: r() * H, z: .35 + r() * .65, p: r() * TAU });
  } else {
    const tint = (byId[mode] && byId[mode].mood) || '#ff9a4a'; base = paintGlass(W, H, tint); fog = fogOf(256, 128, 8, tint);
    const cols = [tint, tint, '#ff9a5a', '#ff5a8a', '#5ac8ff', '#ffd27a'];
    for (let i = 0; i < 15; i++) bokeh.push({ x: r() * W, y: H * (.08 + r() * .84), r: 14 + r() * 34, c: cols[i % cols.length], a: .07 + r() * .12, p: r() * TAU, v: 2 + r() * 5 });
    for (let i = 0; i < 34; i++) beads.push({ x: r() * W, y: r() * H, r: 1 + r() * 2.4, run: 0, wait: i < 7 ? r() * 9 : 1e9 });
  }
  return true;
}
function frame(now) {
  const dt = Math.min(.06, last ? (now - last) / 1000 : .033); last = now;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
  if (mode === 'home') {
    g.globalCompositeOperation = 'lighter';
    if (!lite && fog) for (const [v, y, h, a, z] of [[7, -86, 100, .3, 460], [-12, -30, 96, .26, 620]]) { // two banks of mist sliding past each other
      let x = -(((now / 1000 * v) % z) + z) % z; g.globalAlpha = a * (.85 + .15 * Math.sin(now * .0004 + z)); for (; x < W; x += z) g.drawImage(fog, x, road + y, z + 1, h);
    }
    g.globalAlpha = 1;
    for (const l of lamps) { // signs breathe, and one of them has a loose wire
      const s = Math.sin(now * .0021 + l.seed), bad = Math.sin(now * .0007 + l.seed * 3) > .93 && Math.sin(now * .05) > 0;
      if (l.blink) light(g, l.x, l.y, l.r, l.c, s > 0 ? .95 : .15); else { const on = bad ? .02 : .2 + s * .09, d = (road - l.y) * .9; light(g, l.x, l.y, l.r * 1.5, l.c, on); g.globalAlpha = on * 1.1; g.drawImage(glow(l.c), l.x - l.r * .6 + Math.sin(now * .003 + l.seed) * 2, road + 4, l.r * 1.2, d + l.r); } // and its reflection
    }
    g.globalCompositeOperation = 'source-over';
    drawCar(now, dt); drawSmoke(dt);
    if (snowing()) { g.fillStyle = '#fff'; for (const d of drops) { d.y += (26 + 50 * d.z) * dt; d.x += Math.sin(now * .001 + d.p) * 14 * dt; if (d.y > H) { d.y = -6; d.x = Math.random() * W; } g.globalAlpha = .3 + d.z * .6; g.beginPath(); g.arc(d.x, d.y, 1 + d.z * 1.7, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    else {
      g.strokeStyle = 'rgba(190,205,255,.34)'; g.lineWidth = 1; g.beginPath();
      for (const d of drops) { const l = 10 + d.z * 14; d.y += (520 + 420 * d.z) * dt; d.x -= 90 * dt; if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 80); } g.moveTo(d.x, d.y); g.lineTo(d.x + l * .16, d.y - l); }
      g.stroke();
    }
  } else {
    g.globalCompositeOperation = 'lighter';
    if (!lite) { // light bent by the wet glass, and steam off the cups
      if (!net && ready('water')) { net = mk(56, 56); const q = net.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(ready('water')[0], 0, 0, 56, 56); } // out of focus
      if (net) { const z = 520, a = now * .006 % z, b = now * .0043 % z; g.globalAlpha = .06; for (let y = -z + b; y < H; y += z) for (let x = -z + a; x < W; x += z) g.drawImage(net, x, y, z + .5, z + .5); }
      if (fog) for (const [v, y, h, a, z] of [[9, H * .5, H * .36, .12, 620], [-14, H * .72, H * .34, .15, 480]]) { let x = -(((now / 1000 * v) % z) + z) % z; g.globalAlpha = a; for (; x < W; x += z) g.drawImage(fog, x, y, z + 1, h); }
      g.globalAlpha = 1;
    }
    for (const b of bokeh) { const s = Math.sin(now * .0006 + b.p); g.globalAlpha = b.a * (.75 + .35 * s); const r = b.r * (1 + s * .04), x = b.x + Math.sin(now * .0001 * b.v + b.p) * 16; g.drawImage(disc(b.c), x - r, b.y - r, r * 2, r * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (const b of beads) { // drops on the glass; a few let go and run
      if (b.run) { b.y += b.run * dt; b.run += 50 * dt; g.fillStyle = 'rgba(220,230,255,.1)'; g.fillRect(b.x - b.r * .4, b.y - 26, b.r * .8, 26); if (b.y > H + 30) { b.y = Math.random() * H * .4; b.x = Math.random() * W; b.run = 0; b.wait = 3 + Math.random() * 9; } }
      else if ((b.wait -= dt) < 0) b.run = 24;
      g.fillStyle = 'rgba(225,232,255,.2)'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(b.x - b.r * .4, b.y - b.r * .5, 1, 1);
    }
  }
}
const off = why => { dead = true; stop(); document.documentElement.classList.remove('live'); if (cv) cv.remove(); if (why && !/jsdom/.test(navigator.userAgent)) console.warn('[dr3] backdrop off:', why); };
const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
function loop(now) {
  raf = requestAnimationFrame(loop);
  if (now - t0 < FRAME - 3) return; t0 = now;
  const a = performance.now(); try { frame(now); } catch (e) { return off(e); }
  // too slow for this phone: drop the mist and the moving light first, then hold still instead of
  // making the game stutter (html.slow also calms css/matter.css)
  slow = performance.now() - a > 14 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 24 && !lite) { lite = true; slow = 0; document.documentElement.classList.add('slow'); }
  if (slow > 40) { stop(); slow = -1e9; dead = 'still'; }
}
// Show the backdrop for 'home' or a game id. Safe to call as often as you like.
export function scene(id, force) {
  if (dead === true || (id === mode && !force)) return; mode = id; stop();
  try {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'sky'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); }
    cv.style.translate = ''; cv.style.opacity = '';
    if (!setup()) return off();
    last = 0; frame(performance.now()); document.documentElement.classList.add('live');
    if (!calm() && !dead && !STILL.includes(id) && !document.hidden) raf = requestAnimationFrame(loop);
  } catch (e) { off(e); }
}
export const refresh = () => { if (mode) scene(mode, true); };
// Home scrolls: the street slides up slower than the tiles and dims, so it feels far away.
export function scrolled(y) {
  if (!cv || mode !== 'home') return;
  cv.style.translate = `0 ${-Math.min(y * .45, H * .3).toFixed(1)}px`; cv.style.opacity = Math.max(.45, 1 - y / 900).toFixed(3);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (mode && g && !raf && !dead && !calm() && !STILL.includes(mode)) { last = 0; raf = requestAnimationFrame(loop); } });
let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(refresh, 180); });
