import { useStore, TABS, type GroundId, type TabId } from '../state/store'
import { ColorInput } from './ColorInput'

const TAB_LABELS: Record<TabId, string> = {
  harmony: 'Harmony', mood: 'Mood', image: 'Image', preview: 'Preview', saved: 'Saved', theory: 'Theory',
}
const GROUNDS: { id: Exclude<GroundId, 'custom'>; title: string }[] = [
  { id: 'white', title: 'Pure white: how most websites and print will show it' },
  { id: 'light', title: 'Light neutral (N8.5)' },
  { id: 'mid', title: 'Mid neutral (N5)' },
  { id: 'dark', title: 'Dark neutral (N2)' },
]

export function Header() {
  const tab = useStore(s => s.tab)
  const ground = useStore(s => s.ground)
  const groundCustom = useStore(s => s.groundCustom)
  const savedCount = useStore(s => s.saved.length)
  const set = useStore(s => s.set)
  return (
    <header className="bar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        <span className="brand-name">Swatchbench</span>
      </div>
      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(t => (
          <button key={t} role="tab" data-tab={t} aria-selected={tab === t} onClick={() => set({ tab: t })}>
            {TAB_LABELS[t]}{t === 'saved' && <span className="count">{savedCount}</span>}
          </button>
        ))}
      </nav>
      <div className="ground" role="group" aria-label="Viewing ground">
        <span className="ground-label">Ground</span>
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
