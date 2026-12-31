const CACHE_VERSION = '__WKG_CACHE_VERSION__'
const SHELL_CACHE = `wkg-shell-${CACHE_VERSION}`
const DATA_CACHE = `wkg-data-${CACHE_VERSION}`

const PRECACHE_URLS = [
  '/',
  '/favicon.svg',
  '/manifest.webmanifest',
]

function isCacheableResponse(response, kind) {
  if (!response || !response.ok || response.type !== 'basic' || response.redirected) {
    return false
  }
  const ct = (response.headers.get('content-type') || '').toLowerCase()
  if (kind === 'html') return ct.includes('text/html')
  if (kind === 'json') return ct.includes('application/json')
  if (kind === 'asset') return !ct.includes('text/html')
  return true
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('wkg-') && key !== SHELL_CACHE && key !== DATA_CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

async function cacheFirst(request, cacheName, kind) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (isCacheableResponse(response, kind)) {
      cache.put(request, response.clone())
    }
    return response
  } catch {
    return Response.error()
  }
}

async function staleWhileRevalidate(event, request, cacheName, kind) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const networkPromise = fetch(request)
    .then((response) => {
      if (isCacheableResponse(response, kind)) {
        cache.put(request, response.clone())
      }
      return response
    })
    .catch(() => null)
  event.waitUntil(networkPromise)
  if (cached) return cached
  const networkResponse = await networkPromise
  if (networkResponse) return networkResponse
  return Response.error()
}

async function networkFirstNavigate(request) {
  const cache = await caches.open(SHELL_CACHE)
  try {
    const response = await fetch(request)
    if (isCacheableResponse(response, 'html')) {
      cache.put('/', response.clone())
    }
    return response
  } catch {
    return (await cache.match('/')) || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (url.pathname === '/sw.js') return
  if (url.pathname === '/version.json') return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigate(request))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE, 'asset'))
    return
  }

  if (url.pathname.startsWith('/data/')) {
    event.respondWith(cacheFirst(request, DATA_CACHE, 'json'))
    return
  }

  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(staleWhileRevalidate(event, request, SHELL_CACHE, 'asset'))
  }
})
