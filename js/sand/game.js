// Sugar Sand: drag a block of coloured sugar over the jar and let go. It breaks into grains that
// pour and pile up. When one colour reaches from wall to wall in one patch, the patch sparkles
// away. Clear enough patches before the pile reaches the line.
// Rage: the helper scoops the top of the pile out with a big spoon and turns the next block into
// Rage Sugar, a rainbow that joins any colour (FULL RAGE: a deeper scoop and two rainbow blocks).
import { S, save } from '../save.js';
import { GW, GH, CELL, BLOCK, TOP, COLORS, WILD, SHAPES, size, makeLevel, piece, newJar, pour, step, spans, clear, over, count, scoop } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz, tone } from '../audio.js';
import { once, glow as lamp, skin } from '../paint.js';
import * as glow from '../fx.js';
import { toast } from '../ui.js';
import { helperName, store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: 'Three sugars, more sparkles later', drip: 'Four sugars, then five', double: 'Seven sparkles, up to ten', rage: 'Five sugars, up to twelve sparkles' };
const WINS = ['Sugar rush!', 'Sweet sparkle!', 'Jar of joy!', 'Sanded it!'];
const SAYS = ["Let's scoop a little of that sugar away, dear.", "Gentle now. Room for the next layer.", "Even a full jar can make something beautiful."];
const RAINBOW = ['#ff5a4a', '#ffa03a', '#ffd23a', '#5ad06a', '#4ab0ff', '#b48aff'];
const FW = GW * CELL, FH = GH * CELL;
// Jar and sugar colours, checked by test/contrast.mjs.
export const PAL = { jar: '#2a1a0e', jarHi: '#3a2618', ink: '#20140c', line: '#ff6a4a', sugars: COLORS };

let root = null, goHome = null, el = {}, cur = null, L = null, ctx = null, raf = 0, busy = false;
let fx = [], drag = null, sel = -1, hud = {}, falling = false;
const G = () => store('sand');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = COLORS.map(hex), RGBW = RAINBOW.map(hex);

