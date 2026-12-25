// The world of Hold Your Rage: sunset over Tokyo that turns to neon night as the coffee cools,
// rolling hills of coffee under foam, paper lanterns, and everything that flies off a fast duck.
import { VW, VH, BASE, ground, slope } from './engine.js';
import { once, glow, noise, tint, fade, skin } from '../paint.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function mix(a, b, t) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
export const newScene = () => ({ parts: [], trail: [], was: true, air: 0, shake: 0, perfect: 0, bonks: 0, t: 0, spin: 0 });

// Tokyo at dusk, painted once: k 0 the dark buildings, k 1 their lights.
const SW = 900, SH = 170;
const city = k => once('city' + k, SW * 2, SH * 2, q => {
  q.scale(2, 2);
  for (let i = 0, x = 0; x < SW; i++) {
    const w = 26 + noise(i) * 34, h = 34 + noise(i + 40) * 78, y = SH - h;
    if (!k) {
      const v = q.createLinearGradient(0, y, 0, SH); v.addColorStop(0, '#5c3a6a'); v.addColorStop(1, '#a8627a'); q.fillStyle = v; q.fillRect(x, y, w - 2, h);
      if (noise(i + 9) > .6) q.fillRect(x + w * .4, y - 12, 3, 12);
      q.fillStyle = 'rgba(255,220,190,.18)'; q.fillRect(x, y, 3, h);
    } else {
      for (let a = 5; a < w - 7; a += 7) for (let b = 6; b < h - 4; b += 9) if (noise(i * 31 + a * 7 + b) > .45) { q.fillStyle = ['#ffd98a', '#ffeec8', '#7ae8ff', '#ff9ad0'][(noise(a + b * 3 + i) * 4) | 0]; q.globalAlpha = .55 + noise(a * b) * .45; q.fillRect(x + a, y + b, 3.4, 4.6); }
      q.globalAlpha = 1;
      if (noise(i + 9) > .6) { q.fillStyle = '#ff4a4a'; q.fillRect(x + w * .4 - 1, y - 14, 5, 4); }
      if (noise(i + 17) > .62 && h > 60) { q.fillStyle = ['#ff4ac0', '#3ae0ff', '#ffb02a'][i % 3]; q.fillRect(x + w - 11, y + 12, 6, 30); }
    }
    x += w;
  }
  // the tower
  const tx = 470; q.lineWidth = 3.2; q.strokeStyle = k ? '#ff8a3a' : '#c8543a'; q.beginPath();
  q.moveTo(tx - 24, SH); q.quadraticCurveTo(tx - 5, SH - 60, tx, SH - 158); q.quadraticCurveTo(tx + 5, SH - 60, tx + 24, SH);
  for (let b = 0; b < 7; b++) { const y = SH - 12 - b * 18, s = 20 - b * 2.8; q.moveTo(tx - s, y); q.lineTo(tx + s, y); q.moveTo(tx - s, y); q.lineTo(tx + s * .8, y - 18); }
  q.stroke(); if (k) { q.fillStyle = '#fff0b0'; q.fillRect(tx - 13, SH - 68, 26, 6); q.fillRect(tx - 6, SH - 114, 12, 5); }
});
const puff = () => once('puff', 240, 120, q => {
  const v = q.createLinearGradient(0, 10, 0, 105); v.addColorStop(0, '#fffaf0'); v.addColorStop(1, '#ffc2a0'); q.fillStyle = v; q.beginPath();
  for (const [x, y, r] of [[50, 76, 28], [88, 52, 38], [132, 60, 34], [172, 76, 28], [205, 86, 18], [24, 88, 16]]) { q.moveTo(x + r, y); q.arc(x, y, r, 0, 7); }
  q.fill(); q.globalCompositeOperation = 'destination-out'; const e = q.createLinearGradient(0, 74, 0, 108); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)'); q.fillStyle = e; q.fillRect(0, 74, 240, 60);
});
const lantern = () => once('lantern', 60, 78, q => {
  q.scale(2, 2); const v = q.createLinearGradient(2, 0, 28, 0); v.addColorStop(0, '#a01e1a'); v.addColorStop(.45, '#ff6a3a'); v.addColorStop(1, '#b0241c');
  q.fillStyle = v; q.beginPath(); q.ellipse(15, 19, 12, 14, 0, 0, 7); q.fill(); q.strokeStyle = 'rgba(90,10,10,.45)'; q.lineWidth = 1; for (const y of [10, 15, 20, 25, 30]) { q.beginPath(); q.moveTo(4, y); q.quadraticCurveTo(15, y + 3, 26, y); q.stroke(); }
  q.fillStyle = '#20140c'; q.fillRect(8, 3, 14, 4); q.fillRect(8, 31, 14, 4); q.fillStyle = '#ffe9a8'; q.beginPath(); q.arc(15, 19, 4, 0, 7); q.fill();
});
const tree = () => once('sakura', 220, 240, q => {
  q.strokeStyle = '#4a2a20'; q.lineCap = 'round'; q.lineWidth = 13; q.beginPath(); q.moveTo(110, 240); q.quadraticCurveTo(98, 170, 112, 120); q.stroke(); q.lineWidth = 7; q.beginPath(); q.moveTo(106, 165); q.lineTo(68, 112); q.moveTo(108, 150); q.lineTo(156, 108); q.stroke();
  for (const [dy, c] of [[10, '#c8567e'], [0, '#f48ab0'], [-9, '#ffbcd2']]) { q.fillStyle = c; for (let i = 0; i < 26; i++) { const a = noise(i) * TAU, r = Math.sqrt(noise(i + 5)); q.beginPath(); q.arc(110 + Math.cos(a) * r * 76, 78 + dy + Math.sin(a) * r * 46, 14 + noise(i + 9) * 12 - (dy < 0 ? 7 : 0), 0, 7); q.fill(); } }
  q.fillStyle = '#fff0f6'; for (let i = 0; i < 40; i++) { const a = noise(i + 60) * TAU, r = Math.sqrt(noise(i + 85)); q.beginPath(); q.arc(110 + Math.cos(a) * r * 82, 72 + Math.sin(a) * r * 50, 2.6, 0, 7); q.fill(); }
});

