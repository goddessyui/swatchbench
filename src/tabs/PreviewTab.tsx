import { useRef, useState } from 'react'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import type { Hex } from '../lib/color'
import { useStore, undoAction, type CvdId, type LayoutId, type PreviewState, type RoleKey } from '../state/store'
import { canShare, sharePalette, checkFails, contrastChecks, copyShareLink, currentRoles, fixAll, fixCheck, mockupOf, typedHex } from '../state/helpers'
import { generateSite, brandNote } from '../lib/sitegen'
import { MOODS, type MoodId } from '../lib/moods'
import { ColorInput } from '../components/ColorInput'
import { MoreMenu } from '../components/MoreMenu'
import { PreviewLayouts } from '../components/PreviewLayouts'
import { neutralOptions, NEUTRALS, type NeutralsId } from '../lib/neutrals'
import { RolePicker } from '../components/RolePicker'
import { rolesFor } from '../lib/roles'
import { Term } from '../components/Term'
import { Tip } from '../components/Tip'
import { asPrinted } from '../lib/print'
import { WhyLink } from '../components/WhyLink'
import { useMedia, PHONE } from '../components/useMedia'

const ROLES: [RoleKey, string][] = [
  ['bg', 'Background'], ['surface', 'Surface'], ['text', 'Text'], ['muted', 'Muted text'],
  ['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'],
]
const LAYOUTS: [LayoutId, string][] = [
  ['website', 'Website'], ['branding', 'Branding'], ['shop', 'Shop'], ['app', 'Phone app'], ['social', 'Social post'], ['packaging', 'Packaging'], ['poster', 'Poster'],
]
const CVDS: [CvdId, string][] = [
  ['none', 'Typical color vision'], ['protanopia', 'Red-blind (protanopia)'], ['deuteranopia', 'Green-blind (deuteranopia)'],
  ['tritanopia', 'Blue-blind (tritanopia)'], ['achromatopsia', 'No color at all (achromatopsia)'],
]

