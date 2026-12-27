/* İnternetsiz açılma. Kökteki sw.js bu dosyadan üretilir (node derle.mjs). Önbellek adlarındaki kısaltma dosyaların özetidir:
   içerik değişince ad da değişir, eski önbellek silinir. Aynı adreste başka uygulamalar da var: yalnızca adı "tir-plani-" ile başlayan önbelleklere dokunulur. */
const ON = 'tir-plani-', SAYFA = ON + 'e435f7d13a', EK = ON + 'ek-6144afbdd5';
const ANA = ['./', 'manifest.webmanifest', 'simge/192.png', 'simge/512.png', 'simge/maskable-512.png', 'simge/apple-180.png'];
const KITAPLIK = ['lib/xlsx.full.min.js', 'zxing/reader.js', 'zxing/reader.wasm'];   // Excel ve barkod: büyük, seyrek değişir
const kapsam = new URL('./', location.href).pathname;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(SAYFA), k = await caches.open(EK);
  await c.addAll(ANA.map((u) => new Request(u, { cache: 'reload' })));
  // kitaplıklar inmezse sayfa yine kurulur; ilk kullanıldıklarında yeniden denenir
  await Promise.all(KITAPLIK.map(async (u) => { if (!(await k.match(u))) await k.add(new Request(u, { cache: 'reload' })).catch(() => {}); }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad.startsWith(ON) && ad !== SAYFA && ad !== EK) await caches.delete(ad);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(kapsam)) return;
  const yol = u.pathname.slice(kapsam.length).replace(/^index\.html$/, '') || './';
  if (KITAPLIK.includes(yol)) {
    e.respondWith((async () => {
      const k = await caches.open(EK), var_ = await k.match(yol);
      if (var_) return var_;
      const r = await fetch(e.request); if (r.ok) await k.put(yol, r.clone());
      return r;
    })());
  } else if (ANA.includes(yol)) {
    e.respondWith((async () => (await (await caches.open(SAYFA)).match(yol)) || fetch(e.request))());
  }
});
