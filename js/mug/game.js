// Mug Shot: Dacius opened a pottery corner in the Rage Cafe. Clay spins on the wheel; drag the
// rib against it to carve it into the shape on the order slip, then fire it in the kiln.
// The wheel is one canvas; the header numbers update in place.
import { S, save } from '../save.js';
import { N, makeLevel, fresh, score, carve, rageTrim, beansFor } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { once, glow, noise, skin } from '../paint.js';
import { toast, fit } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const VW = 360, VH = 420, CX = 180, TOP = 70, BOT = 340, RP = 130, ROW = (BOT - TOP) / N;
const LINES = { decaf: 'Simple shapes, a wide rib', drip: 'A curve or two', double: 'Waists and bellies', rage: 'Fancy shapes, a thin rib' };
const WINS = ['Kiln-tastic!', 'A masterpiece of rage!', 'Fresh out of the kiln!', 'Clay-mazing!'];
const SAYS = ["Grr. LESS clay. More mug!", "I know where to shave it. Just let me at that rib.", "Fine. I have opinions about handles too."];
const GLAZES = ['#3a7ae0', '#d84a80', '#4ab040', '#f2c03a', '#9a5ae0', '#e8402a', '#2ab0b0'];

let root = null, goHome = null, el = {}, cur = null, L = null, ctx = null, raf = 0, hud = {}, busy = false, spin = 0, touch = null, chips = [], fired = false, lastSnd = 0;
const G = () => store('mug');

export function hasMug() { const c = S.mug && S.mug.cur; return !!(c && !c.won); }
export function mugInfo() { const c = S.mug.cur, l = makeLevel(c.d, c.lv); return `${diffById(c.d).name} · ${lvName(c.lv)} · ${l.name} · ${pct(score(c.clay, l.target))} match`; }
const pct = s => `${Math.round(s * 100)}%`;