function sky(q, g, cool, time) {
  const v = q.createLinearGradient(0, 0, 0, VH);
  v.addColorStop(0, mix('#e8603a', '#171038', cool)); v.addColorStop(.38, mix('#ff9a52', '#4a2470', cool)); v.addColorStop(.72, mix('#ffd890', '#d8547a', cool)); v.addColorStop(1, mix('#ffe8b8', '#ff9a6a', cool));
  q.fillStyle = v; q.fillRect(0, 0, VW, VH);
  if (cool > .25) { q.fillStyle = '#fff6e0'; for (let i = 0; i < 40; i++) { q.globalAlpha = (cool - .25) * (.4 + .6 * Math.abs(Math.sin(time * 1.6 + i * 2.1))) * noise(i + 3); q.fillRect(noise(i) * VW, noise(i + 50) * 190, 1.8, 1.8); } q.globalAlpha = 1; }
  // the low sun, sinking as the coffee cools
  const sx = VW * .7 - g.x * .003, sy = 118 + cool * 110;
  glow(q, sx, sy, 210, '#ffb060', .75); const s = q.createLinearGradient(0, sy - 46, 0, sy + 46); s.addColorStop(0, '#fff6c8'); s.addColorStop(1, mix('#ff9a4a', '#ff4a6a', cool)); q.fillStyle = s; q.beginPath(); q.arc(sx, sy, 44, 0, 7); q.fill();
  // the mountain
  const mx = 96 - g.x * .008 % 700, m = q.createLinearGradient(0, 130, 0, 290); m.addColorStop(0, mix('#8a5a80', '#3c2a68', cool)); m.addColorStop(1, mix('#f0a884', '#a04a80', cool));
  q.fillStyle = m; q.beginPath(); q.moveTo(mx - 170, 300); q.quadraticCurveTo(mx - 50, 220, mx - 20, 138); q.lineTo(mx + 20, 138); q.quadraticCurveTo(mx + 50, 220, mx + 170, 300); q.fill();
  q.fillStyle = mix('#fff8f0', '#d8c8f8', cool); q.beginPath(); q.moveTo(mx - 36, 176); q.lineTo(mx - 20, 138); q.lineTo(mx + 20, 138); q.lineTo(mx + 36, 176); q.lineTo(mx + 22, 166); q.lineTo(mx + 12, 184); q.lineTo(mx, 168); q.lineTo(mx - 13, 186); q.lineTo(mx - 22, 166); q.closePath(); q.fill();
  // clouds behind the city
  const p = puff();
  for (let k = 0; k < 5; k++) { const w = 90 + k * 22, span = VW + 260, x = ((k * 173 - g.x * (.02 + k * .008) - time * 3) % span + span) % span - 180; q.globalAlpha = .75 - cool * .35; q.drawImage(p, x, 26 + (k * 47) % 110, w, w * .5); }
  q.globalAlpha = 1;
  const off = -((g.x * .06) % SW), cy = VH * .74 - SH + 26; // the city slides by slowly
  for (let x = off; x < VW; x += SW) { q.drawImage(city(0), x, cy, SW, SH); if (cool > .08) { q.globalAlpha = Math.min(1, cool * 1.7); q.drawImage(city(1), x, cy, SW, SH); q.globalAlpha = 1; } }
  const hz = q.createLinearGradient(0, cy + 60, 0, cy + SH + 20); hz.addColorStop(0, 'rgba(255,190,140,0)'); hz.addColorStop(1, mix('#ffd0a0', '#e0608a', cool)); q.fillStyle = hz; q.fillRect(0, cy + 60, VW, VH);
}

