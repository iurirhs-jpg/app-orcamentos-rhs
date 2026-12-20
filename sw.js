// Guarda o app no aparelho para abrir rápido e funcionar sem sinal.
// A fonte (Plus Jakarta Sans, do Google Fonts) é guardada no primeiro uso com internet.
const VERSAO = 'rhs-orc-v19';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'excluir.js', 'os.js', 'clientes.js', 'catalogo.js', 'local.js', 'quadro.js', 'voz.js', 'manifest.webmanifest', 'logo-rhs.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
    // no-cache: confere com o site em vez de usar a cópia de até 10 minutos do navegador
    (fonte || e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(r => {
      if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: !fonte }).then(r => r || (fonte ? Response.error() : caches.match('index.html'))))
  );
});
