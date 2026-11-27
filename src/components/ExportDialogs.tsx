/* Export, Tints & shades, and Brand sheet dialogs. Each reads its open state from the store. */
import { useEffect, useMemo, useState } from 'react'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import * as SwatchFiles from '../lib/swatchfiles'
import * as BrandSheet from '../lib/brandsheet'
import type { Hex } from '../lib/color'
import type { Roles } from '../lib/theory'
import { useStore } from '../state/store'
import { copy, copyShareLink, currentRoles, slug } from '../state/helpers'
import { Dialog } from './Dialog'
import { printCheck, cmykText, toCmyk } from '../lib/print'
import { Term } from './Term'
import { rolesFor } from '../lib/roles'

const scaleObj = (hex: Hex) => Object.fromEntries(Theory.scale(hex).map(s => [s.step, s.hex]))

// Every format carries both themes: the light roles, and the dark ones for dark mode.
const vars = (roles: Roles, indent: string) => Object.entries(roles).map(([k, v]) => `${indent}--${k}: ${v};`).join('\n')
const FORMATS: Record<string, { ext: string; build: (c: Hex[], roles: Roles, dark: Roles) => string }> = {
  CSS: { ext: 'css', build: (c, roles, dark) => ':root {\n' + c.map((h, i) => `  --color-${i + 1}: ${h};`).join('\n') + '\n\n' +
    vars(roles, '  ') + '\n}\n\n' +
    '/* Dark mode. Keep the media query to follow the visitor\'s system setting, or the .dark class to switch by hand; delete the one you don\'t use. */\n' +
    '@media (prefers-color-scheme: dark) {\n  :root {\n' + vars(dark, '    ') + '\n  }\n}\n\n.dark {\n' + vars(dark, '  ') + '\n}\n' },
  SCSS: { ext: 'scss', build: (c, roles, dark) => c.map((h, i) => `$color-${i + 1}: ${h};`).join('\n') + '\n\n' +
    Object.entries(roles).map(([k, v]) => `$${k}: ${v};`).join('\n') + '\n\n// Dark mode\n' +
    Object.entries(dark).map(([k, v]) => `$${k}-dark: ${v};`).join('\n') + '\n' },
  Tailwind: { ext: 'js', build: (_c, roles, dark) => {
    const block = (name: string, hex: Hex) => `  '${name}': {\n` + Object.entries(scaleObj(hex)).map(([k, v]) => `    ${k}: '${v}',`).join('\n') + `\n    DEFAULT: '${hex}',\n  },`
    return '// tailwind.config.js → theme.extend.colors\n// Full 50–950 scales for the brand roles; DEFAULT is your exact color.\ncolors: {\n' +
      [block('primary', roles.primary), block('secondary', roles.secondary), block('accent', roles.accent)].join('\n') + '\n' +
      (['bg', 'surface', 'text', 'muted'] as const).map(k => `  '${k}': '${roles[k]}',`).join('\n') + '\n' +
      '  // Dark mode: use with dark:, e.g. dark:bg-bg-dark dark:text-text-dark\n' +
      (Object.keys(dark) as (keyof Roles)[]).map(k => `  '${k}-dark': '${dark[k]}',`).join('\n') + '\n}\n'
  } },
  JSON: { ext: 'json', build: (c, roles, dark) => JSON.stringify({ palette: c, roles, rolesDark: dark, scales: Object.fromEntries(c.map(h => [h, scaleObj(h)])) }, null, 2) + '\n' },
  // W3C Design Tokens (DTCG 2025.10): read by Figma plugins, Style Dictionary, and design-system tools.
  'Design tokens': { ext: 'tokens.json', build: (c, roles, dark) => {
    const token = (hex: Hex) => {
      const { r, g, b } = Color.hexToRgb(hex)!
      return { $type: 'color', $value: { colorSpace: 'srgb', components: [r, g, b].map(v => Math.round(v * 10000) / 10000), hex: hex.toLowerCase() } }
    }
    const group = (o: Record<string, Hex>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, token(v)]))
    return JSON.stringify({
      $description: 'A Swatchbench palette in the W3C Design Tokens format: the palette, then light and dark roles.',
      palette: group(Object.fromEntries(c.map((h, i) => ['color-' + (i + 1), h]))),
      light: group(roles as unknown as Record<string, Hex>),
      dark: group(dark as unknown as Record<string, Hex>),
    }, null, 2) + '\n'
  } },
  'Hex list': { ext: 'txt', build: c => c.join('\n') + '\n' },
}

