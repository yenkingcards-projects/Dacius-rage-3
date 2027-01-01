// Offline support and instant opens: answer from the saved copy right away and refresh it in the
// background. A new deploy bumps VERSION, the new worker saves every file fresh, takes over, and
// main.js reloads once, so the newest build shows within seconds of opening.
// Bump VERSION on every deploy, and add new files to FILES.
const VERSION = 'dr3-v31';
const FILES = ['./', 'index.html', 'privacy.html', 'css/style.css', 'css/glow.css', 'css/matter.css', 'js/matter.js', 'js/scene.js', 'js/fx.js', 'js/paint.js', 'js/hold/scene.js', 'js/music.js', 'css/games/peaks.css', 'css/games/treat.css', 'css/games/word.css', 'css/games/lines.css', 'css/games/foam.css', 'css/games/memo.css', 'css/games/blast.css', 'css/games/gulp.css', 'css/games/sprinkle.css', 'css/games/push.css', 'css/games/sand.css', 'manifest.webmanifest', 'js/main.js', 'js/games.js', 'js/save.js', 'js/audio.js', 'js/ui.js', 'js/art.js', 'js/rng.js', 'js/ramp.js', 'js/sudoku/engine.js', 'js/sudoku/game.js', 'js/picture/pics.js', 'js/picture/solver.js', 'js/picture/game.js', 'js/cafe.js', 'js/shop.js', 'js/daily.js', 'js/stats.js', 'js/shelf.js', 'js/lore.js', 'js/grimoire.js', 'js/rage.js', 'js/pour/engine.js', 'js/pour/game.js', 'js/shot/engine.js', 'js/shot/game.js', 'js/brain/engine.js', 'js/brain/game.js', 'js/brain/hints.js', 'js/grind/engine.js', 'js/grind/game.js', 'js/cube/engine.js', 'js/cube/game.js', 'js/screw/engine.js', 'js/screw/game.js', 'js/quack/engine.js', 'js/quack/game.js', 'js/brick/engine.js', 'js/brick/game.js', 'js/pin/engine.js', 'js/pin/game.js', 'js/drive/engine.js', 'js/drive/game.js', 'js/peaks/engine.js', 'js/peaks/game.js', 'js/hold/engine.js', 'js/hold/game.js', 'js/mug/engine.js', 'js/mug/game.js', 'js/sparkle/engine.js', 'js/sparkle/game.js', 'js/treat/engine.js', 'js/treat/pics.js', 'js/treat/game.js', 'js/word/engine.js', 'js/word/game.js', 'js/lines/engine.js', 'js/lines/game.js', 'js/foam/engine.js', 'js/foam/game.js', 'js/memo/engine.js', 'js/memo/game.js', 'js/blast/engine.js', 'js/blast/game.js', 'js/gulp/engine.js', 'js/gulp/game.js', 'js/sprinkle/engine.js', 'js/sprinkle/game.js', 'js/push/engine.js', 'js/push/game.js', 'js/sand/engine.js', 'js/sand/game.js', 'icons/apple-touch-icon.png', 'icons/icon-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!hit) return net;
    try { e.waitUntil(net.catch(() => {})); } catch { net.catch(() => {}); } // refresh the saved copy for next time
    return hit;
  }));
});