function far(q, g, z, camX, camY, x0, x1, bottom, k, lift, top, foot) {
  q.beginPath(); q.moveTo(x0, bottom);
  const at = x => ground(g.H, x * k + camX * (1 - k) * .25 + 900 * (1 + k)) * .6 + BASE * .4 - lift;
  for (let x = x0; x <= x1 + 14; x += 14) q.lineTo(x, at(x)); q.lineTo(x1 + 14, bottom); q.closePath();
  const v = q.createLinearGradient(0, BASE - lift - 70, 0, BASE + 120); v.addColorStop(0, top); v.addColorStop(1, foot); q.fillStyle = v; q.fill();
  q.beginPath(); for (let x = x0; x <= x1 + 14; x += 14) q.lineTo(x, at(x) + 2); q.lineWidth = 5; q.strokeStyle = 'rgba(255,236,205,.5)'; q.stroke();
}

export function draw(q, s, g, o) { // o: dt, hold, going, time (level seconds), duck, calm
  const dt = o.dt || 0; s.t += dt;
  const gy = ground(g.H, g.x), above = Math.max(0, gy - g.y), sp = Math.hypot(g.vx, g.vy);
  const z = clamp(230 / (above + 150), .55, 1), camX = g.x - VW * .3 / z, camY = Math.min(gy, BASE) - VH * .74 / z + Math.max(0, above - 150) * .15;
  const cool = Math.min(1, g.t / o.time);
  react(s, g, o, dt, gy, sp);
  q.setTransform(2, 0, 0, 2, 0, 0);
  sky(q, g, cool, s.t);
  q.save();
  if (s.shake > .1 && !o.calm) q.translate((Math.random() - .5) * s.shake, (Math.random() - .5) * s.shake);
  q.scale(z, z); q.translate(-camX, -camY);
  const x0 = camX - 14, x1 = camX + VW / z + 14, bottom = camY + VH / z + 14;
  far(q, g, z, camX, camY, x0, x1, bottom, .35, 74, mix('#d08a62', '#7a3a70', cool), mix('#a05a3c', '#4a2050', cool));
  far(q, g, z, camX, camY, x0, x1, bottom, .6, 34, mix('#b06a3e', '#5e2c50', cool), mix('#7a4424', '#38183a', cool));
  props(q, g, s, x0, x1, cool);
  hills(q, g, x0, x1, bottom);
  if (g.H.len < x1 + 260) mug(q, g.H.len, ground(g.H, g.H.len), s.t);
  // the duck's shadow on the foam
  const sh = clamp(1 - above / 260, .12, 1); q.save(); q.translate(g.x, gy + 4); q.rotate(Math.atan(slope(g.H, g.x))); q.globalAlpha = .34 * sh; q.fillStyle = '#3a1a0a'; q.beginPath(); q.ellipse(0, 0, 25 * (.6 + sh * .4), 5.5, 0, 0, 7); q.fill(); q.restore();
  trail(q, s, g);
  bits(q, s, false);
  rider(q, s, g, o, sp);
  bits(q, s, true);
  q.restore();
  air(q, s, g, sp, cool, o);
}

