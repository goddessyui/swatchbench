/* A word with a plain-language definition: a dotted underline that opens a short note on click,
   tap, Enter, or Space (not hover only, so it works on phones and by keyboard). Esc or a click
   elsewhere closes it. Definitions live in lib/glossary.ts. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { GLOSSARY, type TermId } from '../lib/glossary'

export function Term({ id, children }: { id: TermId; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const note = useRef<HTMLSpanElement>(null)
  const noteId = useId()
  const entry = GLOSSARY[id]

  // Keep the note inside the window: shift it left when it would run off the right edge.
  useLayoutEffect(() => {
    const el = note.current
    if (!open || !el) return
    const r = el.getBoundingClientRect(), edge = 8
    if (r.right > innerWidth - edge) el.style.left = `${Math.min(0, innerWidth - edge - r.right)}px`
    if (el.getBoundingClientRect().left < edge) el.style.left = `${parseFloat(el.style.left || '0') + edge - el.getBoundingClientRect().left}px`
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <span className="term" ref={wrap}>
      <button ref={btn} type="button" className="term-btn" aria-expanded={open} aria-controls={open ? noteId : undefined}
        title={open ? undefined : 'What does this mean?'}
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}>{children ?? entry.term}</button>
      {open && <span ref={note} id={noteId} className="term-note" role="note"><b>{entry.term}</b> {entry.plain}</span>}
    </span>
  )
}
