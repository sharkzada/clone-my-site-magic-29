/* Service worker mínimo — habilita "Instalar app" / Adicionar à tela inicial no Chrome/Android. */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Rede primeiro; sem cache agressivo (SSR / dados ao vivo).
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