export function ExportDialog() {
  const state = useStore(s => s.exportDialog)
  const set = useStore(s => s.set)
  const showToast = useStore(s => s.showToast)
  const [fmt, setFmt] = useState('CSS')
  const colors = useMemo(() => state?.colors ?? [], [state])
  const name = state?.name ?? 'palette'
  // From Mockups the roles are the ones tuned there; from a palette card they're worked out here.
  // (Only while there are colors: the dialog is always mounted, and roles need at least one.)
  const text = useMemo(() => {
    if (!colors.length) return ''
    // The same way Mockups works them out, so one palette exports the same roles from anywhere.
    const light = state?.roles?.light ?? rolesFor(colors, 'light', 'tinted', {}), dark = state?.roles?.dark ?? rolesFor(colors, 'dark', 'tinted', {})
    return FORMATS[fmt].build(colors, light, dark)
  }, [colors, fmt, state])
  const file = slug(name)
  const art = (kind: 'procreate' | 'ase' | 'ase-cmyk' | 'gpl') => {
    const names = colors.map(c => `${Color.describe(c)} ${c}`)
    const [blob, ext] = kind === 'procreate' ? [SwatchFiles.procreate(colors, name), '.swatches']
      : kind === 'ase' ? [SwatchFiles.ase(colors, names), '.ase']
      : kind === 'ase-cmyk' ? [SwatchFiles.ase(colors, names, toCmyk), '-cmyk.ase'] : [SwatchFiles.gpl(colors, name, names), '.gpl']
    SwatchFiles.download(blob, file + ext)
    showToast('Downloaded ' + file + ext)
  }
  return (
    <Dialog open={!!state} onClose={() => set({ exportDialog: null })} id="exportDialog">
      <h2 className="label">Export palette</h2>
      <div className="seg" role="group" aria-label="Format">
        {Object.keys(FORMATS).map(f => <button key={f} type="button" aria-pressed={f === fmt} onClick={() => setFmt(f)}>{f}</button>)}
      </div>
      <textarea className="mono" rows={12} readOnly value={text} aria-label="Exported code" />
      <div className="export-actions">
        <button type="button" className="btn" onClick={() => copy(text)}>Copy</button>
        <button type="button" className="btn ghost" onClick={() => SwatchFiles.download(new Blob([text], { type: 'text/plain' }), `${file}.${FORMATS[fmt].ext}`)}>Download</button>
        <button type="button" className="btn ghost" onClick={() => copyShareLink(colors)}>Copy link</button>
      </div>
      <h2 className="label">For art apps</h2>
      <div className="art-exports">
        <button type="button" className="btn ghost" onClick={() => art('procreate')}><span className="name">Procreate</span> <span>.swatches</span></button>
        <button type="button" className="btn ghost" onClick={() => art('ase')}><span className="name">Adobe / Affinity / Clip Studio</span> <span>.ase</span></button>
        <button type="button" className="btn ghost" onClick={() => art('gpl')}><span className="name">Krita / GIMP / Aseprite</span> <span>.gpl</span></button>
      </div>
      <p className="hint">Procreate: open the file from Files and it lands in your palettes. Photoshop: Swatches panel → Import Swatches. Krita: Palette docker → Import.</p>
      <PrintCheck colors={colors} onCmykFile={() => art('ase-cmyk')} />
      <div className="export-actions"><button type="button" className="btn ghost" onClick={() => set({ exportDialog: null })}>Close</button></div>
    </Dialog>
  )
}

