// Quiet lo-fi café music, made in code: electric piano chords, soft bass, brushed drums and a little
// melody that is never quite the same twice. Settings > Music turns it off. It plays a touch brighter
// on home and steps back inside a game.
import { S } from './save.js';
import { READY } from './audio.js';

const BPM = 78, BEAT = 60 / BPM, BAR = BEAT * 4;
// one chord a bar: [bass note, piano notes] as MIDI numbers. Fmaj7 Em7 Dm9 Cmaj9 / Bbmaj7 Am7 Gm9 C13
const SONG = [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [53, 57, 60, 64]], [36, [52, 55, 59, 62]], [34, [53, 57, 62, 65]], [33, [55, 60, 64, 67]], [31, [53, 58, 62, 69]], [36, [52, 58, 62, 69]]];
const TUNE = [65, 67, 69, 72, 74, 77, 79]; // F major without the notes that clash
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let ac = null, out = null, soft = null, hiss = null, bar = 0, next = 0, timer = 0, at = 3;

READY.add((ctx, lim, room, h) => {
  ac = ctx; hiss = h; out = ac.createGain(); out.gain.value = 0; soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2400;
  soft.connect(out); out.connect(lim); const send = ac.createGain(); send.gain.value = .5; out.connect(send).connect(room);
  tuneMusic();
});
const level = () => S.settings.sound && S.settings.music ? (document.querySelector('.home') ? .34 : .22) : 0;
// Call when a screen or a setting changes.
export function tuneMusic() {
  if (!ac) return; const v = level(), t = ac.currentTime;
  out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(v, t, .5); soft.frequency.setTargetAtTime(document.querySelector('.home') ? 3000 : 1500, t, .6);
  if (v && !timer) { next = Math.max(next, t + .15); timer = setInterval(ahead, 400); ahead(); }
  else if (!v && timer) { clearInterval(timer); timer = 0; }
}
function ahead() { if (ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .1; while (next < ac.currentTime + 1.2) { play(next, bar++); next += BAR; } }
function note(f, t, d, v, type = 'sine', attack = .008) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = Math.random() * 8 - 4;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(soft); o.start(t); o.stop(t + d + .05);
}
const keys = (m, t, d, v) => { note(hz(m), t, d, v); note(hz(m) * 2, t, d * .5, v * .28); note(hz(m) * 4, t, .12, v * .14); };
function brush(t, d, v, f, type) {
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; q.type = type; q.frequency.value = f;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .7, d + .02);
}
function play(t, n) {
  const [low, ch] = SONG[n % SONG.length], swing = BEAT * .08;
  ch.forEach((m, i) => { keys(m, t + i * .018, BAR * .8, .085); keys(m, t + BEAT * 2.5 + swing + i * .012, BEAT * 1.2, .05); });
  note(hz(low), t, BEAT * 1.6, .3, 'triangle'); note(hz(low), t + BEAT * 2.5 + swing, BEAT * .9, .2, 'triangle'); if (n % 2) note(hz(low + 7), t + BEAT * 3.5 + swing, BEAT * .4, .14, 'triangle');
  if (n >= 2) { // the drums come in after two bars
    for (const b of [0, 2.5]) { const o = ac.createOscillator(), g = ac.createGain(), k = t + b * BEAT + (b ? swing : 0); o.frequency.setValueAtTime(110, k); o.frequency.exponentialRampToValueAtTime(42, k + .13); g.gain.setValueAtTime(.42, k); g.gain.exponentialRampToValueAtTime(.001, k + .2); o.connect(g).connect(out); o.start(k); o.stop(k + .22); }
    for (const b of [1, 3]) brush(t + b * BEAT, .13, .12, 1900, 'bandpass');
    for (let b = 0; b < 4; b += .5) brush(t + b * BEAT + (b % 1 ? swing : 0), .04, b % 1 ? .05 : .03, 7500, 'highpass');
  }
  // the melody wanders up and down the scale and rests a lot
  if (n % 4 !== 3) for (let b = .5; b < 4; b += .5) if (Math.random() < .3) { at = Math.max(0, Math.min(TUNE.length - 1, at + [-2, -1, 1, 1, 2][(Math.random() * 5) | 0])); keys(TUNE[at], t + b * BEAT + (b % 1 ? swing : 0), BEAT * 1.4, .075); }
}
