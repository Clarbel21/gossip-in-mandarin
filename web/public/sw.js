// Offline support for the installed app.
// - Pages (navigations) and un-hashed files (manifest, icons): network-first, so
//   new episodes and app changes show up as soon as there is a connection;
//   the cached copy is used offline.
// - Hashed build files under assets/ (JS, CSS, fonts): cache-first; they never change.
// - /api is never touched, so nothing that carries a key or learner data is cached.
// - Each daily build ships a new JS/CSS bundle; old bundles are pruned so the
//   cache does not grow forever.
const CACHE = 'gim-v2';
const scope = new URL(self.registration.scope);
const ASSETS = `${scope.pathname}assets/`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([scope.href, `${scope.href}manifest.webmanifest`])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

// Drop cached entry bundles (assets/index-*.js|css) that the current page no longer uses.
async function pruneBundles(html) {
  const used = new Set((html.match(/assets\/index-[\w-]+\.(?:js|css)/g) || []).map((p) => scope.pathname + p));
  if (!used.size) return;
  const cache = await caches.open(CACHE);
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path.startsWith(`${ASSETS}index-`) && !used.has(path)) await cache.delete(req);
  }
}

async function networkFirst(request, key) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(key, response.clone());
      if (request.mode === 'navigate') response.clone().text().then(pruneBundles).catch(() => {});
    }
    return response;
  } catch {
    const hit = await caches.match(key);
    if (hit) return hit;
    throw new Error('offline');
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.href.startsWith(scope.href)) return;
  if (url.pathname.startsWith(`${scope.pathname}api/`) || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    // every route is the same single-page app, so store it under one key
    event.respondWith(networkFirst(request, scope.href));
  } else if (url.pathname.startsWith(ASSETS)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request, request));
  }
});
