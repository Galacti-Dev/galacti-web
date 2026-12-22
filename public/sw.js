/* Galacti Web Service Worker — notifications + offline app shell + runtime caching */
const BUILD_HASH = '__GALACTI_BUILD_HASH__';
const PRECACHE_URLS = /*__GALACTI_PRECACHE_URLS__*/ [];

const STATIC_CACHE = `galacti-static-${BUILD_HASH}`;
const API_CACHE = 'galacti-api-v1';
const IMG_CACHE = 'galacti-img-v1';
/** Pictures of articles saved for later. Only the page writes and deletes them (savedArticles.ts). */
const SAVED_IMG_CACHE = 'galacti-saved-img-v1';
const IMG_META_KEY = '/__galacti_img_meta__';
const API_META_KEY = '/__galacti_api_meta__';

const IMG_MAX_ENTRIES = 60;
const IMG_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const TLE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SHORT_API_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 h
const FEED_API_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const NETWORK_TIMEOUT_MS = 4000;

const SECRET_PARAM_RE = /(?:^|[?&])(api_key|token|access_token|secret|key|auth)=/i;

function hasSecretParam(url) {
  return SECRET_PARAM_RE.test(url);
}

function isApiRequest(url) {
  const href = url.href.toLowerCase();
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/proxy') || url.pathname === '/api/nasa-article')
  ) {
    return true;
  }
  return (
    href.includes('api.open-meteo.com') ||
    href.includes('api.spaceflightnewsapi.net') ||
    href.includes('celestrak.org') ||
    href.includes('services.swpc.noaa.gov') ||
    href.includes('ll.thespacedevs.com') ||
    href.includes('science.nasa.gov/feed/apod')
  );
}

function isStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/favicon.svg' ||
    /^\/icon-\d+.*\.png$/.test(url.pathname) ||
    url.pathname.endsWith('.json')
  );
}

function isImageRequest(request, url) {
  if (isApiRequest(url)) return false;
  if (request.destination === 'image') return true;
  return /\.(?:jpe?g|png|webp|gif|avif|svg)(?:\?.*)?$/i.test(url.pathname);
}

function shouldCacheResponse(request, response, allowOpaque) {
  if (request.method !== 'GET') return false;
  if (request.headers.get('authorization')) return false;
  if (hasSecretParam(request.url)) return false;
  if (!response) return false;
  if (response.type === 'opaque') {
    return Boolean(allowOpaque);
  }
  return response.status === 200;
}

function getApiMaxAgeMs(urlStr) {
  const lower = urlStr.toLowerCase();
  if (lower.includes('celestrak')) return TLE_MAX_AGE_MS;
  if (lower.includes('noaa') || lower.includes('open-meteo')) {
    return SHORT_API_MAX_AGE_MS;
  }
  return FEED_API_MAX_AGE_MS;
}