function props(q, g, s, x0, x1, cool) {
  const gap = 300;
  for (let i = Math.floor((x0 - 120) / gap); i <= Math.ceil((x1 + 120) / gap); i++) {
    if (i < 1) continue;
    const x = i * gap + noise(i) * 150, y = ground(g.H, x) + 6, k = noise(i + 21); if (x > g.H.len - 60) continue;
    if (k < .42) { const S = 118 + noise(i + 4) * 46; q.drawImage(tree(), x - S / 2, y - S * 1.06, S, S * 1.09); }
    else if (k < .8) {
      const h = 92, sway = Math.sin(s.t * 1.8 + i) * .12;
      q.lineCap = 'round'; q.strokeStyle = '#2a160e'; q.lineWidth = 6; q.beginPath(); q.moveTo(x, y); q.lineTo(x, y - h); q.lineTo(x + 34, y - h - 5); q.stroke(); q.strokeStyle = '#7a4a2c'; q.lineWidth = 2; q.beginPath(); q.moveTo(x - 1, y); q.lineTo(x - 1, y - h); q.stroke();
      glow(q, x + 30, y - h + 24, 58 + cool * 34, '#ff7a30', .5 + cool * .45);
      q.save(); q.translate(x + 30, y - h - 4); q.rotate(sway); q.drawImage(lantern(), -15, 2, 30, 39); q.restore();
      glow(q, x + 30, y + 2, 50, '#ff9a4a', .22 + cool * .3);
    } else { // sugar cubes
      for (const [a, b, r] of [[0, 0, .05], [27, 2, -.08], [13, -24, .16]]) { q.save(); q.translate(x + a, y - 10 + b); q.rotate(r); q.fillStyle = '#d8b48e'; q.fillRect(-12, -12, 25, 25); q.fillStyle = '#fffaf0'; q.fillRect(-13, -13, 22, 22); q.fillStyle = '#fff'; q.fillRect(-10, -11, 9, 3); q.restore(); }
    }
  }
}

