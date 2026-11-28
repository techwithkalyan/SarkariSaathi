/* Offline-first service worker.

   The whole app is small enough to keep: the shell, the bundled dataset and
   every asset a page has already fetched. A check then runs in the browser with
   no network at all — which is the point, because the people this is for are
   often in a village with no signal.

   Bump VERSION to retire every previous cache in one go. */

const VERSION = 'v1';
const SHELL_CACHE = `sarkari-shell-${VERSION}`;
const RUNTIME_CACHE = `sarkari-runtime-${VERSION}`;

// Vite fingerprints JS and CSS, so those are cached as they are fetched; these
// are the stable URLs that have to be there before the first offline visit.
const SHELL_ASSETS = ['/', '/index.html', '/schemes.json', '/manifest.json', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Every route is client-side, so any navigation resolves to the same shell.
const networkFirst = async (request) => {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put('/index.html', response.clone());
    return response;
  } catch (error) {
    const cached = (await cache.match('/index.html')) || (await cache.match('/'));
    if (cached) return cached;
    throw error;
  }
};

// The dataset is the one file that changes without a new build, so serve the
// cached copy at once and refresh it in the background.
const staleWhileRevalidate = async (request) => {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match('/schemes.json');

  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put('/schemes.json', response.clone());
      return response;
    })
    .catch(() => null);

  return cached || (await network) || Response.error();
};

// Fingerprinted assets never change under the same URL.
const cacheFirst = async (request) => {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(request, response.clone());
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // The API is not cached: a stale answer would be worse than asking again.
  if (url.pathname.startsWith('/api/')) return;

  if (url.pathname === '/schemes.json') {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});
