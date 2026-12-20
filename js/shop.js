// The Duck Shop: spend ducks on hats for Dacius, things for the café, mug colours for
// Pour Decisions and outfits for his friends (who then visit the café wearing them).
// Save: S.hats = { own, on }, S.shop = { decor: { own }, mugs: { own, on }, fits: { own } }.
import { S, save } from './save.js';
import { HATS, DECOR, MUGS, FITS, HEROES, setHat, heroPic, duckPic, decorPic, mugPic, cafePic, img } from './art.js';
import { sfx } from './audio.js';
import { sheet, toast } from './ui.js';
import { checkTrophies } from './stats.js';

export function hats() {
  if (!S.hats || typeof S.hats !== 'object') S.hats = { own: [], on: null };
  if (!Array.isArray(S.hats.own)) S.hats.own = [];
  return S.hats;
}
export function shopState() {
  if (!S.shop || typeof S.shop !== 'object') S.shop = {};
  const sh = S.shop;
  for (const k of ['decor', 'mugs', 'fits']) { if (!sh[k] || typeof sh[k] !== 'object') sh[k] = {}; if (!Array.isArray(sh[k].own)) sh[k].own = []; }
  if (!sh.mugs.on) sh.mugs.on = 'cream';
  return sh;
}
// The mug colour Pour Decisions uses.
export const mugSkin = () => MUGS.find(m => m.id === shopState().mugs.on) || MUGS[0];
// Friends in the café, in a fixed order.
export const FRIENDS = Object.keys(FITS);

// The café scene: the room, what she bought for it, Dacius by the counter and the friends
// she dressed up. Empty string on the home screen until she owns something for it.
export function cafeScene(always = false) {
  const sh = shopState(), friends = FRIENDS.filter(id => sh.fits.own.includes(id));
  if (!always && !sh.decor.own.length && !friends.length) return '';
  const spots = [4, 15, 26, 37, 48, 9];
  return `<button class="cafe" data-go="cafe" aria-label="Your café">
    <img class="cbg" src="${cafePic(sh.decor.own)}" alt="" draggable="false">
    ${friends.map((id, k) => `<img class="fr${k === 5 ? ' back' : ''}" style="left:${spots[k]}%" src="${heroPic(id, 'idle', undefined, true)}" alt="" draggable="false">`).join('')}
    <img class="fr dac" src="${heroPic('dacius', 'happy')}" alt="" draggable="false">
  </button>`;
}

const TABS = [['hats', 'Hats'], ['decor', 'Café'], ['mugs', 'Mugs'], ['fits', 'Friends']];