export function hasSand() { const c = S.sand && S.sand.cur; return !!(c && !c.won && !c.over); }
export function sandInfo() { const c = S.sand.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.done} of ${makeLevel(c.d, c.lv).goal} sparkles`; }

export function openSand(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasSand()) show();
  else pickSand();
}
function pickSand() { diffSheet('Sugar Sand', 'sand', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  L = makeLevel(d, lv);
  G().cur = { d, lv, g: newJar(), t: 0, k: 3, tray: [piece(L, 0), piece(L, 1), piece(L, 2)], done: 0, drops: 0, used: false, stuck: false, won: false, over: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'sand'; save();
  L = makeLevel(cur.d, cur.lv);
  busy = false; fx = []; drag = null; sel = -1; hud = {}; falling = false;
  build(); paint(); draw();
}
function build() {
  root.innerHTML = `
  <div class="scr sand">
    ${levelHead('Sugar Sand', cur.d, cur.lv)}
    <div class="goal"><span><small>Sparkles</small><b><i class="sgdone">0</i> of ${L.goal}</b></span><em><b class="sgdrops">0</b><small>blocks</small></em></div>
    <div class="pstage sgstage"><canvas class="sgjar" width="${FW}" height="${FH}"></canvas>${actorHtml}</div>
    <div class="sgtray">${[0, 1, 2].map(i => `<button class="sgpiece" data-t="${i}" aria-label="Sugar block ${i + 1}"></button>`).join('')}</div>
    <p class="tip">Drag a block over the jar and let go.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { scr: q('.scr'), stage: q('.sgstage'), jar: q('.sgjar'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), done: q('.sgdone'), drops: q('.sgdrops'), tray: [...root.querySelectorAll('.sgpiece')], tip: q('.tip') };
  ctx = el.jar.getContext('2d');
  el.scr.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Sugar Sand', pickSand, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  // Drag a block from the tray onto the jar, or tap a block and then tap the jar.
  const gxAt = (e, t) => { const r = el.jar.getBoundingClientRect(); if (!r.width) return null; const [bw] = size(SHAPES[cur.tray[t].s]); return Math.round((e.clientX - r.left) * GW / r.width - bw * BLOCK / 2); };
  const overJar = e => { const r = el.jar.getBoundingClientRect(); return r.width && e.clientX >= r.left - 20 && e.clientX <= r.right + 20 && e.clientY <= r.bottom && e.clientY >= r.top - 60; };
  el.scr.addEventListener('pointerdown', e => {
    const b = e.target.closest('.sgpiece');
    if (b) {
      if (busy || falling || cur.won || cur.over) return;
      if (cur.stuck) { stuckToast(); return; }
      drag = { t: +b.dataset.t, gx: null, moved: false, x: e.clientX, y: e.clientY };
      b.classList.add('sgheld'); buzz(5);
      try { el.scr.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
      return;
    }
    if (e.target === el.jar && sel >= 0 && !drag) { const gx = gxAt(e, sel); if (gx !== null) sandDrop(sel, gx); }
  });
  el.scr.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    drag.gx = overJar(e) ? gxAt(e, drag.t) : null; draw();
  });
  const end = () => {
    if (!drag) return;
    const d = drag; drag = null;
    el.tray.forEach(b => b.classList.remove('sgheld'));
    if (d.moved && d.gx !== null) { sel = -1; sandDrop(d.t, d.gx); }
    else if (!d.moved) { sel = sel === d.t ? -1 : d.t; paintTray(); }
    draw();
  };
  el.scr.addEventListener('pointerup', end);
  el.scr.addEventListener('pointercancel', () => { drag = null; el.tray.forEach(b => b.classList.remove('sgheld')); draw(); });
}
// The tray: each block drawn as little CSS squares.
function paintTray() {
  el.tray.forEach((b, i) => {
    const p = cur.tray[i], [bw, bh] = size(SHAPES[p.s]), key = `${p.s}:${p.c}`;
    if (b.dataset.k !== key) {
      b.dataset.k = key;
      b.style.setProperty('--bw', bw); b.style.setProperty('--bh', bh);
      b.innerHTML = SHAPES[p.s].map(([x, y]) => `<i style="--x:${x};--y:${y}"></i>`).join('');
      b.classList.toggle('sgwild', p.c === WILD);
      b.style.setProperty('--c', p.c === WILD ? '#fff1d6' : COLORS[p.c]);
      b.classList.remove('sgnew'); b.offsetWidth; b.classList.add('sgnew');
    }
    b.classList.toggle('sgsel', sel === i);
  });
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  set('done', cur.done); set('drops', cur.drops);
  paintTray();
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const run = () => { if (!raf) raf = requestAnimationFrame(loop); };
function loop() {
  raf = 0;
  if (!el.jar || !el.jar.isConnected) return;
  if (falling) { let moved = 0; for (let k = 0; k < 3; k++) moved += step(cur.g, cur.t++); if (!moved) { falling = false; settled(); } }
  for (const p of fx) p.t -= 0.05;
  fx = fx.filter(p => p.t > 0);
  draw();
  if (falling || fx.length) run();
}
// Drop tray block t with its left edge at grain column gx. Exported for the tests:
// instant: true settles the jar at once.
export function sandDrop(t, gx, instant = false) {
  if (busy || falling || cur.won || cur.over) return false;
  if (cur.stuck) { stuckToast(); return false; }
  const p = cur.tray[t]; if (!p) return false;
  if (!pour(cur.g, p, gx)) { sfx.tap(); toast('The top of the jar is too full there.', 1200); return false; }
  cur.tray[t] = piece(L, cur.k++); cur.drops++;
  el.tip.classList.add('gone');
  sfx.place(); buzz(8);
  paint();
  if (instant || calm()) { let n = 0; while (step(cur.g, cur.t++) && n++ < 500); settled(true); draw(); run(); }
  else { falling = true; run(); }
  return true;
}
// After the grains stop: sparkle away any patch that reaches both walls, then let the rest fall.
function settled(instant = false) {
  const hit = spans(cur.g);
  if (hit.length) {
    for (const i of hit) if (!calm() && Math.random() < .35) fx.push({ x: (i % GW + .5) * CELL, y: (((i / GW) | 0) + .5) * CELL, c: cur.g[i], t: 1 });
    const step2 = Math.max(1, hit.length / 40 | 0); let sy = 0, sn = 0;
    for (let k = 0; k < hit.length; k += step2) { const [x, y] = glow.onCanvas(el.jar, (hit[k] % GW + .5) * CELL, ((hit[k] / GW | 0) + .5) * CELL, FW, FH), c = cur.g[hit[k]]; glow.burst(x, y, { n: 3, c: c === WILD ? '#fff1d6' : COLORS[c], v: 150 }); if (k % 3 === 0) glow.twinkle(x, y, '#fff1d6', 16); sy += y; sn++; }
    glow.word(glow.middle(el.jar)[0], sy / sn, hit.length > 500 ? 'Huge sparkle!' : 'Sparkle!', '#ff7ad8', 34);
    clear(cur.g, hit); cur.done++;
    sfx.good(); buzz([10, 24, 14]); tone(660 + cur.done * 40, .1, 'triangle', .06);
    save(); paint();
    if (cur.done >= L.goal) { win(); return; }
    if (instant || calm()) { let n = 0; while (step(cur.g, cur.t++) && n++ < 500); settled(true); return; }
    falling = true; run(); return;
  }
  save(); paint();
  if (over(cur.g)) {
    if (!cur.used) { cur.stuck = true; save(); stuckToast(); draw(); return; }
    cur.over = true; save();
    setTimeout(() => el.jar.isConnected && loseCard(root, 'The jar is full!', `${cur.done} of ${L.goal} sparkles made.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 500);
  }
}
const stuckToast = () => toast(`The sugar hit the line! Tap Rage and ${helperName('sand')} scoops it out.`, 3000);
function restart() { if (busy || falling) return; sfx.tap(); stop(); start(cur.d, cur.lv); }
export async function rage() {
  if (busy || falling || cur.won || cur.over) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    const before = cur.g.slice(), cells = scoop(cur.g, full ? 16 : 10);
    if (!calm()) for (const i of cells) if (Math.random() < .3) fx.push({ x: (i % GW + .5) * CELL, y: (((i / GW) | 0) + .5) * CELL, c: before[i], t: 1 });
    // rainbow sugar: the first block in the tray (FULL RAGE: the first two)
    for (let k = 0; k < (full ? 2 : 1); k++) cur.tray[k] = { ...cur.tray[k], c: WILD };
    cur.stuck = false;
    sfx.stomp(); buzz([20, 40, 20]);
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); run(); }
}
function win() {
  if (cur.won) return;
  cur.won = true;
  const beans = 1 + (cur.drops <= L.par ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv, drops } = cur;
  const ducks = finishLevel('sand', d, lv, beans);
  setTimeout(() => {
    if (!el.jar.isConnected) return;
    winCard(root, { title: pick(WINS), line: `${L.goal} sparkles in ${drops} block${drops === 1 ? '' : 's'}`, beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 700);
}

// ---- drawing ----
// The jar's own glass: shaded sides, two long reflections and a dark foot, painted once.
const glass = () => once('jarglass', FW, FH, q => {
  let v = q.createLinearGradient(0, 0, FW, 0); v.addColorStop(0, 'rgba(0,0,0,.38)'); v.addColorStop(.1, 'rgba(0,0,0,.06)'); v.addColorStop(.5, 'rgba(255,255,255,.03)'); v.addColorStop(.9, 'rgba(0,0,0,.08)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); q.fillStyle = v; q.fillRect(0, 0, FW, FH);
  v = q.createLinearGradient(0, 0, 0, FH); v.addColorStop(0, 'rgba(255,255,255,.3)'); v.addColorStop(.7, 'rgba(255,255,255,.05)'); v.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = v; q.fillRect(16, 10, 9, FH * .8); q.fillRect(30, 10, 3, FH * .62); q.fillRect(FW - 20, 24, 4, FH * .5); skin(q, 'ceramic', .16, 240, .8, [0, 0, FW, FH]);
  v = q.createLinearGradient(0, FH - 70, 0, FH); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); q.fillStyle = v; q.fillRect(0, FH - 70, FW, 70);
});
function draw() {
  if (!ctx) return;
  const bg = ctx.createLinearGradient(0, 0, 0, FH); bg.addColorStop(0, PAL.jarHi); bg.addColorStop(1, PAL.jar);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, FW, FH);
  lamp(ctx, FW / 2, FH * .3, FW * .8, '#a05a2c', .3);
  // grains, batched by colour and shade so a full jar is a few dozen fills
  const groups = new Map(), g = cur.g;
  for (let i = 0; i < g.length; i++) {
    const v = g[i]; if (v < 0) continue;
    const x = i % GW, y = (i / GW) | 0, key = (v === WILD ? 100 + (x + y) % RAINBOW.length : v) * 8 + (x * 7 + y * 13) % 5;
    let l = groups.get(key); if (!l) groups.set(key, l = []); l.push(i);
  }
  for (const [key, l] of groups) {
    const v = (key / 8) | 0, shade = (key % 8) * 6 - 12, c = v >= 100 ? RGBW[v - 100] : RGB[v];
    ctx.fillStyle = `rgb(${c.map(n => Math.max(0, Math.min(255, n + shade))).join()})`;
    ctx.beginPath(); for (const i of l) ctx.rect((i % GW) * CELL, ((i / GW) | 0) * CELL, CELL, CELL); ctx.fill();
  }
  // every grain has its own little slope to the light
  if (g.some(v => v >= 0)) { ctx.beginPath(); for (let i = 0; i < g.length; i++) if (g[i] >= 0) ctx.rect((i % GW) * CELL, ((i / GW) | 0) * CELL, CELL, CELL); skin(ctx, 'sugar', .55, 128, .5); }
  // sunlit crests: a grain with air above it catches the light
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath();
  for (let i = 0; i < g.length; i++) if (g[i] >= 0 && (i < GW || g[i - GW] < 0)) ctx.rect((i % GW) * CELL, ((i / GW) | 0) * CELL, CELL, CELL);
  ctx.fill();
  ctx.drawImage(glass(), 0, 0, FW, FH);
  // the line at the top
  ctx.setLineDash([10, 8]); ctx.strokeStyle = PAL.line; ctx.lineWidth = 3; ctx.globalAlpha = cur.stuck ? 1 : .6;
  ctx.beginPath(); ctx.moveTo(0, TOP * CELL); ctx.lineTo(FW, TOP * CELL); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  // where a dragged block would drop
  if (drag && drag.gx !== null) {
    const p = cur.tray[drag.t], sh = SHAPES[p.s], [bw] = size(sh), gx = Math.max(0, Math.min(GW - bw * BLOCK, drag.gx));
    ctx.globalAlpha = .75; ctx.fillStyle = p.c === WILD ? '#fff1d6' : COLORS[p.c];
    for (const [bx, by] of sh) ctx.fillRect((gx + bx * BLOCK) * CELL, by * BLOCK * CELL, BLOCK * CELL, BLOCK * CELL);
    ctx.globalAlpha = .18; ctx.fillRect(gx * CELL, 0, bw * BLOCK * CELL, FH); ctx.globalAlpha = 1;
  }
  // sparkles
  for (const p of fx) {
    ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = p.c === WILD || p.c < 0 ? '#fff8ec' : COLORS[p.c];
    const r = (1.4 - p.t) * 13; lamp(ctx, p.x, p.y, r * 2, p.c === WILD || p.c < 0 ? '#ffe0a0' : COLORS[p.c], .7); ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * .3, p.y); ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * .3, p.y); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Tests: the jar as it stands.
export const sandGame = () => ({ L, cur, grains: count(cur.g) });
export default { open: openSand, has: hasSand, info: sandInfo };
