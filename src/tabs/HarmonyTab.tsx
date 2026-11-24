import { useEffect, useMemo, useRef, useState } from 'react'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import type { Hex } from '../lib/color'
import type { ModelId } from '../lib/theory'
import { useShallow } from 'zustand/react/shallow'
import { useStore, newPal, type Pal } from '../state/store'
import { typedHex } from '../state/helpers'
import { PaletteCard } from '../components/PaletteCard'
import { ColorInput } from '../components/ColorInput'
import { Term } from '../components/Term'
import { SCHEME_TERM } from '../lib/glossary'
import { Tip } from '../components/Tip'
import { WhyLink } from '../components/WhyLink'
import { useMedia, PHONE } from '../components/useMedia'
import { copy } from '../state/helpers'
import { cmykText } from '../lib/print'

/** Whether this browser can pick a color from anywhere on the screen (Chrome and Edge on computers). */
const canPickFromScreen = typeof window !== 'undefined' && 'EyeDropper' in window

const MODEL_HINTS: Record<ModelId, string> = {
  ryb: "The painter's wheel. Red↔green, blue↔orange, and yellow↔violet are complements: the pairs artists have been taught for centuries.",
  oklch: 'Rotates hue at constant perceived lightness, so every color carries the same visual weight.',
  hsl: "The wheel most screen tools use. Fast, but blue↔yellow complements and lightness steps aren't perceptually even.",
}

function Wheel({ colors, base, model, schemeName, onHue }: { colors: Hex[]; base: Hex; model: ModelId; schemeName: string; onHue: (angle: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ground = useStore(s => s.ground + s.groundCustom)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const wheel = ref.current
    const ctx = wheel?.getContext('2d')
    if (!wheel || !ctx) return
    const ringColor = (angle: number) => {
      if (model === 'oklch') return Color.oklchToHex(0.72, 0.15, angle)
      const h = model === 'ryb' ? Theory.rybToHue(angle) : angle
      return Color.hslToHex({ h, s: 0.85, l: 0.55 })
    }
    // Measures are designed for a 256px canvas and scale with the real one.
    const W = wheel.width, k = W / 256, c = W / 2, rOut = W / 2 - 8 * k, rIn = rOut - 30 * k
    ctx.clearRect(0, 0, W, W)
    for (let a = 0; a < 360; a++) {
      const a0 = (a - 90 - 0.6) * Math.PI / 180, a1 = (a - 90 + 1.6) * Math.PI / 180
      ctx.beginPath(); ctx.arc(c, c, rOut, a0, a1); ctx.arc(c, c, rIn, a1, a0, true); ctx.closePath()
      ctx.fillStyle = ringColor(a); ctx.fill()
    }
    ctx.beginPath(); ctx.arc(c, c, rIn - 12 * k, 0, Math.PI * 2); ctx.fillStyle = base; ctx.fill()
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()
    const rMid = (rOut + rIn) / 2
    const pts = colors.map(hex => {
      const ang = (Theory.wheelAngle(hex, model) - 90) * Math.PI / 180
      return { hex, x: c + Math.cos(ang) * rMid, y: c + Math.sin(ang) * rMid, isBase: hex === base }
    })
    if (pts.length > 1) {
      ctx.beginPath()
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      if (pts.length > 2) ctx.closePath()
      ctx.strokeStyle = ink; ctx.lineWidth = 2 * k; ctx.setLineDash([4 * k, 4 * k]); ctx.stroke(); ctx.setLineDash([])
    }
    // The base color is the handle: bigger, a thicker ring, and a grip dot in the middle, so it
    // reads as the thing you hold. It grows a little while held.
    for (const p of pts) {
      const r = p.isBase ? (held ? 17 : 15) : 8
      ctx.beginPath(); ctx.arc(p.x, p.y, r * k, 0, Math.PI * 2)
      ctx.fillStyle = p.hex; ctx.fill()
      ctx.lineWidth = (p.isBase ? 4.5 : 3) * k; ctx.strokeStyle = '#fff'; ctx.stroke()
      ctx.lineWidth = 1 * k; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke()
      if (p.isBase) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.5 * k, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'; ctx.fill()
        ctx.lineWidth = 1 * k; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke()
      }
    }
  }, [colors, base, model, ground, held])

  const dragging = useRef(false)
  const angleAt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2
    return Color.mod(Math.atan2(x, -y) * 180 / Math.PI, 360)
  }
  return (
    <div className="wheel-wrap">
      <canvas id="wheel" ref={ref} width={480} height={480} tabIndex={0} role="slider" aria-describedby="wheelHint" title="Drag the ring, or use the arrow keys, to change hue"
        aria-label="Hue of the base color" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(Theory.wheelAngle(base, model)) % 360}
        aria-valuetext={`${Color.describe(base)}, ${Math.round(Theory.wheelAngle(base, model)) % 360} degrees`}
        // Keyboard: arrow keys turn the wheel 5 degrees, 15 with Shift (guide §16: everything works by keyboard).
        onKeyDown={e => {
          const step = e.shiftKey ? 15 : 5
          const d = ({ ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step } as Record<string, number>)[e.key]
          if (d === undefined) return
          e.preventDefault()
          onHue(Color.mod(Theory.wheelAngle(base, model) + d, 360))
        }}
        onPointerDown={e => { dragging.current = true; setHeld(true); e.currentTarget.setPointerCapture(e.pointerId); onHue(angleAt(e)) }}
        onPointerMove={e => { if (dragging.current) onHue(angleAt(e)) }}
        // A cancelled pointer (the browser took over the gesture) ends the drag too.
        onPointerUp={() => { dragging.current = false; setHeld(false) }} onPointerCancel={() => { dragging.current = false; setHeld(false) }} />
      {/* Seen by everyone: the canvas alone doesn't say it moves, and a touch screen has no grab cursor. */}
      <p className="hint wheel-cap" aria-hidden="true">Drag the ring to change the color</p>
      <p className="sr-only" id="wheelHint">{schemeName} · {Theory.MODELS[model]}. Drag the ring, or use the arrow keys, to change hue.</p>
    </div>
  )
}

