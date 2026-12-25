// One particle layer for every game (docs/PRD.md): sparks, crumbs, rings, floating words, fireworks
// and ducks that fly. A single canvas (#fx) over the games that only runs while something is moving.
// Games call burst/popAt/ring/word with screen positions or an element. A game that says nothing still
// gets something: every "good" sound sparks where the finger was, every stomp rings (audio.js HEARD).
import { HEARD } from './audio.js';
import { duckPic } from './art.js';

const TAU = Math.PI * 2, MAX = 340;
let cv = null, g = null, W = 0, H = 0, D = 1, ps = [], raf = 0, last = 0, dead = false, busy = false, mark = -1e9;
let px = 0, py = 0; // where the finger was last
if (typeof window !== 'undefined') window.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; }, { capture: true, passive: true });
if (typeof window !== 'undefined') window.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { capture: true, passive: true });

export const quiet = () => dead || document.hidden || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const R = (a, b) => a + Math.random() * (b - a);
const mood = () => document.documentElement.style.getPropertyValue('--mood') || '#ffc23a';
export const middle = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width, r.height)]; };

const dots = new Map();
function dot(c) { // a soft glowing dot, painted once per colour
  if (dots.has(c)) return dots.get(c);
  const s = document.createElement('canvas'); s.width = s.height = 48; const x = s.getContext('2d');
  x.fillStyle = c; x.globalAlpha = .16; for (const r of [23, 19, 15, 11]) { x.beginPath(); x.arc(24, 24, r, 0, TAU); x.fill(); }
  x.globalAlpha = 1; x.beginPath(); x.arc(24, 24, 7, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(24, 24, 4.4, 0, TAU); x.fill();
  if (dots.size > 60) dots.clear(); dots.set(c, s); return s;
}
function setup() {
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); }
  const w = window.innerWidth, h = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
  if (w !== W || h !== H || d !== D || !g) { W = w; H = h; D = d; cv.width = Math.round(W * D); cv.height = Math.round(H * D); g = cv.getContext('2d'); }
}
function add(p) {
  if (ps.length >= MAX && !p.end) return;
  p.t = p.life; ps.push(p);
  if (!raf && !busy) { try { setup(); } catch { dead = true; return; } last = 0; raf = requestAnimationFrame(loop); }
}
function loop(now) {
  raf = 0; const dt = Math.min(.04, last ? (now - last) / 1000 : .016); last = now;
  busy = true; try { draw(dt); } catch { dead = true; ps = []; if (cv) cv.remove(); return; } finally { busy = false; }
  if (ps.length) raf = requestAnimationFrame(loop);
}
function draw(dt) {
  g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
  const live = [], old = ps; ps = []; // what a finished piece sets off lands in ps
  for (const p of old) {
    if (p.wait > 0) { p.wait -= dt; live.push(p); continue; }
    if ((p.t -= dt) <= 0) { if (p.end) p.end(p); continue; }
    live.push(p); const k = p.t / p.life;
    if (p.vx !== undefined) { const f = 1 - Math.min(.9, (p.drag || 0) * dt); p.vx *= f; p.vy = p.vy * f + (p.fall || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.kind === 'spark') { // a glowing dot that stretches along its path
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, k * 1.6);
      const v = Math.hypot(p.vx, p.vy), l = Math.min(3.2, 1 + v / 260), r = p.r * (.4 + k * .6) * 2.6;
      g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); g.scale(l, 1); g.drawImage(dot(p.c), -r, -r, r * 2, r * 2); g.restore();
    } else if (p.kind === 'crumb') {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, k * 2.4);
      g.save(); g.translate(p.x, p.y); g.rotate(p.a += p.va * dt); g.scale(1, Math.cos(p.a * 1.7) * .5 + .7);
      g.fillStyle = p.c; g.strokeStyle = 'rgba(32,20,12,.7)'; g.lineWidth = 1.2;
      if (p.round) { g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.fill(); g.stroke(); } else { g.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); g.strokeRect(-p.r, -p.r, p.r * 2, p.r * 2); }
      g.restore();
    } else if (p.kind === 'ring') {
      const e = 1 - Math.pow(k, 3); g.globalCompositeOperation = 'lighter'; g.globalAlpha = k;
      g.strokeStyle = p.c; g.lineWidth = 7 * k + 1; g.beginPath(); g.arc(p.x, p.y, 6 + p.r * e, 0, TAU); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.stroke();
    } else if (p.kind === 'star') { // a four-point twinkle
      const s = p.r * Math.sin(Math.PI * (1 - k)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; g.fillStyle = p.c;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? s * .16 : s; g.lineTo(Math.cos(i * TAU / 8) * q, Math.sin(i * TAU / 8) * q); } g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, s * .2, 0, TAU); g.fill(); g.restore();
    } else if (p.kind === 'word') {
      const u = 1 - k, s = u < .14 ? .3 + u / .14 * .95 : u < .24 ? 1.25 - (u - .14) * 2.5 : 1; g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, k * 3.4);
      g.save(); g.translate(p.x, p.y - u * 34); g.rotate(p.a); g.scale(s, s); g.font = `italic 900 ${p.r}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.shadowColor = p.c; g.shadowBlur = 16 * D; g.strokeStyle = '#1c0e18'; g.lineWidth = p.r * .3; g.strokeText(p.text, 0, 0); g.shadowBlur = 0;
      const gr = g.createLinearGradient(0, -p.r * .5, 0, p.r * .5); gr.addColorStop(0, '#fffdf0'); gr.addColorStop(.45, '#ffe89a'); gr.addColorStop(1, p.c); g.fillStyle = gr; g.fillText(p.text, 0, 0); g.restore();
    } else if (p.kind === 'fly') { // a picture on an arc to its goal
      const u = 1 - k, e = u * u * (3 - 2 * u), x = p.x + (p.tx - p.x) * e + p.bend * Math.sin(Math.PI * e), y = p.y + (p.ty - p.y) * e - p.lift * Math.sin(Math.PI * e);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const s = p.r * (1 + .35 * Math.sin(Math.PI * u));
      if (p.pic.complete && p.pic.naturalWidth) { g.save(); g.translate(x, y); g.rotate(Math.sin(u * 14) * .25); g.drawImage(p.pic, -s, -s, s * 2, s * 2); g.restore(); }
    }
  }
  ps = live.concat(ps); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (!ps.length) g.clearRect(0, 0, W, H);
}

// ---- what games use ----
// Sparks and crumbs flying out from (x, y). o: { c colour, n how many, v speed, size }
export function burst(x, y, o = {}) {
  mark = performance.now(); if (quiet()) return;
  const c = o.c || mood(), n = o.n || 14, v = o.v || 260, s = o.size || 1;
  for (let i = 0; i < n; i++) { const a = R(0, TAU), q = v * R(.25, 1); add({ kind: 'spark', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 40, drag: 3.4, fall: 260, r: R(2, 4.4) * s, c, life: R(.35, .75) }); }
  for (let i = 0; i < n * .5; i++) { const a = R(0, TAU), q = v * R(.3, .9); add({ kind: 'crumb', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .5, drag: 1, fall: 1000, r: R(1.8, 4) * s, c, a: R(0, 6), va: R(-12, 12), round: i % 2, life: R(.6, 1) }); }
}
export function ring(x, y, c, r = 60) { mark = performance.now(); if (!quiet()) add({ kind: 'ring', x, y, r, c: c || mood(), life: .5 }); }
export function twinkle(x, y, c, r = 16) { mark = performance.now(); if (!quiet()) add({ kind: 'star', x, y, r, a: R(0, 1), c: c || mood(), life: R(.35, .6) }); }
export function word(x, y, text, c, size = 30) {
  if (quiet()) return; const half = text.length * size * .34;
  add({ kind: 'word', x: Math.max(half, Math.min((W || window.innerWidth) - half, x)), y: Math.max(90, y), text, r: size, a: R(-.09, .05), c: c || mood(), life: 1.05 });
}
// Pop a list of elements that are about to vanish: each one bursts in its own colour, one ring in
// the middle. col(el, i) can name the colour; otherwise the piece's --c.
export function popAt(els, col, o = {}) {
  els = [...els].filter(Boolean); mark = performance.now(); if (quiet() || !els.length) return null;
  let sx = 0, sy = 0; const n = Math.max(3, Math.min(12, Math.round(90 / els.length)));
  const at = els.map(e => [e, middle(e)]); // read every position first, so the page is laid out once
  at.forEach(([e, [x, y]], i) => { const c = (col && (typeof col === 'function' ? col(e, i) : col)) || e.style.getPropertyValue('--c').trim() || mood(); burst(x, y, { n, c, v: 200, ...o }); twinkle(x + R(-8, 8), y + R(-8, 8), c, 18); sx += x; sy += y; });
  sx /= els.length; sy /= els.length; ring(sx, sy, null, 40 + Math.min(90, els.length * 8)); return [sx, sy];
}
// Same for a canvas game: a spot in the game's own units (vw x vh) to the screen.
export function onCanvas(c, x, y, vw, vh) { const r = c.getBoundingClientRect(); return [r.left + x / vw * r.width, r.top + y / vh * r.height]; }
export function fireworks(n = 6) {
  if (quiet()) return; const cols = ['#ff4a8a', '#ffc23a', '#35d8ff', '#8aff9a', '#b07aff', '#ff7a3a'], w = window.innerWidth, h = window.innerHeight;
  for (let k = 0; k < n; k++) {
    const x = w * R(.12, .88), y = h * R(.1, .42), c = cols[k % cols.length], up = R(.45, .6);
    add({ kind: 'spark', x, y: h * .9, vx: 0, vy: -(h * .9 - y) / up, drag: 0, r: 3, c, life: up, wait: k * .24, end: () => {
      ring(x, y, c, 46); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = R(150, 210); add({ kind: 'spark', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, drag: 1.9, fall: 130, r: R(2, 3.4), c: i % 4 ? c : '#fff3c4', life: R(.7, 1.15) }); }
    } });
  }
}
let duck = null;
export function flyDucks(n, from, to, each) { // each(i) runs as a duck arrives
  if (quiet()) { if (each) for (let i = 0; i < n; i++) each(i); return; }
  if (!duck) { duck = new Image(); duck.src = duckPic(40); }
  for (let i = 0; i < n; i++) add({ kind: 'fly', pic: duck, x: from[0], y: from[1], tx: to[0], ty: to[1], bend: R(-60, 60), lift: R(30, 90), r: 13, life: .6, wait: i * .11, end: () => { burst(to[0], to[1], { n: 5, c: '#ffd23a', v: 130, size: .8 }); if (each) each(i); } });
}

// ---- the safety net: sounds spark even where a game says nothing ----
HEARD.add(name => {
  if (quiet() || !document.querySelector('#app .scr:not(.home)')) return;
  if (name === 'good') setTimeout(() => { if (performance.now() - mark > 60 && px) { burst(px, py, { n: 16 }); ring(px, py, null, 54); } }, 0);
  else if (name === 'place') { if (px) for (let i = 0; i < 4; i++) add({ kind: 'spark', x: px, y: py, vx: R(-90, 90), vy: R(-120, 20), drag: 4, r: R(1.4, 2.4), c: mood(), life: .32 }); }
  else if (name === 'stomp') { const s = document.querySelector('#app .pstage, #app .stage'); if (s) { const [x, y, m] = middle(s); ring(x, y, '#ff7a3a', m * .5); burst(x, y, { n: 26, c: '#ffb02a', v: 460 }); mark = -1e9; } }
});

// A smooth ribbon of light behind something that flies, drawn on a game's own canvas. pts: newest first,
// w: width at the head, c: 'r,g,b', a: strength at the head. It tapers and fades to nothing at the tail.
export function ribbon(x, pts, w, c, a) {
  const n = pts.length; if (n < 3 || a <= 0) return;
  const l = [], r = [];
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, h = w / 2 * (1 - i / (n - 1));
    l.push([pts[i][0] - dy / d * h, pts[i][1] + dx / d * h]); r.push([pts[i][0] + dy / d * h, pts[i][1] - dx / d * h]);
  }
  const [hx, hy] = pts[0], far = Math.max(1, ...pts.map(p => Math.hypot(p[0] - hx, p[1] - hy))), g2 = x.createRadialGradient(hx, hy, 0, hx, hy, far);
  g2.addColorStop(0, `rgba(${c},${a})`); g2.addColorStop(.5, `rgba(${c},${a * .4})`); g2.addColorStop(1, `rgba(${c},0)`);
  x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g2; x.beginPath(); for (const p of l.concat(r.reverse())) x.lineTo(p[0], p[1]); x.closePath(); x.fill(); x.restore();
}
