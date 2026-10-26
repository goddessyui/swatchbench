import { useState } from 'react'
import { useStore, newPal, type SavedPalette } from '../state/store'
import { PaletteCard } from '../components/PaletteCard'

const parseTags = (s: string) => [...new Set(s.split(',').map(t => t.trim().toLowerCase()).filter(Boolean))]

function matches(s: SavedPalette, query: string, tag: string | null) {
  if (tag && !s.tags.includes(tag)) return false
  const q = query.trim().toLowerCase().replace(/^#/, '')
  if (!q) return true
  return s.name.toLowerCase().includes(q) || s.tags.some(t => t.includes(q)) || s.colors.some(c => c.toLowerCase().includes(q))
}

/** Name and tag fields edit locally and save on blur/Enter, so typing doesn't write storage per key. */
function SavedCard({ s }: { s: SavedPalette }) {
  const { updateSaved, deleteSaved } = useStore.getState()
  const [name, setName] = useState(s.name)
  const [tags, setTags] = useState(s.tags.join(', '))
  const pal = { ...newPal(s.colors) }
  return (
    <PaletteCard
      title={<input className="title-input" value={name} aria-label="Palette name" onChange={e => setName(e.target.value)}
        onBlur={() => updateSaved(s.id, { name: name.trim() || 'Palette' })} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />}
      meta={<label className="tags-row">Tags
        <input value={tags} placeholder="e.g. client, warm, logo" aria-label="Tags, separated by commas" onChange={e => setTags(e.target.value)}
          onBlur={() => updateSaved(s.id, { tags: parseTags(tags) })} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      </label>}
      name={s.name} blurb={'Saved ' + new Date(s.at).toLocaleDateString()} pal={pal} showProps
      onChange={p => updateSaved(s.id, { colors: p.colors })}
      actions={<button className="btn tiny ghost" onClick={() => deleteSaved(s.id)}>Delete</button>} />
  )
}

export function SavedTab() {
  const saved = useStore(s => s.saved)
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const allTags = [...new Set(saved.flatMap(s => s.tags))].sort()
  const activeTag = tag && allTags.includes(tag) ? tag : null
  const list = saved.filter(s => matches(s, query, activeTag))
  return (
    <section className="panel" id="tab-saved" role="tabpanel">
      <div className="saved-head">
        <h1 className="display">Saved palettes</h1>
        <label className="field search">
          <span>Search</span>
          <input type="search" id="savedSearch" placeholder="Name, tag or hex" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
      </div>
      {allTags.length > 0 && (
        <div className="tag-filter" id="tagFilter">
          <button className="src" aria-pressed={!activeTag} onClick={() => setTag(null)}>All</button>
          {allTags.map(t => <button key={t} className="src" aria-pressed={activeTag === t} onClick={() => setTag(activeTag === t ? null : t)}>#{t}</button>)}
        </div>
      )}
      <div className="cards" id="savedCards">
        {!saved.length && <p className="empty">No saved palettes yet. Use "Save" on any palette in Harmony, Mood, Image or Preview to keep it here.</p>}
        {saved.length > 0 && !list.length && <p className="empty">No saved palettes match. Try a different name, tag or hex code.</p>}
        {list.map(s => <SavedCard key={s.id} s={s} />)}
      </div>
    </section>
  )
}
