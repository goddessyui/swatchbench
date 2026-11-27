import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { useStore, newPal, undoAction, type SavedPalette } from '../state/store'
import { backupJson, MAX_BACKUP_CHARS, MAX_NAME_CHARS, MAX_PALETTES, parseBackup, parseTags } from '../state/backup'
import { download } from '../lib/swatchfiles'
import { PaletteCard } from '../components/PaletteCard'
import { readSwatchFile } from '../lib/swatchimport'
import { mockupAfterEdit } from '../state/helpers'

function matches(s: SavedPalette, query: string, tag: string | null) {
  if (tag && !s.tags.includes(tag)) return false
  const q = query.trim().toLowerCase().replace(/^#/, '')
  if (!q) return true
  return s.name.toLowerCase().includes(q) || s.tags.some(t => t.includes(q)) || s.colors.some(c => c.toLowerCase().includes(q))
}

const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur() }

/** A text field that edits a draft while focused and saves it on blur/Enter, so typing doesn't
    write storage per key. Unfocused it shows the stored value, which another tab may change; a
    visit that changes nothing saves nothing, so it can't write an old value over a newer one. */
function useDraft(stored: string, save: (text: string) => void) {
  const [draft, setDraft] = useState<{ start: string; text: string } | null>(null)
  return {
    value: draft?.text ?? stored,
    onFocus: () => setDraft({ start: stored, text: stored }),
    onChange: (e: ChangeEvent<HTMLInputElement>) => setDraft(d => ({ start: d?.start ?? stored, text: e.target.value })),
    onBlur: () => { if (draft && draft.text !== draft.start) save(draft.text); setDraft(null) },
    onKeyDown: blurOnEnter,
  }
}