export function ScalesDialog() {
  const state = useStore(s => s.scalesDialog)
  const set = useStore(s => s.set)
  const rows = (state?.colors ?? []).map((hex, i) => ({ name: state!.names[i], steps: Theory.scale(hex), hex }))
  const css = ':root {\n' + rows.map(r => r.steps.map(s => `  --${r.name}-${s.step}: ${s.hex};`).join('\n')).join('\n\n') + '\n}\n'
  const tw = '// tailwind.config.js → theme.extend.colors\ncolors: {\n' + rows.map(r =>
    `  '${r.name}': {\n` + r.steps.map(s => `    ${s.step}: '${s.hex}',`).join('\n') + '\n  },').join('\n') + '\n}\n'
  return (
    <Dialog open={!!state} onClose={() => set({ scalesDialog: null })} id="scalesDialog" wide>
      <h2 className="label">Tints &amp; shades</h2>
      <p className="hint">The 50–950 steps design systems and Tailwind use. The dot marks your original color. Each step shows which text color reads on it (W white, D dark) and the contrast ratio.</p>
      <div>
        {rows.map(r => (
          <div className="scale-row" key={r.name + r.hex}>
            <b title={r.hex}>{r.name}</b>
            {r.steps.map(s => {
              const on = Color.bestText(s.hex), ratio = Color.contrast(s.hex, on)
              return (
                <button key={s.step} type="button" className={'scale-step' + (s.source ? ' source' : '')} style={{ background: s.hex, color: on }}
                  title={`${s.step} · ${s.hex} · ${on === '#FFFFFF' ? 'white' : 'dark'} text ${Color.formatRatio(ratio, 1)}:1. Click to copy`}
                  onClick={() => copy(s.hex, s.hex)}>
                  <span>{s.step}</span><small>{s.hex.slice(1)}</small><small>{on === '#FFFFFF' ? 'W' : 'D'} {Color.formatRatio(ratio, 1)}</small>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="export-actions">
        <button type="button" className="btn" onClick={() => copy(css)}>Copy CSS</button>
        <button type="button" className="btn ghost" onClick={() => copy(tw)}>Copy Tailwind</button>
        <button type="button" className="btn ghost" onClick={() => set({ scalesDialog: null })}>Close</button>
      </div>
    </Dialog>
  )
}

export function SheetDialog() {
  const open = useStore(s => s.sheetOpen)
  const preview = useStore(s => s.preview)
  const set = useStore(s => s.set)
  const showToast = useStore(s => s.showToast)
  const [name, setName] = useState('Brand colors')
  // Each rendered sheet remembers what it was drawn from. While a newer one is on its way the old
  // image stays on screen, but Download and Print wait, so they never hand over the old colors.
  const [sheet, setSheet] = useState<{ key: string; canvas: HTMLCanvasElement } | null>(null)
  const title = name.trim() || 'Brand colors'
  const roles = useMemo(() => currentRoles(preview), [preview])
  const key = title + '|' + JSON.stringify(roles)
  const canvas = open && sheet?.key === key ? sheet.canvas : null
  const url = useMemo(() => sheet?.canvas.toDataURL('image/png') ?? '', [sheet])
  useEffect(() => {
    if (!open) return
    let live = true
    const t = setTimeout(() => {
      BrandSheet.render({ name: title, roles }).then(cv => { if (live) setSheet({ key, canvas: cv }) })
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [open, key, title, roles])
  const file = slug(name, 'brand-colors')
  // Print in place: a print-only copy of the sheet goes on <body>, the print stylesheet hides
  // everything else, and the browser's print dialog offers "Save as PDF". Works under a strict
  // Content Security Policy, unlike writing a pop-up window with an inline script.
  const printPdf = () => {
    if (!canvas || !url) return
    const holder = document.createElement('div')
    holder.className = 'print-sheet'
    const img = document.createElement('img')
    img.alt = 'Brand sheet'
    holder.append(img)
    document.body.append(holder)
    const title = document.title
    const cleanup = () => {
      document.body.classList.remove('printing-sheet')
      holder.remove()
      document.title = title
      window.removeEventListener('afterprint', cleanup)
    }
    img.onload = () => {
      document.body.classList.add('printing-sheet')
      document.title = file // becomes the suggested PDF file name
      window.addEventListener('afterprint', cleanup)
      window.print()
    }
    img.onerror = () => { cleanup(); showToast("Couldn't prepare the sheet for printing. Download the PNG instead.") }
    img.src = url
  }
  return (
    <Dialog open={open} onClose={() => set({ sheetOpen: false })} id="sheetDialog" wide>
      <h2 className="label">Brand sheet</h2>
      <label className="field"><span>Name</span><input value={name} onChange={e => setName(e.target.value)} autoComplete="off" maxLength={80} /></label>
      <div className="sheet-preview">{url && <img src={url} alt="Brand sheet preview" id="sheetImg" />}</div>
      <div className="export-actions">
        <button type="button" className="btn" disabled={!canvas} onClick={() => canvas?.toBlob(b => b && SwatchFiles.download(b, file + '.png'))}>Download PNG</button>
        <button type="button" className="btn ghost" disabled={!canvas} onClick={printPdf}>Print / save as PDF</button>
        <button type="button" className="btn ghost" onClick={() => set({ sheetOpen: false })}>Close</button>
      </div>
    </Dialog>
  )
}

/** For print: colors that likely print duller in CMYK, each with the closest printable version.
    An estimate for coated paper (lib/print.ts); the hint says to ask for a proof. */
function PrintCheck({ colors, onCmykFile }: { colors: Hex[]; onCmykFile: () => void }) {
  const flagged = colors.map(printCheck).filter(p => !p.printable)
  return (
    <section className="print-check" aria-labelledby="printTitle">
      <h2 className="label" id="printTitle">For print <Term id="gamut">what can print?</Term></h2>
      <p className="hint">
        {flagged.length
          ? `${flagged.length === colors.length ? 'All' : flagged.length} of these colors will likely print duller in CMYK than on screen. The closest printable version is beside each.`
          : 'These colors should print close to how they look on screen.'}{' '}
        An estimate for coated paper; ask your printer for a proof before a big run.
      </p>
      {flagged.length > 0 && (
        <ul className="print-list" id="printFlagged">
          {flagged.map(p => (
            <li key={p.hex}>
              <i style={{ background: p.hex }} aria-hidden="true" /><span className="mono">{p.hex}</span>
              <span aria-hidden="true">→</span>
              <i style={{ background: p.closest }} aria-hidden="true" /><span className="mono">{p.closest}</span>
              <button type="button" className="btn tiny ghost" aria-label={'Copy ' + p.closest} onClick={() => copy(p.closest, p.closest)}>Copy</button>
            </li>
          ))}
        </ul>
      )}
      <details className="cmyk-values">
        <summary>Approximate <Term id="cmyk">CMYK</Term> values</summary>
        <ul className="print-list">
          {colors.map(c => (
            <li key={c}><i style={{ background: c }} aria-hidden="true" /><span className="mono">{c}</span><span className="mono">{cmykText(c)}</span>
              <button type="button" className="btn tiny ghost" aria-label={'Copy CMYK for ' + c} onClick={() => copy(cmykText(c))}>Copy</button></li>
          ))}
        </ul>
        <p className="hint">A plain conversion without your printer's profile, so treat these as a starting point. For InDesign or Illustrator, <button type="button" className="link" onClick={onCmykFile}>download CMYK swatches (.ase)</button>.</p>
      </details>
    </section>
  )
}
