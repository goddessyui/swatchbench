import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useStore, TABS, TAB_LABELS, DEFAULT_GROUND_CUSTOM, type GroundId, type TabId } from '../state/store'
import { ColorInput } from './ColorInput'
import { Search } from './Search'
import { BrandMark } from './BrandMark'

const GROUNDS: { id: Exclude<GroundId, 'custom'>; name: string; note?: string }[] = [
  { id: 'white', name: 'White', note: 'how most websites and print will show it' },
  { id: 'light', name: 'Light gray' },
  { id: 'mid', name: 'Mid gray' },
  { id: 'dark', name: 'Dark' },
]
const groundTitle = (g: typeof GROUNDS[number]) => g.name + ' background' + (g.note ? ': ' + g.note : '')

export function Header({ onShowEntry }: { onShowEntry: (id: string) => void }) {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const ground = useStore(s => s.ground)
  const groundCustom = useStore(s => s.groundCustom)
  const savedCount = useStore(s => s.saved.length)
  const navDepth = useStore(s => s.navDepth)
  const set = useStore(s => s.set)
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({})
  const barRef = useRef<HTMLElement>(null)
  const groundRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  // On phones the five background buttons don't fit beside the brand at 44px each,
  // so they sit behind one toggle. On wider screens the toggle is hidden and this does nothing.
  const [groundOpen, setGroundOpen] = useState(false)

  // The header's height changes as it wraps; publish it so scroll-padding and sticky
  // offsets keep focused content clear of it (WCAG 2.4.11).
  useEffect(() => {
    const el = barRef.current
    if (!el) return
    let last = 0
    const ro = new ResizeObserver(() => {
      if (el.offsetHeight === last) return
      last = el.offsetHeight
      document.documentElement.style.setProperty('--header-h', last + 'px')
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // On phones the tab strip scrolls sideways; keep the current tab in view.
  useEffect(() => { tabRefs.current[tab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [tab])

  useEffect(() => {
    if (!groundOpen) return
    const onDown = (e: PointerEvent) => { if (!groundRef.current?.contains(e.target as Node)) setGroundOpen(false) }
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setGroundOpen(false); toggleRef.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [groundOpen])

  // The count pops only when it goes up (a new save), not on page load or a delete.
  const prevCount = useRef(savedCount)
  const bump = savedCount > prevCount.current
  useEffect(() => { prevCount.current = savedCount })

  const groundName = ground === 'custom' ? 'Custom ' + groundCustom : GROUNDS.find(g => g.id === ground)?.name ?? ''

  // ARIA tabs pattern: one tab in the Tab order; arrow keys, Home and End move between tabs.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.indexOf(tab)
    const next = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 } as Record<string, number>)[e.key]
    if (next === undefined) return
    e.preventDefault()
    const t = TABS[(next + TABS.length) % TABS.length]
    set({ tab: t })
    tabRefs.current[t]?.focus()
  }

  return (
    <header className="bar" ref={barRef}>
      {/* Phones and installed apps may have no browser back button; this steps back one page. */}
      {navDepth > 0 && (
        <button type="button" className="back-btn" aria-label="Back" title="Back" onClick={() => history.back()}>
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      )}
      <button className="brand" onClick={() => set({ tab: 'home' })} aria-label="Swatchbench, go to Home">
        <BrandMark />
        <span className="brand-name">Swatchbench</span>
      </button>
      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(t => (
          <button key={t} ref={el => { tabRefs.current[t] = el }} role="tab" id={'tabbtn-' + t} data-tab={t}
            aria-selected={!info && tab === t} aria-controls={'panel-' + t} tabIndex={tab === t ? 0 : -1}
            onClick={() => set({ tab: t })} onKeyDown={onTabKey}>
            <span className="tab-label" data-text={TAB_LABELS[t]}>{TAB_LABELS[t]}</span>{t === 'saved' && <span key={savedCount} className={'count' + (bump ? ' bump' : '')} aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
          </button>
        ))}
      </nav>
      <Search onShowEntry={onShowEntry} />
      <div className="ground-wrap" ref={groundRef}
        style={ground === 'custom' || groundCustom !== DEFAULT_GROUND_CUSTOM ? { ['--custom-swatch' as string]: groundCustom } : undefined}>
        <button ref={toggleRef} className="ground-toggle" aria-expanded={groundOpen} aria-controls="groundOptions"
          aria-label={'Background: ' + groundName} title="Background behind the colors" onClick={() => setGroundOpen(o => !o)}>
          <i data-ground={ground} />
          <span className="ground-toggle-name" aria-hidden="true">{ground === 'custom' ? 'Custom' : groundName}</span>
        </button>
        <div className="ground" id="groundOptions" data-open={groundOpen} role="group" aria-label="Background behind the colors">
          {GROUNDS.map(g => (
            <button key={g.id} data-ground={g.id} aria-pressed={ground === g.id} title={groundTitle(g)} aria-label={groundTitle(g)} onClick={() => set({ ground: g.id })} />
          ))}
          <label className="ground-custom" data-ground="custom" data-active={ground === 'custom'}
            title="Your own background: test against the color your palette will actually sit on">
            <ColorInput value={groundCustom} label={ground === 'custom' ? 'Custom background color (selected)' : 'Custom background color'}
              onOpen={() => set({ ground: 'custom' })}
              onDraft={h => set({ ground: 'custom', groundCustom: h })}
              onCommit={h => set({ ground: 'custom', groundCustom: h })} />
          </label>
        </div>
      </div>
    </header>
  )
}
