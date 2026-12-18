// All art is drawn in code (no image files, no system emoji). Pictures are drawn once into a
// canvas at 2x and cached as data URLs for <img> tags.
export const INK = '#20140c';
const cache = new Map();
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function snap(key, w, h, draw) {
  if (!cache.has(key)) {
    const c = mk(w * 2, h * 2), g = c.getContext('2d');
    g.scale(2, 2); g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g, w, h);
    cache.set(key, c.toDataURL());
  }
  return cache.get(key);
}
export function img(src, w, h, cls = '') { return `<img class="${cls}" src="${src}" width="${w}" height="${h}" alt="" draggable="false">`; }

// ---- small drawing helpers ----
function circ(g, x, y, r, fill, line = INK, lw = 2) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function ell(g, x, y, rx, ry, fill, line = INK, lw = 2, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function rrect(g, x, y, w, h, r, fill, line = INK, lw = 2) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } }
function line(g, pts, c = INK, lw = 2) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }

// ---- the family (colours match Dacius Rage 2) ----
export const HEROES = {
  dacius: { name: 'Dacius', shirt: '#e8402a', trim: '#e3a83a', hair: '#2a1610' },
  twobeard: { name: 'Twobeard', shirt: '#3a6ae0', trim: '#e3a83a', hair: '#5a3418', beard: 1 },
  wheresscuba: { name: 'Wheresscuba', shirt: '#2a2a30', trim: '#e8e8ee', hair: '#141414' },
  barnold: { name: 'Barnold', shirt: '#2a9a3a', trim: '#e8e8e8', hair: '#141010' },
  thrillhouse: { name: 'Thrillhouse', shirt: '#a0a8b4', trim: '#5ad8ff', hair: '#5a3a20' },
  bbear: { name: 'BBear', shirt: '#3a6ab0', trim: '#ff8a1a', hair: '#f4d35e' },
  queenl: { name: 'Queen L', shirt: '#9a4ad0', trim: '#f2c03a', hair: '#3a1a10', crown: 1, long: 1 },
};

