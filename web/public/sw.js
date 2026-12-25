// Offline support for the installed app.
// - Pages (navigations) and un-hashed files (manifest, icons): network-first, so
//   new episodes and app changes show up as soon as there is a connection;
//   the cached copy is used offline.
// - Hashed build files under assets/ (JS, CSS, fonts): cache-first; they never change.
// - Recorded episodes (voices/*.m4a?v=hash): cache-first in their own cache, so an
//   episode you opened once plays offline. Streaming (Range) requests pass through.
// - /api is never touched, so nothing that carries a key or learner data is cached.
// - Each daily build ships a new JS/CSS bundle; old bundles are pruned so the
//   cache does not grow forever.
const CACHE = 'gim-v2';
const VOICES = 'gim-voices';
const LIVE = 'gim-live-voice'; // the chat voice model, kept by web/src/tts/live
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
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VOICES && !k.startsWith(LIVE)).map((k) => caches.delete(k)))),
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

// The chat voice runs about twice as fast with several threads, which browsers only
// allow on "isolated" pages. GitHub Pages can't send these headers, so add them here.
function isolated(response) {
  if (!response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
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

async function cacheFirst(request, name = CACHE) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(name);
    if (name === VOICES) await dropOldTakes(cache, request);
    await cache.put(request, response.clone()).catch(() => {}); // storage full: still play it
  }
  return response;
}

// A re-recorded episode has the same path and a new ?v=; keep only the new one.
async function dropOldTakes(cache, request) {
  await cache.delete(request, { ignoreSearch: true });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.href.startsWith(scope.href)) return;
  if (url.pathname.startsWith(`${scope.pathname}api/`) || url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith(`${scope.pathname}voices/live/`)) return; // 190 MB: the voice worker keeps its own copy

  if (request.mode === 'navigate') {
    // every route is the same single-page app, so store it under one key
    event.respondWith(networkFirst(request, scope.href).then(isolated));
  } else if (url.pathname.endsWith('.m4a')) {
    if (!request.headers.has('range')) event.respondWith(cacheFirst(request, VOICES));
  } else if (url.pathname.startsWith(ASSETS)) {
    event.respondWith(cacheFirst(request).then(isolated));
  } else {
    event.respondWith(networkFirst(request, request));
  }
});
