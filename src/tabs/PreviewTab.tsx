import { useRef, useState } from 'react'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import type { Hex } from '../lib/color'
import { useStore, undoAction, type CvdId, type LayoutId, type PreviewState, type RoleKey } from '../state/store'
import { checkFails, contrastChecks, copyShareLink, currentRoles, fixAll, fixCheck } from '../state/helpers'
import { ColorInput } from '../components/ColorInput'
import { MoreMenu } from '../components/MoreMenu'
import { PreviewLayouts } from '../components/PreviewLayouts'
import { neutralOptions, NEUTRALS, type NeutralsId } from '../lib/neutrals'
import { RolePicker } from '../components/RolePicker'
import { Term } from '../components/Term'

const ROLES: [RoleKey, string][] = [
  ['bg', 'Background'], ['surface', 'Surface'], ['text', 'Text'], ['muted', 'Muted text'],
  ['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'],
]
const LAYOUTS: [LayoutId, string][] = [
  ['website', 'Website'], ['shop', 'Shop'], ['app', 'Phone app'], ['social', 'Social post'], ['packaging', 'Packaging'], ['poster', 'Poster'],
]
const CVDS: [CvdId, string][] = [
  ['none', 'Typical color vision'], ['protanopia', 'Red-blind (protanopia)'], ['deuteranopia', 'Green-blind (deuteranopia)'],
  ['tritanopia', 'Blue-blind (tritanopia)'], ['achromatopsia', 'No color at all (achromatopsia)'],
]

