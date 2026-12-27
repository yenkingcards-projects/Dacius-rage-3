// Shared paint for the canvas games: soft glows, glossy balls and bevelled blocks. Every one is
// painted once into a small canvas and stamped after that, so a busy screen stays cheap on a phone.
import { relight, surface } from './matter.js';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const cache = new Map();
export function once(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) { if (cache.size > 160) cache.clear(); c = canvas(w, h); paint(c.getContext('2d'), w, h); cache.set(key, c); }
  return c;
}
const chan = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const tint = (h, a) => `rgb(${chan(h).map(v => Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a))).join()})`;
export const fade = (h, a) => `rgba(${chan(h).join()},${a})`;
export const noise = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// A soft round light. add: true makes it brighten what is under it.
export function glow(g, x, y, r, c, a = 1, add = true) {
  const s = once('g' + c, 64, 64, k => { const q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, fade(c, 1)); q.addColorStop(.35, fade(c, .42)); q.addColorStop(.7, fade(c, .1)); q.addColorStop(1, fade(c, 0)); k.fillStyle = q; k.fillRect(0, 0, 64, 64); });
  const m = g.globalCompositeOperation, o = g.globalAlpha; if (add) g.globalCompositeOperation = 'lighter';
  g.globalAlpha = o * a; g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = o; g.globalCompositeOperation = m;
}
// A glossy ball with a lit top, a bounced rim light and an ink edge.
export function ball(g, x, y, r, c, k = 1) {
  const S = Math.ceil(r * 5), s = once(`b${c}${S}`, S, S, q => {
    const m = S / 2, R = m - S * .035;
    let v = q.createRadialGradient(m - R * .32, m - R * .42, R * .05, m, m, R);
    v.addColorStop(0, tint(c, .62)); v.addColorStop(.38, tint(c, .12)); v.addColorStop(.72, c); v.addColorStop(1, tint(c, -.42));
    q.fillStyle = v; q.beginPath(); q.arc(m, m, R, 0, 7); q.fill();
    q.save(); q.clip();
    v = q.createRadialGradient(m + R * .1, m + R * .72, 0, m + R * .1, m + R * .72, R * .8); v.addColorStop(0, tint(c, .55)); v.addColorStop(1, fade(c, 0));
    q.globalAlpha = .75; q.fillStyle = v; q.fillRect(0, 0, S, S); q.globalAlpha = 1;
    q.fillStyle = 'rgba(255,255,255,.88)'; q.beginPath(); q.ellipse(m - R * .34, m - R * .46, R * .3, R * .17, -.6, 0, 7); q.fill();
    q.beginPath(); q.arc(m + R * .4, m - R * .3, R * .07, 0, 7); q.fill();
    q.restore();
    q.lineWidth = S * .05; q.strokeStyle = '#20140c'; q.beginPath(); q.arc(m, m, R, 0, 7); q.stroke();
    relight(q.canvas, { gloss: .8, grain: .25, sss: .9, bump: 1, ev: .97 });
  }), d = r * 2 * k;
  g.drawImage(s, x - d / 2, y - d / 2, d, d);
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// A chunky block: lit top edge, shaded foot, a grain of sugar or metal, and an ink edge.
export function block(g, x, y, w, h, c, o = {}) {
  const r = o.r ?? 5, K = 3, s = once(`k${c}|${w | 0}|${h | 0}|${o.kind || ''}|${r}`, w * K, h * K, q => {
    q.scale(K, K); const e = 1;
    rr(q, e, e, w - 2 * e, h - 2 * e, r); q.save(); q.clip();
    let v = q.createLinearGradient(0, 0, 0, h);
    if (o.kind === 'steel') { v.addColorStop(0, tint(c, .55)); v.addColorStop(.3, c); v.addColorStop(.52, tint(c, -.28)); v.addColorStop(.6, tint(c, .3)); v.addColorStop(1, tint(c, -.4)); }
    else { v.addColorStop(0, tint(c, .3)); v.addColorStop(.35, c); v.addColorStop(1, tint(c, -.18)); }
    q.fillStyle = v; q.fillRect(0, 0, w, h);
    q.fillStyle = tint(c, -.38); q.fillRect(0, h - Math.max(3, h * .2), w, h);
    if (o.kind === 'sugar') for (let i = 0; i < w * h / 26; i++) { q.fillStyle = noise(i + 3) > .5 ? 'rgba(255,255,255,.5)' : 'rgba(60,20,0,.12)'; q.fillRect(noise(i) * w, noise(i + 77) * h * .8, 1, 1); }
    q.fillStyle = 'rgba(255,255,255,.6)'; rr(q, 3.5, 2.8, w - 7, Math.max(2, h * .13), 1.4); q.fill();
    q.fillStyle = 'rgba(255,255,255,.95)'; q.fillRect(4.5, 3, w * .2, 1.6);
    q.restore(); q.lineWidth = 1.8; q.strokeStyle = '#20140c'; rr(q, e, e, w - 2 * e, h - 2 * e, r); q.stroke();
    relight(q.canvas, o.kind === 'steel' ? { gloss: 1, grain: .6, sss: 0, rim: .9 } : { gloss: .5, grain: o.kind === 'sugar' ? 1 : .4, sss: .8, bump: 1.7, ev: .9 });
  });
  g.drawImage(s, x, y, w, h);
}
// Lays a real surface (wood, stone, sugar... from matter.js) over whatever the current path holds:
// relief under the lamp, plus the glints of a second light. No path yet? Give it a box.
const weaves = {}; // a pattern copies its picture, so each one is made once, not on every frame
const weave = (g, id, k, size) => weaves[id + k + '|' + size] ||= g.createPattern(once(`w${id}${k}${size}`, size, size, q => q.drawImage(surface(id)[k], 0, 0, size, size)), 'repeat');
export function skin(g, id, a = .6, size = 144, sheen = .4, box = null) {
  try {
    if (box) { g.beginPath(); g.rect(...box); }
    const o = g.globalAlpha, m = g.globalCompositeOperation;
    for (const [k, w] of [[0, a], [1, a * sheen]]) if (w) { const p = weave(g, id, k, size); if (!p) break; g.globalAlpha = o * w; if (k) g.globalCompositeOperation = m === 'source-over' ? 'lighter' : m; g.fillStyle = p; g.fill(); }
    g.globalAlpha = o; g.globalCompositeOperation = m;
  } catch { /* a plain surface does fine */ }
}
export { relight };
