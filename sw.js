const CACHE_NAME = "fr3-hub-v2";

const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/styles.css",
  "/script.js",
  "/manifest.webmanifest",
  "/icons/fr3-icon.svg",
  "/data/callouts.json",
  "/data/categories.json",
  "/data/changelog.json",
  "/data/community-featured.json",
  "/data/diagnosis.json",
  "/data/errors.json",
  "/data/examples.json",
  "/data/glossary.json",
  "/data/library.json",
  "/data/templates.json",
  "/data/tips.json",
  "/data/tracks.json",
  "/templates/financeiro_faturas_atraso.fr3",
  "/templates/comercial_pedido_itens.fr3",
  "/templates/estoque_curva_abc.fr3",
  "/templates/rh_espelho_horas.fr3",
  "/templates/fiscal_resumo_impostos.fr3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") {
            return response;
          }
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          return response;
        })
        .catch(() => caches.match("/index.html"));
    })
  );
});
