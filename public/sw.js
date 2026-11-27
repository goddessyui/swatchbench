/* Offline support for the production build. Three kinds of request:
   - Pages are network-first so new deploys show up. Every page is the same app, so a page
     response is kept once, as index.html, whatever URL it came from (#hashes never reach here,
     but ?queries would pile up). It is the offline fallback for every page.
   - Files under /assets/ are cache-first: Vite fingerprints their names, so a name never
     changes its contents.
   - Other same-origin files (manifest, icons, og.png, robots.txt) keep their names across
     deploys, so they are stale-while-revalidate: served from the cache, refreshed behind it.
   Install caches the page with the script and stylesheet it loads, so offline works as soon as
   the worker is installed. After each deploy the old fingerprinted assets stay cached until
   pruned: anything under /assets/ that the cached page no longer reaches, directly or through
   its scripts and stylesheets, is deleted. VERSION only needs a bump when this file's caching
   scheme changes; deploys are handled by the pruning.
   The page at / carries a picture of the Home screen for first visits (scripts/prerender.mjs).
   Every page this worker serves or keeps has it taken out: a returning visitor's saved palettes
   and background may differ from it, and other addresses shouldn't flash Home. */
const VERSION = 'swatchbench-v8'
// Offline before the app was ever saved here, or a page load cut short: say so instead of failing.
const OFFLINE = () => new Response('<!doctype html><meta charset="utf-8"><title>Swatchbench is offline</title><p>Swatchbench needs a connection the first time it opens. Connect once, and it works offline after that.</p>',
  { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })
const PAGE = '/index.html'
const SNAPSHOT = /<!--home-->[\s\S]*?<!--\/home-->/
/** The page without the first-visit Home screen. */
async function withoutSnapshot(res) {
  const html = await res.text()
  const headers = new Headers(res.headers)
  headers.delete('content-length'); headers.delete('content-encoding')
  return new Response(html.replace(SNAPSHOT, ''), { status: res.status, statusText: res.statusText, headers })
}
const STATIC = ['/manifest.webmanifest', '/icons/icon.svg']

// Entry files a page loads: "./assets/index-BbFmVsSi.js".
const entriesOf = html => [...html.matchAll(/assets\/([^"'?#)\s]+)/g)].map(m => m[1])

/** Caches the page only once its script and stylesheet are cached, so a cached page always runs. */
async function precache() {
  const cache = await caches.open(VERSION)
  const got = await fetch(PAGE, { cache: 'no-cache' })
  if (!got.ok) throw new Error('page ' + got.status)
  const res = await withoutSnapshot(got)
  const html = await res.clone().text()
  const entries = entriesOf(html).filter(n => /\.(js|css)$/.test(n))
  await cache.addAll(entries.map(n => '/assets/' + n))
  // Parts the page loads later (Theory, search) are named inside its scripts: cache them now so
  // they work offline. Each on its own, so one that's gone doesn't stop the rest.
  const later = new Set()
  for (const n of entries.filter(n => n.endsWith('.js'))) {
    const text = await (await cache.match('/assets/' + n)).text()
    for (const m of text.match(/[\w-]+-[\w-]{8}\.js/g) || []) if (!entries.includes(m)) later.add(m)
  }
  await Promise.all([...later].map(n => cache.add('/assets/' + n).catch(() => {})))
  await cache.put(PAGE, res)
  await cache.addAll(STATIC)
}

self.addEventListener('install', e => {
  // If the full precache fails, fall back to caching the page alone, as before.
  e.waitUntil(precache()
    .catch(async () => {
      const cache = await caches.open(VERSION)
      const got = await fetch(PAGE, { cache: 'no-cache' })
      if (!got.ok) throw new Error('page ' + got.status)
      await cache.put(PAGE, await withoutSnapshot(got))
      await cache.addAll(STATIC)
    })
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== SHARE_CACHE).map(k => caches.delete(k))))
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
  if (entriesOf(html).some(n => /\.(js|css)$/.test(n) && !byName.has(n))) return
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

/** Keeps the worker alive for background work. Called from inside a response callback, the event
    may already have settled, and then waitUntil throws; the work runs regardless. */
const keepAlive = (e, work) => { try { e.waitUntil(work) } catch { /* event already settled */ } }

/** Fetches and caches a good response; returns the response either way. */
const fetchAndStore = (e, req) => fetch(req).then(res => {
  if (res.ok) {
    const copy = res.clone()
    keepAlive(e, caches.open(VERSION).then(c => c.put(req, copy)))
  }
  return res
})

// Images shared to the installed app from another app (manifest share_target) arrive as a form
// post. The image waits in its own cache on the device until the Image tab opens and takes it.
const SHARE_CACHE = 'swatchbench-share'
// Bigger than any photo a phone shares; anything larger isn't kept.
const MAX_SHARE_BYTES = 50_000_000
async function receiveShare(req) {
  try {
    const file = (await req.formData()).get('image')
    // Images only (some apps share without naming a type), and within the size limit.
    if (file && typeof file !== 'string' && (!file.type || file.type.startsWith('image/')) && file.size <= MAX_SHARE_BYTES) {
      await (await caches.open(SHARE_CACHE)).put('/shared-image', new Response(file, { headers: { 'content-type': file.type || 'image/png', 'x-file-name': encodeURIComponent(file.name || 'shared image') } }))
    }
  } catch { /* nothing usable was shared: Image opens empty */ }
  return Response.redirect('/image', 303)
}

self.addEventListener('fetch', e => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method === 'POST' && url.origin === location.origin && url.pathname === '/share-target') { e.respondWith(receiveShare(req)); return }
  if (req.method !== 'GET') return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(async got => {
      // Only the app's own page: not a redirect, an error page, or a file opened directly (/og.png).
      if (got.ok && got.type === 'basic' && (got.headers.get('content-type') || '').includes('text/html')) {
        const res = await withoutSnapshot(got)
        const copy = res.clone()
        keepAlive(e, caches.open(VERSION).then(c => c.put(PAGE, copy)).then(prune))
        return res
      }
      return got
    }).catch(async () => (await caches.match(PAGE)) ?? OFFLINE()))
    return
  }
  if (url.origin !== location.origin) return
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetchAndStore(e, req)))
    return
  }
  e.respondWith(caches.match(req).then(hit => {
    const fresh = fetchAndStore(e, req)
    if (!hit) return fresh
    keepAlive(e, fresh.catch(() => { /* offline: the cached copy stands */ }))
    return hit
  }))
})
