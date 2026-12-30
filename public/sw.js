// Offline cache. The page is network first, so updates arrive when online; icons and fonts are cache first.
const CACHE = 'work-journal-v1'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.webmanifest', './icon.svg', './icon-180.png'])))
  self.skipWaiting()
})
self.addEventListener('activate', (e) => {
  // Pages on the same github.io address share cache storage, so only this app's old caches are removed.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('work-journal-') && k !== CACHE).map((k) => caches.delete(k)))))
  self.clients.claim()
})
const save = (e, key, res) => {
  const copy = res.clone() // before the page reads the body
  e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)))
}
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'
  if (url.origin !== location.origin && !isFont) return
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) save(e, './', res)
          return res
        })
        .catch(() => caches.open(CACHE).then((c) => c.match('./'))),
    )
    return
  }
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(req)).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') save(e, req, res)
          return res
        }),
    ),
  )
})
