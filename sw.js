// Macht die App offline nutzbar. Hier liegt nur Programmcode, nie ein Traum. Bei jeder Änderung an Dateien die Nummer erhöhen.
const CACHE = 'gedankenpalast-8';
const DATEIEN = ['./', 'app.css', 'dna.css', 'dna.js', 'manifest.webmanifest', 'js/app.js', 'js/regeln.js', 'js/krypto.js', 'js/speicher.js', 'js/bilder.js', 'js/demo.js', 'js/import.js', 'js/mond.js', 'js/abgleich.js',
  'fonts/inter-var.woff2', 'fonts/cormorant-500.woff2', 'img/saal.webp', ...'see treppe wald haus berge flur bruecke turm bibliothek gleise garten sterne'.split(' ').map(n => `img/tuer-${n}.webp`), 'icons/180.png', 'icons/192.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(CACHE)).addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gedankenpalast-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(u.origin + u.pathname)) || fetch(e.request)));
});
