/* A small link from a tool to the Theory entry behind it, the reverse of Theory's "Try it". */
import type { ReactNode } from 'react'

export function WhyLink({ id, onShowEntry, children }: { id: string; onShowEntry: (id: string) => void; children: ReactNode }) {
  return <button type="button" className="link why-link" onClick={() => onShowEntry(id)}>{children}</button>
}
