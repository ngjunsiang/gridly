/* gridly service worker — app shell precache + runtime caching.
 * Bump VERSION (or change SHELL contents) to invalidate caches. */

const VERSION = "gridly-v14";
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./script.js",
  "./state.js",
  "./command.js",
  "./config.js",
  "./event.js",
  "./board-state.js",
  "./component/Board.js",
  "./component/Card.js",
  "./component/Constraint.js",
  "./component/Dock.js",
  "./component/File.js",
  "./component/Grid.js",
  "./component/Schema.js",
  "./component/Text.js",
  "./component/Dialog.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache =>
      // cache:"reload" bypasses the browser HTTP cache: without it an
      // install that runs inside a max-age window precaches STALE
      // files (observed on GitHub Pages' 10-minute policy)
      cache.addAll(SHELL.map(url => new Request(url, { cache: "reload" })))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys
        .filter(key => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
        .map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") { return; }

  if (url.origin === self.location.origin) {
    // App shell: cache-first
    event.respondWith(
      caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      }))
    );
  } else {
    // Third-party (SheetJS CDN): stale-while-revalidate
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async cache => {
        const cached = await cache.match(event.request);
        const network = fetch(event.request).then(response => {
          if (response.ok) { cache.put(event.request, response.clone()); }
          return response;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
});
