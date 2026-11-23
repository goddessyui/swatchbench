import { useEffect, useState, type ReactNode, useRef } from 'react'
import { useStore, TABS, TAB_LABELS, INFO_IDS, INFO_TITLES, type InfoId, type TabId } from './state/store'
import { customGroundVars, GROUND_VARS, isDarkGround, mockupOf, paletteHash, parseMockupQuery, parsePaletteHash, readHash } from './state/helpers'
import { Header } from './components/Header'
import { ScrollButtons } from './components/ScrollButtons'
import { BottomNav } from './components/BottomNav'
import { BrandMark } from './components/BrandMark'
import { InfoPage } from './components/InfoPages'
import { Toast } from './components/Toast'
import { ExportDialog, ScalesDialog, SheetDialog } from './components/ExportDialogs'
import { HomeTab } from './tabs/HomeTab'
import { HarmonyTab } from './tabs/HarmonyTab'
import { MoodTab } from './tabs/MoodTab'
import { ImageTab } from './tabs/ImageTab'
import { PreviewTab } from './tabs/PreviewTab'
import { SavedTab } from './tabs/SavedTab'
import { TheoryTab, type TheoryCat } from './tabs/TheoryTab'
import { AlternativesTab } from './components/AlternativesPage'

/** A link opens its tab at the top, with focus on the content (as the skip link does). */
const toTopOfContent = () => { window.scrollTo(0, 0); document.getElementById('main')?.focus() }
/** The footer's link to the tab that is already open changes no hash, so no hashchange fires: do it here. */
const onTabLink = (t: TabId) => () => { if (location.hash.slice(1).split('/')[0] === t) toTopOfContent() }

/** Hash routing: #mood, #saved, …, footer pages (#privacy …) and shareable #preview/HEX-HEX links. */
function useHashRoute() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const preview = useStore(s => s.preview)
  useEffect(() => {
    const route = (fromLink = false) => {
      const hash = readHash(location.hash.slice(1))
      const shared = parsePaletteHash(hash)
      if (shared) { useStore.getState().openPreview(shared, parseMockupQuery(hash)); return }
      // The page these tabs replaced: old #alternatives links open Off-whites.
      const name = hash.split('/')[0] === 'alternatives' ? 'whites' : hash.split('/')[0]
      if (INFO_IDS.includes(name as InfoId)) { useStore.getState().set({ info: name as InfoId }); window.scrollTo(0, 0); return }
      if (TABS.includes(name as TabId)) {
        useStore.getState().set({ tab: name as TabId })
        // A link (the footer's Tools and Theory) arrives by hashchange: open the tab at its top with focus
        // on the content, as the skip link does. Tab clicks use replaceState and never get here.
        if (fromLink) toTopOfContent()
      }
    }
    const onHash = () => route(true)
    // Going back (the phone's gesture or the Back button) undoes one step this visit made.
    const onPop = () => useStore.setState(s => ({ navDepth: Math.max(0, s.navDepth - 1) }))
    route()
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onPop)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('popstate', onPop) }
  }, [])
  // A new tab or page is a step the back button can return to; a change within Mockups (colors,
  // settings) only updates the address.
  const lastPlace = useRef<string | null>(null)
  useEffect(() => {
    // Read the store, not this render's values: on the first load the route effect above has just
    // opened the linked tab, and this render still holds the tab from before it. The first sync
    // only tidies the address; it is never a step Back can return to.
    const { tab, info, preview } = useStore.getState()
    // The address bar carries the Mockups settings too, so copying it shares exactly this view.
    const hash = info ?? (tab === 'preview' ? paletteHash(preview.colors, mockupOf(preview)) : tab)
    const place = info ?? tab
    if (readHash(location.hash.slice(1)) !== hash) {
      if (lastPlace.current !== null && place !== lastPlace.current) { history.pushState(null, '', '#' + hash); useStore.setState(s => ({ navDepth: s.navDepth + 1 })) }
      else history.replaceState(null, '', '#' + hash)
    }
    lastPlace.current = place
  }, [tab, info, preview])
}

/** The viewing ground lives on <html> so the whole interface (and dialogs) follow it. */
function useGround() {
  const ground = useStore(s => s.ground)
  const custom = useStore(s => s.groundCustom)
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
  }, [ground, custom])
}

/** Ctrl/Cmd+Z undoes the last action, except while typing in a text field or while a dialog is
    open (it would change the palette behind the dialog, out of sight). */
function useUndoShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement
      if (t.matches?.('input[type="text"], input[type="search"], input:not([type]), textarea')) return
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      useStore.getState().undo()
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
  useHashRoute()
  useGround()
  useUndoShortcut()
  // A distinct title per section (guide §16), e.g. "Mood · Swatchbench".
  useEffect(() => { document.title = `${info ? INFO_TITLES[info] : TAB_LABELS[tab]} · Swatchbench: color palettes for artists and designers` }, [tab, info])

  const showEntry = (id: string) => {
    setTheoryFilter('All')
    useStore.getState().set({ tab: 'theory' })
    requestAnimationFrame(() => {
      const node = document.getElementById('entry-' + id)
      if (!node) return
      node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
      node.classList.add('flash')
      setTimeout(() => node.classList.remove('flash'), 1600)
    })
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <Header onShowEntry={showEntry} />
      <ScrollButtons />
      <main id="main" tabIndex={-1}>
        {(Object.entries({
          home: <HomeTab />, harmony: <HarmonyTab />, mood: <MoodTab onShowEntry={showEntry} />, image: <ImageTab />,
          preview: <PreviewTab />, saved: <SavedTab />, whites: <AlternativesTab kind="white" />, blacks: <AlternativesTab kind="black" />,
          theory: <TheoryTab filter={theoryFilter} onFilter={setTheoryFilter} />,
        }) as [TabId, ReactNode][]).map(([t, view]) => (
          <div key={t} id={'panel-' + t} role="region" aria-label={TAB_LABELS[t]} hidden={!!info || tab !== t}>
            {/* Image stays mounted: it listens for pasted images from any tab. */}
            {visited.has(t) || t === 'image' ? view : null}
          </div>
        ))}
        {info && <InfoPage id={info} />}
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
            <ul>{(['harmony', 'mood', 'image', 'preview', 'saved'] as TabId[]).map(t => <li key={t}><a href={'#' + t} onClick={onTabLink(t)}>{TAB_LABELS[t]}</a></li>)}</ul>
          </nav>
          <nav className="footer-nav" aria-labelledby="footer-learn">
            <h2 id="footer-learn">Learn</h2>
            <ul>
              <li><a href="#theory" onClick={onTabLink('theory')}>Theory</a></li>
              <li><a href="#whites" onClick={onTabLink('whites')}>Off-whites</a></li>
              <li><a href="#blacks" onClick={onTabLink('blacks')}>Off-blacks</a></li>
              <li><a href="#privacy">Privacy and terms</a></li>
              <li><a href="#accessibility">Accessibility</a></li>
              <li><a href="#licenses">Credits and licenses</a></li>
            </ul>
          </nav>
          <div className="footer-made">
            <h2>Made by</h2>
            <p>
              <a href="https://tzarinapaula-it.vercel.app" target="_blank" rel="noreferrer">Tzarina Paula</a>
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
      <Toast />
    </>
  )
}