function hills(q, g, x0, x1, bottom) {
  const ST = 6, a = Math.floor(x0 / ST) * ST, ys = []; for (let x = a; x <= x1 + ST; x += ST) ys.push(ground(g.H, x));
  const line = (dy) => { q.beginPath(); for (let i = 0; i < ys.length; i++) i ? q.lineTo(a + i * ST, ys[i] + dy) : q.moveTo(a, ys[0] + dy); };
  line(0); q.lineTo(a + ys.length * ST, bottom); q.lineTo(a, bottom); q.closePath();
  const v = q.createLinearGradient(0, BASE - 140, 0, BASE + 260); v.addColorStop(0, '#d8935a'); v.addColorStop(.3, '#a3602f'); v.addColorStop(.62, '#663415'); v.addColorStop(1, '#2c140a'); q.fillStyle = v; q.fill();
  q.save(); q.clip();
  // bands of darker roast that follow the hills
  q.lineCap = 'butt'; for (const [d, w, c] of [[62, 16, 'rgba(60,24,8,.2)'], [104, 26, 'rgba(60,24,8,.2)'], [160, 34, 'rgba(40,14,4,.24)'], [40, 5, 'rgba(255,214,150,.2)']]) { line(d); q.lineWidth = w; q.strokeStyle = c; q.stroke(); }
  // a grain in the coffee, and light soaking in just under the foam
  skin(q, 'stone', .55, 220, .5, [x0, BASE - 220, x1 - x0, bottom - BASE + 220]);
  line(34); q.lineWidth = 34; q.strokeStyle = 'rgba(255,150,70,.16)'; q.stroke(); line(26); q.lineWidth = 16; q.strokeStyle = 'rgba(255,190,110,.2)'; q.stroke();
  // latte art and beans set in the coffee
  for (let i = Math.floor(x0 / 180); i * 180 < x1 + 60; i++) {
    const x = i * 180 + 60 + noise(i + 2) * 70, y = ground(g.H, x) + 74 + noise(i + 8) * 26; q.save(); q.translate(x, y); q.rotate(Math.atan(slope(g.H, x)) * .7);
    if (i % 3) { q.scale(1.25, 1); q.rotate(.4 + noise(i)); q.fillStyle = '#3a1a0a'; q.beginPath(); q.ellipse(0, 0, 11, 8, 0, 0, 7); q.fill(); q.fillStyle = '#7a4320'; q.beginPath(); q.ellipse(-1, -1.5, 9.5, 6, 0, 0, 7); q.fill(); q.strokeStyle = '#2a1006'; q.lineWidth = 1.8; q.beginPath(); q.moveTo(-9, 0); q.quadraticCurveTo(-2, -4, 0, 0); q.quadraticCurveTo(3, 4, 10, 0); q.stroke(); }
    else { q.fillStyle = 'rgba(255,232,196,.5)'; for (const k of [1, .62, .3]) { q.fillStyle = k === .62 ? '#9a5a2c' : 'rgba(255,232,196,.75)'; q.beginPath(); q.moveTo(0, 17 * k); q.bezierCurveTo(-28 * k, -4 * k, -13 * k, -21 * k, 0, -8 * k); q.bezierCurveTo(13 * k, -21 * k, 28 * k, -4 * k, 0, 17 * k); q.fill(); } }
    q.restore();
  }
  q.restore();
  // foam: a shaded underside with drips, a thick cream top, bubbles, and a bright lit edge
  q.lineJoin = 'round'; q.lineCap = 'round';
  q.strokeStyle = 'rgba(50,18,4,.3)'; line(21); q.lineWidth = 12; q.stroke();
  q.fillStyle = '#e9c08c'; for (let i = Math.floor(x0 / 34); i * 34 < x1; i++) { const n = noise(i + 31); if (n < .35) continue; const x = i * 34 + noise(i) * 16, y = ground(g.H, x) + 8, w = 5 + n * 5, h = 10 + n * 20; q.beginPath(); q.moveTo(x - w * 1.7, y); q.quadraticCurveTo(x - w, y + 4, x - w * .8, y + h - w); q.arc(x, y + h - w * .6, w * .8, Math.PI, 0, true); q.quadraticCurveTo(x + w, y + 4, x + w * 1.7, y); q.fill(); }
  q.strokeStyle = '#e9c08c'; line(12); q.lineWidth = 15; q.stroke();
  q.strokeStyle = '#fff0d4'; line(6); q.lineWidth = 14; q.stroke();
  for (let i = Math.floor(x0 / 17); i * 17 < x1; i++) { const n = noise(i + 71), x = i * 17 + n * 9, y = ground(g.H, x) + 7 + noise(i) * 9, r = 1.4 + n * 3; q.fillStyle = 'rgba(214,160,104,.55)'; q.beginPath(); q.arc(x, y + .7, r, 0, 7); q.fill(); q.fillStyle = '#fffaf0'; q.beginPath(); q.arc(x - r * .2, y - r * .1, r * .74, 0, 7); q.fill(); }
  q.strokeStyle = 'rgba(150,84,40,.22)'; line(14); q.lineWidth = 5; q.stroke(); // the foam turns away from the light
  q.strokeStyle = '#fff'; line(1.5); q.lineWidth = 3; q.stroke();
  q.strokeStyle = 'rgba(70,28,10,.75)'; line(-1.2); q.lineWidth = 1.8; q.stroke();
}

