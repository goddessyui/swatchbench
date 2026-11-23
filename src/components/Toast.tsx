import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'

/** How long a toast stays: long enough to read and reach its Undo or Redo (WCAG 2.2.1). */
const STAY_MS = 2500
const STAY_WITH_ACTION_MS = 8000

export function Toast() {
  const toast = useStore(s => s.toast)
  // Each toast has an id; it hides when its timer marks that id as dismissed.
  const [dismissed, setDismissed] = useState<number | null>(null)
  const visible = !!toast && toast.id !== dismissed
  const ref = useRef<HTMLDivElement>(null)
  // The pointer over it, or focus inside it, holds it open; the full time starts again after.
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const held = hovered || focused
  // The button is about to go: if it has focus, hand focus to the content instead of letting it
  // fall back to the page's start, where the next Tab would begin from the top.
  const releaseFocus = () => {
    if (ref.current?.contains(document.activeElement)) document.getElementById('main')?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!toast || held) return
    const t = setTimeout(() => { releaseFocus(); setDismissed(toast.id) }, toast.action ? STAY_WITH_ACTION_MS : STAY_MS)
    return () => clearTimeout(t)
  }, [toast, held])
  // A hidden toast keeps its text for the fade-out but drops its button: an invisible Undo must
  // not take keyboard focus or be clickable after its time is up. The live region itself is
  // never made inert or display:none, since screen readers announce changes to a region that
  // is already in the accessibility tree, not one that appears along with its text.
  return (
    <div ref={ref} className={'toast' + (visible ? ' show' : '')} role="status" aria-live="polite"
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true) }} onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false) }}>
      {toast?.hex && <i style={{ background: toast.hex }} />}
      {toast?.msg}
      {visible && toast?.action && <button onClick={() => { releaseFocus(); setFocused(false); setDismissed(toast.id); toast.action?.run() }}>{toast.action.label}</button>}
    </div>
  )
}