// A front-facing chibi hero, 64 wide x 84 tall, feet at the bottom.
// pose: 'idle' | 'walk1' | 'walk2' | 'rage' | 'happy'
export function heroPic(id = 'dacius', pose = 'idle') {
  const h = HEROES[id];
  return snap(`hero:${id}:${pose}`, 64, 84, g => {
    const rage = pose === 'rage', happy = pose === 'happy';
    const lift = pose === 'walk1' ? -3 : pose === 'walk2' ? 3 : 0;
    // shadow
    ell(g, 32, 81, 16, 3, 'rgba(0,0,0,.22)', null);
    // legs + flip flops (Dacius) or shoes
    for (const [x, d] of [[25, lift], [39, -lift]]) {
      rrect(g, x - 4, 58 + Math.min(0, d), 8, 18 - Math.abs(d) * .3, 3, '#3a3a5a');
      if (id === 'dacius') { ell(g, x, 78 + Math.min(0, d), 7, 2.6, '#2ab0a0'); line(g, [[x - 3, 77 + Math.min(0, d)], [x, 74 + Math.min(0, d)], [x + 3, 77 + Math.min(0, d)]], INK, 1.5); }
      else ell(g, x, 77 + Math.min(0, d), 7, 3.4, id === 'twobeard' ? '#f2c03a' : id === 'barnold' ? '#e8402a' : '#2a2a30');
    }
    // arms
    const armUp = rage || happy;
    for (const s of [-1, 1]) {
      const sx = 32 + s * 13, ex = 32 + s * (armUp ? 22 : 17), ey = armUp ? 30 : 62;
      line(g, [[sx, 44], [ex, ey]], INK, 9); line(g, [[sx, 44], [ex, ey]], h.shirt, 6);
      circ(g, ex, ey, 4.4, '#eba57c', INK, 1.8);
      if (rage) { line(g, [[ex - 3, ey - 2], [ex + 3, ey - 2]], INK, 1.2); }
    }
    // body
    rrect(g, 17, 38, 30, 24, 9, h.shirt);
    g.fillStyle = h.trim; g.fillRect(18, 54, 28, 3);
    if (id === 'dacius') { g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '900 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('D', 32, 50); }
    // head
    if (h.long) { ell(g, 32, 26, 19, 18, h.hair); }
    circ(g, 32, 24, 16, '#eba57c', INK, 2.2);
    // hair
    g.beginPath(); g.ellipse(32, 15, 16.5, 9, 0, Math.PI, 0); g.fillStyle = h.hair; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    if (h.beard) { g.beginPath(); g.ellipse(32, 33, 11, 7, 0, 0, Math.PI); g.fillStyle = h.hair; g.fill(); g.stroke(); }
    if (h.crown) { g.beginPath(); g.moveTo(21, 9); g.lineTo(23, 0); g.lineTo(28, 6); g.lineTo(32, -1 + 1); g.lineTo(36, 6); g.lineTo(41, 0); g.lineTo(43, 9); g.closePath(); g.fillStyle = h.trim; g.fill(); g.stroke(); }
    // eyes, brows, mouth
    const ey = 24;
    if (happy) { line(g, [[24, ey + 1], [27, ey - 2], [30, ey + 1]], INK, 2.2); line(g, [[34, ey + 1], [37, ey - 2], [40, ey + 1]], INK, 2.2); }
    else { circ(g, 27, ey, 2.2, INK, null); circ(g, 37, ey, 2.2, INK, null); circ(g, 27.8, ey - .8, .8, '#fff', null); circ(g, 37.8, ey - .8, .8, '#fff', null); }
    if (rage) { line(g, [[22, ey - 7], [30, ey - 4]], INK, 2.6); line(g, [[42, ey - 7], [34, ey - 4]], INK, 2.6); }
    else line(g, [[23, ey - 6], [30, ey - 6.5]], INK, 1.8), line(g, [[34, ey - 6.5], [41, ey - 6]], INK, 1.8);
    if (rage) { rrect(g, 26, 30, 12, 6, 3, '#7a1a10', INK, 1.8); g.fillStyle = '#fff'; g.fillRect(27.5, 30.5, 9, 2); }
    else if (happy) { g.beginPath(); g.arc(32, 30, 6, 0, Math.PI); g.fillStyle = '#7a1a10'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); }
    else if (!h.beard) { g.beginPath(); g.arc(32, 30, 4.5, .15, Math.PI - .15); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); }
    // rage blush
    if (rage) { ell(g, 22, 29, 3.5, 2, 'rgba(232,64,42,.55)', null); ell(g, 42, 29, 3.5, 2, 'rgba(232,64,42,.55)', null); }
  });
}

// The angry rubber duck (raid score from DR2, now the reward mark).
export function duckPic(size = 24, gold = true) {
  return snap('duck:' + size + gold, size, size, g => drawDuck(g, size, gold));
}
const DUCK_COLS = { true: ['#ffe56a', '#f29a16', '#f2a81e', '#fff4a8', '#ffc82a'], false: ['#9ad0ff', '#3a7ae0', '#2a5ab0', '#dff0ff', '#6aa8f0'], pink: ['#ffb0d0', '#e85a9a', '#d04a88', '#ffe0ee', '#f08ab8'],
  green: ['#b4ec8a', '#3aa030', '#2a8020', '#e4ffd0', '#7ad050'], purple: ['#d8b8ff', '#8a4ad8', '#6a2ab8', '#f0e4ff', '#b080f0'], red: ['#ffb090', '#e8402a', '#b82a18', '#ffe0d4', '#f07a5a'] };