function trail(q, s, g) {
  const T = s.trail; if (T.length < 3) return;
  const hot = g.boost > 0, c = hot ? '#ff8a2a' : '#fff2d2'; q.fillStyle = fade(c, hot ? .55 : .34); q.beginPath();
  T.forEach((p, i) => { const w = (1 - i / T.length) * (hot ? 15 : 10); i ? q.lineTo(p[0], p[1] - w) : q.moveTo(p[0], p[1] - w); });
  for (let i = T.length - 1; i >= 0; i--) q.lineTo(T[i][0], T[i][1] + (1 - i / T.length) * (hot ? 15 : 10)); q.closePath(); q.fill();
}
function rider(q, s, g, o, sp) {
  const ang = Math.atan2(g.vy, g.vx), heavy = o.hold && o.going, hot = g.boost > 0;
  if (hot) glow(q, g.x, g.y - 14, 82, '#ff8a2a', .8); else glow(q, g.x, g.y - 16, 46, '#fff0c0', .4);
  q.save(); q.translate(g.x, g.y - 4); q.rotate(ang); if (heavy) q.scale(1.1, .86);
  if (hot) { const L = 44 + Math.random() * 22; for (const [k, c] of [[1, '#ff5a1a'], [.72, '#ffb02a'], [.4, '#fff6c8']]) { q.fillStyle = c; q.beginPath(); q.moveTo(-20, -15 * k); q.quadraticCurveTo(-34 - L * k * .4, -16 * k, -22 - L * k, -4); q.quadraticCurveTo(-34 - L * k * .4, 8 * k, -20, 7 * k); q.fill(); } }
  // he rides a saucer
  q.lineWidth = 2.4; q.strokeStyle = '#20140c'; q.fillStyle = '#d8c0a0'; q.beginPath(); q.ellipse(0, 1, 27, 7, 0, 0, 7); q.fill(); q.stroke(); q.fillStyle = '#fffaf0'; q.beginPath(); q.ellipse(0, -1, 26, 5.6, 0, 0, 7); q.fill(); q.strokeStyle = '#d63a2a'; q.lineWidth = 1.6; q.beginPath(); q.ellipse(0, -1, 20, 3.6, 0, 0, 7); q.stroke();
  const d = o.duck; if (d && (d.complete === undefined || d.complete && d.naturalWidth)) try { q.drawImage(d, -28, -50, 56, 56); } catch { /* not loaded yet */ }
  q.restore();
  if (sp > 900 && !hot) { q.save(); q.translate(g.x, g.y - 18); q.rotate(ang); q.strokeStyle = `rgba(255,255,255,${clamp((sp - 900) / 500, 0, .7)})`; q.lineWidth = 3.5; q.beginPath(); q.arc(2, 0, 36, -1.05, 1.05); q.stroke(); q.restore(); }
}

