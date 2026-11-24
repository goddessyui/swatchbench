import { useEffect, useRef, useState, type JSX } from 'react'
import { useStore, NAV_LEARN, TAB_LABELS, type TabId } from '../state/store'
import { WheelIcon, MoodIcon, ImageIcon, MockupsIcon, MoreIcon, FeedbackIcon } from './icons'
import { TAB_ICONS } from './tabIcons'
import { CONTACT_URL } from '../lib/links'
import { GroundPicker } from './Header'
import { TipsSwitch, CopyFormatPicker } from './Tip'
import { InstallButton } from './InstallDialog'

const BAR: [TabId, string, (p: { on?: boolean }) => JSX.Element][] = [
  ['harmony', 'Wheel', WheelIcon], ['mood', 'Mood', MoodIcon], ['image', 'Image', ImageIcon], ['preview', 'Mockups', MockupsIcon],
]
const IN_MORE: TabId[] = ['saved', ...NAV_LEARN]

/* Phones only (CSS hides it above 640px): the four tools, and More for Saved, the Learn pages,
   and the background picker. */
export function BottomNav() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const savedCount = useStore(s => s.saved.length)
  const set = useStore(s => s.set)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const go = (t: TabId) => { setOpen(false); set({ tab: t }) }

  useEffect(() => {
    if (!open) return
    sheet.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!sheet.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const moreCurrent = !info && IN_MORE.includes(tab)
  return (
    <nav className="bottom-nav" aria-label="Sections">
      {BAR.map(([t, label, Icon]) => (
        <a key={t} href={'/' + t} aria-current={!info && tab === t ? 'page' : undefined}
          onClick={e => { e.preventDefault(); go(t) }}><Icon on={!info && tab === t} /><span>{label}</span></a>
      ))}
      <button ref={btn} type="button" aria-label="More sections" aria-expanded={open} aria-controls="moreSheet" data-current={moreCurrent ? 'true' : undefined}
        onClick={() => setOpen(o => !o)}>
        <MoreIcon /><span>More</span>{savedCount > 0 && <i className="more-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="more-sheet" id="moreSheet" ref={sheet}>
          <ul>
            {IN_MORE.map(t => { const Icon = TAB_ICONS[t]!; return (
              <li key={t}>
                <a href={'/' + t} aria-current={!info && tab === t ? 'page' : undefined} onClick={e => { e.preventDefault(); go(t) }}>
                  <Icon on={!info && tab === t} /><span className="more-label">{TAB_LABELS[t]}</span>{t === 'saved' && <span className="count" aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
                </a>
              </li>
            ) })}
          </ul>
          <div className="more-ground">
            <span>Background behind the colors</span>
            <GroundPicker className="in-sheet" open />
          </div>
          <div className="more-tips"><TipsSwitch /><CopyFormatPicker /><InstallButton variant="sheet" onDone={() => setOpen(false)} />
            <a className="more-item" href={CONTACT_URL} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><FeedbackIcon />Send feedback</a></div>
        </div>
      )}
    </nav>
  )
}
