import { useEffect, useRef, useState } from 'react'
import { useStore, NAV_TOOLS, NAV_LEARN, TAB_LABELS, DEFAULT_GROUND_CUSTOM, type GroundId, type TabId } from '../state/store'
import { ColorInput } from './ColorInput'
import { Search } from './Search'
import { BrandMark } from './BrandMark'
import { TAB_ICONS, LearnIcon, KeyboardIcon, FeedbackIcon } from './icons'
import { CONTACT_URL } from '../lib/links'
import { TipsSwitch, CopyFormatPicker } from './Tip'
import { InstallButton } from './InstallDialog'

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
  const barRef = useRef<HTMLElement>(null)
  const groundRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  // The five backgrounds open from one labeled button, so they don't read as decoration beside
  // the nav. On phones the More sheet holds them instead.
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
      <nav className="tabs" aria-label="Sections">
        {NAV_TOOLS.map(t => {
          const cur = !info && tab === t
          const Icon = TAB_ICONS[t]!
          return (
            <a key={t} href={'#' + t} data-tab={t} className={'tab' + (cur ? ' is-current' : '')} aria-current={cur ? 'page' : undefined}
              onClick={e => { e.preventDefault(); set({ tab: t }) }}>
              <Icon on={cur} /><span className="tab-label" data-text={TAB_LABELS[t]}>{TAB_LABELS[t]}</span>{t === 'saved' && <span key={savedCount} className={'count' + (bump ? ' bump' : '')} aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
            </a>
          )
        })}
        <LearnMenu current={!info && NAV_LEARN.includes(tab) ? tab : null} onPick={t => set({ tab: t })} />
      </nav>
      <Search onShowEntry={onShowEntry} />
      <div className="ground-wrap" ref={groundRef}
        style={ground === 'custom' || groundCustom !== DEFAULT_GROUND_CUSTOM ? { ['--custom-swatch' as string]: groundCustom } : undefined}>
        <button ref={toggleRef} className="ground-toggle" aria-expanded={groundOpen} aria-controls="groundOptions"
          aria-label={'Background: ' + groundName} title="Background behind the colors" onClick={() => setGroundOpen(o => !o)}>
          <i data-ground={ground} />
          <span className="ground-toggle-name" aria-hidden="true">Background</span>
          <svg className="chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <GroundPicker id="groundOptions" open={groundOpen} />
      </div>
    </header>
  )
}

/** The five background choices. The header opens them from its Background button; on phones
    the More sheet shows them instead (BottomNav.tsx). */
export function GroundPicker({ id, open, className = '' }: { id?: string; open?: boolean; className?: string }) {
  const ground = useStore(s => s.ground)
  const groundCustom = useStore(s => s.groundCustom)
  const set = useStore(s => s.set)
  return (
    <div className={('ground ' + className).trim()} id={id} data-open={open} role="group" aria-label="Background behind the colors"
      style={ground === 'custom' || groundCustom !== DEFAULT_GROUND_CUSTOM ? { ['--custom-swatch' as string]: groundCustom } : undefined}>
      {GROUNDS.map(g => (
        <button key={g.id} data-ground={g.id} aria-pressed={ground === g.id} title={groundTitle(g)} aria-label={groundTitle(g)} onClick={() => set({ ground: g.id, groundPicked: true })} />
      ))}
      <label className="ground-custom" data-ground="custom" data-active={ground === 'custom'}
        title="Your own background: test against the color your palette will actually sit on">
        <ColorInput value={groundCustom} label={ground === 'custom' ? 'Custom background color (selected)' : 'Custom background color'}
          onOpen={() => set({ ground: 'custom', groundPicked: true })}
          onDraft={h => set({ ground: 'custom', groundPicked: true, groundCustom: h })}
          onCommit={h => set({ ground: 'custom', groundPicked: true, groundCustom: h })} />
      </label>
    </div>
  )
}

/* Learn: the reference pages, behind one disclosure button (not an ARIA menu: these are links). */
function LearnMenu({ current, onPick }: { current: TabId | null; onPick: (t: TabId) => void }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <div className="learn" ref={wrap}>
      <button ref={btn} type="button" className={'tab learn-btn' + (current ? ' is-current' : '')} aria-expanded={open} aria-controls="learnMenu"
        data-current={current ? 'true' : undefined} onClick={() => setOpen(o => !o)}>
        <LearnIcon on={!!current} /><span className="tab-label" data-text="Learn">Learn</span>
        <svg className="chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="learn-menu" id="learnMenu">
          {NAV_LEARN.map(t => {
            const Icon = TAB_ICONS[t]!
            return (
              <li key={t}>
                <a href={'#' + t} aria-current={current === t ? 'page' : undefined}
                  onClick={e => { e.preventDefault(); setOpen(false); onPick(t) }}><Icon on={current === t} />{TAB_LABELS[t]}</a>
              </li>
            )
          })}
          <li className="learn-tips"><TipsSwitch /></li>
          <li><CopyFormatPicker /></li>
          <li><InstallButton variant="menu" onDone={() => setOpen(false)} /></li>
          <li><a className="learn-item" href={CONTACT_URL} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><FeedbackIcon />Send feedback</a></li>
          <li><button type="button" className="learn-item" aria-keyshortcuts="Shift+?" onClick={() => { setOpen(false); useStore.getState().set({ shortcutsOpen: true }) }}>
            <KeyboardIcon />Keyboard shortcuts<kbd>?</kbd></button></li>
        </ul>
      )}
    </div>
  )
}