export function openMug(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasMug()) show();
  else pickMug();
}
function pickMug() { diffSheet('Mug Shot', 'mug', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  G().cur = { d, lv, clay: fresh(), used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'mug'; save();
  L = makeLevel(cur.d, cur.lv);
  busy = false; fired = false; hud = {}; chips = []; touch = null;
  build(); paint(); draw();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
function build() {
  root.innerHTML = `
  <div class="scr mug">
    ${levelHead('Mug Shot', cur.d, cur.lv)}
    <div class="goal"><span><small>Order slip</small>${fit(L.name)}</span><em><b class="mm">0%</b><small>match</small></em></div>
    <div class="pstage mstage"><canvas class="wheel" width="${VW * 2}" height="${VH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Drag along the clay to carve it to the dotted line.</p>
    <div class="tools t3">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>New clay</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
      <button class="tb fire" data-a="fire">${img(flamePic(30), 30, 30)}<span>Fire it</span></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.mstage'), cv: q('.wheel'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), match: q('.mm'), tip: q('.tip') };
  ctx = el.cv.getContext('2d');
  q('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Mug Shot', () => { stop(); pickMug(); }, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
    else if (a === 'fire') fire();
  });
  const at = e => { const r = el.cv.getBoundingClientRect(); return r.width ? [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VH / r.height] : null; };
  el.cv.addEventListener('pointerdown', e => { const p = at(e); if (!p) return; touch = p; try { el.cv.setPointerCapture(e.pointerId); } catch { /* old browsers */ } press(p[0], p[1]); });
  el.cv.addEventListener('pointermove', e => { if (!touch) return; const p = at(e); if (p) { touch = p; press(p[0], p[1]); } });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.cv.addEventListener(ev, () => { if (!touch) return; touch = null; save(); ruined(); });
}
function press(x, y) { carveAt((y - TOP) / ROW, Math.abs(x - CX) / RP, 0.035); }
// Carve at a row (0 = top) and a radius (0 = middle, 1 = the edge). Exported for the tests.
export function carveAt(row, rad, step = 0.035) {
  if (busy || cur.won || fired || row < -1 || row > N) return 0;
  const took = carve(cur.clay, row, rad, L.brush, step);
  if (took > 0) {
    el.tip.classList.add('gone');
    const now = Date.now();
    if (now - lastSnd > 90) { sfx.note(); lastSnd = now; }
    if (chips.length < 40) chips.push({ x: CX + (Math.random() < 0.5 ? -1 : 1) * rad * RP, y: TOP + row * ROW, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, t: 0.8 });
    paint();
  }
  return took;
}
export const mugLevel = () => L;
export const mugClay = () => cur.clay;
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
let last = 0;
function loop(t) {
  if (!el.cv || !el.cv.isConnected) { stop(); return; }
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
  spin += dt * 7;
  for (const c of chips) { c.t -= dt; c.vy += 300 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
  chips = chips.filter(c => c.t > 0);
  draw();
  raf = requestAnimationFrame(loop);
}
function paint() {
  const m = pct(score(cur.clay, L.target));
  if (hud.m !== m) { hud.m = m; el.match.textContent = m; }
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
// ---- drawing ----
function outline(rs, k = 1) {
  ctx.beginPath();
  for (let j = 0; j < N; j++) { const y = TOP + (j + 0.5) * ROW, x = CX - rs[j] * RP * k; j ? ctx.lineTo(x, y) : ctx.moveTo(x, TOP); }
  ctx.lineTo(CX - rs[N - 1] * RP * k, BOT);
  for (let j = N - 1; j >= 0; j--) { const y = TOP + (j + 0.5) * ROW; ctx.lineTo(CX + rs[j] * RP * k, j ? y : TOP); }
  ctx.closePath();
}
// Colours the tests check for contrast: the order slip line shows on the wall and on the clay.
export const PAL = { wall: '#f4e2c4', wallLo: '#d8b88c', clay: '#e09a6a', clayLo: '#8a4a2a', slip: '#3ad0ff', slipUnder: '#20140c' };
// The pottery corner: plaster lit from a window, a shelf of finished mugs, a wooden bench. Painted once.
const studio = () => once('studio', VW * 2, VH * 2, q => {
  q.scale(2, 2); const w = q.createLinearGradient(0, 0, 0, VH); w.addColorStop(0, PAL.wall); w.addColorStop(1, PAL.wallLo); q.fillStyle = w; q.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 240; i++) { q.fillStyle = noise(i + 7) > .5 ? 'rgba(255,255,255,.12)' : 'rgba(120,70,30,.06)'; q.beginPath(); q.ellipse(noise(i) * VW, noise(i + 300) * VH, 4 + noise(i + 5) * 12, 2 + noise(i + 6) * 4, noise(i) * 3, 0, 7); q.fill(); }
  q.fillStyle = 'rgba(255,250,225,.42)'; for (const k of [0, 1]) for (const j of [0, 1]) { q.beginPath(); const a = 24 + k * 62 + j * 26, b = 30 + j * 78; q.moveTo(a, b); q.lineTo(a + 52, b); q.lineTo(a + 76, b + 68); q.lineTo(a + 24, b + 68); q.fill(); }
  const by = BOT + 26, b = q.createLinearGradient(0, by, 0, VH); b.addColorStop(0, '#a8703e'); b.addColorStop(.2, '#7a4a28'); b.addColorStop(1, '#4a2814'); q.fillStyle = b; q.fillRect(0, by, VW, VH - by); q.fillStyle = 'rgba(255,230,180,.5)'; q.fillRect(0, by, VW, 2.5); q.fillStyle = 'rgba(32,14,4,.4)'; q.fillRect(0, by - 1.5, VW, 1.5);
  skin(q, 'stone', .4, 200, .3, [0, 0, VW, by]); skin(q, 'wood', .7, 170, .5, [0, by, VW, VH - by]);
  const v = q.createRadialGradient(VW * .42, VH * .35, 60, VW / 2, VH / 2, VH * .78); v.addColorStop(0, 'rgba(255,236,190,.28)'); v.addColorStop(.55, 'rgba(90,40,10,0)'); v.addColorStop(1, 'rgba(70,28,8,.4)'); q.fillStyle = v; q.fillRect(0, 0, VW, VH);
});
// The polished wheel shows the clay standing on it, upside down and squashed flat.
function wheelShine(clay) {
  ctx.save(); ctx.clip(); ctx.translate(0, BOT * 1.16 + 6); ctx.scale(1, -.16); outline(clay); ctx.fillStyle = fired ? 'rgba(255,240,210,.35)' : 'rgba(190,104,58,.5)'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(CX, BOT + 6, 140, 22, 0, 0, 7);
}
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(studio(), 0, 0, VW, VH);
  // the wheel
  ctx.lineWidth = 3; ctx.strokeStyle = '#20140c';
  ctx.fillStyle = '#6a4a34'; ctx.beginPath(); ctx.ellipse(CX, BOT + 22, 150, 26, 0, 0, 7); ctx.fill(); ctx.stroke();
  const st = ctx.createLinearGradient(CX - 140, 0, CX + 140, 0); st.addColorStop(0, '#5a646e'); st.addColorStop(.3, '#e4ecf2'); st.addColorStop(.55, '#9aa4ae'); st.addColorStop(.78, '#c8d2da'); st.addColorStop(1, '#4e5862');
  ctx.fillStyle = st; ctx.beginPath(); ctx.ellipse(CX, BOT + 6, 140, 22, 0, 0, 7); ctx.fill(); skin(ctx, 'metal', .6, 150, .5); wheelShine(cur.clay); ctx.stroke();
  ctx.strokeStyle = 'rgba(32,20,12,.35)'; ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) { const a = spin + k * Math.PI / 3, s = Math.sin(a); if (Math.cos(a) > 0) { ctx.beginPath(); ctx.moveTo(CX + s * 120, BOT + 6 + Math.cos(a) * 14); ctx.lineTo(CX + s * 70, BOT + 6 + Math.cos(a) * 8); ctx.stroke(); } }
  // the clay, standing in its own shadow
  ctx.fillStyle = 'rgba(20,8,2,.34)'; ctx.beginPath(); ctx.ellipse(CX + 10, BOT + 8, cur.clay[N - 1] * RP + 16, 12, 0, 0, 7); ctx.fill();
  if (fired) glow(ctx, CX, (TOP + BOT) / 2, 190, '#ffb040', .5 + .2 * Math.sin(spin * 2));
  const clay = cur.clay;
  outline(clay);
  const body = ctx.createLinearGradient(CX - RP, 0, CX + RP, 0);
  if (fired) { const c = GLAZES[cur.lv % GLAZES.length]; body.addColorStop(0, shade(c, -40)); body.addColorStop(0.42, shade(c, 50)); body.addColorStop(1, shade(c, -50)); }
  else { body.addColorStop(0, '#8a4a2a'); body.addColorStop(0.42, '#e09a6a'); body.addColorStop(1, '#7a3a1c'); }
  ctx.fillStyle = body; ctx.fill();
  ctx.save(); outline(clay); ctx.clip();
  skin(ctx, fired ? 'ceramic' : 'stone', fired ? .5 : .55, 150, .6, [0, TOP - 4, VW, BOT - TOP + 8]);
  // throwing rings, a wet shine down the lit side and a darker far side
  if (!fired) for (let y = TOP + 5; y < BOT; y += 9) { ctx.fillStyle = 'rgba(70,26,8,.13)'; ctx.fillRect(0, y, VW, 2.4); ctx.fillStyle = 'rgba(255,214,170,.14)'; ctx.fillRect(0, y + 2.4, VW, 1.6); }
  const wet = ctx.createLinearGradient(CX - RP * .62, 0, CX - RP * .1, 0), wa = fired ? .55 : .3; wet.addColorStop(0, 'rgba(255,255,255,0)'); wet.addColorStop(.45, `rgba(255,255,255,${wa})`); wet.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = wet; ctx.fillRect(0, TOP, VW, BOT - TOP);
  const lip = ctx.createLinearGradient(0, TOP, 0, BOT); lip.addColorStop(0, 'rgba(255,240,215,.45)'); lip.addColorStop(.07, 'rgba(255,240,215,0)'); lip.addColorStop(.86, 'rgba(40,12,0,0)'); lip.addColorStop(1, 'rgba(40,12,0,.4)'); ctx.fillStyle = lip; ctx.fillRect(0, TOP, VW, BOT - TOP);
  ctx.strokeStyle = fired ? 'rgba(255,255,255,.45)' : 'rgba(80,30,10,.28)'; ctx.lineWidth = fired ? 5 : 2;
  for (let k = 0; k < 4; k++) {
    const a = spin + k * Math.PI / 2;
    if (Math.cos(a) <= 0) continue;
    ctx.beginPath();
    for (let j = 0; j < N; j++) { const x = CX + clay[j] * RP * Math.sin(a), y = TOP + (j + 0.5) * ROW; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  if (fired) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '900 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('RAGE', CX, TOP + (BOT - TOP) * 0.52); }
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = '#20140c'; outline(clay); ctx.stroke();
  // the order slip outline
  if (!fired) {
    // a dark line under a bright dashed one, so the slip shows on both the pale wall and the clay
    const t = L.target;
    for (const [dash, wdt, col] of [[[], 5.5, PAL.slipUnder], [[7, 5], 3, PAL.slip]]) {
      ctx.setLineDash(dash); ctx.lineWidth = wdt; ctx.strokeStyle = col;
      for (const sgn of [-1, 1]) { ctx.beginPath(); for (let j = 0; j < N; j++) { const x = CX + sgn * t[j] * RP, y = TOP + (j + 0.5) * ROW; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    }
    ctx.setLineDash([]);
  }
  // clay shavings
  ctx.fillStyle = '#c87a4a';
  for (const c of chips) { ctx.beginPath(); ctx.ellipse(c.x, c.y, 4, 2, c.t * 6, 0, 7); ctx.fill(); }
  // the rib
  if (touch && !fired) {
    const [x, y] = touch;
    ctx.save(); ctx.translate(x, y); ctx.rotate(x < CX ? -0.2 : 0.2);
    ctx.fillStyle = '#e8c08a'; ctx.strokeStyle = '#20140c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x < CX ? -16 : 16, 0, 20, 10, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
function shade(hex, amt) {
  const v = [1, 3, 5].map(i => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + amt)));
  return `rgb(${v.join(',')})`;
}
function restart() { if (busy) return; sfx.tap(); start(cur.d, cur.lv); }
// Rage: Dacius grabs the rib and trims the extra clay most of the way to the slip.
async function rage() {
  if (busy || cur.won || fired) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    rageTrim(cur.clay, L.target); if (full) rageTrim(cur.clay, L.target); sfx.stomp(); // FULL RAGE trims twice as close
    stormOut(el, 800);
  } finally { busy = false; save(); paint(); }
}
// Carved past the slip so far that the order can't be met any more? Then the piece is ruined.
export function ruined() {
  if (cur.won || fired) return false;
  const best = score(cur.clay.map((c, j) => Math.min(c, L.target[j])), L.target);
  if (best >= L.pass[0]) return false;
  cur.won = true; save(); sfx.wrong();
  setTimeout(() => el.cv.isConnected && loseCard(root, 'Too much clay came off!', `The best this one could be now is ${pct(best)}.`, () => { stop(); start(cur.d, cur.lv); }, () => { stop(); goHome(); }), 400);
  return true;
}
// Fire the piece. Exported for the tests through the Fire it button.
function fire() {
  if (busy || cur.won || fired) return;
  const s = score(cur.clay, L.target), beans = beansFor(s, L.pass, cur.used);
  if (!beans) {
    if (ruined()) return;
    sfx.wrong(); buzz(40);
    toast(`${pct(s)} match. The order needs ${pct(L.pass[0])}. Keep carving!`, 2600);
    return;
  }
  fired = true; cur.won = true; sfx.win();
  const { d, lv } = cur;
  const ducks = finishLevel('mug', d, lv, beans);
  toast('Into the kiln!', 900);
  setTimeout(() => {
    if (!el.cv.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${pct(s)} match with the ${L.name}`, beans, ducks, next: () => { stop(); start(d, lv + 1); }, home: () => { stop(); goHome(); } });
  }, 1300);
}

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openMug, has: hasMug, info: mugInfo };
