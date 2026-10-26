/* Native <dialog> driven by React state: showModal() when open, close() when not, and the
   browser's own Esc / backdrop handling reported back through onClose. */
import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  id?: string
  wide?: boolean
  children: ReactNode
}

export function Dialog({ open, onClose, id, wide, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} id={id} className={wide ? 'wide' : undefined} onClose={onClose}
      onClick={e => { if (e.target === ref.current) onClose() }}>
      {open && <div className="export">{children}</div>}
    </dialog>
  )
}