export function PreviewTab({ onShowEntry }: { onShowEntry: (id: string) => void }) {
  const p = useStore(s => s.preview)
  const phone = useMedia(PHONE)
  const { set, setPreview, pushUndo, showToast, savePalette } = useStore.getState()
  const roles = currentRoles(p)
  // The website generator: its inputs, and what the brand color fails on its own.
  const gen = useStore(s => s.gen)
  const base = useStore(s => s.base)
  const { setGen } = useStore.getState()
  const [brandDraft, setBrandDraft] = useState<string | null>(null)
  const brandNotes = gen.brand
    ? contrastChecks(currentRoles({ ...p, overrides: { ...p.overrides, primary: gen.brand } }))
      .filter(ck => ck.role === 'primary' && checkFails(ck)).map(ck => brandNote(gen.brand!, ck))
    : []
  // The role picker: which panel is open, and the color being previewed on the mockup (not kept yet).
  const [openRole, setOpenRole] = useState<RoleKey | null>(null)
  const [trial, setTrial] = useState<{ role: RoleKey; hex: Hex } | null>(null)
  // Both: the theme being edited beside the other one, worked out from the same colors.
  const [compare, setCompare] = useState(false)
  const printSafe = useStore(s => s.printSafe)
  // As printed: the mockups show each color as it would likely print (lib/print.ts). A preview, not
  // a proof; the contrast check stays on the screen colors.
  const [asPrintedOn, setAsPrintedOn] = useState(false)
  const shown = trial ? { ...roles, [trial.role]: trial.hex } : roles
  const sim = (h: Hex) => Color.simulateCvd(asPrintedOn ? asPrinted(h) : h, p.cvd)

  // Every edit goes through here so it can be undone.
  const edit = (label: string, next: PreviewState) => {
    const before = useStore.getState().preview
    pushUndo(label, () => useStore.setState({ preview: before }), undefined, { redo: () => useStore.setState({ preview: next }) })
    useStore.setState({ preview: next })
  }
  // Live dragging in a color picker records one undo step for the whole drag. A drag continues
  // only on the same swatch and while nothing else has changed the preview since its last draft,
  // so a pick that ends without a `change` event can't swallow the undo step of the next edit.
  // Redo returns to where the whole drag ended: `end` follows the drag.
  const drag = useRef<{ i: number; after: PreviewState; end: { state: PreviewState } } | null>(null)
  const draftColor = (i: number, hex: Hex) => {
    const cur = useStore.getState().preview
    let end = drag.current?.end
    if (!end || !drag.current || drag.current.i !== i || drag.current.after !== cur) {
      const holder = { state: cur }
      end = holder
      pushUndo('color change', () => useStore.setState({ preview: cur }), undefined, { redo: () => useStore.setState({ preview: holder.state }) })
    }
    const old = cur.colors[i]
    const overrides = Object.fromEntries(Object.entries(cur.overrides).map(([k, v]) => [k, v === old ? hex : v]))
    setPreview({ colors: cur.colors.map((c, k) => (k === i ? hex : c)), overrides })
    const after = useStore.getState().preview
    end.state = after
    drag.current = { i, after, end }
  }

  // The mockup's colors as CSS variables, through the color-vision simulation.
  const styleFor = (r: Theory.Roles) => {
    const vars: Record<string, Hex> = {
      bg: r.bg, surface: r.surface, text: r.text, muted: r.muted,
      primary: r.primary, secondary: r.secondary, accent: r.accent,
      'on-primary': Theory.onColor(r.primary, r), 'on-secondary': Theory.onColor(r.secondary, r), 'on-accent': Theory.onColor(r.accent, r),
    }
    return Object.fromEntries(Object.entries(vars).map(([k, v]) => ['--s-' + k, sim(v)])) as React.CSSProperties
  }
  const siteStyle = styleFor(shown)
  // The other theme, as Export builds it: from the palette and Neutrals, keeping only the brand
  // color (a pick made for one theme would break the other).
  const otherTheme = p.theme === 'light' ? 'dark' : 'light'
  const otherRoles = rolesFor(p.colors, otherTheme, p.neutrals, gen.brand && p.overrides.primary === gen.brand ? { primary: gen.brand } : {})
  const checks = contrastChecks(roles)
  const anyFail = checks.some(checkFails)
  const dark = p.theme === 'dark'
  // What each role would be without a manual pick.
  const auto = currentRoles({ ...p, overrides: {} })
  const parts: [Hex, number][] = [[roles.bg, 60], [roles.surface, 18], [roles.secondary, 12], [roles.primary, 7], [roles.accent, 3]]
  const prop = Theory.proportions(p.colors)

  const runGenerate = () => {
    const g = useStore.getState().gen
    const r = generateSite({ brand: g.brand, feel: g.feel, dark: p.theme === 'dark', neutrals: p.neutrals, seed: g.seed, printSafe: useStore.getState().printSafe })
    edit('generated palette', { ...p, colors: r.colors, overrides: g.brand ? { primary: g.brand } : {} })
    setGen({ seed: g.seed + 1 })
    showToast(!r.passed ? 'No palette passed every check. This is the closest; the contrast table shows what still fails.'
      : r.restarted ? "That's every palette for this brand color. Starting over." : 'Generated: ' + r.scheme, r.colors[0], undoAction())
  }

  const runFixAll = () => {
    const next = fixAll(p)
    edit('contrast fixes', next)
    const left = contrastChecks(currentRoles(next)).filter(checkFails).length
    showToast(left ? `Fixed what was possible; ${left} ${left > 1 ? 'pairs still need' : 'pair still needs'} a different color` : 'All pairs pass', undefined, undoAction())
  }

  // Phones show the mockup near the top, after the controls that change what it shows (colors,
  // theme, layout); the generator, neutrals, color vision, and the contrast check follow it.
  // The order is in the page itself, not only on screen, so it matches for keyboards and
  // screen readers too.
  const startFrom = (
      <section className="start-from" aria-labelledby="startFromTitle">
        <h2 className="label" id="startFromTitle">Start from</h2>
        <div className="sf-row">
          <div className="sf-brand">
            <span className={'base-chip sf-chip' + (gen.brand ? '' : ' empty')} style={gen.brand ? { background: gen.brand } : undefined}>
              <ColorInput value={gen.brand ?? base} label="Pick a brand color" onCommit={h => { setGen({ brand: h }); setBrandDraft(null) }} />
              {!gen.brand && <span aria-hidden="true">None</span>}
            </span>
            <div className="sf-brand-text">
              <Term id="brand">Brand color</Term>
              <div className="sf-hexrow">
                <input className="mono" aria-label="Brand color hex" placeholder="#2F6FB0" spellCheck={false} autoComplete="off"
                  value={brandDraft ?? gen.brand ?? ''}
                  aria-invalid={brandDraft !== null && brandDraft !== '' && !typedHex(brandDraft, true) ? true : undefined}
                  onChange={e => { setBrandDraft(e.target.value); const h = typedHex(e.target.value, false); if (h) setGen({ brand: h }) }}
                  onBlur={() => {
                    if (brandDraft === null) return
                    const h = typedHex(brandDraft, true)
                    if (h) setGen({ brand: h })
                    if (h || brandDraft === '') setBrandDraft(null)
                  }} />
                {gen.brand && <button type="button" className="btn ghost" aria-label="Clear the brand color" onClick={() => { setGen({ brand: null }); setBrandDraft(null) }}>×</button>}
              </div>
              {gen.brand !== base && <button type="button" className="link sf-use-base" onClick={() => { setGen({ brand: base }); setBrandDraft(null) }}>Use my base color ({base})</button>}
            </div>
          </div>
          <div className="field inline">
            <Term id="feel">Feel</Term>
            <select aria-label="Feel" value={gen.feel} onChange={e => setGen({ feel: e.target.value as MoodId | 'any' })}>
              <option value="any">Any</option>
              {MOODS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <label className="check" title="Only colors likely to print well on coated paper (an estimate)">
            <input type="checkbox" checked={printSafe} onChange={e => { set({ printSafe: e.target.checked }); setGen({ seed: 0 }) }} />
            <span>Print-safe</span>
          </label>
          <button type="button" className="btn ghost" id="pvGenerate" onClick={runGenerate}>Generate</button>
        </div>
        {brandNotes.length > 0 && <ul className="sf-notes">{brandNotes.map(n => <li key={n}>{n}</li>)}</ul>}
      </section>
  )
  const palette = (
        <div className="pv-palette">
          {p.colors.map((hex, i) => (
            <label key={i} className="pv-swatch" style={{ background: hex }} title={hex + '. Click to change'}>
              <ColorInput value={hex} label={'Change color ' + (i + 1)}
                onDraft={h => draftColor(i, h)} onCommit={h => { draftColor(i, h); drag.current = null }} />
              {p.colors.length > 2 && (
                <button aria-label={'Remove ' + hex} onClick={e => { e.preventDefault(); edit('removing ' + hex, { ...p, colors: p.colors.filter((_, k) => k !== i), overrides: {} }) }}>×</button>
              )}
            </label>
          ))}
          {p.colors.length < 6 && (
            <button className="pv-add" title="Add a color" aria-label="Add a color"
              onClick={() => edit('adding a color', { ...p, colors: [...p.colors, Theory.rotate(p.colors[0], 180, 'ryb')] })}>+</button>
          )}
        </div>
  )
  const layoutSeg = (
        <div className="seg" id="layoutSeg" role="group" aria-label="Layout">
          {LAYOUTS.map(([id, label]) => <button key={id} data-layout={id} aria-pressed={p.layout === id} onClick={() => setPreview({ layout: id })}>{label}</button>)}
        </div>
  )
  const themeSeg = (
        <div className="seg" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map(t => (
            <button key={t} data-theme={t} aria-pressed={!compare && p.theme === t}
              onClick={() => {
                setCompare(false)
                if (p.theme === t) return
                // A brand color from the generator stays the primary.
                edit('theme switch', { ...p, theme: t, overrides: gen.brand && p.overrides.primary === gen.brand ? { primary: gen.brand } : {} })
                setGen({ seed: 0 })
              }}>{t === 'light' ? 'Light' : 'Dark'}</button>
          ))}
          <button data-theme="both" id="pvBoth" aria-pressed={compare} title="Light and dark side by side" onClick={() => setCompare(true)}>Both</button>
        </div>
  )
  const neutralsField = (
        <div className="field inline">
          <Term id="neutral">Neutrals</Term>
          {/* A new set replaces any one-off background, surface, or text pick, which would otherwise hide it. */}
          <select id="pvNeutrals" aria-label="Neutrals" value={p.neutrals} onChange={e => {
            const { bg: _b, surface: _s, text: _t, muted: _m, ...overrides } = p.overrides
            edit('neutrals change', { ...p, neutrals: e.target.value as NeutralsId, overrides })
            setGen({ seed: 0 })
          }}>
            {NEUTRALS.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
          <a className="link sf-use-base" href="/whites">Samples</a>
          <WhyLink id="neutral" onShowEntry={onShowEntry}>Why tint?</WhyLink>
        </div>
  )
  const cvdField = (
        <div className="field inline">
          <Term id="cvd">Color vision</Term>
          <select id="pvCvd" aria-label="Color vision" value={p.cvd} onChange={e => setPreview({ cvd: e.target.value as CvdId })}>
            {CVDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <WhyLink id="cvd" onShowEntry={onShowEntry}>About color blindness</WhyLink>
          <label className="check" title="How the colors would likely look printed on coated paper: duller where ink can't match the screen, on paper-white. An estimate, not a proof.">
            <input type="checkbox" id="pvAsPrinted" checked={asPrintedOn} onChange={e => setAsPrintedOn(e.target.checked)} />
            <span>As printed</span>
          </label>
        </div>
  )
  const actions = (
        <div className="pv-actions">
          <button className="btn" id="pvSave" onClick={() => savePalette(p.colors, 'From preview', mockupOf(p))}>Save palette</button>
          <MoreMenu items={[
            { label: 'Tints & shades', id: 'pvScales', onSelect: () => {
              const brand = ([['primary', roles.primary], ['secondary', roles.secondary], ['accent', roles.accent]] as const)
                .filter((x, i, a) => a.findIndex(y => y[1] === x[1]) === i)
              set({ scalesDialog: { colors: brand.map(b => b[1]), names: brand.map(b => b[0]) } })
            } },
            { label: 'Brand sheet', id: 'pvSheet', onSelect: () => set({ sheetOpen: true }) },
            { label: 'Copy link', id: 'pvShare', onSelect: () => copyShareLink(p.colors, mockupOf(p)) },
            ...(canShare ? [{ label: 'Share', id: 'pvShareSheet', onSelect: () => { void sharePalette(p.colors, mockupOf(p)) } }] : []),
            { label: 'Gradient', id: 'pvGradient', onSelect: () => set({ gradientDialog: { colors: [...p.colors] } }) },
            { label: 'Export', id: 'pvExport', onSelect: () => {
              // This theme exactly as tuned; the other theme worked out from the palette and Neutrals,
              // keeping only the brand color (a pick made for one theme would break the other).
              const other = p.theme === 'light' ? 'dark' : 'light'
              const otherRoles = rolesFor(p.colors, other, p.neutrals, gen.brand && p.overrides.primary === gen.brand ? { primary: gen.brand } : {})
              set({ exportDialog: { colors: [...p.colors], name: 'mockups palette', roles: p.theme === 'light' ? { light: roles, dark: otherRoles } : { light: otherRoles, dark: roles } } })
            } },
          ]} />
        </div>
  )
  const rolesRow = (
      <div className="roles">
        {ROLES.map(([key, label]) => (
          <RolePicker key={key} role={key} label={label} roles={roles} auto={auto[key]} palette={p.colors} neutrals={neutralOptions(key, dark)}
            open={openRole === key} onOpenChange={o => setOpenRole(o ? key : null)}
            onPreview={hex => setTrial(hex ? { role: key, hex } : null)}
            onCommit={hex => { if (hex !== roles[key]) edit(label.toLowerCase() + ' change', { ...p, overrides: { ...p.overrides, [key]: hex } }) }}
            onAuto={() => {
              if (!(key in p.overrides)) return
              const { [key]: _gone, ...overrides } = p.overrides
              edit(label.toLowerCase() + ' back to auto', { ...p, overrides })
            }} />
        ))}
      </div>
  )
  const mainSite = (
        <div className="site" id="site" data-layout={p.layout} style={siteStyle}>
          <PreviewLayouts />
        </div>
  )
  const themeName = (t: 'light' | 'dark') => (t === 'light' ? 'Light' : 'Dark')
  const site = compare ? (
        <div className="site-pair">
          {(['light', 'dark'] as const).map(t => t === p.theme ? (
            <figure className="site-fig" key={t}>
              <figcaption><b>{themeName(t)}</b>, the one you're editing</figcaption>
              {mainSite}
            </figure>
          ) : (
            <figure className="site-fig" key={t}>
              <figcaption><b>{themeName(t)}</b>, worked out from your colors. Choose {themeName(t)} above to edit it.</figcaption>
              <div className="site" id="siteOther" data-layout={p.layout} style={styleFor(otherRoles)} aria-label={themeName(t) + ' version'}>
                <PreviewLayouts />
              </div>
            </figure>
          ))}
        </div>
  ) : mainSite
  // The contrast table. The theme being edited gets Fix buttons; the other theme (Both) shows its
  // results only, since its colors are worked out rather than picked.
  const contrastTable = (list: ReturnType<typeof contrastChecks>, fixable: boolean, id: string) => (
    <table className="contrast mono" id={id}>
      <tbody>
        {list.map(ck => {
          const ratio = Color.contrast(ck.fg, ck.bg), lvl = Color.wcagLevel(ratio, ck.large)
          return (
            <tr key={ck.label}>
              <td>{ck.label}{ck.large && <span className="hint"> (large/UI)</span>}</td>
              <td><span className="pair" aria-hidden="true" style={{ background: sim(ck.bg), color: sim(ck.fg) }}>Aa</span></td>
              <td>
                {Color.formatRatio(ratio)}:1
                {(() => { const lc = Color.apca(ck.fg, ck.bg); return <span className="lc" title={`APCA (a proposed method): ${Color.apcaUse(lc).toLowerCase()}`}>Lc {Math.round(Math.abs(lc))}</span> })()}
              </td>
              <td>
                {checkFails(ck) && fixable ? (
                  <button className="btn fix" title={`Adjust the ${ck.role} color's lightness just enough to pass`} onClick={() => {
                    const next = fixCheck(p, ck)
                    if (!next) { showToast(`No lightness change fixes this. Try a different color for ${ck.role}.`); return }
                    edit('contrast fix', next)
                    showToast('Fixed ' + ck.label.toLowerCase(), currentRoles(next)[ck.role], undoAction())
                  }}>Fix</button>
                ) : <span className="grade">{checkFails(ck) ? 'Fails' : lvl}</span>}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
  const otherChecks = contrastChecks(otherRoles)
  const report = (
        <div className="report">
          <div className="report-head">
            <h2 className="label">Contrast check</h2>
            {anyFail && <button className="btn tiny attention" id="fixAll" onClick={runFixAll}>Fix all</button>}
          </div>
          <p className="hint report-sub"><Term id="wcag">WCAG ratio</Term> and <Term id="lc">APCA Lc</Term> for each pairing{compare && <> in the {themeName(p.theme).toLowerCase()} version you're editing. The {themeName(otherTheme).toLowerCase()} version follows below.</>}</p>
          {contrastTable(checks, true, 'contrastTable')}
          {compare && (
            <>
              <h3 className="label other-theme-title">{themeName(otherTheme)} version</h3>
              <p className="hint report-sub">Worked out from your colors. {otherChecks.some(checkFails) ? `Choose ${themeName(otherTheme)} above to fix what fails.` : 'Every pair passes.'}</p>
              {contrastTable(otherChecks, false, 'contrastTableOther')}
            </>
          )}
          <p className="hint">AA needs 4.5:1 for body text and 3:1 for large text and UI controls. AAA needs 7:1. Borders and focus rings need 3:1 against whatever is behind them, cards included (WCAG 1.4.11). <WhyLink id="wcag" onShowEntry={onShowEntry}>Why these numbers?</WhyLink></p>
          <p className="hint">Lc is APCA, a proposed contrast method that isn't part of any standard yet: about 75 for body text, 60 for large or bold text. It judges thin text and dark mode more realistically. Shown for comparison only; pass and fail follow WCAG 2.2. <WhyLink id="apca" onShowEntry={onShowEntry}>About APCA</WhyLink></p>
          <h2 className="label">Balance</h2>
          <div className="balance">{parts.map(([c, w], i) => <i key={i} style={{ background: sim(c), width: w + '%' }} title={`${c} · ${w}%`} />)}</div>
          <p className="hint">
            Roughly 60% neutral background, 30% secondary surfaces, 10% primary and accent. Itten's proportions for your raw colors:{' '}
            {p.colors.map((c, i) => `${c} ${Math.round(prop[i] * 100)}%`).join(', ')}.{' '}
            <WhyLink id="sixty" onShowEntry={onShowEntry}>About 60-30-10</WhyLink> · <WhyLink id="extension" onShowEntry={onShowEntry}>About Itten's proportions</WhyLink>
          </p>
        </div>
  )

  return phone ? (
    <section className="panel" id="tab-preview">
      <header className="page-head">
        <h1 className="display">See it on a mockup</h1>
      </header>
      <Tip id="preview" />
      <div className="preview-controls pv-stage">{palette}{themeSeg}{layoutSeg}</div>
      <div className="preview-grid">{site}</div>
      <div className="preview-controls pv-after">{actions}</div>
      {rolesRow}
      {startFrom}
      <div className="preview-controls">{neutralsField}{cvdField}</div>
      <div className="preview-grid">{report}</div>
    </section>
  ) : (
    <section className="panel" id="tab-preview">
      <header className="page-head">
        <h1 className="display">See it on a mockup</h1>
      </header>
      <Tip id="preview" />
      {startFrom}
      <div className="preview-controls">{palette}{layoutSeg}{themeSeg}{neutralsField}{cvdField}{actions}</div>
      {rolesRow}
      <div className={'preview-grid' + (compare ? ' compare' : '')}>{site}{report}</div>
    </section>
  )
}