// onDone runs when the sheet closes, so the home screen can show the new duck count.
export function duckShop(onDone = () => {}, tab = 'hats') {
  const H = hats(), sh = shopState();
  let sure = null;
  const price = (cost, label) => `${img(duckPic(16), 16, 16)}${cost}${label ? ' ' + label : ''}`;
  const item = (cls, attr, id, face, name, em, st) => `<button class="${cls}${st}" ${attr}="${id}"><span class="face">${face}</span><b>${name}</b><em>${em}</em></button>`;
  const state = (own, on, cost) => on ? ' on' : own ? ' own' : S.ducks < cost ? ' poor' : '';
  const bodies = {
    hats: () => `<div class="shopnow">${img(heroPic('dacius', 'happy'), 64, 84)}<p>${H.on ? `Dacius is wearing his ${HATS.find(h => h.id === H.on).name.toLowerCase()}.` : 'Win levels to earn ducks, then pick a hat for Dacius.'}</p></div>
      <div class="hats">${HATS.map(h => {
        const own = H.own.includes(h.id), on = H.on === h.id;
        return item('hat', 'data-h', h.id, img(heroPic('dacius', 'idle', h.id), 96, 126), h.name, on ? 'Wearing' : own ? 'Wear' : price(h.cost), state(own, on, h.cost));
      }).join('')}</div>
      ${H.on ? '<button class="big ghost" data-h="none">Take the hat off</button>' : ''}`,
    decor: () => `${cafeScene(true)}<p class="shopline">Things you buy show up in your café, right on the home screen.</p>
      <div class="hats wares">${DECOR.map(d => { const own = sh.decor.own.includes(d.id); return item('hat ware', 'data-w', 'decor:' + d.id, img(decorPic(d.id), 72, 54), d.name, own ? 'In your café' : price(d.cost), state(own, false, d.cost)); }).join('')}</div>`,
    mugs: () => `<p class="shopline">Pick the mugs for Pour Decisions.</p>
      <div class="hats wares">${MUGS.map(m => { const own = !m.cost || sh.mugs.own.includes(m.id), on = sh.mugs.on === m.id; return item('hat ware', 'data-w', 'mugs:' + m.id, img(mugPic(m.id), 54, 54), m.name, on ? 'Using' : own ? 'Use' : price(m.cost), state(own, on, m.cost)); }).join('')}</div>`,
    fits: () => `<p class="shopline">Dress up a friend and they come hang out in your café.</p>
      <div class="hats wares">${FRIENDS.map(id => { const f = FITS[id], own = sh.fits.own.includes(id); return item('hat ware', 'data-w', 'fits:' + id, img(heroPic(id, 'idle', undefined, true), 96, 126), `${HEROES[id].name}: ${f.name}`, own ? 'In your café' : price(f.cost), state(own, false, f.cost)); }).join('')}</div>`,
  };
  const body = () => `<h2>Duck Shop <small class="sub">${S.ducks} duck${S.ducks === 1 ? '' : 's'} to spend</small></h2>
    <div class="seg">${TABS.map(([k, n]) => `<button data-tab="${k}"${k === tab ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
    ${bodies[tab]()}`;
  // buy something: first tap asks, second tap buys
  const buy = (b, key, cost, name, done) => {
    if (S.ducks < cost) { sfx.tap(); toast(`The ${name.toLowerCase()} costs ${cost} ducks. You have ${S.ducks}.`, 2400); return false; }
    if (sure !== key) { sure = key; sfx.tap(); b.querySelector('em').textContent = `Tap again to buy for ${cost}`; b.classList.add('sure'); return false; }
    S.ducks -= cost; done(); save(); sure = null; sfx.good(); checkTrophies();
    return true;
  };
  const wire = el => {
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sfx.tap(); tab = b.dataset.tab; redraw(el); });
    el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
      const id = b.dataset.h, hat = HATS.find(h => h.id === id);
      if (id === 'none') { H.on = null; setHat(null); save(); sfx.tap(); return redraw(el); }
      if (H.own.includes(id)) { H.on = H.on === id ? null : id; setHat(H.on); save(); sfx.tap(); return redraw(el); }
      if (buy(b, 'hat:' + id, hat.cost, hat.name, () => { H.own.push(id); H.on = id; setHat(id); })) { toast(`Dacius loves his ${hat.name.toLowerCase()}!`); redraw(el); }
    });
    el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
      const [kind, id] = b.dataset.w.split(':');
      if (kind === 'decor') {
        const d = DECOR.find(x => x.id === id);
        if (sh.decor.own.includes(id)) { sfx.tap(); return; }
        if (buy(b, b.dataset.w, d.cost, d.name, () => sh.decor.own.push(id))) { toast(`The ${d.name.toLowerCase()} is in your café!`); redraw(el); }
      } else if (kind === 'mugs') {
        const m = MUGS.find(x => x.id === id);
        if (!m.cost || sh.mugs.own.includes(id)) { sh.mugs.on = id; save(); sfx.tap(); return redraw(el); }
        if (buy(b, b.dataset.w, m.cost, `${m.name} mug`, () => { sh.mugs.own.push(id); sh.mugs.on = id; })) { toast(`Pour Decisions uses ${m.name.toLowerCase()} mugs now.`); redraw(el); }
      } else if (kind === 'fits') {
        const f = FITS[id];
        if (sh.fits.own.includes(id)) { sfx.tap(); return; }
        if (buy(b, b.dataset.w, f.cost, f.name, () => sh.fits.own.push(id))) { toast(`${HEROES[id].name} came to your café!`); redraw(el); }
      }
    });
  };
  const redraw = el => {
    sure = null; el.querySelector('.shopbody').innerHTML = body(); wire(el);
    const c = document.querySelector('.hhead .ducks b'); if (c) c.textContent = S.ducks; // the home count, behind the sheet
  };
  sfx.tap();
  sheet(`<div class="shopbody">${body()}</div>`, el => wire(el), onDone);
}
