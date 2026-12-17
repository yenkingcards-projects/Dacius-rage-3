// Draws the app icons: node test/make-icons.mjs (needs @napi-rs/canvas, see test/package.json)
import { createRequire } from 'node:module';
// Uses test/node_modules, or a folder named by DR3_DEPS (where `npm i` was run).
const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
const { createCanvas } = req('@napi-rs/canvas');
import { writeFileSync, mkdirSync } from 'node:fs';
const out = new URL('../icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const INK = '#1b0d06';
function flames(g, y0, h, cols) {
  // a row of flame tongues rising from the bottom edge
  cols.forEach((col, layer) => {
    const sc = 1 - layer * .26;
    g.beginPath(); g.moveTo(-10, 520);
    for (let x = -10, i = 0; x <= 530; x += 46, i++) {
      const top = y0 + (i % 3 === 1 ? 0 : i % 3 ? h * .35 : h * .18) + layer * h * .3;
      g.quadraticCurveTo(x + 6, 520 - (520 - top) * .55 * sc, x + 23, top + (1 - sc) * 60);
      g.quadraticCurveTo(x + 40, 520 - (520 - top) * .45 * sc, x + 46, 520 - (520 - top) * .2);
    }
    g.lineTo(530, 520); g.closePath(); g.fillStyle = col; g.fill();
  });
}
function duck(g) {
  // angry rubber duck in a racing headband, base box 96
  g.beginPath(); g.moveTo(14, 58); g.bezierCurveTo(10, 84, 40, 90, 60, 86); g.bezierCurveTo(80, 83, 90, 70, 86, 54);
  g.bezierCurveTo(84, 46, 78, 46, 74, 50); g.bezierCurveTo(70, 56, 58, 58, 50, 56); g.bezierCurveTo(36, 54, 22, 46, 14, 58); g.closePath();
  let gr = g.createLinearGradient(0, 46, 0, 88); gr.addColorStop(0, '#ffe24a'); gr.addColorStop(1, '#f0a020');
  g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(34, 64); g.bezierCurveTo(40, 80, 60, 80, 66, 68); g.bezierCurveTo(56, 72, 44, 70, 34, 64); g.fillStyle = '#f5b82a'; g.fill(); g.lineWidth = 3.5; g.stroke();
  g.beginPath(); g.arc(58, 32, 22, 0, 7); gr = g.createRadialGradient(52, 24, 4, 58, 32, 24); gr.addColorStop(0, '#fff6a0'); gr.addColorStop(1, '#f6c62a');
  g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.stroke();
  // headband with tails streaming back
  g.beginPath(); g.moveTo(38, 18); g.quadraticCurveTo(58, 6, 78, 18); g.lineTo(79, 24); g.quadraticCurveTo(58, 13, 37, 25); g.closePath(); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 3; g.stroke();
  for (const [dy, len] of [[0, 30], [8, 24]]) { g.beginPath(); g.moveTo(39, 19 + dy * .3); g.quadraticCurveTo(24, 12 + dy, 39 - len, 18 + dy); g.quadraticCurveTo(26, 22 + dy, 40, 24); g.closePath(); g.fillStyle = '#e8402a'; g.fill(); g.lineWidth = 3; g.stroke(); }
  // beak, open and yelling
  g.beginPath(); g.moveTo(74, 34); g.quadraticCurveTo(94, 28, 96, 37); g.quadraticCurveTo(86, 40, 76, 40); g.closePath(); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 4; g.stroke();
  g.beginPath(); g.moveTo(76, 42); g.quadraticCurveTo(88, 42, 93, 47); g.quadraticCurveTo(84, 52, 73, 47); g.closePath(); g.fillStyle = '#e85a10'; g.fill(); g.stroke();
  // angry eye and brow
  g.beginPath(); g.ellipse(64, 34, 6, 5, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.stroke();
  g.beginPath(); g.arc(66, 35, 3, 0, 7); g.fillStyle = INK; g.fill();
  g.beginPath(); g.moveTo(53, 23); g.lineTo(75, 31); g.lineWidth = 7; g.stroke();
  g.beginPath(); g.arc(48, 40, 4, 0, 7); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
}
function bigThree(g, x, y, size, line) {
  g.font = `900 ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = line; g.strokeStyle = INK; g.strokeText('3', x, y);
  const gold = g.createLinearGradient(0, y - size * .4, 0, y + size * .4); gold.addColorStop(0, '#fff7b0'); gold.addColorStop(.45, '#f6c23a'); gold.addColorStop(1, '#e8702a');
  g.fillStyle = gold; g.fillText('3', x, y);
  g.lineWidth = line * .18; g.strokeStyle = 'rgba(255,255,255,.55)'; g.strokeText('3', x - line * .08, y - line * .1);
}
function draw(S, { maskable = false, simple = false } = {}) {
  const c = createCanvas(S, S), g = c.getContext('2d'), k = S / 512;
  g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
  const bg = g.createRadialGradient(300, 200, 20, 256, 256, 400); bg.addColorStop(0, '#ff8a3a'); bg.addColorStop(.45, '#c8281e'); bg.addColorStop(1, '#4a0a08');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
  if (simple) {
    flames(g, 250, 160, ['#ff6a1a', '#ffb43a']);
    bigThree(g, 256, 262, 470, 52);
    return c.toBuffer('image/png');
  }
  g.save(); g.translate(300, 210); for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(-44, -460); g.lineTo(44, -460); g.closePath(); g.fillStyle = i % 2 ? 'rgba(255,220,120,.15)' : 'rgba(0,0,0,.1)'; g.fill(); } g.restore();
  const s = maskable ? .76 : 1;
  g.translate(256, 256); g.scale(s, s); g.translate(-256, -256);
  flames(g, 300, 150, ['#ff5a14', '#ff9a2a', '#ffd84a']);
  // speed streaks behind the duck
  g.strokeStyle = 'rgba(255,240,200,.75)'; g.lineWidth = 10;
  for (const [y, x0, x1] of [[200, 70, 150], [250, 40, 140], [300, 80, 160]]) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  g.save(); g.translate(104, 70); g.scale(3.75, 3.75); duck(g); g.restore();
  // steam puffs off the head
  for (const [x, lean] of [[262, -1], [312, 0], [362, 1]]) {
    g.beginPath(); g.moveTo(x, 86); g.bezierCurveTo(x - 18 + lean * 6, 66, x + 18 + lean * 6, 50, x + lean * 14, 22);
    g.lineWidth = 20; g.strokeStyle = INK; g.stroke(); g.lineWidth = 11; g.strokeStyle = '#fff8ec'; g.stroke();
  }
  bigThree(g, 128, 330, 300, 30);
  g.save(); g.translate(300, 452); g.rotate(-.05);
  g.fillStyle = INK; g.beginPath(); g.roundRect(-160, -40, 320, 80, 18); g.fill();
  g.fillStyle = '#e8402a'; g.beginPath(); g.roundRect(-151, -31, 302, 62, 14); g.fill();
  g.fillStyle = '#fff8ec'; g.font = 'italic 900 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RAGE!', 0, 3);
  g.restore();
  return c.toBuffer('image/png');
}
const write = (name, buf) => writeFileSync(new URL(name, out), buf);
write('icon-512.png', draw(512)); write('icon-192.png', draw(192)); write('apple-touch-icon.png', draw(180));
write('maskable-512.png', draw(512, { maskable: true }));
write('favicon-32.png', draw(32, { simple: true })); write('favicon-16.png', draw(16, { simple: true }));
// favicon.ico holding one 48px PNG
const png = draw(48, { simple: true }), head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6); head.writeUInt8(48, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
writeFileSync(new URL('../favicon.ico', import.meta.url), Buffer.concat([head, png]));
console.log('icons written');
