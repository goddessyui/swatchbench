/* Gradient: a smooth blend through the palette, mixed in OKLab, beside the plain sRGB blend for
   comparison, with CSS to copy (lib/gradient.ts). */
import { useState } from 'react'
import { useStore } from '../state/store'
import { copy } from '../state/helpers'
import { gradientCss, gradientStops, type GradientDirection } from '../lib/gradient'
import { Dialog } from './Dialog'

const DIRECTIONS: [GradientDirection, string][] = [['to right', 'Left to right'], ['to bottom', 'Top to bottom'], ['135deg', 'Diagonal']]

export function GradientDialog() {
  const state = useStore(s => s.gradientDialog)
  const [dir, setDir] = useState<GradientDirection>('to right')
  const [reversed, setReversed] = useState(false)
  const close = () => useStore.getState().set({ gradientDialog: null })
  const colors = state ? (reversed ? [...state.colors].reverse() : state.colors) : []
  const css = colors.length > 1 ? gradientCss(colors, dir) : ''
  return (
    <Dialog open={!!state} onClose={close} id="gradientDialog">
      <h2 className="label">Gradient</h2>
      {colors.length > 1 && (
        <>
          <div className="seg" role="group" aria-label="Direction">
            {DIRECTIONS.map(([d, label]) => <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)}>{label}</button>)}
          </div>
          <figure className="grad-fig">
            <div className="grad-swatch" style={{ background: `linear-gradient(${dir}, ${gradientStops(colors).join(', ')})` }} role="img" aria-label={`Gradient from ${colors.join(' to ')}, mixed in OKLab`} />
            <figcaption>Mixed in OKLab: even steps, and no gray or muddy middle.</figcaption>
          </figure>
          <figure className="grad-fig">
            <div className="grad-swatch plain" style={{ background: `linear-gradient(${dir}, ${colors.join(', ')})` }} role="img" aria-label="The same colors mixed in plain sRGB, for comparison" />
            <figcaption>The same colors mixed in plain sRGB, the old default, for comparison.</figcaption>
          </figure>
          <textarea className="mono" rows={3} readOnly value={css} aria-label="Gradient CSS" />
          <p className="hint">The second line mixes in OKLab where the browser supports it; browsers that don't use the first line, which has the OKLab steps written out.</p>
        </>
      )}
      <div className="export-actions">
        <button type="button" className="btn" onClick={() => copy(css)}>Copy CSS</button>
        <button type="button" className="btn ghost" onClick={() => setReversed(r => !r)}>Reverse</button>
        <button type="button" className="btn ghost" onClick={close}>Close</button>
      </div>
    </Dialog>
  )
}
