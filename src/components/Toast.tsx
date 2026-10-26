import { useEffect, useState } from 'react'
import { useStore } from '../state/store'

export function Toast() {
  const toast = useStore(s => s.toast)
  // Each toast has an id; it hides when its timer marks that id as dismissed.
  const [dismissed, setDismissed] = useState<number | null>(null)
  const visible = !!toast && toast.id !== dismissed
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setDismissed(toast.id), toast.action ? 4500 : 1800)
    return () => clearTimeout(t)
  }, [toast])
  return (
    <div className={'toast' + (visible ? ' show' : '')} role="status" aria-live="polite">
      {toast?.hex && <i style={{ background: toast.hex }} />}
      {toast?.msg}
      {toast?.action && <button onClick={() => { setDismissed(toast.id); toast.action?.run() }}>{toast.action.label}</button>}
    </div>
  )
}
