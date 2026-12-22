// Ao publicar uma mudança em qualquer arquivo, aumente o número da versão.
const CACHE = 'anilha-v3';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'ui.js', 'aparelho.js', 'telas-treino.js', 'telas-dados.js',
  'store.js', 'logic.js', 'data.js', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('anilha-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
