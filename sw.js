// Guarda o app no aparelho para abrir rápido e funcionar sem sinal.
// A fonte (Plus Jakarta Sans, do Google Fonts) é guardada no primeiro uso com internet.
const VERSAO = 'rhs-orc-v10';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'os.js', 'clientes.js', 'voz.js', 'manifest.webmanifest', 'logo-rhs.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (pega atualizações), cache quando estiver sem sinal.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const fonte = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonte) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: !fonte }).then(r => r || (fonte ? Response.error() : caches.match('index.html'))))
  );
});