function drawDuck(g, size, gold) {
  {
    const k = size / 96, ink = '#1b0d06', C = DUCK_COLS[gold] || DUCK_COLS.true;
    g.save(); g.scale(k, k);
    g.beginPath(); g.moveTo(14, 58); g.bezierCurveTo(10, 84, 40, 90, 60, 86); g.bezierCurveTo(80, 83, 90, 70, 86, 54);
    g.bezierCurveTo(84, 46, 78, 46, 74, 50); g.bezierCurveTo(70, 56, 58, 58, 50, 56); g.bezierCurveTo(36, 54, 22, 46, 14, 58); g.closePath();
    let gr = g.createLinearGradient(0, 46, 0, 88); gr.addColorStop(0, C[0]); gr.addColorStop(1, C[1]);
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke();
    g.beginPath(); g.moveTo(34, 64); g.bezierCurveTo(40, 80, 60, 80, 66, 68); g.bezierCurveTo(56, 72, 44, 70, 34, 64); g.fillStyle = C[2]; g.fill(); g.lineWidth = 4; g.stroke();
    g.beginPath(); g.arc(58, 32, 22, 0, 7); gr = g.createRadialGradient(52, 24, 4, 58, 32, 24); gr.addColorStop(0, C[3]); gr.addColorStop(1, C[4]);
    g.fillStyle = gr; g.fill(); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.moveTo(74, 34); g.quadraticCurveTo(92, 30, 94, 40); g.quadraticCurveTo(86, 48, 72, 44); g.closePath(); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 5; g.stroke();
    g.beginPath(); g.arc(64, 30, 4.5, 0, 7); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(54, 20); g.lineTo(72, 26); g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(48, 22, 5, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    g.restore();
  }
}

// ---- button icons, 28x28, drawn in cream so they sit on dark buttons ----
const IC = '#fff8ec';
const ICONS = {
  back: g => { line(g, [[17, 6], [9, 14], [17, 22]], IC, 4); },
  dots: g => { for (const y of [7, 14, 21]) circ(g, 14, y, 2.4, IC, null); },
  gear: g => { g.save(); g.translate(14, 14); for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.fillStyle = IC; g.fillRect(-2.5, -11, 5, 5); } g.restore(); circ(g, 14, 14, 7.5, IC, null); circ(g, 14, 14, 3, '#3b2a1e', null); },
  undo: g => { g.beginPath(); g.arc(15, 16, 7, Math.PI * 1.05, Math.PI * 2.6); g.strokeStyle = IC; g.lineWidth = 3.4; g.stroke(); g.beginPath(); g.moveTo(3, 12); g.lineTo(10, 7); g.lineTo(10, 16); g.closePath(); g.fillStyle = IC; g.fill(); },
  pencil: g => { g.save(); g.translate(14, 14); g.rotate(Math.PI / 4); rrect(g, -3.5, -11, 7, 17, 1.5, IC, null); g.beginPath(); g.moveTo(-3.5, 6); g.lineTo(0, 12); g.lineTo(3.5, 6); g.closePath(); g.fillStyle = '#f2c03a'; g.fill(); g.fillStyle = '#e86a8a'; g.fillRect(-3.5, -11, 7, 3.5); g.restore(); },
  eraser: g => { g.save(); g.translate(14, 15); g.rotate(-Math.PI / 5); rrect(g, -10, -5, 20, 10, 3, IC, null); g.fillStyle = '#e86a8a'; g.fillRect(1, -5, 9, 10); g.restore(); },
  sound: g => { g.fillStyle = IC; g.fillRect(4, 11, 5, 6); g.beginPath(); g.moveTo(9, 11); g.lineTo(15, 6); g.lineTo(15, 22); g.lineTo(9, 17); g.fill(); g.beginPath(); g.arc(16, 14, 5, -.8, .8); g.strokeStyle = IC; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.arc(16, 14, 9, -.8, .8); g.stroke(); },
  check: g => { line(g, [[6, 14], [12, 20], [22, 8]], IC, 4); },
  fill: g => { rrect(g, 5, 5, 18, 18, 3, IC, null); },
  cross: g => { line(g, [[7, 7], [21, 21]], IC, 4); line(g, [[21, 7], [7, 21]], IC, 4); },
  restart: g => { g.beginPath(); g.arc(14, 15, 8, Math.PI * .1, Math.PI * 1.75); g.strokeStyle = IC; g.lineWidth = 3.4; g.stroke(); g.beginPath(); g.moveTo(24, 4); g.lineTo(24, 13); g.lineTo(15, 11); g.closePath(); g.fillStyle = IC; g.fill(); },
  cup: g => { g.beginPath(); g.arc(20, 15, 4.5, -Math.PI / 2, Math.PI / 2); g.strokeStyle = IC; g.lineWidth = 3; g.stroke(); rrect(g, 5, 8, 15, 15, [2, 2, 6, 6], IC, null); line(g, [[9, 6], [10, 3]], IC, 2); line(g, [[14, 6], [15, 3]], IC, 2); },
  grid: g => { for (const x of [4, 15]) for (const y of [4, 15]) rrect(g, x, y, 9, 9, 2, IC, null); },
};
export function iconPic(name, size = 28) {
  return snap('icon:' + name + size, size, size, g => { g.scale(size / 28, size / 28); (ICONS[name] || ICONS.dots)(g); });
}

