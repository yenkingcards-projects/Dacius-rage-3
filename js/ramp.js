// How hard a level is. Ben asked (Dec 22 2026): most games were too easy, with no puzzle to solve.
// Every level game now climbs: ramp(lv) is 0 at level 1 and 1 by level SPAN, so each difficulty
// starts gentle and keeps getting harder. Every 7th level is a Tough level (a spike above the curve,
// marked in the header). Dailies sit in the middle of the curve, so they're never a giveaway.
// Imports nothing, so engines and the shared kit can both use it.
export const SPAN = 30;
// the level a daily plays like (dailies are level 1000 + day)
export const lvl = lv => lv >= 1000 ? 10 + (lv % 13) : Math.max(1, lv | 0);
export const tough = lv => { const l = lvl(lv); return l > 1 && l % 7 === 0; };
export const ramp = (lv, span = SPAN) => Math.min(1, (lvl(lv) - 1) / span) + (tough(lv) ? 0.18 : 0);
export const lerp = (a, b, t) => a + (b - a) * t;
// a whole number from a to b as t goes 0 to 1 (t above 1 keeps going a little, for Tough levels)
export const step = (a, b, t) => Math.round(lerp(a, b, t));
// Blend a level-1 setting into a late-level one: numbers (and lists of numbers) slide along the
// curve, whole numbers stay whole; anything else (true/false, names) switches halfway.
// Missing keys in `hard` keep the easy value. Past the end of the curve it holds at `hard`.
export function mix(easy, hard, t) {
  const out = { ...easy }, k = Math.max(0, t), u = Math.min(1, k);
  for (const key of Object.keys(hard || {})) {
    const a = easy[key], b = hard[key];
    const one = (x, y) => {
      if (typeof x !== 'number' || typeof y !== 'number') return u >= 0.5 ? y : x;
      const v = x + (y - x) * u, whole = Number.isInteger(x) && Number.isInteger(y);
      return whole ? Math.round(v) : +v.toFixed(3);
    };
    out[key] = Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => one(x, b[i])) : one(a, b);
  }
  return out;
}
// A setting for difficulty d at level lv from an easy table and a hard table.
export const tune = (E, H, d, lv) => mix(E[d] || E.decaf, (H && (H[d] || H.decaf)) || {}, ramp(lv));
