// The Duck Shop: spend ducks on hats for Dacius. He wears the hat in every game.
import { S, save } from './save.js';
import { HATS, setHat, heroPic, duckPic, img } from './art.js';
import { sfx } from './audio.js';
import { sheet, closeSheet, toast } from './ui.js';

export function hats() {
  if (!S.hats || typeof S.hats !== 'object') S.hats = { own: [], on: null };
  if (!Array.isArray(S.hats.own)) S.hats.own = [];
  return S.hats;
}

// onDone runs when the sheet closes, so the home screen can show the new duck count.
export function duckShop(onDone = () => {}) {
  const H = hats();
  const body = () => `<h2>Duck Shop <small class="sub">${img(duckPic(18), 18, 18)} ${S.ducks} duck${S.ducks === 1 ? '' : 's'} to spend</small></h2>
    <div class="shopnow">${img(heroPic('dacius', 'happy'), 64, 84)}<p>${H.on ? `Dacius is wearing his ${HATS.find(h => h.id === H.on).name.toLowerCase()}.` : 'Win levels to earn ducks, then pick a hat for Dacius.'}</p></div>
    <div class="hats">${HATS.map(h => {
      const own = H.own.includes(h.id), on = H.on === h.id;
      return `<button class="hat${on ? ' on' : ''}${own ? ' own' : S.ducks < h.cost ? ' poor' : ''}" data-h="${h.id}">
        ${img(heroPic('dacius', 'idle', h.id), 48, 63)}<b>${h.name}</b>
        <em>${on ? 'Wearing' : own ? 'Wear' : `${img(duckPic(16), 16, 16)}${h.cost}`}</em></button>`;
    }).join('')}</div>
    ${H.on ? '<button class="big ghost" data-h="none">Take the hat off</button>' : ''}`;
  let sure = null;
  const wire = sh => {
    sh.querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
      const id = b.dataset.h, hat = HATS.find(h => h.id === id);
      if (id === 'none') { H.on = null; setHat(null); save(); sfx.tap(); return redraw(sh); }
      if (H.own.includes(id)) { H.on = H.on === id ? null : id; setHat(H.on); save(); sfx.tap(); return redraw(sh); }
      if (S.ducks < hat.cost) { sfx.tap(); toast(`The ${hat.name.toLowerCase()} costs ${hat.cost} ducks. You have ${S.ducks}.`, 2400); return; }
      if (sure !== id) { sure = id; sfx.tap(); b.querySelector('em').textContent = `Tap again to buy for ${hat.cost}`; b.classList.add('sure'); return; }
      S.ducks -= hat.cost; H.own.push(id); H.on = id; setHat(id); save(); sure = null; sfx.good();
      toast(`Dacius loves his ${hat.name.toLowerCase()}!`);
      redraw(sh);
    });
  };
  const redraw = sh => {
    sure = null; sh.querySelector('.shopbody').innerHTML = body(); wire(sh);
    const c = document.querySelector('.hhead .ducks b'); if (c) c.textContent = S.ducks; // the home count, behind the sheet
  };
  sfx.tap();
  sheet(`<div class="shopbody">${body()}</div>`, sh => wire(sh), onDone);
}
