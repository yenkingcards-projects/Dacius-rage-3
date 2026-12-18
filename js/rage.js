// Rage charge: when Dacius storms in, tap fast to wind him up. Fill the meter before time runs out
// for a FULL RAGE (every game gives a bigger bonus). No taps still gives the normal help.
import { buzz, tone } from './audio.js';

// Tests shorten the window; players get about two and a half seconds.
export const RAGE = { ms: 2400, need: 9 };

const WORDS = ['Grumpy...', 'Grumpy...', 'Cranky!', 'Fuming!', 'BOILING!', 'FULL RAGE!'];

// stage: the element the meter sits in. dac: Dacius's <img> (he puffs up as you tap).
// Resolves { taps, full }.
export function charge(stage, dac) {
  return new Promise(done => {
    const box = document.createElement('div');
    box.className = 'rmeter';
    box.innerHTML = '<b>TAP TAP TAP!</b><i><u></u></i><small>Fill it for a FULL RAGE</small>';
    stage.appendChild(box);
    const bar = box.querySelector('u'), word = box.querySelector('b');
    let taps = 0, over = false;
    const end = () => {
      if (over) return; over = true;
      clearTimeout(timer); box.removeEventListener('pointerdown', hit);
      if (dac) dac.style.transform = '';
      box.classList.add('bye'); setTimeout(() => box.remove(), 260);
      done({ taps, full: taps >= RAGE.need });
    };
    const hit = e => {
      if (e && e.preventDefault) e.preventDefault();
      if (over) return;
      taps++;
      const f = Math.min(1, taps / RAGE.need);
      bar.style.width = (f * 100).toFixed(0) + '%';
      word.textContent = WORDS[Math.min(WORDS.length - 1, Math.floor(f * (WORDS.length - 1)))];
      if (dac) dac.style.transform = `scale(${(1 + f * 0.35).toFixed(3)})`;
      tone(220 + taps * 55, 0.06, 'square', 0.05); buzz(12);
      puff(stage, box);
      box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
      if (taps >= RAGE.need) { box.classList.add('full'); setTimeout(end, 260); }
    };
    box.addEventListener('pointerdown', hit);
    box.tap = hit; // tests tap through this
    const timer = setTimeout(end, RAGE.ms);
  });
}
// a little puff of steam from the meter
function puff(stage, box) {
  const p = document.createElement('i');
  p.className = 'steam';
  p.style.left = (35 + Math.random() * 30).toFixed(0) + '%';
  box.appendChild(p);
  setTimeout(() => p.remove(), 700);
}
