// Brick Rage: slide Dacius's saucer to bounce a coffee bean into the sugar cubes.
// The court is one canvas; the header numbers update in place.
import { S, save } from '../save.js';
import { BW, BH, PY, R, makeLevel, newGame, launch, step, left, paddleW, autopilot } from './engine.js';
import { iconPic, flamePic, img } from '../art.js';
import { sfx, buzz } from '../audio.js';
import { once, glow, ball, block, noise, skin } from '../paint.js';
import { toast } from '../ui.js';
import { store, diffSheet, diffById, stormIn, stormOut, actorHtml, finishLevel, winCard, loseCard, levelHead, levelMenu, pick, buyRage, lvName } from '../cafe.js';

const LINES = { decaf: '5 beans, slow and wide', drip: '4 beans, a few double cups', double: '3 beans, faster, tin cans', rage: '3 beans, fast, lots of tins' };
const LIVES = { decaf: 5, drip: 4, double: 3, rage: 3 };
const ORDERS = ['Sugar crash!', 'Cubes demolished!', 'Clean sweep!', 'Brick-tastic!', 'Smash brewed!'];
const SAYS = ["Strong and steady. I'll send a hot bean through.", "One good bounce can open a path.", "I'll clear a little space. You've got the rest."];

let root = null, goHome = null, el = {}, cur = null, g = null, ctx = null, last = 0, raf = 0, hud = {}, held = false, busy = false;
const G = () => store('brick');

export function hasBrick() { const c = S.brick && S.brick.cur; return !!(c && !c.won); }
export function brickInfo() { const c = S.brick.cur; return `${diffById(c.d).name} · ${lvName(c.lv)} · ${c.lives} bean${c.lives === 1 ? '' : 's'} left`; }

export function openBrick(container, home, opts = {}) {
  root = container; goHome = home;
  if (opts.d) start(opts.d, opts.lv || G().lv[opts.d]);
  else if (hasBrick()) show();
  else pickBrick();
}
function pickBrick() { diffSheet('Brick Rage', 'brick', LINES, (d, lv) => start(d, lv)); }
function start(d, lv) {
  const L = makeLevel(d, lv);
  G().cur = { d, lv, hp: L.bricks.map(b => b.hp), lives: LIVES[d] || 3, lost: 0, used: false, won: false };
  show();
}
function show() {
  cur = G().cur; S.last = 'brick'; save();
  const L = makeLevel(cur.d, cur.lv);
  L.bricks.forEach((b, i) => { b.hp = cur.hp[i] ?? b.hp; });
  g = newGame(L, cur.lives); g.lost = cur.lost;
  busy = false; hud = {};
  build(); paint(); draw();
  cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(loop);
}

