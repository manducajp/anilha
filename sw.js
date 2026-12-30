// Ao publicar uma mudança em qualquer arquivo, aumente o número da versão.
const CACHE = 'anilha-v10';
const DESENHOS = ['agach_smith', 'barra_fixa', 'crucifixo', 'elev_lateral', 'extensora', 'leg_press', 'pant_leg', 'prancha_lateral',
  'puxada_supinada', 'remada_baixa', 'rosca_halteres', 'rosca_inclinada', 'rosca_polia', 'supino_halteres', 'supino_incl_halteres',
  'supino_incl_smith', 'supino_reto', 'supino_smith', 'triceps_polia', 'triceps_unilateral'];
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'ui.js', 'aparelho.js', 'arraste.js', 'telas-treino.js', 'telas-dados.js',
  'store.js', 'logic.js', 'data.js', 'figuras.js', 'corpo-formas.js', 'fontes/barlow-semi-condensed-700.woff2',
  'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  ...DESENHOS.flatMap(d => [`desenhos/${d}-1.svg`, `desenhos/${d}-2.svg`])];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('anilha-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