// The flame for the Rage button, 40x40.
export function flamePic(size = 40) {
  return snap('flame' + size, size, size, g => {
    g.scale(size / 40, size / 40);
    const f = (s, c) => { g.beginPath(); g.moveTo(20, 4 + (1 - s) * 18); g.bezierCurveTo(30 * s + 20 * (1 - s), 14, 34 * s + 20 * (1 - s), 26, 20, 36); g.bezierCurveTo(6 * s + 20 * (1 - s), 26, 10 * s + 20 * (1 - s), 14, 20, 4 + (1 - s) * 18); g.fillStyle = c; g.fill(); };
    f(1, '#ffb43a'); f(.68, '#ffe27a'); f(.36, '#fffbe0');
    g.beginPath(); g.moveTo(20, 4); g.bezierCurveTo(30, 14, 34, 26, 20, 36); g.bezierCurveTo(6, 26, 10, 14, 20, 4); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke();
  });
}

// ---- game tile pictures, 120x84 ----
const TILES = {
  sudoku: g => {
    rrect(g, 24, 6, 72, 72, 6, '#fff8ec');
    g.strokeStyle = 'rgba(32,20,12,.35)'; g.lineWidth = 1;
    for (let k = 1; k < 9; k++) { const v = 24 + k * 8; line(g, [[v, 7], [v, 77]], k % 3 ? 'rgba(32,20,12,.25)' : INK, k % 3 ? 1 : 2); line(g, [[25, 6 + k * 8], [95, 6 + k * 8]], k % 3 ? 'rgba(32,20,12,.25)' : INK, k % 3 ? 1 : 2); }
    g.font = '900 7px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const nums = [[0, 0, 5], [1, 2, 3], [3, 1, 7], [4, 4, 9], [6, 3, 1], [7, 7, 4], [8, 5, 2], [2, 6, 8], [5, 8, 6], [7, 1, 3]];
    for (const [r, c, d] of nums) { g.fillStyle = r === 4 && c === 4 ? '#e8402a' : INK; g.fillText(d, 28 + c * 8, 10.5 + r * 8); }
  },
  picture: g => {
    const heart = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    rrect(g, 28, 8, 64, 68, 6, '#fff8ec');
    heart.forEach((row, r) => [...row].forEach((ch, c) => { g.fillStyle = ch === 'X' ? '#e8402a' : 'rgba(32,20,12,.08)'; g.fillRect(36 + c * 7, 22 + r * 7, 6, 6); }));
  },
  pour: g => {
    const mug = (x, cols) => {
      g.beginPath(); g.arc(x + 26, 50, 7, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#fff8ec'; g.lineWidth = 3; g.stroke();
      rrect(g, x, 26, 26, 48, [3, 3, 9, 9], 'rgba(255,248,236,.9)');
      cols.forEach((c, k) => { g.fillStyle = c; g.fillRect(x + 2, 62 - k * 11, 22, 11); });
      rrect(g, x, 26, 26, 48, [3, 3, 9, 9], null);
    };
    mug(14, ['#3a2014', '#c41e3a', '#3a2014']); mug(47, ['#e89a12', '#e89a12', '#d84a80']); mug(80, ['#d84a80', '#3a2014']);
    g.beginPath(); g.moveTo(56, 22); g.quadraticCurveTo(70, 2, 88, 22); g.strokeStyle = '#3a2014'; g.lineWidth = 4; g.stroke();
  },
  shot: g => {
    const t = (x, y, c, lab) => { rrect(g, x, y, 34, 34, 7, c); g.fillStyle = INK; g.font = '900 9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, x + 17, y + 17); };
    rrect(g, 20, 4, 80, 76, 10, '#5a4232');
    t(24, 8, '#d9b384', 'Bean'); t(62, 8, '#d9b384', 'Bean'); t(24, 42, '#c0602e', 'Shot'); t(62, 42, '#ffd84a', 'MOCHA');
  },
  quack: g => {
    for (const [x, y, s, c] of [[6, 30, 46, false], [70, 30, 46, 'pink'], [34, 8, 56, true]]) { g.save(); g.translate(x, y); drawDuck(g, s, c); g.restore(); }
  },
  grind: g => {
    // two cups merging into a golden one
    const cupAt = (x, y, k, gold) => { g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.arc(30, 22, 6, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], gold ? '#ffd23a' : '#fff8ec'); g.fillStyle = '#3a2014'; g.fillRect(10, 15, 18, 5); rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], null); g.restore(); };
    cupAt(2, 34, 1.1, false); cupAt(76, 34, 1.1, false); cupAt(30, -4, 1.6, true);
    for (const [x, y] of [[30, 16], [96, 18], [62, 6], [22, 70], [100, 70]]) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 1.5, y - 1.5); g.lineTo(x + 5, y); g.lineTo(x + 1.5, y + 1.5); g.lineTo(x, y + 5); g.lineTo(x - 1.5, y + 1.5); g.lineTo(x - 5, y); g.lineTo(x - 1.5, y - 1.5); g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); }
  },
  cube: g => {
    rrect(g, 22, 4, 76, 76, 8, '#6a4a32');
    const C = ['#fff8ec', '#ffd0dc', '#d8ecff', '#fff0b0'];
    const on = ['XX..X', 'XXX.X', '..XXX', 'XXXXX', 'X.XX.'];
    on.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'X') rrect(g, 27 + c * 14, 9 + r * 14, 12, 12, 2.5, r === 3 ? '#ffe27a' : C[(r + c) % 4], INK, 1.5); }));
  },
  screw: g => {
    g.save(); g.translate(60, 42); g.rotate(-0.25); rrect(g, -50, -14, 100, 28, 6, '#c8783a'); g.restore();
    g.save(); g.translate(60, 42); g.rotate(0.5); rrect(g, -40, -12, 80, 24, 6, '#8ac0a0'); g.restore();
    for (const [x, y, c] of [[24, 46, '#e8402a'], [96, 32, '#3a7ae0'], [44, 18, '#f2c03a'], [78, 66, '#4ab040']]) { circ(g, x, y, 8, c); line(g, [[x - 4, y - 4], [x + 4, y + 4]], INK, 2.4); }
  },
  brick: g => {
    rrect(g, 14, 4, 92, 76, 8, '#3a2014');
    const C = ['#fff8ec', '#ffc0d4', '#bfe0ff', '#fff0a0'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if ((r + c) % 4 !== 3) rrect(g, 19 + c * 17, 10 + r * 11, 15, 9, 2, C[(r + c) % 4], INK, 1.5);
    ell(g, 62, 56, 6, 5, '#6a3a1c');
    ell(g, 52, 72, 22, 5, '#fff8ec');
  },
  drive: g => {
    rrect(g, 16, 4, 88, 76, 8, '#5a5f66');
    const car = (x, y, w, h, c) => { rrect(g, x, y, w, h, 5, c); rrect(g, x + w * 0.25, y + h * 0.25, w * 0.5, h * 0.5, 3, '#dcf0ff', INK, 1.5); };
    car(22, 10, 36, 18, '#e8402a'); car(64, 10, 18, 36, '#3a7ae0'); car(22, 34, 18, 36, '#f2c03a'); car(44, 52, 54, 20, '#4ab040'); car(86, 10, 14, 36, '#d84a80');
  },
  peaks: g => {
    const card = (x, y, r, up) => { g.save(); g.translate(x, y); g.rotate(r); rrect(g, -11, -15, 22, 30, 4, up ? '#fff8ec' : '#c0392b', INK, 2); if (!up) rrect(g, -7, -11, 14, 22, 2, '#e8604a'); g.restore(); };
    g.beginPath(); g.moveTo(8, 80); g.lineTo(36, 22); g.lineTo(60, 52); g.lineTo(84, 14); g.lineTo(112, 80); g.closePath(); g.fillStyle = '#6a8ab0'; g.fill();
    card(36, 30, -0.1, false); card(84, 24, 0.1, false); card(48, 52, 0.05, true); card(72, 50, -0.08, true); card(60, 66, 0, true);
    g.font = '900 13px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('K', 60, 62); g.fillStyle = '#c0392b'; g.fillText('A', 48, 48);
  },
  hold: g => {
    const sky = g.createLinearGradient(0, 0, 0, 84); sky.addColorStop(0, '#ff9a4a'); sky.addColorStop(1, '#ffe0a0'); g.fillStyle = sky; g.fillRect(4, 4, 112, 76);
    g.beginPath(); g.moveTo(4, 80); for (let x = 4; x <= 116; x += 4) g.lineTo(x, 58 + 14 * Math.cos((x - 20) / 18)); g.lineTo(116, 80); g.closePath(); g.fillStyle = '#7a4424'; g.fill();
    g.beginPath(); for (let x = 4; x <= 116; x += 4) g.lineTo(x, 58 + 14 * Math.cos((x - 20) / 18)); g.strokeStyle = '#fff4dc'; g.lineWidth = 5; g.stroke();
    g.save(); g.translate(40, 14); g.rotate(-0.35); drawDuck(g, 34, 'red'); g.restore();
    line(g, [[22, 40], [36, 34]], 'rgba(255,255,255,.8)', 2.5); line(g, [[18, 32], [32, 27]], 'rgba(255,255,255,.8)', 2.5);
  },
  sparkle: g => {
    rrect(g, 20, 4, 80, 76, 8, '#2a1a3a');
    const cols = ['#ff5a7a', '#ffd23a', '#7ad0ff', '#c8ecac', '#ffd6e2', '#ffffff'];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const on = (x + y * 2) % 7 !== 3, c = cols[(x * 3 + y) % cols.length];
      if (!on) continue;
      const cx = 32 + x * 11.2, cy = 14 + y * 11.2;
      g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 5, cy); g.closePath();
      g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
      circ(g, cx - 1.5, cy - 1.5, 1.3, 'rgba(255,255,255,.85)');
    }
    for (const [x, y, r] of [[96, 12, 6], [24, 72, 5]]) { line(g, [[x - r, y], [x + r, y]], '#fff', 2); line(g, [[x, y - r], [x, y + r]], '#fff', 2); }
  },
  mug: g => {
    rrect(g, 20, 4, 80, 76, 8, '#f4e2c4');
    ell(g, 60, 72, 40, 8, '#9aa4ae');
    g.beginPath(); g.moveTo(42, 18); g.bezierCurveTo(30, 34, 34, 56, 44, 68); g.lineTo(76, 68); g.bezierCurveTo(86, 56, 90, 34, 78, 18); g.closePath();
    const cl = g.createLinearGradient(32, 0, 88, 0); cl.addColorStop(0, '#8a4a2a'); cl.addColorStop(0.42, '#e09a6a'); cl.addColorStop(1, '#7a3a1c'); g.fillStyle = cl; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    line(g, [[54, 20], [50, 44], [55, 66]], 'rgba(80,30,10,.3)', 2);
    g.save(); g.translate(92, 40); g.rotate(0.4); ell(g, 0, 0, 12, 6, '#e8c08a', INK, 2); g.restore();
  },
  pin: g => {
    rrect(g, 20, 4, 80, 76, 8, '#f6e8d2');
    for (const [x, y] of [[34, 16], [44, 14], [54, 16], [39, 24], [49, 24]]) ell(g, x, y, 5, 4, '#ffd23a', INK, 1.5);
    rrect(g, 24, 30, 60, 7, 3, '#c8d0d8', INK, 1.5); circ(g, 86, 33, 6, '#d63a2a');
    rrect(g, 46, 62, 28, 14, 3, '#7ad0ff', INK, 1.5);
    g.save(); g.translate(46, 40); drawKing(g, 28); g.restore();
  },
  brain: g => {
    g.font = '900 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = INK; g.strokeText('π', 44, 44); g.fillStyle = '#f2c03a'; g.fillText('π', 44, 44);
    g.font = 'italic 900 40px Georgia, serif'; g.strokeText('e', 80, 46); g.fillStyle = '#7ad0ff'; g.fillText('e', 80, 46);
  },
};
// King Quackers: the gold duck with a little crown.
function drawKing(g, size) {
  g.save(); g.translate(0, size * 0.18); drawDuck(g, size * 0.82, true); g.restore();
  const k = size / 96; g.save(); g.scale(k, k);
  g.beginPath(); g.moveTo(26, 26); g.lineTo(30, 6); g.lineTo(38, 18); g.lineTo(44, 2); g.lineTo(50, 18); g.lineTo(58, 6); g.lineTo(62, 26); g.closePath();
  g.fillStyle = '#ffd23a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.beginPath(); g.arc(44, 17, 4, 0, 7); g.fillStyle = '#d63a2a'; g.fill(); g.restore();
}
export function kingPic(size = 96) { return snap('king:' + size, size, size, g => drawKing(g, size)); }
// A coffee bean, the star of every level. Grey when not earned yet.
export function beanPic(size = 24, got = true) {
  return snap('bean:' + size + got, size, size, g => {
    g.scale(size / 24, size / 24);
    ell(g, 12, 12, 7.5, 10, got ? '#7a4424' : 'rgba(255,255,255,.18)', got ? INK : 'rgba(0,0,0,.35)', 2, .5);
    g.beginPath(); g.moveTo(9, 4.5); g.bezierCurveTo(14, 9, 9, 15, 15, 19.5); g.strokeStyle = got ? '#2a140a' : 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.stroke();
    if (got) { g.beginPath(); g.ellipse(8.5, 8, 1.6, 3, .5, 0, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); }
  });
}
// A little cup of whatever is brewing, for the coffee merge tiles.
export function cupPic(fill, size = 40, gold = false) {
  return snap('cup:' + fill + size + gold, size, size, g => {
    g.scale(size / 40, size / 40);
    g.beginPath(); g.arc(30, 22, 6, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.strokeStyle = gold ? '#ffe27a' : '#fff8ec'; g.lineWidth = 2.4; g.stroke();
    rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], gold ? '#ffd23a' : '#fff8ec');
    g.fillStyle = fill; g.fillRect(10, 15, 18, 5);
    rrect(g, 8, 12, 22, 22, [2, 2, 8, 8], null);
    for (const x of [14, 20]) line(g, [[x, 9], [x + 2, 6], [x, 3]], 'rgba(255,255,255,.7)', 1.6);
  });
}

export function tilePic(id) {
  return snap('tile:' + id, 120, 84, g => (TILES[id] || TILES.sudoku)(g));
}
