// Sound made with WebAudio (no files), plus phone vibration. Everything runs through one bus with a
// touch of room echo and a limiter, so stacked sounds never crackle. js/music.js plays on it too.
import { S } from './save.js';
let ac = null, bus = null, room = null, hiss = null;
// fx.js listens here to add sparks: every sfx tells its name, even when sound is off.
export const HEARD = new Set();
// music.js starts once sound is unlocked: it gets the context and the limiter to play into.
export const READY = new Set();
export function unlock() {
  if (!ac) try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .18; lim.connect(ac.destination);
    bus = ac.createGain(); bus.connect(lim);
    // the room: a second of noise fading out makes a small café echo
    const len = Math.floor(ac.sampleRate * .9), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const cv = ac.createConvolver(); cv.buffer = ir; room = ac.createGain(); room.gain.value = .2; room.connect(cv).connect(lim);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    for (const f of READY) f(ac, lim, room, hiss);
  } catch { ac = ac && bus ? ac : null; }
  if (ac && ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
}
// Quiet while the app is in the background (iPhone would keep playing otherwise).
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });

export function tone(f, d = .08, type = 'sine', v = .12, slide = 0, delay = 0) {
  if (!S.settings.sound || !ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g); g.connect(bus); g.connect(room); o.start(t); o.stop(t + d + .02);
}
// filtered noise: pops, whooshes, thumps. from/to: the filter sweep in Hz.
export function noise(d = .1, v = .1, from = 2000, to = from, type = 'bandpass', delay = 0) {
  if (!S.settings.sound || !ac) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = hiss; f.type = type; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(f).connect(g); g.connect(bus); g.connect(room); s.start(t, Math.random() * .5, d + .02);
}
const bell = (f, d, v, delay = 0) => { tone(f, d, 'triangle', v, 0, delay); tone(f * 2.01, d * .6, 'sine', v * .35, 0, delay); };
// Matches close together climb a happy scale, so a hot streak sounds like one.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let streak = 0, lastGood = 0;
const say = name => { for (const f of HEARD) try { f(name); } catch { /* looks only */ } };
export const sfx = {
  tap: () => { tone(660, .05, 'triangle', .06); noise(.02, .03, 3800); buzz(6); },
  place: () => { tone(880, .07, 'triangle', .08); tone(440, .06, 'sine', .07, -120); noise(.03, .05, 2600); buzz(8); say('place'); },
  note: () => tone(1200, .04, 'sine', .05),
  wrong: () => { tone(220, .14, 'square', .05, -60); buzz(40); },
  stomp: () => { tone(120, .3, 'sine', .3, -75); tone(110, .22, 'sawtooth', .09, -60); noise(.28, .2, 900, 90, 'lowpass'); buzz([30, 40, 60]); say('stomp'); },
  grr: () => { tone(150, .35, 'sawtooth', .07, 40); noise(.35, .05, 300, 900); },
  whoosh: () => noise(.34, .13, 400, 5200),
  good: () => {
    const now = performance.now(); streak = now - lastGood < 2600 ? Math.min(SCALE.length - 1, streak + 1) : 0; lastGood = now;
    const f = 587.3 * Math.pow(2, SCALE[streak] / 12); bell(f, .16, .08); bell(f * 1.5, .22, .07, .07); noise(.06, .05, 5200, 8000, 'highpass'); say('good');
  },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, .34, .09, i * .1)); [262, 330, 392].forEach(f => tone(f, .9, 'triangle', .05, 0, .42)); noise(.7, .05, 6000, 9000, 'highpass', .42); say('win'); },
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
