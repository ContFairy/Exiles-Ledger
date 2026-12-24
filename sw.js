// Keeps the app and its photo reader on the phone so it opens fast and works offline.
// Prices always try the network first.
const V = 'el-v2';
const CORE = ['./', 'index.html', 'craft.js', 'game.js', 'data/game.json', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', ...['400', '500', '600', '700'].map(w => `fonts/barlow-latin-${w}-normal.woff2`), 'fonts/barlow-condensed-latin-700-normal.woff2'];
const BIG = ['ocr/tesseract.min.js', 'ocr/worker.min.js', 'ocr/lang/eng.b64.txt', 'ocr/core/tesseract-core-simd-lstm.wasm.js', 'ocr/core/tesseract-core-lstm.wasm.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // live prices and fonts: network first, cached copy if offline
  if (u.origin !== location.origin) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r }).catch(() => caches.match(e.request)));
    return;
  }
  // the photo reader is big and never changes: cache first. Everything else: network first so updates show up straight away.
  if (BIG.some(b => u.pathname.endsWith(b))) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)) } return r })));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)) } return r }).catch(() => caches.match(e.request)));
});
