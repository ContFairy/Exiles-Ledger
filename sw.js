// Keeps the app and its photo reader on the phone so it opens fast and works offline.
// Prices always try the network first.
const V = 'el-v2';
const CORE = ['./', 'index.html', 'craft.js', 'game.js', 'data/game.json', 'data/hits.json', 'data/hitprices.json', 'data/recipes2.json', 'data/craftprices2.json', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', ...['400', '500', '600', '700'].map(w => `fonts/barlow-latin-${w}-normal.woff2`), 'fonts/barlow-condensed-latin-700-normal.woff2'];
const BIG = ['ocr/tesseract.min.js', 'ocr/worker.min.js', 'ocr/lang/eng.b64.txt', 'ocr/core/tesseract-core-simd-lstm.wasm.js', 'ocr/core/tesseract-core-lstm.wasm.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const save = (req, r) => { const c = r.clone(); return caches.open(V).then(x => x.put(req, c)).catch(() => {}) };
// The page sends what it loaded before this worker took over (prices, profit data, the photo reader), so one visit is enough to go offline.
self.addEventListener('message', e => { if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil((async () => { const c = await caches.open(V); for (const u of e.data.keep) { try { const r = new Request(u, new URL(u, location).origin === location.origin ? {} : { mode: 'no-cors' }); if (!await c.match(r)) { const q = await fetch(r); if (q.ok || q.type === 'opaque') await c.put(r, q) } } catch { } } })()) });
// Weak signal (plane Wi-Fi): if the page takes over 4 s, use the saved copy for everything on this load so versions never mix.
let slow = 0;
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // the photo reader is big and never changes: saved copy first
  if (BIG.some(b => u.pathname.endsWith(b))) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) save(e.request, r); return r })));
    return;
  }
  // everything else: newest version first, saved copy if that fails or drags
  const own = u.origin === location.origin, net = fetch(e.request, own ? { cache: 'no-cache' } : {}).then(async r => { if (r.ok || !own) await save(e.request, r); return r });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => { const hit = await caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }); if (!hit) return net;
    if (Date.now() - slow < 20000 && e.request.mode !== 'navigate') return hit;
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => { if (e.request.mode === 'navigate') slow = Date.now(); r(hit) }, 4000))]) })());
});
