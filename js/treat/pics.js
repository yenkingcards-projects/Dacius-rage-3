// Triple Treat pictures: twelve café treats, drawn as small SVGs (48x48, ink outline).
// Every treat has its own shape and main colour so three of a kind are easy to spot.
import { lightUp } from '../matter.js';
const GLOSS = { cherry: 1, donut: .8, duck: .8, bean: .8, cookie: .2, muffin: .3 }, GRAIN = { cookie: 1.2, muffin: 1.2, croissant: .8, roll: .8, cherry: .1, duck: .15 };
const K = '#20140c', S = (c = K, w = 2.6) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ART = {
  croissant: `<path d="M6 30 Q10 14 24 12 Q38 14 42 30 Q36 34 30 28 Q24 36 18 28 Q12 34 6 30Z" fill="#f0a440" ${S()}/><path d="M18 16 Q20 24 18 28 M30 16 Q28 24 30 28 M24 13 V30" fill="none" ${S(K, 1.8)}/>`,
  donut: `<circle cx="24" cy="24" r="17" fill="#d08a4a" ${S()}/><path d="M8.5 21 Q12 9 24 8 Q37 9 39.5 21 Q36 28 30 24 Q24 30 18 25 Q12 29 8.5 21Z" fill="#ff7ab0" ${S()}/><circle cx="24" cy="24" r="5.5" fill="#fff1d6" ${S()}/><path d="M15 15l2 2M30 13l-1 3M34 19l2-1M19 21l-2 1" ${S("#fff8ec", 2)}/>`,
  muffin: `<path d="M12 26 L15 42 H33 L36 26Z" fill="#e88a3a" ${S()}/><path d="M17 28v12M24 28v13M31 28v12" ${S(K, 1.6)}/><path d="M8 27 Q8 12 24 11 Q40 12 40 27Z" fill="#7a3c1c" ${S()}/><circle cx="18" cy="20" r="1.8" fill="#2a120a"/><circle cx="27" cy="17" r="1.8" fill="#2a120a"/><circle cx="31" cy="23" r="1.8" fill="#2a120a"/>`,
  cookie: `<circle cx="24" cy="24" r="17" fill="#e8b46a" ${S()}/><circle cx="17" cy="18" r="3" fill="#4a2410"/><circle cx="29" cy="16" r="2.5" fill="#4a2410"/><circle cx="31" cy="28" r="3" fill="#4a2410"/><circle cx="19" cy="31" r="2.6" fill="#4a2410"/><circle cx="24" cy="24" r="1.8" fill="#4a2410"/>`,
  macaron: `<path d="M8 20 Q8 10 24 10 Q40 10 40 20Z" fill="#7ad0a0" ${S()}/><rect x="8" y="20" width="32" height="7" rx="3" fill="#fff1d6" ${S()}/><path d="M8 27 Q8 38 24 38 Q40 38 40 27Z" fill="#7ad0a0" ${S()}/>`,
  cupcake: `<path d="M13 28 L16 42 H32 L35 28Z" fill="#4aa0e0" ${S()}/><path d="M10 29 Q8 20 16 19 Q16 9 24 10 Q32 9 32 19 Q40 20 38 29Z" fill="#fff1f6" ${S()}/><circle cx="24" cy="8" r="3.6" fill="#e8402a" ${S()}/>`,
  roll: `<circle cx="24" cy="25" r="16" fill="#e8c08a" ${S()}/><path d="M24 25 m0 0 a3 3 0 1 1 3 -2 a7 7 0 1 1 -10 4 a11 11 0 1 1 16 -6" fill="none" stroke="#8a4a1c" stroke-width="2.6" stroke-linecap="round"/><path d="M10 18 Q24 8 38 18" fill="none" stroke="#fff8ec" stroke-width="3" stroke-linecap="round"/>`,
  cake: `<path d="M6 38 L24 12 L42 38Z" fill="#fff1d6" ${S()}/><path d="M11 30.5 H37 M15 24.5 H33" ${S("#e85a9a", 4)}/><path d="M6 38 L24 12 L42 38Z" fill="none" ${S()}/><circle cx="24" cy="10" r="3.4" fill="#e8402a" ${S()}/>`,
  pretzel: `<path d="M24 34 C10 46 2 26 14 18 C22 13 26 22 24 34 C22 22 26 13 34 18 C46 26 38 46 24 34Z M12 30 H36" fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M24 34 C10 46 2 26 14 18 C22 13 26 22 24 34 C22 22 26 13 34 18 C46 26 38 46 24 34Z M12 30 H36" fill="none" stroke="#a8582a" stroke-width="4.4" stroke-linecap="round"/><circle cx="14" cy="22" r="1.2" fill="#fff8ec"/><circle cx="33" cy="23" r="1.2" fill="#fff8ec"/>`,
  cherry: `<path d="M17 30 Q20 16 30 8 Q30 18 33 30" fill="none" stroke="#3a8a2a" stroke-width="2.6" stroke-linecap="round"/><path d="M30 8 Q38 6 40 12 Q34 14 30 8Z" fill="#5ac04a" ${S()}/><circle cx="16" cy="33" r="8" fill="#d8242a" ${S()}/><circle cx="33" cy="33" r="8" fill="#d8242a" ${S()}/><circle cx="13" cy="30" r="2" fill="#ffb0a0"/><circle cx="30" cy="30" r="2" fill="#ffb0a0"/>`,
  bean: `<ellipse cx="24" cy="24" rx="12" ry="17" transform="rotate(28 24 24)" fill="#6a3a1a" ${S()}/><path d="M18 12 Q28 24 22 37" fill="none" stroke="#2a120a" stroke-width="2.6" stroke-linecap="round"/>`,
  duck: `<path d="M8 28 Q8 42 24 42 Q38 42 40 30 Q36 32 30 30 Q22 34 8 28Z" fill="#ffd84a" ${S()}/><circle cx="29" cy="19" r="9" fill="#ffd84a" ${S()}/><path d="M37 19 Q45 18 45 22 Q42 25 36 23Z" fill="#ff8a1a" ${S()}/><circle cx="31" cy="17" r="1.8" fill="${K}"/><path d="M27 12 L34 14" ${S()}/>`,
};
const cache = {};
// The flat drawing first, then the same treat with a body: glaze shine, crumb and a soft shade (matter.js).
export function treatPic(k) {
  if (cache[k]) return cache[k];
  const flat = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 48 48">${ART[k] || ART.bean}</svg>`);
  lightUp(flat, 144, { gloss: GLOSS[k] ?? .55, grain: GRAIN[k] ?? .5, sss: .8, bump: 1.1 }, lit => { cache[k] = lit; document.querySelectorAll('.tttile img, .ttslot img, .ttfly img').forEach(i => { if (i.getAttribute('src') === flat) i.src = lit; }); });
  return cache[k] = flat;
}
export const TREAT_NAMES = { croissant: 'Croissant', donut: 'Donut', muffin: 'Muffin', cookie: 'Cookie', macaron: 'Macaron', cupcake: 'Cupcake', roll: 'Cinnamon roll', cake: 'Cake slice', pretzel: 'Pretzel', cherry: 'Cherries', bean: 'Coffee bean', duck: 'Sugar duck' };
