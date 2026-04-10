/* Amline service worker — cache static + offline fallback */
const VERSION = 'amline-sw-v3'
const STATIC_CACHE = `${VERSION}-static`
const PRECACHE_URLS = ['/offline.html', '/manifest.json', '/icons/app-icon.svg', '/vite.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/offline.html')
        return cached || new Response('Offline', { status: 503, statusText: 'Offline' })
      })
    )
    return
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone()
          const path = url.pathname
          if (/\.(?:js|css|svg|ico|png|webp|woff2?)$/.test(path) || path === '/' || path === '/index.html') {
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone))
          }
        }
        return response
      })
      .catch(() => caches.match(request).then((c) => c || caches.match('/offline.html')))
  )
})
