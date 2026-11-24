/* A role pill on the Mockups tab and the panel it opens: the current color with a hex field and
   the full color picker, then swatches (Auto, the palette, and preset neutrals), each with how
   it reads against the role's partner color. Hovering or arrowing over a swatch previews it on
   the mockup; a click or Enter keeps it (one undo step); Esc or a click outside cancels. */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import * as Color from '../lib/color'
import type { Hex } from '../lib/color'
import type { Roles } from '../lib/theory'
import { neutralName } from '../lib/neutrals'
import { GLOSSARY } from '../lib/glossary'
import { roleCheck, roleGrade, typedHex } from '../state/helpers'
import type { RoleKey } from '../state/store'
import { ColorInput } from './ColorInput'

const COLS = 4

interface Props {
  role: RoleKey
  label: string
  /** The roles as they stand (with any manual picks), for the readability checks. */
  roles: Roles
  /** What the role would be without a manual pick. */
  auto: Hex
  palette: Hex[]
  /** Preset neutrals for this role, if it is a background or text role. */
  neutrals: Hex[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onPreview: (hex: Hex | null) => void
  onCommit: (hex: Hex) => void
  onAuto: () => void
}

const nameOf = (h: Hex) => neutralName(h) ?? Color.describe(h)

export function RolePicker({ role, label, roles, auto, palette, neutrals, open, onOpenChange, onPreview, onCommit, onAuto }: Props) {
  const value = roles[role]
  const pillRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const [align, setAlign] = useState<'left' | 'right'>('left')
  const now = roleCheck(role, value, roles)
  const fails = roleGrade(now) === 'Fails'
  const id = 'rolePop-' + role

  const close = (refocus: boolean) => {
    onPreview(null)
    setHexDraft(null)
    onOpenChange(false)
    if (refocus) pillRef.current?.focus()
  }
  const keep = (hex: Hex) => { onPreview(null); setHexDraft(null); onOpenChange(false); onCommit(hex); pillRef.current?.focus() }
  // The outside-click listener lives across renders; it calls the latest close.
  const closeRef = useRef(close)
  useEffect(() => { closeRef.current = close })

  // On open: focus the current color (or the first swatch), and keep the panel inside the row.
  useEffect(() => {
    if (!open) return
    const pill = pillRef.current, row = pill?.closest('.roles')
    if (pill && row) setAlign(pill.getBoundingClientRect().left + 380 > row.getBoundingClientRect().right ? 'right' : 'left')
    const pop = popRef.current
    ;(pop?.querySelector<HTMLElement>('.rp-sw[aria-checked="true"]') ?? pop?.querySelector<HTMLElement>('.rp-sw'))?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !pillRef.current?.contains(t)) closeRef.current(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onPopKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) }
  }
  const onSwatchKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const all = [...(popRef.current?.querySelectorAll<HTMLButtonElement>('.rp-sw') ?? [])]
    const i = all.indexOf(e.currentTarget)
    const next = ({ ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + COLS, ArrowUp: i - COLS, Home: 0, End: all.length - 1 } as Record<string, number>)[e.key]
    if (next === undefined) return
    e.preventDefault()
    all[Math.max(0, Math.min(all.length - 1, next))]?.focus()
  }

  const swatch = (hex: Hex, tag?: string) => {
    const ck = roleCheck(role, hex, roles), grade = roleGrade(ck)
    return (
      <button key={hex + (tag ?? '')} type="button" className="rp-sw" role="radio" aria-checked={hex === value}
        aria-label={`${hex}, ${nameOf(hex)}${tag ? ', ' + tag : ''}. ${grade}, ${Color.formatRatio(ck.ratio, 1)} to 1 against ${ck.against}`}
        onMouseEnter={() => onPreview(hex)} onMouseLeave={e => { if (document.activeElement !== e.currentTarget) onPreview(null) }}
        onFocus={() => onPreview(hex)} onClick={() => keep(hex)} onKeyDown={onSwatchKey}>
        <i style={{ background: hex }}>{tag && <em>{tag}</em>}</i>
        <span className="rp-name">{nameOf(hex)}</span>
        <span className={'rp-badge' + (grade === 'Fails' ? ' fail' : '')}>{grade} {Color.formatRatio(ck.ratio, 1)}</span>
      </button>
    )
  }

  const fromPalette = [...new Set(palette)].filter(h => h !== auto)
  const presets = [...new Set(neutrals)].filter(h => h !== auto && !fromPalette.includes(h))
  const typed = hexDraft === null ? null : typedHex(hexDraft, true)

  return (
    <div className="role" data-role={role}>
      <button ref={pillRef} type="button" className="role-pill" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        data-hex={value} onClick={() => (open ? close(false) : onOpenChange(true))}>
        <i style={{ background: value }} />{label}<span className="mono role-hex">{value}</span>
        {fails && <span className="role-flag">Fails</span>}
      </button>
      {open && (
        <div ref={popRef} id={id} className="rp" data-align={align} role="dialog" aria-label={label + ' color'} onKeyDown={onPopKey}>
          <div className="rp-now">
            <span className="rp-big" style={{ background: value }}>
              <ColorInput value={value} label={'Any color for ' + label} onDraft={h => onPreview(h)} onCommit={keep} />
            </span>
            <div className="rp-now-text">
              <b>{label}</b>
              <span className="rp-what">{GLOSSARY[role].plain}</span>
              <span className="rp-now-name">{neutralName(value) ? neutralName(value) + ', ' : ''}{Color.describe(value)}</span>
              <span className="rp-now-check">{roleGrade(now)} {Color.formatRatio(now.ratio)}:1 against {now.against}</span>
              <div className="rp-hexrow">
                <input className="mono" value={hexDraft ?? value} aria-label={'Hex for ' + label} spellCheck={false} autoComplete="off"
                  aria-invalid={hexDraft !== null && !typed ? true : undefined}
                  onChange={e => { setHexDraft(e.target.value); const h = typedHex(e.target.value, false); onPreview(h) }}
                  onKeyDown={e => { if (e.key === 'Enter' && typed) { e.preventDefault(); keep(typed) } }} />
                <label className="rp-any link">Any color…<ColorInput value={value} label={'Open the color picker for ' + label} onDraft={h => onPreview(h)} onCommit={keep} /></label>
              </div>
            </div>
          </div>

          <div className="rp-group">
            <h3>Suggested and your palette</h3>
            <p className="rp-cap">Auto is your primary's hue at a set lightness. The rest are the colors at the top of this tab.</p>
            <div className="rp-grid" role="radiogroup" aria-label="Suggested and palette colors">
              {swatch(auto, 'Auto')}
              {fromPalette.map(h => swatch(h))}
            </div>
          </div>

          {presets.length > 0 && (
            <div className="rp-group">
              <h3>Neutrals</h3>
              <p className="rp-cap">Common white and black alternatives: warm, neutral, cool, and pure (Tailwind, Pantone, Material).</p>
              <div className="rp-grid" role="radiogroup" aria-label="Neutral colors">{presets.map(h => swatch(h))}</div>
            </div>
          )}

          <details className="rp-legend">
            <summary>What do AAA, AA, and Fails mean?</summary>
            <p>Each badge says how easy it is to read this color against {now.against.split(',')[0]}.</p>
            <dl>
              <dt>AAA</dt><dd>Easy for almost everyone to read.</dd>
              <dt>AA</dt><dd>Readable for most people. The usual minimum for websites.</dd>
              <dt>Fails</dt><dd>Too faint. Many people will struggle, especially on a phone in sunlight or with weaker eyesight.</dd>
            </dl>
            <p>The number compares how light the two colors are: 1 means the same, 21 is black on white. AA needs 4.5 (3 for borders and big text), AAA needs 7. These levels come from WCAG 2.2, the web's accessibility guidelines from the W3C.</p>
          </details>

          <div className="rp-foot">
            <button type="button" className="link" onClick={() => { onPreview(null); onOpenChange(false); onAuto(); pillRef.current?.focus() }}>Back to auto</button>
            <span>Badges: readability against {now.against.split(',')[0]}</span>
          </div>
        </div>
      )}
    </div>
  )
}
