// Tiny sound effects made with WebAudio, plus phone vibration. Both follow the settings.
import { S } from './save.js';
let ac = null;
export function unlock() { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } if (ac && ac.state === 'suspended') ac.resume(); }
export function tone(f, d = .08, type = 'sine', v = .12, slide = 0, delay = 0) {
  if (!S.settings.sound || !ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
}
export const sfx = {
  tap: () => { tone(660, .05, 'triangle', .06); buzz(6); },
  place: () => { tone(880, .07, 'triangle', .09); buzz(8); },
  note: () => tone(1200, .04, 'sine', .05),
  wrong: () => { tone(220, .14, 'square', .05, -60); buzz(40); },
  stomp: () => { tone(110, .22, 'sawtooth', .12, -60); tone(80, .3, 'square', .06, -30, .05); buzz([30, 40, 60]); },
  grr: () => tone(150, .35, 'sawtooth', .07, 40),
  good: () => { tone(660, .08, 'triangle', .08); tone(990, .1, 'triangle', .08, 0, .08); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'triangle', .1, 0, i * .11)),
};
// Android: navigator.vibrate. iPhone has no vibrate, but toggling a hidden switch control
// gives one light taptic tick (Safari 18+), so a pattern becomes one to three ticks.
export function buzz(p) {
  if (!S.settings.vib) return;
  if (navigator.vibrate) { try { navigator.vibrate(p); } catch { /* blocked */ } return; }
  if (!Array.isArray(p)) return tick();
  let t = 0;
  for (let i = 0; i < p.length && i < 6; i += 2) { if (t) setTimeout(tick, t); else tick(); t += (p[i] || 0) + (p[i + 1] || 0) + 40; }
}
let lastTick = 0;
function tick() {
  const now = performance.now(); if (now - lastTick < 35) return; lastTick = now;
  try {
    const l = document.createElement('label'), c = document.createElement('input');
    l.ariaHidden = 'true'; l.style.display = 'none'; c.type = 'checkbox'; c.setAttribute('switch', '');
    l.appendChild(c); document.head.appendChild(l); l.click(); l.remove();
  } catch { /* no haptics here */ }
}
