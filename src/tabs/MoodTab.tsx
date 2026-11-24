import { useEffect, useMemo, useRef, useState } from 'react'
import * as Moods from '../lib/moods'
import { printable } from '../lib/print'
import * as Theory from '../lib/theory'
import type { LIBRARY as LibraryList } from '../lib/library'
import type { Hex } from '../lib/color'
import type { MoodId } from '../lib/moods'
import { useStore, newPal, clonePal, undoAction, type Pal } from '../state/store'
import { PaletteCard } from '../components/PaletteCard'
import { Term } from '../components/Term'
import { SCHEME_TERM } from '../lib/glossary'
import { Tip } from '../components/Tip'

/** Print-safe swaps each unlocked color for its nearest printable version (lib/print.ts). */
const forPrint = (colors: Hex[], locked: boolean[] = []) =>
  (useStore.getState().printSafe ? colors.map((c, i) => (locked[i] ? c : printable(c))) : colors)
const generatePals = (mood: MoodId, seed: number, anchor: Hex | null): Pal[] =>
  Moods.generate(mood, { seed, count: 6, anchor }).map(r => newPal(forPrint(r.colors), r.scheme))

/** Each new set of palettes gets a number never used before, so undo steps from an earlier set
    can tell they no longer apply (see moodGen in the store). */
let lastGen = 0
const nextGen = () => ++lastGen

const schemeName = (id?: string) => (Theory.SCHEMES.find(s => s.id === id)?.name ?? id ?? '').toLowerCase()