/** A scheme card keeps its own editable copy, reset whenever the generated colors change. */
function SchemeCard({ id, name, blurb, colors, base, onFocus }: { id: string; name: string; blurb: string; colors: Hex[]; base: Hex; onFocus: () => void }) {
  const key = colors.join()
  const [state, setState] = useState<{ key: string; pal: Pal }>({ key, pal: newPal(colors) })
  const pal = state.key === key ? state.pal : newPal(colors)
  // Undo of an edit only applies while the card still shows the scheme that was edited.
  const keyRef = useRef(key)
  useEffect(() => { keyRef.current = key })
  const title = SCHEME_TERM[id] ? <h2 className="card-title"><Term id={SCHEME_TERM[id]}>{name}</Term></h2> : name
  return <PaletteCard title={title} name={`${name} · ${base}`} blurb={blurb} pal={pal} showProps onChange={p => setState({ key, pal: p })}
    undoKey={() => keyRef.current} onActivate={onFocus} />
}

export function HarmonyTab({ onShowEntry }: { onShowEntry: (id: string) => void }) {
  const { base, model, vary, sort, focusScheme, set } = useStore(useShallow(s => ({ base: s.base, model: s.model, vary: s.vary, sort: s.sort, focusScheme: s.focusScheme, set: s.set })))
  const [moreValues, setMoreValues] = useState(false)
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const schemes = useMemo(() => {
    const list = Theory.SCHEMES.map(s => {
      const colors = Theory.buildScheme(base, s.id, model, { vary })
      return { s, colors, score: Theory.paletteScore(colors) }
    })
    return sort === 'harmony' ? [...list].sort((a, b) => b.score - a.score) : list
  }, [base, model, vary, sort])
  const focused = schemes.find(x => x.s.id === focusScheme) ?? schemes[0]
  // Chrome and Edge on computers can pick a color from anywhere on the screen (the EyeDropper API).
  // Elsewhere the button isn't shown. Canceling the pick (Esc) leaves the base color as it was.
  const pickFromScreen = async () => {
    try {
      const picked = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open()
      const hex = Color.normalizeHex(picked.sRGBHex)
      if (hex) setBase(hex)
    } catch { /* canceled */ }
  }
  // On phones Sort joins the wheel settings below the wheel, beside Wheel, rather than leading the page.
  const phone = useMedia(PHONE)
  const sortField = (
    <label className="field inline">Sort
      <select value={sort} onChange={e => set({ sort: e.target.value as 'classic' | 'harmony' })}>
        <option value="classic">Classic order</option>
        <option value="harmony">Most harmonious first</option>
      </select>
    </label>
  )
  // The base color's values copy in CSS syntax.
  const val = (format: Color.ColorFormat, shown: string) => {
    const css = Color.formatColor(base, format)
    return <button type="button" className="readout-copy" title={'Copy ' + css} aria-label={shown + ', copy ' + css} onClick={() => copy(css, base)}>{shown}</button>
  }

  const [hexInvalid, setHexInvalid] = useState(false)
  // A new base color goes to Preview as the scheme the wheel shows.
  const changeBase = (hex: Hex) => {
    // Leaving the hex field re-sends the color it shows; that isn't a new pick.
    if (hex === useStore.getState().base) return
    set({ base: hex })
    useStore.getState().offerPreview(Theory.buildScheme(hex, focused.s.id, model, { vary }))
  }
  // Anything but the hex field (wheel, picker, Random) replaces whatever was typed there.
  const setBase = (hex: Hex | null) => { if (hex) { changeBase(hex); setHexDraft(null); setHexInvalid(false) } }
  // Enter or leaving the field: accept a 3- or 6-digit code, or keep the text and say what's wrong.
  const finishHex = () => {
    if (hexDraft === null) return
    const hex = typedHex(hexDraft, true)
    if (hex) setBase(hex)
    else setHexInvalid(true)
  }
  const onHue = (angle: number) => {
    if (model === 'oklch') {
      const { L, C } = Color.hexToOklch(base)
      setBase(Color.oklchToHex(L, Math.max(C, 0.04), angle))
    } else {
      const { s, l } = Color.hexToHsl(base)
      setBase(Color.hslToHex({ h: model === 'ryb' ? Theory.rybToHue(angle) : angle, s: Math.max(s, 0.2), l }))
    }
  }
  const { r, g, b } = Color.hexToRgb(base)!, hsl = Color.hexToHsl(base), ok = Color.hexToOklch(base)
  const pct = (v: number) => Math.round(v * 100) + '%'
  const name = Color.describe(base)

  return (
    <section className="panel" id="tab-harmony">
      <header className="page-head">
        <div className="page-head-row">
          <h1 className="display">Schemes for {name}</h1>
          {!phone && sortField}
        </div>
      </header>
      <Tip id="harmony" />
      <div className="base-area">
      <div className="base-strip">
        <label className="base-chip" style={{ background: base }}>
          <ColorInput value={base} label="Pick a base color" onDraft={setBase} onCommit={setBase} />
        </label>
        <div className="base-hex">
          <label className="field">
            <span className="sr-only">Hex</span>
            <input className="mono" value={hexDraft ?? base} spellCheck={false} autoComplete="off"
              aria-invalid={hexInvalid || undefined} aria-describedby={hexInvalid ? 'hexHint' : undefined}
              onChange={e => { setHexDraft(e.target.value); setHexInvalid(false); const h = typedHex(e.target.value, false); if (h) changeBase(h) }}
              onKeyDown={e => { if (e.key === 'Enter') finishHex() }}
              onBlur={finishHex} />
          </label>
          <button className="btn ghost" onClick={() => setBase(Color.oklchToHex(0.45 + Math.random() * 0.35, 0.06 + Math.random() * 0.14, Math.random() * 360))}>Random</button>
          {canPickFromScreen && <button className="btn ghost" id="pickFromScreen" title="Pick any color on your screen, in this window or another" onClick={pickFromScreen}>Pick from screen</button>}
        </div>
        <dl className="readout mono" id="baseValues" data-open={moreValues}>
          <div className="extra"><dt><Term id="rgb">RGB</Term></dt><dd>{val('rgb', [r, g, b].map(v => Math.round(v * 255)).join(' '))}</dd></div>
          <div><dt><Term id="oklch">OKLCH</Term></dt><dd>{val('oklch', `${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${Math.round(ok.H)}°`)}</dd></div>
          <div><dt><Term id="contrast">On white</Term></dt><dd>{Color.formatRatio(Color.contrast(base, '#FFFFFF'))}:1</dd></div>
          <div className="extra"><dt><Term id="hsl">HSL</Term></dt><dd>{val('hsl', `${Math.round(hsl.h)}° ${pct(hsl.s)} ${pct(hsl.l)}`)}</dd></div>
          <div className="extra"><dt>CMYK ≈</dt><dd><button type="button" className="readout-copy" title="Approximate, without a printer profile. Click to copy" aria-label={cmykText(base) + ', approximate, copy'} onClick={() => copy(cmykText(base), base)}>{cmykText(base)}</button></dd></div>
          <div className="extra"><dt><Term id="contrast">On black</Term></dt><dd>{Color.formatRatio(Color.contrast(base, '#000000'))}:1</dd></div>
        </dl>
        <button className="btn tiny ghost more-values" aria-expanded={moreValues} aria-controls="baseValues" onClick={() => setMoreValues(o => !o)}>
          Values
        </button>
      </div>
      <p className="hint" id="hexHint" hidden={!hexInvalid}>Use 3 or 6 hex digits, like #2F6FB0.</p>
      <div className="base-opts">
        <div className="field inline">
          <Term id="wheel">Wheel</Term>
          <select aria-label="Wheel" value={model} onChange={e => set({ model: e.target.value as ModelId })}>
            {Object.entries(Theory.MODELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {phone && sortField}
        {/* The words open their definition, so the box carries its own name. */}
        <span className="check">
          <input type="checkbox" checked={vary} aria-label="Vary lightness" aria-describedby="varyHint" onChange={e => set({ vary: e.target.checked })} />
          <Term id="vary">Vary lightness</Term>
          <span className="sr-only" id="varyHint">Hues at one lightness have no light–dark contrast, which lowers harmony in the studies. Turn this off to see the pure scheme.</span>
        </span>
        <p className="hint">{MODEL_HINTS[model]} <WhyLink id={model} onShowEntry={onShowEntry}>About this wheel</WhyLink></p>
      </div>
      <Wheel colors={focused.colors} base={base} model={model} schemeName={focused.s.name} onHue={onHue} />
      </div>
      <div className="cards two" id="schemeCards">
        {schemes.map(({ s, colors }) => (
          <SchemeCard key={s.id} id={s.id} name={s.name} blurb={s.blurb} colors={colors} base={base} onFocus={() => { if (focusScheme !== s.id) set({ focusScheme: s.id }) }} />
        ))}
      </div>
    </section>
  )
}
