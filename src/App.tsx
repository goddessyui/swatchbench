import { lazy, Suspense, useEffect, useState, type ReactNode, useRef } from 'react'
import { useStore, systemGround, TABS, TAB_LABELS, INFO_IDS, INFO_TITLES, type InfoId, type TabId } from './state/store'
import { customGroundVars, GROUND_VARS, isDarkGround, mockupOf, paletteHash, parseMockupQuery, parsePaletteHash, readHash } from './state/helpers'
import { Header } from './components/Header'
import { ScrollButtons } from './components/ScrollButtons'
import { BottomNav } from './components/BottomNav'
import { BrandMark } from './components/BrandMark'
import { Toast } from './components/Toast'
import { ExportDialog, ScalesDialog, SheetDialog } from './components/ExportDialogs'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { GradientDialog } from './components/GradientDialog'
import { InstallDialog } from './components/InstallDialog'
import { CONTACT_URL, PORTFOLIO } from './lib/links'
import { ErrorBoundary } from './components/ErrorBoundary'
import { loadOrReload } from './lib/chunks'
import { HomeTab } from './tabs/HomeTab'
import { HarmonyTab } from './tabs/HarmonyTab'
import { MoodTab } from './tabs/MoodTab'
import { SavedTab } from './tabs/SavedTab'
import type { TheoryCat } from './tabs/TheoryTab'
// Theory (its text, sources, and pictures), the Off-whites and Off-blacks pages, and Mockups load the first
// time they open, so the first visit downloads less. The service worker still caches them up
// front for offline use (public/sw.js).
const TheoryTab = lazy(() => loadOrReload(() => import('./tabs/TheoryTab')).then(m => ({ default: m.TheoryTab })))
const AlternativesTab = lazy(() => loadOrReload(() => import('./components/AlternativesPage')).then(m => ({ default: m.AlternativesTab })))
// Mockups (its sample sites, role picker, and generator) loads the first time it opens too.
const PreviewTab = lazy(() => loadOrReload(() => import('./tabs/PreviewTab')).then(m => ({ default: m.PreviewTab })))
// Image (its extraction and pixel tools) loads just after the first paint: it stays mounted to
// hear pasted images, but doesn't need to hold up the first screen. The footer pages (with the
// full license texts) load when opened.
const ImageTab = lazy(() => loadOrReload(() => import('./tabs/ImageTab')).then(m => ({ default: m.ImageTab })))
const InfoPage = lazy(() => loadOrReload(() => import('./components/InfoPages')).then(m => ({ default: m.InfoPage })))

/** A link opens its tab at the top, with focus on the content (as the skip link does). */
const toTopOfContent = () => { window.scrollTo(0, 0); document.getElementById('main')?.focus() }

/* Addresses. Each section has a path: /theory, /mood, /privacy, and /preview/2F6FB0-E59A3A?theme=dark
   for a shared Mockups view, with / for Home. Search engines index each path as its own page
   (scripts/prerender.mjs gives each a title and description). Links from before put the place
   after a # (/#theory, /#preview/…): they still work, and the address is tidied to the path. */
const isPlace = (place: string) =>
  !!parsePaletteHash(place) || ['alternatives', ...TABS, ...INFO_IDS].includes(place.split(/[/?]/)[0] as TabId)
/** The place an address names, as "theory" or "preview/2F6FB0-E59A3A?theme=dark"; "" is Home. */
function placeOf(url: URL): string {
  const legacy = readHash(url.hash.slice(1))
  if (legacy && isPlace(legacy)) return legacy
  const path = readHash(url.pathname.slice(1)).replace(/\/$/, '')
  return path.startsWith('preview/') ? path + url.search : path
}
const urlFor = (place: string) => '/' + (place === 'home' ? '' : place)

/** Opens a place. `fromLink`: a link or Back, which lands at the top of the content. */
function openPlace(place: string, fromLink: boolean) {
  const shared = parsePaletteHash(place)
  if (shared) { useStore.getState().openPreview(shared, parseMockupQuery(place)); return }
  // The page these tabs replaced: old alternatives links open Off-whites.
  const name = place.split(/[/?]/)[0] === 'alternatives' ? 'whites' : place.split(/[/?]/)[0] || 'home'
  if (INFO_IDS.includes(name as InfoId)) { useStore.getState().set({ info: name as InfoId }); window.scrollTo(0, 0); return }
  if (TABS.includes(name as TabId)) {
    useStore.getState().set({ tab: name as TabId })
    if (fromLink) toTopOfContent()
  }
}

/** How many pages back this history entry can go within this visit. Each page change made here
    stores its position on its entry; an entry without one (the page the visit landed on) is 0.
    Read from the entry, not counted, so Back and Forward both land on the right number. */
