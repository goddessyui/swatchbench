/* The palette card used by every tab: harmony label, color strip with values inside and copy/edit/lock tools,
   optional emotion bars, and actions (Export and Tints & shades under More). The card is controlled: it renders `pal`
   and reports changes through onChange, recording an undo step for each. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Term } from './Term'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import type { Hex } from '../lib/color'
import { useStore, clonePal, undoAction, type Pal, type MockupSettings } from '../state/store'
import { copy, canShare, sharePalette } from '../state/helpers'
import { cvdClashes, fixCvdClashes } from '../lib/cvd'
import { CopyIcon, EditIcon, LockIcon, UnlockIcon } from './icons'
import { ColorInput } from './ColorInput'
import { MoreMenu, type MoreItem } from './MoreMenu'

interface ChipProps {
  hex: Hex
  locked: boolean
  lockable: boolean
  onEdit: (hex: Hex) => void
  onToggleLock: () => void
  /** Suggested area as a fraction; sets the swatch width and prints a percentage. */
  share?: number
}

function Chip({ hex, locked, lockable, onEdit, onToggleLock, share }: ChipProps) {
  const name = Color.describe(hex)
  // The native picker fires `input` while dragging; commit once on `change` so one pick = one undo step.
  // A draft belongs to the color it started from: if no `change` comes (the pick ended where it
  // began), a later reroll or undo still shows the real color instead of the leftover draft.
  const [draft, setDraft] = useState<{ from: Hex; value: Hex } | null>(null)
  const shown = draft && draft.from === hex ? draft.value : hex
  // "Copied ✓" replaces the hex for a moment, right where the click happened. Only after the
  // clipboard accepted it: a blocked copy keeps the hex and the toast explains.
  const [copiedHex, setCopiedHex] = useState<Hex | null>(null)
  const copied = copiedHex === hex
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // Touch screens have no hover, so a tap opens the swatch's tools (copy, edit, lock) and a tap
  // anywhere else closes them. Closed, the swatch shows its code instead of its buttons.
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])
  const noHover = () => matchMedia('(hover: none)').matches
  const format = useStore(s => s.copyFormat)
  const text = Color.formatColor(hex, format)
  const copyHex = async () => {
    if (await copy(text, hex)) {
      window.clearTimeout(timer.current)
      setCopiedHex(hex)
      timer.current = window.setTimeout(() => setCopiedHex(null), 1200)
    }
  }
  return (
    <div
      ref={ref}
      className={'chip' + (locked ? ' locked' : '') + (copied ? ' copied' : '') + (open ? ' open' : '')}
      style={{ background: shown, color: Color.bestText(shown), ['--chip-bg' as string]: shown, ...(share !== undefined ? { ['--grow' as string]: share } : null) }}
      title={`${hex} · ${name}${share !== undefined ? ` · suggested area ${Math.round(share * 100)}%` : ''}. Click to copy`}
      // Mouse shortcut only: keyboard and screen-reader users get the same action from the
      // Copy button inside, so the swatch itself isn't a (nested) interactive control.
      onClick={() => (noHover() ? setOpen(o => !o) : copyHex())}
      // A screen reader or keyboard reaching a tool opens the swatch, so the tool is visible.
      onFocus={() => { if (noHover()) setOpen(true) }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}
    >
      <div className="chip-tools">
        <button className="chip-tool" title={'Copy ' + text} aria-label={'Copy ' + text} onClick={e => { e.stopPropagation(); copyHex() }}>
          <CopyIcon />
        </button>
        <label className="chip-tool" title="Change this color" onClick={e => e.stopPropagation()}>
          <EditIcon />
          <ColorInput value={hex} label={'Change ' + hex} onDraft={v => setDraft({ from: hex, value: v })} onCommit={v => { setDraft(null); if (v !== hex) onEdit(v) }} />
        </label>
        {lockable && (
          <button
            className="chip-tool" aria-pressed={locked}
            title={locked ? 'Unlock: reroll may replace it' : 'Lock: keep this color when rerolling'}
            aria-label={(locked ? 'Unlock ' : 'Lock ') + hex}
            onClick={e => { e.stopPropagation(); onToggleLock() }}
          >
            {locked ? <LockIcon /> : <UnlockIcon />}
          </button>
        )}
      </div>
      {locked && <span className="chip-lock" role="img" aria-label="Locked"><LockIcon /></span>}
      <span className="chip-label">
        <span className="chip-hex">{copied ? 'Copied ✓' : shown}</span>
        {share !== undefined && <span className="chip-share" aria-hidden="true">{Math.round(share * 100)}%</span>}
      </span>
    </div>
  )
}

