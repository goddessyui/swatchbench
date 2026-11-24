/* The Off-whites and Off-blacks tabs. Each sample is a small poster: shapes in the colors the
   user picked (the Mockups palette) and text, on that white or black. An off-white is the
   poster's background with dark text; an off-black is the text on a white poster, and the
   darkest ones are also a dark poster's background. Each can be tried on the Mockups tab (one
   undo step). */
import * as Color from '../lib/color'
import type { Hex } from '../lib/color'
import { ALTERNATIVES, COLORED_DARKS_NOTE, type Alternative, type AlternativeGroup, type Source } from '../lib/alternatives'
import { useStore, undoAction, type RoleKey } from '../state/store'

const INK: Hex = '#1C1917', PAPER: Hex = '#F5F5F4'
const shift = (hex: Hex, dL: number) => { const { L, C, H } = Color.hexToOklch(hex); return Color.oklchToHex(Math.min(1, Math.max(0, L + dL)), C, H) }
const grade = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : 'Fails')

/** A small poster: the user's colors as shapes, with a headline and details in `text`. */
function Poster({ bg, text, colors, title }: { bg: Hex; text: Hex; colors: Hex[]; title: string }) {
  const c = (i: number) => colors[i % colors.length]
  return (
    <div className="alt-poster" style={{ background: bg, color: text }}>
      <i className="ap-1" style={{ background: c(0) }} />
      <i className="ap-2" style={{ background: c(1) }} />
      <i className="ap-3" style={{ background: c(2) }} />
      {colors.length > 3 && <i className="ap-4" style={{ background: c(3) }} />}
      <span className="ap-top"><span>Puspin Creatives</span><span>2026</span></span>
      <b className="ap-title">{title}</b>
      <span className="ap-foot">Sat, Jan 23 · Design Week</span>
    </div>
  )
}

const Sources = ({ list }: { list: Source[] }) => (
  <span className="alt-src">Source: {list.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></span>)}</span>
)

function Sample({ a, kind, colors }: { a: Alternative; kind: AlternativeGroup['id']; colors: Hex[] }) {
  const asText = Color.contrast(a.hex, kind === 'white' ? INK : '#FFFFFF')
  const tryIt = (dark: boolean) => {
    const { preview, pushUndo, set, showToast } = useStore.getState()
    const before = preview
    const roles: Partial<Record<RoleKey, Hex>> = kind === 'white'
      ? { bg: a.hex, surface: shift(a.hex, -0.03), text: INK, muted: '#57534E' }
      : dark ? { bg: a.hex, surface: shift(a.hex, 0.06), text: PAPER, muted: '#A8A29E' } : { text: a.hex }
    const after = { ...preview, theme: kind === 'white' || !dark ? 'light' as const : 'dark' as const, overrides: { ...preview.overrides, ...roles } }
    pushUndo('trying ' + a.name, () => useStore.setState({ preview: before }), undefined, { redo: () => useStore.setState({ preview: after }) })
    useStore.setState({ preview: after })
    set({ tab: 'preview' })
    showToast(`Trying ${a.name} in Mockups`, a.hex, undoAction())
  }
  return (
    <article className="alt">
      <div className="alt-mocks" aria-hidden="true">
        {kind === 'white' ? <Poster bg={a.hex} text={INK} colors={colors} title={a.name} /> : <>
          <Poster bg="#FFFFFF" text={a.hex} colors={colors} title={a.name} />
          {a.darkBg && <Poster bg={a.hex} text={PAPER} colors={colors} title={a.name} />}
        </>}
      </div>
      <div className="alt-meta">
        <h3>{a.name}</h3>
        <p className="mono">{a.hex} · {kind === 'white' ? `dark text on it ${Color.formatRatio(asText, 1)}:1` : `as text on white ${Color.formatRatio(asText, 1)}:1`} {grade(asText)}</p>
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

export function AlternativesTab({ kind }: { kind: AlternativeGroup['id'] }) {
  const colors = useStore(s => s.preview.colors)
  const g = ALTERNATIVES.find(x => x.id === kind)!
  return (
    <section className="panel alt-page" id={'tab-' + (kind === 'white' ? 'whites' : 'blacks')}>
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">{g.title}</h1>
          <p className="lede">{g.intro} Each sample is a small poster using the colors you picked (your Mockups palette) for its shapes. Try one on your palette in Mockups.</p>
        </hgroup>
      </header>
      <div className={'alt-grid' + (kind === 'black' ? ' wide' : '')}>{g.items.map(a => <Sample key={a.name} a={a} kind={kind} colors={colors} />)}</div>
      {kind === 'black' && <p className="hint alt-note">{COLORED_DARKS_NOTE.text} <Sources list={COLORED_DARKS_NOTE.sources} /></p>}
      <p className="hint alt-foot">Checked November 22, 2026. The color-of-the-year picks (Pantone, Benjamin Moore, Dutch Boy) are the brands' own announcements; their hex values come from color databases and can differ by a point or two. The wider trend toward warm off-whites and charcoals is widely repeated by design blogs and tool sites, but it isn't primary research.</p>
    </section>
  )
}