const stepOf = (state: unknown): number => {
  const i = (state as { i?: unknown } | null)?.i
  return typeof i === 'number' && i > 0 ? i : 0
}

function useRoute() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const preview = useStore(s => s.preview)
  useEffect(() => {
    // A reload keeps the entry and its position.
    useStore.setState({ navDepth: stepOf(history.state) })
    const landed = placeOf(new URL(location.href))
    openPlace(landed, false)
    // An address that names no page shows Home; say so, since the address bar is about to change.
    if (landed && !isPlace(landed)) useStore.getState().showToast("There's no page at that address. This is Home.")
    // Back and Forward (the phone's gesture, the browser's buttons, or the Back button) open the
    // place in the address, and the entry they land on says how far back it can go.
    const onPop = (e: PopStateEvent) => {
      useStore.setState({ navDepth: stepOf(e.state) })
      openPlace(placeOf(new URL(location.href)), true)
    }
    // A #link pasted while the app is open, from before addresses had paths.
    const onHash = () => { const place = placeOf(new URL(location.href)); if (isPlace(place)) openPlace(place, true) }
    // Links inside the app (the footer, Samples, Saved) open their place here instead of loading the
    // page again. Links that open a new tab, other sites, and modified clicks are left alone.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || a.target || a.hasAttribute('download') || !a.getAttribute('href')?.startsWith('/')) return
      const url = new URL(a.href)
      if (url.origin !== location.origin) return
      const place = placeOf(url)
      if (place && !isPlace(place)) return
      e.preventDefault()
      openPlace(place, true)
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onHash)
    document.addEventListener('click', onClick)
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('hashchange', onHash); document.removeEventListener('click', onClick) }
  }, [])
  // A new tab or page is a step the back button can return to; a change within Mockups (colors,
  // settings) only updates the address.
  const lastPlace = useRef<string | null>(null)
  useEffect(() => {
    // Read the store, not this render's values: on the first load the route effect above has just
    // opened the linked tab, and this render still holds the tab from before it. The first sync
    // only tidies the address; it is never a step Back can return to.
    const { tab, info, preview } = useStore.getState()
    // The address carries the Mockups settings too, so copying it shares exactly this view.
    const url = urlFor(info ?? (tab === 'preview' ? paletteHash(preview.colors, mockupOf(preview)) : tab))
    const place = info ?? tab
    if (location.pathname + location.search + location.hash !== url) {
      if (lastPlace.current !== null && place !== lastPlace.current) {
        const i = stepOf(history.state) + 1
        history.pushState({ i }, '', url)
        useStore.setState({ navDepth: i })
      }
      else history.replaceState(history.state, '', url)
    }
    lastPlace.current = place
  }, [tab, info, preview])
}

/** The viewing ground lives on <html> so the whole interface (and dialogs) follow it. Until
    someone picks one, it follows the system's light or dark setting, also when that changes. */
function useGround() {
  const ground = useStore(s => s.ground)
  const custom = useStore(s => s.groundCustom)
  const picked = useStore(s => s.groundPicked)
  useEffect(() => {
    if (picked) return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => useStore.setState({ ground: systemGround() })
    follow()
    mq.addEventListener('change', follow)
    return () => mq.removeEventListener('change', follow)
  }, [picked])
  useEffect(() => {
    const root = document.documentElement
    root.dataset.ground = ground
    GROUND_VARS.forEach(v => root.style.removeProperty(v))
    root.style.colorScheme = ''
    if (ground === 'custom') {
      const vars = customGroundVars(custom)
      Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v))
      // Native controls (scrollbars, date pickers) follow a dark custom ground.
      if (isDarkGround(custom)) root.style.colorScheme = 'dark'
    }
    // The browser's own bars (phones, installed app) take the background's color.
    const bg = getComputedStyle(root).getPropertyValue('--ground').trim()
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bg))
  }, [ground, custom])
}

/** Ctrl/Cmd+Z undoes the last action; Ctrl/Cmd+Shift+Z and Ctrl+Y redo it. Not while typing in
    a text field (the field has its own undo) or while a dialog is open (it would change the
    palette behind the dialog, out of sight). "?" opens the list of shortcuts. */
function useUndoShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.matches?.('input[type="text"], input[type="search"], input:not([type]), textarea, select')) return
      if (document.querySelector('dialog[open]')) return
      const key = e.key.toLowerCase()
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); useStore.getState().set({ shortcutsOpen: true }); return }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const redo = (key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey && e.ctrlKey && !e.metaKey)
      if (!redo && (key !== 'z' || e.shiftKey)) return
      e.preventDefault()
      if (redo) useStore.getState().redo()
      else useStore.getState().undo()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const [theoryFilter, setTheoryFilter] = useState<TheoryCat>('All')
  // Tabs are built the first time they're opened, then kept, so an open image and mood palettes
  // survive switching. Building Mood up front cost ~0.5s of main-thread time on a mid-range phone.
  const [visited, setVisited] = useState<Set<TabId>>(() => new Set([tab]))
  if (!visited.has(tab)) setVisited(new Set(visited).add(tab))
  useRoute()
  useGround()
  useUndoShortcut()
  // A distinct title per section (guide §16), e.g. "Mood · Swatchbench".
  useEffect(() => { document.title = `${info ? INFO_TITLES[info] : TAB_LABELS[tab]} · Swatchbench: color palettes for artists and designers` }, [tab, info])

  const showEntry = (id: string) => {
    setTheoryFilter('All')
    useStore.getState().set({ tab: 'theory' })
    // Theory may still be loading: look for the entry for up to two seconds.
    const started = performance.now()
    const find = () => {
      const node = document.getElementById('entry-' + id)
      if (!node || !node.offsetParent) { if (performance.now() - started < 2000) requestAnimationFrame(find); return }
      node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
      node.classList.add('flash')
      setTimeout(() => node.classList.remove('flash'), 1600)
    }
    requestAnimationFrame(find)
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <Header onShowEntry={showEntry} />
      <ScrollButtons />
      <main id="main" tabIndex={-1}>
        {(Object.entries({
          home: <HomeTab />, harmony: <HarmonyTab onShowEntry={showEntry} />, mood: <MoodTab onShowEntry={showEntry} />, image: <ImageTab />,
          preview: <PreviewTab onShowEntry={showEntry} />, saved: <SavedTab />, whites: <AlternativesTab kind="white" />, blacks: <AlternativesTab kind="black" />,
          theory: <TheoryTab filter={theoryFilter} onFilter={setTheoryFilter} />,
        }) as [TabId, ReactNode][]).map(([t, view]) => (
          <div key={t} id={'panel-' + t} role="region" aria-label={TAB_LABELS[t]} hidden={!!info || tab !== t}>
            {/* Image stays mounted: it listens for pasted images from any tab. */}
            {visited.has(t) || t === 'image' ? <ErrorBoundary section={TAB_LABELS[t]}><Suspense fallback={<p className="hint loading">Loading…</p>}>{view}</Suspense></ErrorBoundary> : null}
          </div>
        ))}
        {info && <ErrorBoundary key={info} section={INFO_TITLES[info]}><Suspense fallback={<p className="hint loading">Loading…</p>}><InfoPage id={info} /></Suspense></ErrorBoundary>}
      </main>
      <footer className="site-footer">
        <div className="footer-map">
          <div className="footer-about">
            <div className="brand">
              <BrandMark />
              <span className="brand-name">Swatchbench</span>
            </div>
            <p>Colors that work together, for artists and designers. It runs in your browser: images and palettes never leave your device.</p>
          </div>
          <nav className="footer-nav" aria-labelledby="footer-tools">
            <h2 id="footer-tools">Tools</h2>
            <ul>{(['harmony', 'mood', 'image', 'preview', 'saved'] as TabId[]).map(t => <li key={t}><a href={'/' + t}>{TAB_LABELS[t]}</a></li>)}</ul>
          </nav>
          <nav className="footer-nav" aria-labelledby="footer-learn">
            <h2 id="footer-learn">Learn</h2>
            <ul>
              <li><a href="/theory">Theory</a></li>
              <li><a href="/whites">Off-whites</a></li>
              <li><a href="/blacks">Off-blacks</a></li>
              <li><a href="/privacy">Privacy and terms</a></li>
              <li><a href="/accessibility">Accessibility</a></li>
              <li><a href="/licenses">Credits and licenses</a></li>
              <li><button type="button" className="link footer-btn" onClick={() => useStore.getState().set({ shortcutsOpen: true })}>Keyboard shortcuts</button></li>
              <li><button type="button" className="link footer-btn" onClick={() => {
                useStore.getState().set({ tab: 'home', newsOpen: true })
                requestAnimationFrame(() => { window.scrollTo(0, 0); document.getElementById('whatsNew')?.focus() })
              }}>What's new</button></li>
              <li><a href={CONTACT_URL} target="_blank" rel="noreferrer">Send feedback</a></li>
            </ul>
          </nav>
          <div className="footer-made">
            <h2>Made by</h2>
            <p>
              <a href={PORTFOLIO} target="_blank" rel="noreferrer">Tzarina Paula</a>
              <span className="footer-role">Freelance Nerd</span>
              <span className="footer-role-phone">, Freelance Nerd.</span>
            </p>
          </div>
        </div>
        <div className="footer-sign" aria-hidden="true">Swatchbench</div>
      </footer>
      <BottomNav />
      <ExportDialog />
      <ScalesDialog />
      <SheetDialog />
      <ShortcutsDialog />
      <GradientDialog />
      <InstallDialog />
      <Toast />
    </>
  )
}
