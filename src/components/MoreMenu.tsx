/* A text button that opens a small menu (ARIA menu button pattern): Enter, Space or ArrowDown
   opens it with the first item focused; arrows, Home and End move; Escape closes and returns
   focus to the button; Tab or a click outside closes it. An optional note sits under the items. */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface MoreItem { label: string; onSelect: () => void; title?: string; id?: string }

export function MoreMenu({ items, note, label = 'More' }: { items: MoreItem[]; note?: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    pop.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const close = () => { setOpen(false); btn.current?.focus() }
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const els = [...(pop.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const i = els.indexOf(document.activeElement as HTMLElement)
    const next = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: els.length - 1 } as Record<string, number>)[e.key]
    if (next === undefined) return
    e.preventDefault()
    els[(next + els.length) % els.length]?.focus()
  }

  return (
    <div className="more">
      <button ref={btn} className="btn tiny ghost" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(o => !o)}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }}>{label}</button>
      {open && (
        <div className="menu-pop" ref={pop} onKeyDown={onMenuKey}
          onBlur={e => { const t = e.relatedTarget as Node | null; if (t && !pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false) }}>
          <div role="menu" id={id} aria-label={label}>
            {items.map(it => (
              <button key={it.label} id={it.id} role="menuitem" tabIndex={-1} title={it.title}
                onClick={() => { close(); it.onSelect() }}>{it.label}</button>
            ))}
          </div>
          {note && <p className="menu-note">{note}</p>}
        </div>
      )}
    </div>
  )
}
