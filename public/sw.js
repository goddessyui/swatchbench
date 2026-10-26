/* Offline support for the production build. Vite fingerprints asset filenames, so instead of a
   fixed precache list this caches the page on install and every same-origin file (plus Google
   Fonts) the first time it loads. Pages are network-first so new deploys show up; assets are
   cache-first since their names change when their contents do. */
const VERSION = 'swatchbench-v2'

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './icons/icon.svg'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

const store = (req, res) => {
  if (res.ok || res.type === 'opaque') {
    const copy = res.clone()
    caches.open(VERSION).then(c => c.put(req, copy))
  }
  return res
}

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => store(req, res)).catch(() => caches.match('./index.html')))
    return
  }
  const cacheable = url.origin === location.origin || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')
  if (!cacheable) return
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => store(req, res))))
})