function SavedCard({ s }: { s: SavedPalette }) {
  const { updateSaved, deleteSaved, showToast } = useStore.getState()
  const name = useDraft(s.name, text => updateSaved(s.id, { name: text.trim() || 'Palette' }))
  const tags = useDraft(s.tags.join(', '), text => updateSaved(s.id, { tags: parseTags(text) }))
  const pal = newPal(s.colors)
  return (
    <PaletteCard
      title={<input className="title-input" aria-label="Palette name" maxLength={MAX_NAME_CHARS} {...name} />}
      meta={<label className="tags-row">Tags
        <input placeholder="e.g. client, warm, logo" aria-label="Tags, separated by commas" {...tags} />
      </label>}
      name={s.name} blurb={'Saved ' + new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} pal={pal} showProps
      onChange={p => {
        // The same rule as Save: one palette, saved once.
        const twin = useStore.getState().saved.find(o => o.id !== s.id && o.colors.join() === p.colors.join())
        if (twin) { showToast(`That matches ${twin.name}, which is already saved`); return false }
        // Mockups picks that were one of the old colors follow the edit.
        updateSaved(s.id, { colors: p.colors, ...(s.mockup ? { mockup: mockupAfterEdit(s.mockup, s.colors, p.colors) } : {}) })
      }}
      // An edit can't be undone once its palette is deleted (it can again if the delete is undone).
      undoKey={() => useStore.getState().saved.some(o => o.id === s.id)}
      mockup={s.mockup}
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
  const fileRef = useRef<HTMLInputElement>(null)
  const swatchRef = useRef<HTMLInputElement>(null)
  // A Procreate, Adobe, or GIMP swatch file becomes saved palettes, tagged "imported".
  const importSwatches = async (file?: File) => {
    if (!file) return
    try {
      const palettes = await readSwatchFile(file)
      const at = new Date().toISOString()
      const before = new Set(useStore.getState().saved.map(s => s.id))
      const { added, skipped } = useStore.getState().importSaved(palettes.map(p => ({ id: 0, name: p.name, tags: ['imported'], colors: p.colors, at })))
      const plural = (n: number) => `${n} palette${n === 1 ? '' : 's'}`
      if (!added) { showToast('Those colors are already saved'); return }
      // Undo removes just the palettes this import added; redo puts them back.
      const imported = useStore.getState().saved.filter(s => !before.has(s.id))
      const ids = new Set(imported.map(s => s.id))
      const { pushUndo, set } = useStore.getState()
      pushUndo('import of ' + file.name, () => set({ saved: useStore.getState().saved.filter(s => !ids.has(s.id)) }), undefined,
        { redo: () => set({ saved: [...useStore.getState().saved, ...imported.filter(s => !useStore.getState().saved.some(o => o.id === s.id))] }) })
      showToast(`Imported ${plural(added)} from ${file.name}` + (skipped ? `. ${skipped} didn't fit.` : ''), imported[0]?.colors[0], undoAction())
    } catch (e) {
      showToast((e as Error).message)
    }
  }
  const { showToast, importSaved } = useStore.getState()
  const backup = () => {
    download(new Blob([backupJson(saved)], { type: 'application/json' }), `swatchbench-palettes-${new Date().toISOString().slice(0, 10)}.json`)
    showToast(`Backed up ${saved.length} palette${saved.length === 1 ? '' : 's'}`)
    useStore.getState().set({ backupAt: new Date().toISOString() })
  }
  // Palettes saved since the last backup. From three palettes on, Saved says so, with the button.
  const backupAt = useStore(s => s.backupAt)
  const unbacked = saved.filter(p => !backupAt || p.at > backupAt).length
  const restore = async (file?: File) => {
    if (!file) return
    // Checked before reading, so a huge file is never loaded into memory.
    if (file.size > MAX_BACKUP_CHARS) { showToast('That file is too big to be a Swatchbench backup.'); return }
    try {
      const items = parseBackup(await file.text())
      const { added, skipped } = importSaved(items)
      const plural = (n: number) => `${n} palette${n === 1 ? '' : 's'}`
      const full = `${skipped} didn't fit: Saved holds up to ${MAX_PALETTES}.`
      showToast(skipped ? `Restored ${plural(added)}. ${full}`
        : added ? `Restored ${plural(added)}` : 'Those palettes are already saved')
    } catch (e) {
      showToast((e as Error).message)
    }
  }
  return (
    <section className="panel" id="tab-saved">
      <header className="page-head">
        <div className="page-head-row">
          <hgroup className="page-title">
            <h1 className="display">Saved palettes</h1>
            <p className="lede">They live in this browser only. Clearing your browsing data removes them, and Safari (every browser on iPhone and iPad) can remove them after about seven days of use without a visit, unless Swatchbench is on your Home Screen. Back them up now and then.</p>
          </hgroup>
          <div className="saved-tools">
            <label className="field inline search">
              <span className="sr-only">Search</span>
              <input type="search" id="savedSearch" placeholder="Name, tag, or hex" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            <button className="btn ghost" onClick={saved.length ? backup : () => showToast('Nothing to back up yet. Save a palette first.')}>Back up all</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>Restore from backup</button>
            <button className="btn ghost" id="importSwatches" title="Open a palette from Procreate (.swatches), Adobe, Affinity, or Clip Studio (.ase), or GIMP, Krita, or Aseprite (.gpl)" onClick={() => swatchRef.current?.click()}>Import swatch file</button>
            <input ref={swatchRef} type="file" accept=".swatches,.ase,.gpl" hidden aria-label="Swatch file"
              onChange={e => { void importSwatches(e.target.files?.[0]); e.target.value = '' }} />
            <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Backup file"
              onChange={e => { restore(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>
      </header>
      {saved.length >= 3 && unbacked > 0 && (
        <div className="backup-note" role="note">
          <p>{unbacked === saved.length ? `None of your ${saved.length} palettes are` : `${unbacked} of your ${saved.length} palettes aren't`} in a backup yet.</p>
          <button type="button" className="btn" onClick={backup}>Back up all</button>
        </div>
      )}
      {allTags.length > 0 && (
        <div className="tag-filter" id="tagFilter">
          <button className="pill" aria-pressed={!activeTag} onClick={() => setTag(null)}>All</button>
          {allTags.map(t => <button key={t} className="pill" aria-pressed={activeTag === t} onClick={() => setTag(activeTag === t ? null : t)}>#{t}</button>)}
        </div>
      )}
      {!saved.length && (
        <div className="empty-saved">
          <div className="ghost-row" aria-hidden="true">
            {[4, 3, 5].map((n, k) => <div className="ghost-strip" key={k}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>)}
          </div>
          <p className="empty">Nothing saved yet. Press <b>Save</b> on any palette in Color wheel, Mood, Image, or Mockups.</p>
        </div>
      )}
      <div className="cards three" id="savedCards">
        {saved.length > 0 && !list.length && <p className="empty">No saved palettes match. Try a different name, tag, or hex code.</p>}
        {list.map(s => <SavedCard key={s.id} s={s} />)}
      </div>
    </section>
  )
}
