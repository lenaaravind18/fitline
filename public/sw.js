// Fitwise service worker: makes the app open offline and load instantly once installed.
// Job data is cached by the app itself (IndexedDB); this only caches the app's own files
// and company logos.
const VERSION = 'fitwise-v3'
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Pages: network first so updates show up, cached copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(VERSION).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }

  // The app's own files (hashed, so safe to serve from cache) and company logos.
  const own = url.origin === self.location.origin
  const logo = url.hostname === 'www.google.com' && url.pathname.startsWith('/s2/favicons')
  if (!own && !logo) return // job APIs go straight to the network
  // The update check and our own API must always be fresh.
  if (own && (url.pathname.endsWith('/version.json') || url.pathname.startsWith('/api/'))) return
  e.respondWith(
    caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req)
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') c.put(req, res.clone())
          return res
        })
        .catch(() => hit)
      return hit || fresh
    }),
  )
})