async function readMeta(cache, key) {
  try {
    const res = await cache.match(key);
    if (!res) return {};
    const data = await res.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

async function writeMeta(cache, key, meta) {
  try {
    await cache.put(
      key,
      new Response(JSON.stringify(meta), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // Ignore quota errors
  }
}

async function pruneImageCache(cache) {
  const meta = await readMeta(cache, IMG_META_KEY);
  const now = Date.now();
  const entries = Object.entries(meta)
    .map(([url, cachedAt]) => ({ url, cachedAt: Number(cachedAt) }))
    .filter((e) => Number.isFinite(e.cachedAt));

  const toRemove = [];
  const fresh = [];
  for (const e of entries) {
    if (now - e.cachedAt > IMG_MAX_AGE_MS) {
      toRemove.push(e);
    } else {
      fresh.push(e);
    }
  }
  fresh.sort((a, b) => b.cachedAt - a.cachedAt);
  const keep = fresh.slice(0, IMG_MAX_ENTRIES);
  const excess = fresh.slice(IMG_MAX_ENTRIES);

  for (const rem of [...toRemove, ...excess]) {
    await cache.delete(rem.url);
    delete meta[rem.url];
  }
  await writeMeta(cache, IMG_META_KEY, meta);
  return keep.length;
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
    fetch(request, { signal: controller.signal })
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function handleNavigate(request) {
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (response && response.status === 200) {
      const cache = await caches.open(STATIC_CACHE);
      await cache.put('/index.html', response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(STATIC_CACHE);
    const cached =
      (await cache.match('/index.html', { ignoreVary: true })) ||
      (await cache.match('/', { ignoreVary: true }));
    if (cached) return cached;
    return new Response(
      '<!doctype html><html lang="pl"><meta charset="utf-8"><title>Galacti — offline</title><body style="background:#111;color:#f5f5f5;font-family:sans-serif;padding:24px"><h1>Tryb offline</h1><p>Otwórz aplikację raz z dostępem do internetu, aby zapisać ją do użycia offline.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}

async function handleCacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const url = new URL(request.url);
  const cached =
    (await cache.match(request, { ignoreVary: true })) ||
    (url.origin === self.location.origin
      ? await cache.match(url.pathname, { ignoreVary: true })
      : undefined);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (shouldCacheResponse(request, response, false)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('', { status: 504 });
  }
}

function shouldUseTimeout(hasCached) {
  return Boolean(hasCached);
}

async function handleApiNetworkFirst(request) {
  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request, { ignoreVary: true });
  const meta = cached ? await readMeta(cache, API_META_KEY) : {};
  let validCached = null;

  if (cached) {
    const cachedAt = Number(meta[request.url] || 0);
    const maxAge = getApiMaxAgeMs(request.url);
    if (!cachedAt || Date.now() - cachedAt <= maxAge) {
      validCached = cached;
    } else {
      await cache.delete(request);
      delete meta[request.url];
      await writeMeta(cache, API_META_KEY, meta);
    }
  }

  try {
    const response = shouldUseTimeout(Boolean(validCached))
      ? await fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
      : await fetch(request);

    if (shouldCacheResponse(request, response, false)) {
      await cache.put(request, response.clone());
      const nextMeta = await readMeta(cache, API_META_KEY);
      nextMeta[request.url] = Date.now();
      await writeMeta(cache, API_META_KEY, nextMeta);
    }
    return response;
  } catch {
    if (validCached) {
      return validCached;
    }
    return new Response(JSON.stringify({ offline: true, error: 'Brak połączenia' }), {
      status: 504,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

async function handleImageStaleWhileRevalidate(request) {
  const saved = await (await caches.open(SAVED_IMG_CACHE)).match(request.url, { ignoreVary: true });
  if (saved) return saved;

  const cache = await caches.open(IMG_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (response) => {
      if (shouldCacheResponse(request, response, true)) {
        try {
          await cache.put(request, response.clone());
          const meta = await readMeta(cache, IMG_META_KEY);
          meta[request.url] = Date.now();
          await writeMeta(cache, IMG_META_KEY, meta);
          await pruneImageCache(cache);
        } catch {
          // Ignore opaque / quota storage failures
        }
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const netRes = await networkPromise;
  return netRes || new Response('', { status: 504 });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (Array.isArray(PRECACHE_URLS) && PRECACHE_URLS.length > 0) {
        const cache = await caches.open(STATIC_CACHE);
        await Promise.allSettled(
          PRECACHE_URLS.map(async (url) => {
            try {
              const res = await fetch(url, { cache: 'reload' });
              if (res.status === 200) {
                await cache.put(url, res);
              }
            } catch {
              // Ignore single-asset failure during install
            }
          }),
        );
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key.startsWith('galacti-static-') && key !== STATIC_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        }),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'CLEAR_RUNTIME_CACHE') {
    event.waitUntil(
      Promise.all([caches.delete(API_CACHE), caches.delete(IMG_CACHE)]),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.get('authorization')) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
    return;
  }

  // About 2 MB. The Orbit tab saves it by itself, a second copy here would only take space.
  if (url.pathname === '/api/proxy/celestrak/active') return;

  if (isApiRequest(url)) {
    event.respondWith(handleApiNetworkFirst(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(handleCacheFirst(request));
    return;
  }

  if (isImageRequest(request, url)) {
    // Saving an article needs a readable copy, and the cache may hold an opaque one
    if (request.mode === 'cors' && url.origin !== self.location.origin) return;
    event.respondWith(handleImageStaleWhileRevalidate(request));
  }
});

/* Preserved notification click handler */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/kosmos/starty');
      }
      return undefined;
    }),
  );
});
