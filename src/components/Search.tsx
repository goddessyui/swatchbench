/* Header search: a button (or Ctrl+K, or "/") opens a field whose results are grouped into
   colors, pages and tools, and Theory. Combobox pattern: arrows move, Enter opens, Esc closes and
   returns focus to the button. */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { SearchAction, SearchResult } from '../lib/search'
import { useStore } from '../state/store'

/** Scroll to an element and flash it, as Theory links do. */
/** Scrolls to and highlights a part of a tab. Tabs that load on demand (Theory, Mockups) may not be
    there yet, so it looks for up to two seconds. */
function reveal(id: string, started = performance.now()) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const node = document.getElementById(id)
    if (!node || !node.offsetParent) { if (performance.now() - started < 2000) reveal(id, started); return }
    node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
    if (node.matches('button, input, select, a, [tabindex]')) node.focus({ preventScroll: true })
    node.classList.add('flash')
    setTimeout(() => node.classList.remove('flash'), 1600)
  }))
}

function run(action: SearchAction, onShowEntry: (id: string) => void) {
  const { set, setPreview, showToast } = useStore.getState()
  switch (action.kind) {
    case 'base': set({ base: action.hex, tab: 'harmony' }); showToast('Base color ' + action.hex, action.hex); return
    case 'tab': set({ tab: action.tab }); if (action.focus) reveal(action.focus); else window.scrollTo(0, 0); return
    case 'layout': set({ tab: 'preview' }); setPreview({ layout: action.layout }); reveal('site'); return
    case 'mood': set({ mood: action.mood, seed: 1, tab: 'mood' }); window.scrollTo(0, 0); return
    case 'entry': onShowEntry(action.id); return
    case 'glossary': set({ tab: 'theory' }); reveal('glossary-' + action.id); return
    case 'palette': useStore.getState().openPreview(action.colors); return
    case 'info': set({ info: action.page }); window.scrollTo(0, 0); return
    case 'shortcuts': set({ shortcutsOpen: true }); return
    case 'news': set({ tab: 'home', newsOpen: true }); reveal('whatsNew'); return
  }
}

export function Search({ onShowEntry }: { onShowEntry: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const btn = useRef<HTMLButtonElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  // The index (colors, tools, Theory, and the glossary) loads the first time the search opens.
  const [engine, setEngine] = useState<typeof import('../lib/search') | null>(null)
  useEffect(() => { if (open && !engine) import('../lib/search').then(setEngine) }, [open, engine])
  const results = useMemo(() => (engine ? engine.search(q) : []), [q, engine])

  const close = (refocus: boolean) => { setOpen(false); setQ(''); setActive(0); if (refocus) btn.current?.focus() }
  const choose = (r: SearchResult) => { close(false); run(r.action, onShowEntry) }

  // Ctrl/Cmd+K anywhere, or "/" when not typing, opens the search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.matches?.('input, textarea, select, [contenteditable]')
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey)) {
        if (document.querySelector('dialog[open]')) return
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) close(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <div className="search" ref={wrap}>
      <button ref={btn} type="button" className="search-btn" aria-label="Search (Ctrl+K)" aria-expanded={open} title="Search colors, tools, and theory (Ctrl+K)" onClick={() => (open ? close(false) : setOpen(true))}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span className="search-btn-label">Search</span>
      </button>
      {open && (
        <div className="search-pop">
          <input ref={input} type="search" className="search-input" role="combobox" aria-label="Search colors, tools, and theory"
            aria-expanded={results.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={results.length ? listId + '-' + active : undefined}
            placeholder="Try teal, #2F6FB0, contrast, poster, Itten…" value={q} autoComplete="off" spellCheck={false}
            onChange={e => { setQ(e.target.value); setActive(0) }}
            onKeyDown={e => {
              if (e.key === 'Escape') { e.preventDefault(); close(true) }
              else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)) }
              else if (e.key === 'Enter' && results[active]) { e.preventDefault(); choose(results[active]) }
            }} />
          {q.trim() && !results.length && <p className="search-empty">No matches. Try a color word, a hex code, or a tool like "contrast".</p>}
          {results.length > 0 && (
            <ul className="search-list" id={listId} role="listbox" aria-label="Search results">
              {results.map((r, i) => {
                const head = i === 0 || results[i - 1].group !== r.group ? r.group : null
                return (
                  <li key={r.group + r.label} role="presentation">
                    {head && <span className="search-group" aria-hidden="true">{head}</span>}
                    <div id={listId + '-' + i} role="option" aria-selected={i === active} className="search-opt"
                      onMouseEnter={() => setActive(i)} onClick={() => choose(r)}>
                      {r.swatch ? <i style={{ background: r.swatch }} /> : <i className="none" />}
                      <span><b>{r.label}</b>{r.detail && <small>{r.detail}</small>}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