function PadBars({ colors }: { colors: Hex[] }) {
  const p = Theory.pad(colors)
  const row = (label: string, v: number) => (
    <>
      <span>{label}</span>
      <span className="track" title={v > 0 ? 'Above average' : 'Below average'}>
        <i style={v >= 0 ? { left: '50%', width: `${v * 50}%` } : { left: `${50 + v * 50}%`, width: `${-v * 50}%` }} />
      </span>
    </>
  )
  return (
    <div className="pad" title="Estimated from brightness and saturation (Valdez & Mehrabian, 1994)">
      {row('Pleasure', p.pleasure)}{row('Arousal', p.arousal)}{row('Dominance', p.dominance)}
      <span className="pad-what"><Term id="pad">What do these mean?</Term></span>
    </div>
  )
}

interface PaletteCardProps {
  title: ReactNode
  /** Mockups settings to restore when Preview opens this palette (saved palettes). */
  mockup?: MockupSettings
  /** Plain-text name used for saving, exporting and undo labels. */
  name: string
  blurb?: ReactNode
  pal: Pal
  /** Return false to refuse a change; nothing is recorded for undo then. */
  onChange: (pal: Pal) => void | boolean
  /** Identifies the palette this card shows right now. An undo step recorded under one key is
      skipped once the key changes (the card shows a different palette), instead of writing
      the old colors into the new one. */
  undoKey?: () => unknown
  /** When given, colors can be locked and the card gets a Reroll button. */
  onReroll?: (pal: Pal) => Hex[]
  meta?: ReactNode
  showProps?: boolean
  showPad?: boolean
  actions?: ReactNode
  /** Extra entries appended to the More menu (keeps the visible actions short on phones). */
  moreItems?: MoreItem[]
  /** Called when the card is hovered or focused. */
  onActivate?: () => void
  /** OKLCH chroma this palette's style calls for (bold moods); saturation up to it isn't scored down. */
  allowChroma?: number
}

