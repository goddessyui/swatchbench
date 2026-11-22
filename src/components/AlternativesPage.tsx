/* "White and black alternatives": two lists. A white alternative is shown as a page background
   with dark text; a black alternative as text on white, and the darkest ones as a dark-mode
   background too. Each sample uses the Mockups primary for its button, says its contrast, and
   can be tried on the Mockups tab (one undo step). */
import * as Color from '../lib/color'
import type { Hex } from '../lib/color'
import { ALTERNATIVES, COLORED_DARKS_NOTE, type Alternative, type AlternativeGroup, type Source } from '../lib/alternatives'
import { currentRoles } from '../state/helpers'
import { useStore, undoAction, type RoleKey } from '../state/store'

const INK: Hex = '#1C1917', PAPER: Hex = '#F5F5F4'
const shift = (hex: Hex, dL: number) => { const { L, C, H } = Color.hexToOklch(hex); return Color.oklchToHex(Math.min(1, Math.max(0, L + dL)), C, H) }
const grade = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : 'Fails')

function Card({ bg, text, primary }: { bg: Hex; text: Hex; primary: Hex }) {
  return (
    <div className="alt-mock" style={{ background: bg, color: text }}>
      <b>Book a table for tonight</b>
      <span>Fresh pasta, natural wine, and a window seat.</span>
      <i style={{ background: primary, color: Color.bestText(primary) }}>Reserve</i>
    </div>
  )
}

const Sources = ({ list }: { list: Source[] }) => (
  <span className="alt-src">Source: {list.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></span>)}</span>
)

function Sample({ a, kind, primary }: { a: Alternative; kind: AlternativeGroup['id']; primary: Hex }) {
  const asText = Color.contrast(a.hex, kind === 'white' ? INK : '#FFFFFF')
  const tryIt = (dark: boolean) => {
    const { preview, pushUndo, set, showToast } = useStore.getState()
    const before = preview
    const roles: Partial<Record<RoleKey, Hex>> = kind === 'white'
      ? { bg: a.hex, surface: shift(a.hex, -0.03), text: INK, muted: '#57534E' }
      : dark ? { bg: a.hex, surface: shift(a.hex, 0.06), text: PAPER, muted: '#A8A29E' } : { text: a.hex }
    pushUndo('trying ' + a.name, () => useStore.setState({ preview: before }))
    useStore.setState({ preview: { ...preview, theme: kind === 'white' || !dark ? 'light' : 'dark', overrides: { ...preview.overrides, ...roles } } })
    set({ tab: 'preview' })
    showToast(`Trying ${a.name} in Mockups`, a.hex, undoAction())
  }
  return (
    <article className="alt">
      <div className="alt-mocks" aria-hidden="true">
        {kind === 'white' ? <Card bg={a.hex} text={INK} primary={primary} /> : <>
          <Card bg="#FFFFFF" text={a.hex} primary={primary} />
          {a.darkBg && <Card bg={a.hex} text={PAPER} primary={primary} />}
        </>}
      </div>
      <div className="alt-meta">
        <h3>{a.name}</h3>
        <p className="mono">{a.hex} · {kind === 'white' ? `dark text on it ${asText.toFixed(1)}:1` : `as text on white ${asText.toFixed(1)}:1`} {grade(asText)}</p>
        <p>{a.note}</p>
        <Sources list={a.sources} />
        <div className="alt-try">
          {kind === 'white' || !a.darkBg
            ? <button type="button" className="btn ghost" onClick={() => tryIt(false)}>Try in Mockups</button>
            : <>
              <button type="button" className="btn ghost" onClick={() => tryIt(false)}>Try as text</button>
              <button type="button" className="btn ghost" onClick={() => tryIt(true)}>Try as dark mode</button>
            </>}
        </div>
      </div>
    </article>
  )
}

export function AlternativesPage() {
  const primary = useStore(s => currentRoles(s.preview).primary)
  return (
    <article className="alt-page">
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">White and black alternatives</h1>
          <p className="lede">Softer whites and blacks trending in 2026, in place of pure #FFFFFF and #000000. Each sample is a small website card with your primary color as the button. Try one on your palette in Mockups.</p>
        </hgroup>
      </header>
      {ALTERNATIVES.map(g => (
        <section key={g.id} className="alt-group" aria-labelledby={'alt-' + g.id}>
          <h2 className="label" id={'alt-' + g.id}>{g.title}</h2>
          <p className="hint">{g.intro}</p>
          <div className={"alt-grid" + (g.id === "black" ? " wide" : "")}>{g.items.map(a => <Sample key={a.name} a={a} kind={g.id} primary={primary} />)}</div>
          {g.id === 'black' && <p className="hint alt-note">{COLORED_DARKS_NOTE.text} <Sources list={COLORED_DARKS_NOTE.sources} /></p>}
        </section>
      ))}
      <p className="hint alt-foot">Checked November 22, 2026. The color-of-the-year picks (Pantone, Benjamin Moore, Dutch Boy) are the brands' own announcements; their hex values come from color databases and can differ by a point or two. The wider trend toward warm off-whites and charcoals is widely repeated by design blogs and tool sites, but it isn't primary research.</p>
    </article>
  )
}
