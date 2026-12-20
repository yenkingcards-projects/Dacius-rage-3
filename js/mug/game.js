// Mug Shot: Dacius opened a pottery corner in the Rage Cafe. Clay spins on the wheel; drag the
// rib against it to carve it into the shape on the order slip, then fire it in the kiln.
// The wheel is one canvas; the header numbers update in place.
import { S, save } from '../save.js';
import { N, makeLevel, fresh, score, carve, rageTrim, beansFor } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { toast, fit } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const VW = 360, VH = 420, CX = 180, TOP = 70, BOT = 340, RP = 130, ROW = (BOT - TOP) / N;
const LINES = { decaf: 'Simple shapes, a wide rib', drip: 'A curve or two', double: 'Waists and bellies', rage: 'Fancy shapes, a thin rib' };
const WINS = ['Kiln-tastic!', 'A masterpiece of rage!', 'Fresh out of the kiln!', 'Clay-mazing!'];
const SAYS = ['GRR! Let me show you how it is done.', 'RAAAGE! Smooth as an espresso!', 'Hmph! Give me that rib.'];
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
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const wall = ctx.createLinearGradient(0, 0, 0, VH); wall.addColorStop(0, '#f4e2c4'); wall.addColorStop(1, '#d8b88c');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(122,68,36,.08)'; for (let x = 0; x < VW; x += 30) ctx.fillRect(x, 0, 14, VH);
  // the wheel
  ctx.lineWidth = 3; ctx.strokeStyle = '#20140c';
  ctx.fillStyle = '#6a4a34'; ctx.beginPath(); ctx.ellipse(CX, BOT + 22, 150, 26, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9aa4ae'; ctx.beginPath(); ctx.ellipse(CX, BOT + 6, 140, 22, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(32,20,12,.35)'; ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) { const a = spin + k * Math.PI / 3, s = Math.sin(a); if (Math.cos(a) > 0) { ctx.beginPath(); ctx.moveTo(CX + s * 120, BOT + 6 + Math.cos(a) * 14); ctx.lineTo(CX + s * 70, BOT + 6 + Math.cos(a) * 8); ctx.stroke(); } }
  // the clay
  const clay = cur.clay;
  outline(clay);
  const body = ctx.createLinearGradient(CX - RP, 0, CX + RP, 0);
  if (fired) { const c = GLAZES[cur.lv % GLAZES.length]; body.addColorStop(0, shade(c, -40)); body.addColorStop(0.42, shade(c, 50)); body.addColorStop(1, shade(c, -50)); }
  else { body.addColorStop(0, '#8a4a2a'); body.addColorStop(0.42, '#e09a6a'); body.addColorStop(1, '#7a3a1c'); }
  ctx.fillStyle = body; ctx.fill();
  ctx.save(); outline(clay); ctx.clip();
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