export function PreviewTab() {
  const p = useStore(s => s.preview)
  const { set, setPreview, pushUndo, showToast, savePalette } = useStore.getState()
  const roles = currentRoles(p)
  // The role picker: which panel is open, and the color being previewed on the mockup (not kept yet).
  const [openRole, setOpenRole] = useState<RoleKey | null>(null)
  const [trial, setTrial] = useState<{ role: RoleKey; hex: Hex } | null>(null)
  const shown = trial ? { ...roles, [trial.role]: trial.hex } : roles
  const sim = (h: Hex) => Color.simulateCvd(h, p.cvd)

  // Every edit goes through here so it can be undone.
  const edit = (label: string, next: PreviewState) => {
    const before = useStore.getState().preview
    pushUndo(label, () => useStore.setState({ preview: before }))
    useStore.setState({ preview: next })
  }
  // Live dragging in a color picker records one undo step for the whole drag. A drag continues
  // only on the same swatch and while nothing else has changed the preview since its last draft,
  // so a pick that ends without a `change` event can't swallow the undo step of the next edit.
  const drag = useRef<{ i: number; after: PreviewState } | null>(null)
  const draftColor = (i: number, hex: Hex) => {
    const cur = useStore.getState().preview
    if (!drag.current || drag.current.i !== i || drag.current.after !== cur) {
      pushUndo('color change', () => useStore.setState({ preview: cur }))
    }
    const old = cur.colors[i]
    const overrides = Object.fromEntries(Object.entries(cur.overrides).map(([k, v]) => [k, v === old ? hex : v]))
    setPreview({ colors: cur.colors.map((c, k) => (k === i ? hex : c)), overrides })
    drag.current = { i, after: useStore.getState().preview }
  }

  const vars: Record<string, Hex> = {
    bg: shown.bg, surface: shown.surface, text: shown.text, muted: shown.muted,
    primary: shown.primary, secondary: shown.secondary, accent: shown.accent,
    'on-primary': Theory.onColor(shown.primary, shown), 'on-secondary': Theory.onColor(shown.secondary, shown), 'on-accent': Theory.onColor(shown.accent, shown),
  }
  const siteStyle = Object.fromEntries(Object.entries(vars).map(([k, v]) => ['--s-' + k, sim(v)])) as React.CSSProperties
  const checks = contrastChecks(roles)
  const anyFail = checks.some(checkFails)
  const dark = p.theme === 'dark'
  // What each role would be without a manual pick.
  const auto = currentRoles({ ...p, overrides: {} })
  const parts: [Hex, number][] = [[roles.bg, 60], [roles.surface, 18], [roles.secondary, 12], [roles.primary, 7], [roles.accent, 3]]
  const prop = Theory.proportions(p.colors)

  const runFixAll = () => {
    const next = fixAll(p)
    edit('contrast fixes', next)
    const left = contrastChecks(currentRoles(next)).filter(checkFails).length
    showToast(left ? `Fixed what was possible; ${left} ${left > 1 ? 'pairs still need' : 'pair still needs'} a different color` : 'All pairs pass', undefined, undoAction())
  }

  return (
    <section className="panel" id="tab-preview">
      <header className="page-head">
        <h1 className="display">See it on a mockup</h1>
      </header>
      <div className="preview-controls">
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
        <div className="seg" id="layoutSeg" role="group" aria-label="Layout">
          {LAYOUTS.map(([id, label]) => <button key={id} data-layout={id} aria-pressed={p.layout === id} onClick={() => setPreview({ layout: id })}>{label}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map(t => (
            <button key={t} data-theme={t} aria-pressed={p.theme === t}
              onClick={() => { if (p.theme !== t) edit('theme switch', { ...p, theme: t, overrides: {} }) }}>{t === 'light' ? 'Light' : 'Dark'}</button>
          ))}
        </div>
        <div className="field inline">
          <Term id="neutral">Neutrals</Term>
          {/* A new set replaces any one-off background, surface, or text pick, which would otherwise hide it. */}
          <select id="pvNeutrals" aria-label="Neutrals" value={p.neutrals} onChange={e => {
            const { bg: _b, surface: _s, text: _t, muted: _m, ...overrides } = p.overrides
            edit('neutrals change', { ...p, neutrals: e.target.value as NeutralsId, overrides })
          }}>
            {NEUTRALS.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </div>
        <div className="field inline">
          <Term id="cvd">Color vision</Term>
          <select aria-label="Color vision" value={p.cvd} onChange={e => setPreview({ cvd: e.target.value as CvdId })}>
            {CVDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className="pv-actions">
          <button className="btn" id="pvSave" onClick={() => savePalette(p.colors, 'From preview')}>Save palette</button>
          <MoreMenu items={[
            { label: 'Tints & shades', id: 'pvScales', onSelect: () => {
              const brand = ([['primary', roles.primary], ['secondary', roles.secondary], ['accent', roles.accent]] as const)
                .filter((x, i, a) => a.findIndex(y => y[1] === x[1]) === i)
              set({ scalesDialog: { colors: brand.map(b => b[1]), names: brand.map(b => b[0]) } })
            } },
            { label: 'Brand sheet', id: 'pvSheet', onSelect: () => set({ sheetOpen: true }) },
            { label: 'Copy link', id: 'pvShare', onSelect: () => copyShareLink(p.colors) },
          ]} />
        </div>
      </div>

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

      <div className="preview-grid">
        <div className="site" id="site" data-layout={p.layout} style={siteStyle}>
          <PreviewLayouts />
        </div>
        <div className="report">
          <div className="report-head">
            <h2 className="label">Contrast check</h2>
            {anyFail && <button className="btn tiny attention" id="fixAll" onClick={runFixAll}>Fix all</button>}
          </div>
          <p className="hint report-sub"><Term id="wcag">WCAG ratio</Term> and <Term id="lc">APCA Lc</Term> for each pairing</p>
          <table className="contrast mono" id="contrastTable">
            <tbody>
              {checks.map(ck => {
                const ratio = Color.contrast(ck.fg, ck.bg), lvl = Color.wcagLevel(ratio, ck.large)
                return (
                  <tr key={ck.label}>
                    <td>{ck.label}{ck.large && <span className="hint"> (large/UI)</span>}</td>
                    <td><span className="pair" aria-hidden="true" style={{ background: sim(ck.bg), color: sim(ck.fg) }}>Aa</span></td>
                    <td>
                      {ratio.toFixed(2)}:1
                      {(() => { const lc = Color.apca(ck.fg, ck.bg); return <span className="lc" title={`APCA (a proposed method): ${Color.apcaUse(lc).toLowerCase()}`}>Lc {Math.round(Math.abs(lc))}</span> })()}
                    </td>
                    <td>
                      {checkFails(ck) ? (
                        <button className="btn fix" title={`Adjust the ${ck.role} color's lightness just enough to pass`} onClick={() => {
                          const next = fixCheck(p, ck)
                          if (!next) { showToast(`No lightness change fixes this. Try a different color for ${ck.role}.`); return }
                          edit('contrast fix', next)
                          showToast('Fixed ' + ck.label.toLowerCase(), currentRoles(next)[ck.role], undoAction())
                        }}>Fix</button>
                      ) : <span className="grade">{lvl}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="hint">AA needs 4.5:1 for body text and 3:1 for large text and UI controls. AAA needs 7:1.</p>
          <p className="hint">Lc is APCA, a proposed contrast method that isn't part of any standard yet: about 75 for body text, 60 for large or bold text. It judges thin text and dark mode more realistically. Shown for comparison only; pass and fail follow WCAG 2.2.</p>
          <h2 className="label">Balance</h2>
          <div className="balance">{parts.map(([c, w], i) => <i key={i} style={{ background: sim(c), width: w + '%' }} title={`${c} · ${w}%`} />)}</div>
          <p className="hint">
            Roughly 60% neutral background, 30% secondary surfaces, 10% primary and accent. Itten's proportions for your raw colors:{' '}
            {p.colors.map((c, i) => `${c} ${Math.round(prop[i] * 100)}%`).join(', ')}.
          </p>
        </div>
      </div>
    </section>
  )
}
