import { useRef, type KeyboardEvent } from 'react'
import { useStore, TABS, TAB_LABELS, type GroundId, type TabId } from '../state/store'
import { ColorInput } from './ColorInput'

const GROUNDS: { id: Exclude<GroundId, 'custom'>; title: string }[] = [
  { id: 'white', title: 'White background: how most websites and print will show it' },
  { id: 'light', title: 'Light gray background' },
  { id: 'mid', title: 'Mid gray background' },
  { id: 'dark', title: 'Dark background' },
]

export function Header() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const ground = useStore(s => s.ground)
  const groundCustom = useStore(s => s.groundCustom)
  const savedCount = useStore(s => s.saved.length)
  const set = useStore(s => s.set)
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({})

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
    <header className="bar">
      <button className="brand" onClick={() => set({ tab: 'harmony' })} aria-label="Swatchbench, go to Harmony">
        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        <span className="brand-name">Swatchbench</span>
      </button>
      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(t => (
          <button key={t} ref={el => { tabRefs.current[t] = el }} role="tab" id={'tabbtn-' + t} data-tab={t}
            aria-selected={!info && tab === t} aria-controls={'panel-' + t} tabIndex={tab === t ? 0 : -1}
            onClick={() => set({ tab: t })} onKeyDown={onTabKey}>
            {TAB_LABELS[t]}{t === 'saved' && <span className="count" aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
          </button>
        ))}
      </nav>
      <div className="ground" role="group" aria-label="Background behind the colors">
        <span className="ground-label" aria-hidden="true">Background</span>
        {GROUNDS.map(g => (
          <button key={g.id} data-ground={g.id} aria-pressed={ground === g.id} title={g.title} aria-label={g.title} onClick={() => set({ ground: g.id })} />
        ))}
        <label className="ground-custom" data-ground="custom" data-active={ground === 'custom'}
          title="Your own background: test against the color your palette will actually sit on"
          style={ground === 'custom' || groundCustom !== '#F3EAD8' ? { ['--custom-swatch' as string]: groundCustom } : undefined}>
          <ColorInput value={groundCustom} label={ground === 'custom' ? 'Custom background color (selected)' : 'Custom background color'}
            onOpen={() => set({ ground: 'custom' })}
            onDraft={h => set({ ground: 'custom', groundCustom: h })}
            onCommit={h => set({ ground: 'custom', groundCustom: h })} />
        </label>
      </div>
    </header>
  )
}