export function MoodTab({ onShowEntry }: { onShowEntry: (id: string) => void }) {
  // The source titles come from the Theory library, which loads on its own (it's large).
  const [library, setLibrary] = useState<typeof LibraryList | null>(null)
  useEffect(() => { import('../lib/library').then(m => setLibrary(m.LIBRARY)) }, [])
  const mood = useStore(s => s.mood)
  const seed = useStore(s => s.seed)
  const anchorOn = useStore(s => s.anchor)
  const base = useStore(s => s.base)
  const moodPals = useStore(s => s.moodPals)
  const { set, pushUndo, showToast, offerPreview } = useStore.getState()
  const anchor = anchorOn ? base : null
  const rerolls = useRef(0)

  // Regenerate when the mood, the anchor setting or (while anchored) the base color changes.
  const printSafe = useStore(s => s.printSafe)
  const genKey = `${mood}|${anchor ?? ''}|${printSafe}`
  const lastKey = useRef<string | null>(null)
  useEffect(() => {
    if (lastKey.current === genKey && moodPals) return
    lastKey.current = genKey
    set({ moodPals: generatePals(mood, useStore.getState().seed, anchor), moodGen: nextGen() })
  }, [genKey, moodPals, mood, anchor, set])

  const dots = useMemo(() => Object.fromEntries(Moods.MOODS.map(m => [m.id, Moods.generate(m.id, { seed: 3, count: 1 })[0].colors.slice(0, 3)])), [])
  const current = Moods.MOODS.find(m => m.id === mood)!

  // Shuffle replaces palettes with nothing locked and rerolls the unlocked colors of the rest.
  const shuffle = () => {
    const before = moodPals?.map(clonePal) ?? null
    const seedBefore = seed, genBefore = useStore.getState().moodGen, gen = nextGen()
    // Only while these shuffled palettes are still showing: after a new mood, restoring them
    // would show the old mood's palettes under the new mood's name.
    const nextSeed = seed + 1
    const fresh = generatePals(mood, nextSeed, anchor).map((p, i) => {
      const old = moodPals?.[i]
      if (old && old.locked.some(Boolean)) {
        return { ...clonePal(old), colors: forPrint(Moods.reroll(mood, old.colors, old.locked, { seed: nextSeed * 31 + i, anchor }), old.locked) }
      }
      return p
    })
    // Redo only while the palettes from before the shuffle are back on screen.
    pushUndo('shuffle', () => set({ moodPals: before, seed: seedBefore, moodGen: genBefore }), () => useStore.getState().moodGen === gen,
      { redo: () => set({ moodPals: fresh, seed: nextSeed, moodGen: gen }), valid: () => useStore.getState().moodGen === genBefore })
    set({ moodGen: gen, seed: nextSeed, moodPals: fresh })
    // Preview gets the first palette, the one at the top of the list.
    if (fresh.length) offerPreview(fresh[0].colors)
    showToast('Shuffled', undefined, undoAction())
  }
  // Space shuffles (as in Coolors), but only on this tab and only when nothing that uses Space
  // itself has focus: buttons, checkboxes, fields, menus and open dialogs keep their own behavior.
  const shuffleRef = useRef(shuffle)
  useEffect(() => { shuffleRef.current = shuffle })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const { tab, info } = useStore.getState()
      if (tab !== 'mood' || info || document.querySelector('dialog[open]')) return
      const t = e.target as HTMLElement
      if (t.closest('button, a, input, select, textarea, summary, [contenteditable], [role="tab"], [role="radio"], [role="slider"]')) return
      e.preventDefault()
      shuffleRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  const moodGenNow = () => useStore.getState().moodGen
  const updatePal = (i: number, pal: Pal) => {
    const pals = useStore.getState().moodPals
    if (!pals) return
    set({ moodPals: pals.map((p, k) => (k === i ? pal : p)) })
  }

  return (
    <section className="panel" id="tab-mood">
      <header className="page-head">
        <h1 className="display">What should it feel like?</h1>
        <div className="mood-list" role="radiogroup" aria-label="Mood">
          {Moods.MOODS.map(m => (
            <button key={m.id} className="pill" role="radio" aria-checked={m.id === mood} onClick={() => {
              set({ mood: m.id, seed: 1 })
              // The same first palette the new mood's list will show.
              if (m.id !== mood) offerPreview(generatePals(m.id, 1, anchor)[0].colors)
            }}>
              <span className="mood-dots" aria-hidden="true">{dots[m.id].map((c, i) => <i key={i} style={{ background: c }} />)}</span>
              {m.name}
            </button>
          ))}
        </div>
      </header>
      <Tip id="mood" />
      <div className="tool-row">
        <button className="btn" id="shuffleMood" onClick={shuffle} aria-keyshortcuts="Space">Shuffle</button>
        <span className="hint shortcut-hint">or press <kbd>Space</kbd></span>
        <label className="check">
          <input type="checkbox" checked={anchorOn} onChange={e => set({ anchor: e.target.checked })} />
          <span>Build around my color</span>
          <span className="mini-chip" style={{ background: base }} />
        </label>
        <label className="check" title="Only colors likely to print well on coated paper (an estimate)">
          <input type="checkbox" id="printSafe" checked={printSafe} onChange={e => set({ printSafe: e.target.checked })} />
          <span>Print-safe colors</span>
        </label>
      </div>
      <div className="cards three" id="moodCards">
        {(moodPals ?? []).map((pal, i) => (
          <PaletteCard key={`${mood}-${seed}-${i}`} allowChroma={Math.max(current.c[1], current.accent?.c[1] ?? 0)} title={`${current.name} ${i + 1}`} name={current.name} blurb={<>Structure: {pal.scheme && SCHEME_TERM[pal.scheme] ? <Term id={SCHEME_TERM[pal.scheme]}>{schemeName(pal.scheme)}</Term> : schemeName(pal.scheme)}.</>}
            pal={pal} showPad onChange={p => updatePal(i, p)} undoKey={moodGenNow}
            onReroll={p => forPrint(Moods.reroll(mood, p.colors, p.locked, { seed: seed * 997 + i * 31 + ++rerolls.current, anchor }), p.locked)}
            moreItems={[{ label: 'Use first color as base', onSelect: () => set({ base: pal.colors[0], tab: 'harmony' }) }]} />
        ))}
      </div>
      <section className="why" aria-labelledby="whyTitle">
        <h2 className="label" id="whyTitle">Why these colors</h2>
        <p><strong>{current.name}. </strong>{current.why}</p>
        <p className="srcs">Sources: {current.src.map(id => {
          const entry = library?.find(x => x.id === id)
          return entry ? <button key={id} className="link" onClick={() => onShowEntry(id)}>{entry.title}</button> : null
        })}</p>
      </section>
    </section>
  )
}