export function PaletteCard({ title, name, blurb, pal, onChange, onReroll, meta, showProps, showPad, actions, moreItems, onActivate, allowChroma, undoKey, mockup }: PaletteCardProps) {
  const { pushUndo, showToast, savePalette, openPreview, offerPreview, set } = useStore.getState()
  const ch = Theory.paletteScore(pal.colors, { allowChroma })
  const nLocked = pal.locked.filter(Boolean).length
  const lockable = !!onReroll

  const change = (next: Pal, label: string) => {
    const before = clonePal(pal)
    if (onChange(next) === false) return false
    const key = undoKey?.()
    const same = undoKey && (() => undoKey() === key)
    pushUndo(label, () => onChange(before), same, { redo: () => onChange(clonePal(next)), valid: same })
    offerPreview(next.colors)
    return true
  }
  const edit = (i: number, hex: Hex) => {
    const next = clonePal(pal)
    next.colors[i] = hex
    next.edited = true
    change(next, 'color change in ' + name)
  }
  const toggleLock = (i: number) => {
    const next = clonePal(pal)
    next.locked[i] = !next.locked[i]
    onChange(next)
  }
  const reroll = () => {
    if (!onReroll) return
    const next = clonePal(pal)
    next.colors = onReroll(pal)
    if (!change(next, 'reroll of ' + name)) return
    showToast(nLocked ? `Rerolled, kept ${nLocked} locked` : 'Rerolled', next.colors[0], undoAction())
  }

  const shares = showProps ? Theory.proportions(pal.colors) : undefined
  // Colors that merge for color-blind viewers, with a Fix that moves the least lightness it can.
  const clashes = cvdClashes(pal.colors)
  const clash = clashes.find(c => c.kind === 'red-green') ?? clashes[0]
  const fixClashes = () => {
    const fixed = fixCvdClashes(pal.colors, pal.locked)
    if (fixed.join() === pal.colors.join()) { showToast('No lightness change separates them without moving a locked color. Try a different color.'); return }
    const next = clonePal(pal)
    next.colors = fixed
    next.edited = true
    if (change(next, 'color-blind fix in ' + name)) showToast('Adjusted lightness so the colors stay apart', fixed[0], undoAction())
  }

  return (
    // A click anywhere on the card picks it for Preview. Capture runs before the card's own
    // buttons, so the Preview button's openPreview still has the last word.
    <article className="card" onMouseEnter={onActivate} onFocus={onActivate} onClickCapture={() => offerPreview(pal.colors)}>
      <div className="strip">
        {pal.colors.map((hex, i) => (
          <Chip key={i} hex={hex} share={shares?.[i]} locked={!!pal.locked[i]} lockable={lockable} onEdit={h => edit(i, h)} onToggleLock={() => toggleLock(i)} />
        ))}
      </div>
      {shares && <p className="sr-only">Suggested area: {shares.map(v => Math.round(v * 100) + '%').join(', ')}</p>}
      <div className="card-top">
        <div className="card-head">
          {typeof title === 'string' ? <h2 className="card-title">{title}</h2> : title}
          <span className="score" title="Ou & Luo (2006) pair harmony, lowered for colors more saturated than the palette calls for. Labels are calibrated on 10,743 palettes rated by people (O’Donovan et al., 2011).">
            <Term id="harmony">{Theory.harmonyLabel(ch)}</Term>
          </span>
          <div className="actions">
            <button className="btn tiny ghost" onClick={() => savePalette(pal.colors, name)}>Save</button>
            <button className="btn tiny ghost" onClick={() => openPreview(pal.colors, mockup)}>Preview</button>
            {lockable && (
              <button className="btn tiny ghost" onClick={nLocked === pal.colors.length ? () => showToast('All colors are locked. Unlock one to reroll it.') : reroll}
                title={nLocked ? `Keeps the ${nLocked} locked color${nLocked > 1 ? 's' : ''}` : 'Lock colors you like first to keep them'}>
                {nLocked ? 'Reroll unlocked' : 'Reroll'}
              </button>
            )}
            {actions}
            <MoreMenu
              items={[
                { label: 'Export', onSelect: () => set({ exportDialog: { colors: [...pal.colors], name } }) },
                { label: 'Gradient', title: 'A smooth blend through these colors, with CSS', onSelect: () => set({ gradientDialog: { colors: [...pal.colors] } }) },
                ...(canShare ? [{ label: 'Share', title: "Send this palette's link with your device's share sheet", onSelect: () => { void sharePalette(pal.colors, mockup) } }] : []),
                { label: 'Tints & shades', title: 'Tint and shade scales (50 to 950) for each color', onSelect: () => {
                  const colors = [...new Set(pal.colors)]
                  set({ scalesDialog: { colors, names: colors.map((_, i) => 'color-' + (i + 1)) } })
                } },
                ...(moreItems ?? []),
              ]}
              note={<>Harmony score {(ch >= 0 ? '+' : '') + ch.toFixed(2)}</>} />
          </div>
        </div>
        {meta}
        {clash && (
          <p className="cvd-note">
            <span className="cvd-pair" aria-hidden="true"><i style={{ background: clash.a }} /><i style={{ background: clash.b }} /></span>
            <span>
              <b>{Color.describe(clash.a)}</b> and <b>{Color.describe(clash.b)}</b> look alike with {clash.kind === 'red-green'
                ? <><Term id="cvd">red-green color blindness</Term> (about 1 in 12 men)</>
                : <><Term id="cvd">blue-yellow color blindness</Term> (rare)</>}
              {clashes.length > 1 && `, and ${clashes.length - 1} more ${clashes.length > 2 ? 'pairs' : 'pair'}`}.{' '}
              <button type="button" className="link" onClick={fixClashes}>Fix</button>
            </span>
          </p>
        )}
        {blurb && <p className="card-blurb">{blurb}{pal.edited && ' (edited)'}</p>}
      </div>
      {showPad && <PadBars colors={pal.colors} />}
    </article>
  )
}
