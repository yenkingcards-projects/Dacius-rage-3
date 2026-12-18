// Offline support: serve saved files right away, then refresh them in the background.
// Bump VERSION when files are added or removed.
const VERSION = 'dr3-v8';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'js/main.js', 'js/save.js', 'js/audio.js', 'js/ui.js', 'js/art.js', 'js/rng.js', 'js/sudoku/engine.js', 'js/sudoku/game.js', 'js/picture/pics.js', 'js/picture/solver.js', 'js/picture/game.js', 'js/cafe.js', 'js/pour/engine.js', 'js/pour/game.js', 'js/shot/engine.js', 'js/shot/game.js', 'js/brain/engine.js', 'js/brain/game.js', 'js/grind/engine.js', 'js/grind/game.js', 'js/cube/engine.js', 'js/cube/game.js', 'js/screw/engine.js', 'js/screw/game.js', 'js/quack/engine.js', 'js/quack/game.js', 'js/brick/engine.js', 'js/brick/game.js', 'js/pin/engine.js', 'js/pin/game.js', 'icons/apple-touch-icon.png', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