function build() {
  root.innerHTML = `
  <div class="scr brick">
    ${levelHead('Brick Rage', cur.d, cur.lv)}
    <div class="goal"><span><small>Sugar cubes left</small><b class="bl">0</b></span><em><b class="bv">0</b><small>beans</small></em></div>
    <div class="pstage bstage"><canvas class="court" width="${BW * 2}" height="${BH * 2}"></canvas>${actorHtml}</div>
    <p class="tip">Slide to move the saucer. Tap to launch the bean.</p>
    <div class="tools t2">
      <button class="tb" data-a="restart">${img(iconPic('restart'), 26, 26)}<span>Start over</span></button>
      <button class="tb rage" data-a="rage">${img(flamePic(34), 34, 34)}<span>Rage</span><i class="pips"><b></b></i></button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  el = { stage: q('.bstage'), court: q('.court'), actor: q('.actor'), dac: q('.dac'), say: q('.say'), rage: q('[data-a=rage]'), pip: q('.pips b'), left: q('.bl'), lives: q('.bv'), tip: q('.tip') };
  ctx = el.court.getContext('2d');
  q('.scr').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') { stop(); save(); goHome(); }
    else if (a === 'menu') levelMenu('Brick Rage', pickBrick, restart);
    else if (a === 'restart') restart();
    else if (a === 'rage') rage();
  });
  const at = e => { const r = el.court.getBoundingClientRect(); return r.width ? (e.clientX - r.left) * BW / r.width : g.px; };
  el.court.addEventListener('pointerdown', e => { held = true; g.px = at(e); try { el.court.setPointerCapture(e.pointerId); } catch { /* old browsers */ } });
  el.court.addEventListener('pointermove', e => { if (held || e.pointerType === 'mouse') g.px = at(e); });
  el.court.addEventListener('pointerup', () => { held = false; if (!cur.won && !busy && g.balls.some(b => b.stuck)) { launch(g); el.tip.classList.add('gone'); sfx.tap(); } });
  el.court.addEventListener('pointercancel', () => { held = false; });
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function loop(t) {
  if (!el.court || !el.court.isConnected) { stop(); return; }
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
  if (dt && !cur.won && !busy) tick(dt);
  draw();
  raf = requestAnimationFrame(loop);
}
// Run the court forward by dt seconds and react to what happened.
function tick(dt, rand) {
  step(g, dt, rand);
  // juice: a short glowing trail behind each bean, and bits off every broken brick
  for (const b of g.balls) { const t = b.trail || (b.trail = []); if (!b.stuck) t.unshift([b.x, b.y]); if (t.length > 11 || b.stuck) t.pop(); }
  for (const br of (g.broke || []).splice(0)) {
    const c = br.kind === 'cup' ? PAL.cup1 : br.tint || PAL.ball;
    for (let i = 0; i < 7; i++) bits.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 180, t: 1, c, r: 2 + Math.random() * 4, a: Math.random() * 6 });
    rings.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, t: 1, c });
    shake = Math.min(5, shake + 1.6);
  }
  // sparks off the saucer and the walls, embers off a fire bean
  for (const b of g.balls) if (g.fire > 0 && !b.stuck) bits.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 60, t: .8, c: Math.random() < .5 ? '#ffb02a' : '#ff5a1a', r: 2.5, a: 0, lit: true });
  for (const r of rings) r.t -= dt * 3.4; rings = rings.filter(r => r.t > 0); shake *= Math.pow(.002, dt); bump = Math.max(0, bump - dt * 6); clock += dt;
  if (bits.length) { for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; p.t -= dt * 2.2; } bits = bits.filter(p => p.t > 0); if (bits.length > 110) bits.splice(0, bits.length - 110); }
  if (!g.events.length) return;
  const ev = g.events.splice(0);
  let broke = false;
  for (const e of ev) {
    if (e === 'break') { broke = true; sfx.place(); }
    else if (e === 'hit') sfx.tap();
    else if (e === 'paddle') { sfx.tap(); bump = 1; const b = g.balls.find(q => q.y > PY - 40) || g.balls[0]; if (b) for (let i = 0; i < 6; i++) bits.push({ x: b.x, y: PY, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 150, t: .8, c: '#fff1c4', r: 2.4, a: 0, lit: true }); }
    else if (e.startsWith('drop:')) { sfx.good(); toast(e === 'drop:wide' ? 'Big saucer!' : 'Triple bean!', 1000); }
    else if (e === 'lose') { sfx.wrong(); buzz(60); toast(`Dropped a bean! ${g.lives} left.`, 1200); }
    else if (e === 'over') over();
    else if (e === 'clear') win();
  }
  if (broke || ev.includes('lose')) { cur.hp = g.bricks.map(b => b.hp); cur.lives = g.lives; cur.lost = g.lost; save(); }
  paint();
}
function paint() {
  const set = (k, v) => { if (hud[k] !== v) { hud[k] = v; el[k].textContent = v; } };
  set('left', left(g)); set('lives', g.lives);
  el.rage.classList.toggle('empty', cur.used);
  el.pip.classList.toggle('on', !cur.used);
}

// ---- drawing ----
// Colours the tests check for contrast: the ball must pop off the counter.
export const PAL = { bgTop: '#3a2418', bg: '#22140c', ball: '#fff1c4', fire: '#ffb02a', cup2: '#e8703a', cup1: '#f6b47a', steel: '#b8c2cc' };
let bits = [], rings = [], shake = 0, bump = 0, clock = 0;
// The counter: dark walnut under a warm lamp, painted once.
const table = () => once('walnut', BW * 2, BH * 2, q => {
  q.scale(2, 2); const v = q.createLinearGradient(0, 0, 0, BH); v.addColorStop(0, PAL.bgTop); v.addColorStop(1, PAL.bg); q.fillStyle = v; q.fillRect(0, 0, BW, BH);
  for (let k = 0; k < 6; k++) { // planks with their own grain
    const x = k * 60; q.fillStyle = `rgba(${k % 2 ? '255,190,120' : '0,0,0'},${k % 2 ? .035 : .13})`; q.fillRect(x, 0, 60, BH);
    q.lineWidth = 1; for (let i = 0; i < 9; i++) { q.strokeStyle = noise(k * 9 + i) > .5 ? 'rgba(255,196,130,.05)' : 'rgba(0,0,0,.16)'; const a = x + 4 + noise(k * 13 + i) * 52; q.beginPath(); q.moveTo(a, 0); for (let y = 0; y <= BH; y += 45) q.lineTo(a + Math.sin(y * .012 + k * 2 + i) * 5, y); q.stroke(); }
    q.fillStyle = 'rgba(0,0,0,.42)'; q.fillRect(x, 0, 1.6, BH); q.fillStyle = 'rgba(255,210,150,.07)'; q.fillRect(x + 1.6, 0, 1, BH);
  }
  q.save(); q.rotate(Math.PI / 2); skin(q, 'wood', .62, 180, .5, [0, -BW, BH, BW]); q.restore(); // the grain runs down the planks
  for (const [x, y, r] of [[84, 392, 34], [282, 440, 28]]) { q.strokeStyle = 'rgba(12,5,2,.34)'; q.lineWidth = 4; q.beginPath(); q.arc(x, y, r, .3, 5.9); q.stroke(); q.lineWidth = 1.2; q.beginPath(); q.arc(x, y, r - 5, 1, 5); q.stroke(); }
  const l = q.createRadialGradient(BW / 2, 60, 20, BW / 2, 150, 330); l.addColorStop(0, 'rgba(255,170,90,.2)'); l.addColorStop(.6, 'rgba(255,150,80,.05)'); l.addColorStop(1, 'rgba(0,0,0,.3)'); q.fillStyle = l; q.fillRect(0, 0, BW, BH);
});
function star(x, y, r, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore(); }
function draw() {
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(table(), 0, 0, BW, BH);
  if (shake > .15) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  const hot = g.fire > 0;
  // soft shadows first, so the cubes stand up off the wood
  ctx.fillStyle = 'rgba(0,0,0,.34)'; for (const b of g.bricks) if (b.hp > 0) ctx.fillRect(b.x + 3, b.y + 6, b.w - 1, b.h);
  // the bean lights the wood around it
  for (const b of g.balls) glow(ctx, b.x, b.y, hot ? 120 : 70, hot ? '#ff7a20' : '#ffd890', hot ? .55 : .3);
  ctx.lineWidth = 2; ctx.strokeStyle = '#20140c';
  for (const b of g.bricks) {
    if (b.hp <= 0) continue;
    if (b.kind === 'steel') {
      block(ctx, b.x, b.y, b.w, b.h, PAL.steel, { kind: 'steel', r: 4 });
      const k = (clock * 70 + b.x + b.y) % 420; if (k < b.w - 6) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(b.x + 3 + k, b.y + 3, 4, b.h - 6); }
    } else if (b.kind === 'cup') {
      block(ctx, b.x, b.y, b.w, b.h, b.hp > 1 ? PAL.cup2 : PAL.cup1, { r: 5 });
      ctx.fillStyle = '#fff4e0'; ctx.fillRect(b.x + 4, b.y + b.h * .44, b.w - 8, 3);
      if (b.hp === 1) { ctx.beginPath(); ctx.moveTo(b.x + b.w * 0.4, b.y + 2); ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.45); ctx.lineTo(b.x + b.w * 0.36, b.y + b.h * .6); ctx.lineTo(b.x + b.w * 0.46, b.y + b.h - 2); ctx.stroke(); }
    } else block(ctx, b.x, b.y, b.w, b.h, b.tint, { kind: 'sugar' });
  }
  for (const r of rings) { glow(ctx, r.x, r.y, 52 * (1.3 - r.t * .5), r.c, r.t * .8); ctx.globalAlpha = r.t; ctx.lineWidth = 3 * r.t; ctx.strokeStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(r.x, r.y, 34 * (1.15 - r.t), 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.strokeStyle = '#20140c';
  for (const d of g.drops) {
    const c = d.kind === 'wide' ? '#7ad0ff' : '#ffd23a'; glow(ctx, d.x, d.y, 30, c, .7); ball(ctx, d.x, d.y, 11, c);
    ctx.fillStyle = '#20140c'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.kind === 'wide' ? '<>' : 'x3', d.x, d.y + 1);
  }
  // the saucer: glazed china that dips when the bean lands
  const pw = paddleW(g), y = PY + bump * 3;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(g.px, PY + 17, pw / 2, 7, 0, 0, 7); ctx.fill();
  glow(ctx, g.px, y + 4, pw * .62, g.wide > 0 ? '#5ac0ff' : '#ffd8a0', .28 + bump * .5);
  const v = ctx.createLinearGradient(g.px - pw / 2, 0, g.px + pw / 2, 0); v.addColorStop(0, '#c8ac88'); v.addColorStop(.28, '#fffdf6'); v.addColorStop(.62, '#fff4e0'); v.addColorStop(1, '#b8946c');
  ctx.fillStyle = v; ctx.beginPath(); ctx.ellipse(g.px, y + 6, pw / 2, 9.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d63a2a'; ctx.beginPath(); ctx.ellipse(g.px, y + 4.6, pw / 2 - 5, 6.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(g.px, y + 4, pw / 2 - 8, 5.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#dcc4a0'; ctx.beginPath(); ctx.ellipse(g.px, y + 4.2, pw / 3.4, 3, 0, 0, 7); ctx.fill();
  // the beans: a bright glowing bean with a comet tail, so it never hides on the dark counter
  for (const b of g.balls) {
    const t = b.trail || [];
    for (let i = t.length - 1; i >= 0; i--) { const k = 1 - i / t.length; ctx.fillStyle = hot ? `rgba(255,${90 + 100 * k | 0},30,${.42 * k})` : `rgba(255,238,190,${.3 * k})`; ctx.beginPath(); ctx.arc(t[i][0], t[i][1], R * (.3 + .75 * k), 0, 7); ctx.fill(); }
    glow(ctx, b.x, b.y, R * 3.4, hot ? '#ffb040' : '#fff0c0', .85);
    const a = Math.atan2(b.vy, b.vx); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.fillStyle = hot ? PAL.fire : PAL.ball; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.08, R * 0.84, 0, 0, 7); ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-R * 0.7, 0); ctx.quadraticCurveTo(-1, -3, 0, 0); ctx.quadraticCurveTo(1, 3, R * 0.7, 0); ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(b.x - 2, b.y - 3, 1.6, 0, 7); ctx.fill();
  }
  // crumbs flying off
  for (const p of bits) { ctx.globalAlpha = Math.max(0, Math.min(1, p.t * 1.5)); if (p.lit) glow(ctx, p.x, p.y, p.r * 4, p.c, .8); ctx.fillStyle = p.c; star(p.x, p.y, p.r * (.4 + p.t * .6), p.a + p.t * 7); }
  ctx.globalAlpha = 1;
}

function restart() {
  if (busy) return;
  const L = makeLevel(cur.d, cur.lv);
  Object.assign(cur, { hp: L.bricks.map(b => b.hp), lives: LIVES[cur.d] || 3, lost: 0, won: false });
  g = newGame(L, cur.lives); hud = {}; sfx.tap(); save(); paint();
}
function over() {
  cur.lives = 0;
  if (!cur.used) { toast('Out of beans! Tap Rage for one last fireball.', 3000); return; }
  cur.won = true; save();
  setTimeout(() => el.court.isConnected && loseCard(root, 'Out of beans!', `${left(g)} sugar cubes were left standing.`, () => start(cur.d, cur.lv), () => { stop(); goHome(); }), 500);
}
// Rage: the bean catches fire and burns straight through sugar for 6 seconds.
// Out of beans, it brings one back first.
async function rage() {
  if (busy || cur.won) return;
  if (cur.used) { buyRage(() => { cur.used = false; save(); rage(); }); return; }
  busy = true; cur.used = true;
  try {
    const { full } = await stormIn(el, Math.max(0, (el.stage.getBoundingClientRect().width || 360) / 2 - 32), 0, pick(SAYS));
    if (!g.balls.length) { g.lives = 1; cur.lives = 1; g.balls = [{ x: g.px, y: PY - R - 2, vx: 0, vy: 0, stuck: true }]; }
    g.fire = full ? 10 : 6; launch(g);
    // FULL RAGE: three fire beans
    if (full) { const src = g.balls[0], sp = Math.hypot(src.vx, src.vy) || g.speed; for (const a of [-2.1, -1.05]) g.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, stuck: false }); }
    stormOut(el, 900);
  } finally { busy = false; save(); paint(); }
}
function win() {
  cur.won = true;
  const beans = 1 + (g.lost === 0 ? 1 : 0) + (cur.used ? 0 : 1);
  const { d, lv } = cur, lost = g.lost;
  const ducks = finishLevel('brick', d, lv, beans);
  setTimeout(() => {
    if (!el.court.isConnected) return;
    winCard(root, { title: pick(ORDERS), line: lost ? `${lost} bean${lost === 1 ? '' : 's'} dropped` : 'Not one bean dropped', beans, ducks, next: () => start(d, lv + 1), home: () => { stop(); goHome(); } });
  }, 500);
}
// Test hook: play the court for some seconds with a steady hand, or by autopilot.
export function brickSim(sec, auto = true, rand) {
  for (let t = 0; t < sec && !cur.won; t += 1 / 60) {
    if (auto) { autopilot(g); if (g.balls.some(b => b.stuck)) launch(g); }
    tick(1 / 60, rand);
    if (!g.balls.length) break;
  }
  return { left: left(g), lives: g.lives, won: cur.won, fire: g.fire };
}
export const brickGame = () => g;

// The game contract main.js uses (see games.js and CLAUDE.md "Adding a game").
export default { open: openBrick, has: hasBrick, info: brickInfo };