// What the last moment did to the world: spray, puffs, sparks and shakes.
function react(s, g, o, dt, gy, sp) {
  const P = s.parts, add = (n, f) => { for (let i = 0; i < n && P.length < 120; i++) P.push(f()); }, R = () => Math.random() - .5;
  if (dt) {
    s.trail.unshift([g.x, g.y - 14]); if (s.trail.length > 16) s.trail.pop(); if (!o.going) s.trail.length = 0;
    if (g.on && o.going && sp > 330) add(Math.random() < sp / 900 ? 2 : 0, () => ({ x: g.x - 20, y: g.y - 2, vx: g.vx * .35 + R() * 120, vy: -70 - Math.random() * sp * .2, r: 2 + Math.random() * 3.5, t: 1, k: 1.9, g: 700, c: Math.random() < .7 ? '#fff6e2' : '#e9c08c' }));
    if (g.boost > 0) add(2, () => ({ x: g.x - 30, y: g.y - 10 + R() * 12, vx: g.vx * .2 + R() * 90, vy: R() * 130, r: 4 + Math.random() * 5, t: 1, k: 2.2, g: -160, c: Math.random() < .5 ? '#ffb02a' : '#ff5a1a', lit: true }));
    if (g.on && !s.was && s.air > .3) { const n = clamp(s.air * 16, 6, 20) | 0; add(n, () => ({ x: g.x, y: gy - 2, vx: g.vx * .3 + R() * 420, vy: -60 - Math.random() * 230, r: 3 + Math.random() * 5, t: 1, k: 1.6, g: 620, c: '#fff6e2' })); s.shake = Math.max(s.shake, clamp(s.air * 3, 0, 5)); }
    if (g.perfect > s.perfect) add(16, () => { const a = Math.random() * TAU, v = 120 + Math.random() * 260; return { x: g.x, y: g.y - 16, vx: g.vx * .7 + Math.cos(a) * v, vy: Math.sin(a) * v, r: 6 + Math.random() * 5, t: 1, k: 1.4, g: 160, c: '#ffd84a', star: true, front: true }; });
    if (g.bonks > s.bonks) s.shake = 9;
    s.perfect = g.perfect; s.bonks = g.bonks; s.air = g.on ? 0 : g.air; s.was = g.on; s.shake *= Math.pow(.004, dt);
    for (const p of P) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.t -= dt * p.k; }
    s.parts = P.filter(p => p.t > 0);
  }
}
function bits(q, s, front) {
  for (const p of s.parts) {
    if (!!p.front !== front) continue;
    if (p.star) { const r = p.r * p.t; glow(q, p.x, p.y, r * 2.4, '#ffc030', .5); q.fillStyle = p.c; q.beginPath(); q.moveTo(p.x, p.y - r); q.lineTo(p.x + r * .28, p.y - r * .28); q.lineTo(p.x + r, p.y); q.lineTo(p.x + r * .28, p.y + r * .28); q.lineTo(p.x, p.y + r); q.lineTo(p.x - r * .28, p.y + r * .28); q.lineTo(p.x - r, p.y); q.lineTo(p.x - r * .28, p.y - r * .28); q.closePath(); q.fill(); continue; }
    if (p.lit) glow(q, p.x, p.y, p.r * 3 * p.t, p.c, .8);
    q.globalAlpha = Math.min(1, p.t * 1.6); q.fillStyle = p.c; q.beginPath(); q.arc(p.x, p.y, p.r * (.5 + p.t * .5), 0, 7); q.fill(); q.globalAlpha = 1;
  }
}
// Petals on the wind, speed lines, and the darkened edges of the picture.
function air(q, s, g, sp, cool, o) {
  q.lineCap = 'round'; if (!o.calm) s.spin += (o.dt || 0) * (30 + sp * .5);
  for (let i = 0; i < 16; i++) { const span = VW + 40, k = .5 + noise(i + 6), x = ((noise(i) * span - s.spin * k) % span + span) % span - 20, y = (noise(i + 30) * VH + s.t * 26 * k + Math.sin(s.t * 1.4 + i) * 16) % VH; q.save(); q.translate(x, y); q.rotate(s.t * k * 2 + i); q.fillStyle = i % 3 ? '#ffb4cc' : '#ffe0ea'; q.globalAlpha = .9; q.beginPath(); q.ellipse(0, 0, 4.4 * k, 2.4 * k, 0, 0, 7); q.fill(); q.restore(); }
  const f = clamp((sp - 620) / 700, 0, 1); if (f > 0 && !o.calm) { q.strokeStyle = `rgba(255,255,255,${.34 * f})`; q.lineWidth = 2; q.beginPath(); for (let i = 0; i < 9; i++) { const y = noise(i + (s.t * 9 | 0) * 3) * VH, x = noise(i * 5 + (s.t * 9 | 0)) * VW, l = 40 + 90 * f; q.moveTo(x, y); q.lineTo(x + l, y - l * clamp(g.vy / (g.vx || 1), -1, 1) * -1); } q.stroke(); }
  const v = once('vig', 90, 105, k => { const r = k.createRadialGradient(45, 48, 34, 45, 52, 76); r.addColorStop(0, 'rgba(40,10,20,0)'); r.addColorStop(1, 'rgba(40,10,20,.42)'); k.fillStyle = r; k.fillRect(0, 0, 90, 105); }); q.drawImage(v, 0, 0, VW, VH);
}
function mug(q, x, y, t) {
  y += 6; glow(q, x + 55, y - 90, 190, '#ffd070', .75);
  q.strokeStyle = 'rgba(255,255,255,.5)'; q.lineCap = 'round'; for (const dx of [26, 55, 84]) { q.lineWidth = 9; q.beginPath(); for (let k = 0; k <= 8; k++) { const a = x + dx + Math.sin(t * 2.4 + k * .8 + dx) * (3 + k), b = y - 128 - k * 9; k ? q.lineTo(a, b) : q.moveTo(a, b); } q.stroke(); }
  q.lineWidth = 17; q.strokeStyle = '#20140c'; q.beginPath(); q.arc(x + 112, y - 62, 27, -1.35, 1.35); q.stroke(); q.lineWidth = 10; q.strokeStyle = '#f0dcc0'; q.stroke();
  const v = q.createLinearGradient(x, 0, x + 110, 0); v.addColorStop(0, '#d8bc98'); v.addColorStop(.3, '#fffdf6'); v.addColorStop(.7, '#fff2dc'); v.addColorStop(1, '#c8a47c');
  q.lineWidth = 4; q.strokeStyle = '#20140c'; q.fillStyle = v; q.beginPath(); q.moveTo(x, y - 118); q.lineTo(x + 110, y - 118); q.lineTo(x + 110, y - 28); q.quadraticCurveTo(x + 110, y, x + 82, y); q.lineTo(x + 28, y); q.quadraticCurveTo(x, y, x, y - 28); q.closePath(); q.fill(); q.stroke();
  q.fillStyle = '#d63a2a'; q.fillRect(x + 2, y - 78, 106, 26); q.fillStyle = 'rgba(255,255,255,.25)'; q.fillRect(x + 2, y - 78, 106, 7);
  q.fillStyle = '#fff8ec'; q.font = '900 20px Georgia, serif'; q.textAlign = 'center'; q.fillText('RAGE', x + 55, y - 58);
  q.fillStyle = '#5a2c12'; q.beginPath(); q.ellipse(x + 55, y - 118, 55, 13, 0, 0, 7); q.fill(); q.stroke(); q.fillStyle = '#d8935a'; q.beginPath(); q.ellipse(x + 55, y - 116, 45, 8.5, 0, 0, 7); q.fill(); q.fillStyle = '#fff0d4'; q.beginPath(); q.ellipse(x + 50, y - 117, 22, 4.5, 0, 0, 7); q.fill();
}
