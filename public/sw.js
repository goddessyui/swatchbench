/* Offline support for the production build. Vite fingerprints asset filenames, so instead of a
   fixed precache list this caches the page on install and every same-origin file (fonts
   included) the first time it loads. Pages are network-first so new deploys show up; assets are
   cache-first since their names change when their contents do.

   Every page is the same app, so a page response is kept once, as index.html, whatever URL it
   came from (#hashes never reach here, but ?queries would pile up). After each deploy the old
   fingerprinted assets stay cached until pruned: anything under /assets/ that the cached page
   no longer reaches, directly or through its scripts and stylesheets, is deleted. VERSION only
   needs a bump when this file's caching scheme changes; deploys are handled by the pruning. */
const VERSION = 'swatchbench-v4'
const PAGE = './index.html'

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll([PAGE, './manifest.webmanifest', './icons/icon.svg'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(prune)
    .then(() => self.clients.claim()))
})

// File names a page, script or stylesheet refers to: "./assets/index-BbFmVsSi.js", "url(./font-x1.woff2)".
const FILE_NAME = /[\w-]+(?:\.[\w-]+)*\.(?:js|css|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|avif)/g
const baseName = url => new URL(url).pathname.split('/').pop()

/** Deletes cached assets the cached page can't reach. Does nothing until every script and
    stylesheet the page loads directly is cached, since until then their references are unknown. */
async function prune() {
  const cache = await caches.open(VERSION)
  const page = await cache.match(PAGE)
  if (!page) return
  const html = await page.text()
  const assets = (await cache.keys()).filter(r => new URL(r.url).pathname.includes('/assets/'))
  const byName = new Map(assets.map(r => [baseName(r.url), r]))
  const entries = [...html.matchAll(/assets\/([^"'?#)\s]+)/g)].map(m => m[1])
  if (entries.some(n => /\.(js|css)$/.test(n) && !byName.has(n))) return
  const keep = new Set()
  const queue = [...(html.match(FILE_NAME) || [])]
  while (queue.length) {
    const name = queue.pop()
    if (keep.has(name)) continue
    keep.add(name)
    const req = /\.(js|css)$/.test(name) && byName.get(name)
    if (!req) continue
    const res = await cache.match(req)
    if (res) queue.push(...((await res.text()).match(FILE_NAME) || []))
  }
  await Promise.all(assets.filter(r => !keep.has(baseName(r.url))).map(r => cache.delete(r)))
}

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      // Only the app's own page: not a redirect, an error page, or a file opened directly (/og.png).
      if (res.ok && res.type === 'basic' && (res.headers.get('content-type') || '').includes('text/html')) {
        const copy = res.clone()
        e.waitUntil(caches.open(VERSION).then(c => c.put(PAGE, copy)).then(prune))
      }
      return res
    }).catch(() => caches.match(PAGE)))
    return
  }
  if (url.origin !== location.origin) return
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone()
      e.waitUntil(caches.open(VERSION).then(c => c.put(req, copy)))
    }
    return res
  })))
})
