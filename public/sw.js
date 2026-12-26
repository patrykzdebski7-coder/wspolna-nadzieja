const CACHE_NAME = "wspolna-nadzieja-shell-v20-shared-world-ledger";
const APP_SHELL = ["/", "/index.html", "/styles.css", "/magic-theme.css", "/app.js", "/manifest.webmanifest", "/icon.svg", "/nadzieja-icon.svg", "/pwa.js", "/entrepreneur.js", "/agent-ui.js", "/avatar-voice.js", "/ai-hub.js", "/intro.css", "/intro.js", "/app-shell.css", "/avatar-guide.svg", "/memory-projects.js", "/innovation.js", "/overhaul.css", "/next-interface.css", "/nadzieja-world.css", "/api-bridge.js", "/nadzieja-icon.svg", "/world-state.js", "/most-chatgpt.html", "/most-chatgpt.js"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put("/index.html", response.clone()));
      return response;
    }).catch(() => caches.match("/index.html")));
    return;
  }
  // Sieć ma pierwszeństwo, aby poprawki aplikacji nie utknęły w starej pamięci podręcznej.
  event.respondWith(fetch(request).then(response => {
    if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    return response;
  }).catch(() => caches.match(request)));
});