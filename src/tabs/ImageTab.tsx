/* Image tab. The visible canvas shows the current study view; picking and extraction always
   read the untouched original from an offscreen source canvas. */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as Color from '../lib/color'
import * as ImageTools from '../lib/image'
import type { Hex } from '../lib/color'
import { useStore, newPal, type Pal } from '../state/store'
import { copy, pasteKeys } from '../state/helpers'
import { PaletteCard } from '../components/PaletteCard'
import { Tip } from '../components/Tip'

type View = 'color' | 'value' | 'notan3' | 'notan5' | 'temp'
interface Region { x: number; y: number; w: number; h: number }
interface Extraction { key: string; pal: Pal; dominant: ImageTools.ExtractedColor[] }

// Pasting is a keyboard habit; name the key the visitor's system uses (the hint hides on touch).
const KEYS = pasteKeys(navigator.platform)
/** Win+Shift+S as separate key caps. Mac symbols read as one chord, so they share a cap. */
const Keys = ({ keys }: { keys: string[] }) =>
  keys[0] === '⌘' ? <kbd>{keys.join('')}</kbd> : <>{keys.map((k, i) => <span key={k}>{i > 0 && '+'}<kbd>{k}</kbd></span>)}</>
const PALETTE_MOODS: [ImageTools.PaletteMood, string][] = [['balanced', 'Balanced'], ['bright', 'Bright'], ['muted', 'Muted'], ['deep', 'Deep'], ['dark', 'Dark']]
const MOOD_BLURBS: Record<ImageTools.PaletteMood, string> = {
  balanced: 'Up to five clearly distinct colors that score best together. The pick favors colors that cover more of the area and a light–dark range, so the set works for text and backgrounds.',
  bright: 'The most saturated, lighter colors in the image that still work together.',
  muted: 'The quiet, low-saturation colors in the image: good for backgrounds and calm palettes.',
  deep: 'Rich mid-to-dark colors with real saturation, like jewel tones and shadows with color in them.',
  dark: 'The darkest colors in the image, for moody palettes and dark-mode backgrounds.',
}
const VIEWS: { id: View; label: string; title?: string }[] = [
  { id: 'color', label: 'Color' },
  { id: 'value', label: 'Value', title: 'Grayscale by luminance' },
  { id: 'notan3', label: '3 values', title: 'Three value bands: dark, mid, light' },
  { id: 'notan5', label: '5 values', title: 'Five value bands' },
  { id: 'temp', label: 'Warm/cool', title: 'Warm areas orange, cool areas blue' },
]
const VIEW_NOTES: Record<Exclude<View, 'color' | 'temp'>, string> = {
  value: 'Value view: color removed, lightness kept. If the image still reads clearly in gray, the values are doing their job.',
  notan3: 'Three values (notan): dark, mid and light. Strong images usually read even at this level.',
  notan5: "Five values: a classic painter's value study. Look for a clear light, mid and dark pattern.",
}

export function ImageTab() {
  const { set, showToast, openPreview, offerPreview } = useStore.getState()
  const dropRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const loupeRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const src = useMemo(() => document.createElement('canvas'), [])
  const [image, setImage] = useState<ImageData | null>(null)
  const [imageId, setImageId] = useState(0)
  const [view, setView] = useState<View>('color')
  const [region, setRegion] = useState<Region | null>(null)
  const [box, setBox] = useState<React.CSSProperties | null>(null)
  const [loupe, setLoupe] = useState<{ left: number; top: number; hex: Hex } | null>(null)
  const [picked, setPicked] = useState<Hex[]>([])
  const [over, setOver] = useState(false)
  const [extractNonce, setExtractNonce] = useState(0)
  const [mood, setMood] = useState<ImageTools.PaletteMood>('balanced')
  const [extraction, setExtraction] = useState<Extraction | null>(null)
  // Undo of a palette edit only applies to the extraction it was made in.
  const extractionKey = useRef<string | undefined>(undefined)
  useEffect(() => { extractionKey.current = extraction?.key })
  const press = useRef<{ start: { x: number; y: number }; cx: number; cy: number; dragging: boolean } | null>(null)

  // Counts loads, so an image that finishes decoding after a newer one was dropped is ignored.
  const loads = useRef(0)
  const loadFile = (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) { showToast("That file isn't an image. Try a PNG, JPG, WebP or GIF."); return }
    const url = URL.createObjectURL(file)
    const img = new Image()
    const load = ++loads.current
    img.onload = () => {
      try {
        if (load !== loads.current) return
        // An SVG with no width, height or viewBox has no size to draw at.
        if (img.width === 0 || img.height === 0) { showToast('That image has no size the browser can read. Try a PNG or JPG.'); return }
        // The size is known here; the expensive full decode only happens in drawImage below.
        if (!ImageTools.fitsDecodeLimit(img.width, img.height)) {
          showToast(`That image is ${Math.round(img.width * img.height / 1e6)} megapixels. Use one up to ${ImageTools.MAX_IMAGE_PIXELS / 1e6} or resize it first.`)
          return
        }
        // At least 1px each way: a very long, thin image would otherwise round to 0px across.
        const s = Math.min(1, 1400 / Math.max(img.width, img.height))
        src.width = Math.max(1, Math.round(img.width * s)); src.height = Math.max(1, Math.round(img.height * s))
        const sctx = src.getContext('2d', { willReadFrequently: true })!
        sctx.drawImage(img, 0, 0, src.width, src.height)
        setRegion(null); setBox(null)
        setImage(sctx.getImageData(0, 0, src.width, src.height))
        setImageId(n => n + 1)
      } catch {
        showToast("That image couldn't be read. Try another file.")
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      if (load === loads.current) showToast("That image couldn't be read. Try another file.")
    }
    img.src = url
  }

  // An image shared to the installed app from another app (the service worker keeps it until now).
  // Read once when the app opens, through a ref so it calls the current loadFile.
  const loadRef = useRef(loadFile)
  useEffect(() => { loadRef.current = loadFile })
  useEffect(() => {
    if (!('caches' in window)) return
    void (async () => {
      const cache = await caches.open('swatchbench-share')
      const res = await cache.match('/shared-image')
      if (!res) return
      const blob = await res.blob()
      const name = decodeURIComponent(res.headers.get('x-file-name') ?? 'shared image')
      await caches.delete('swatchbench-share')
      useStore.getState().set({ tab: 'image' })
      loadRef.current(new File([blob], name, { type: blob.type }))
    })()
  }, [])

  // Paste an image from anywhere in the app.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find(i => i.type.startsWith('image/'))
      if (item) { useStore.getState().set({ tab: 'image' }); loadFile(item.getAsFile()) }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  })

  // Compute the current study view, then draw it.
  const study = useMemo(() => (image && view !== 'color' ? ImageTools.studyView(image, view) : null), [image, view])
  const counts = study?.counts ?? null
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv || !image) return
    cv.width = image.width; cv.height = image.height
    cv.getContext('2d')!.putImageData((study?.image as ImageData | undefined) ?? image, 0, 0)
  }, [image, study])

  // Extract (whole image or region). Deferred a tick so the "Extracting…" state paints.
  const extractKey = `${imageId}|${region ? `${region.x},${region.y},${region.w},${region.h}` : 'all'}|${extractNonce}|${mood}`
  useEffect(() => {
    if (!image) return
    const t = setTimeout(() => {
      const data = region ? ImageTools.cropData(image, region) : image
      const { dominant, harmonious } = ImageTools.extract(data, 10, mood)
      setExtraction({ key: extractKey, pal: newPal(harmonious.map(c => c.hex)), dominant })
      useStore.getState().offerPreview(harmonious.map(c => c.hex))
    }, 20)
    return () => clearTimeout(t)
  }, [extractKey, image, region, mood])

  const pixelAt = (e: React.PointerEvent) => {
    const cv = canvasRef.current!, r = cv.getBoundingClientRect()
    const x = Math.floor((e.clientX - r.left) * cv.width / r.width), y = Math.floor((e.clientY - r.top) * cv.height / r.height)
    return { x: Math.max(0, Math.min(cv.width - 1, x)), y: Math.max(0, Math.min(cv.height - 1, y)) }
  }
  // Average a 3×3 block of the original so a single noisy pixel doesn't skew the pick.
  const sampleHex = (x: number, y: number): Hex => {
    const d = src.getContext('2d', { willReadFrequently: true })!.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data
    let r = 0, g = 0, b = 0, n = 0
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
    return Color.rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 })
  }
  const boxStyle = (a: { x: number; y: number }, b: { x: number; y: number }): React.CSSProperties => {
    const cr = canvasRef.current!.getBoundingClientRect(), dr = dropRef.current!.getBoundingClientRect()
    const sx = cr.width / canvasRef.current!.width
    return {
      left: cr.left - dr.left + Math.min(a.x, b.x) * sx, top: cr.top - dr.top + Math.min(a.y, b.y) * sx,
      width: Math.abs(b.x - a.x) * sx, height: Math.abs(b.y - a.y) * sx,
    }
  }
  useEffect(() => {
    if (!region) return
    const onResize = () => setBox(boxStyle({ x: region.x, y: region.y }, { x: region.x + region.w - 1, y: region.y + region.h - 1 }))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [region])

  const showLoupe = (e: React.PointerEvent) => {
    const { x, y } = pixelAt(e)
    const dr = dropRef.current!.getBoundingClientRect()
    const lctx = loupeRef.current?.getContext('2d')
    if (lctx) {
      lctx.imageSmoothingEnabled = false
      lctx.clearRect(0, 0, 96, 96)
      lctx.drawImage(src, x - 5, y - 5, 11, 11, 0, 0, 96, 96)
      lctx.strokeStyle = '#fff'; lctx.lineWidth = 1.5; lctx.strokeRect(48 - 4.4, 48 - 4.4, 8.8, 8.8)
    }
    setLoupe({ left: e.clientX - dr.left, top: e.clientY - dr.top, hex: sampleHex(x, y) })
  }

  // Pointer: a click picks a pixel; a drag of more than a few pixels selects an area.
  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { start: pixelAt(e), cx: e.clientX, cy: e.clientY, dragging: false }
  }
  const onMove = (e: React.PointerEvent) => {
    const p = press.current
    if (p) {
      if (!p.dragging && Math.hypot(e.clientX - p.cx, e.clientY - p.cy) > 6) { p.dragging = true; setLoupe(null) }
      if (p.dragging) { setBox(boxStyle(p.start, pixelAt(e))); return }
    }
    if (e.pointerType !== 'touch') showLoupe(e)
  }
  const onUp = (e: React.PointerEvent) => {
    const p = press.current
    press.current = null
    if (!p) return
    if (p.dragging) {
      const end = pixelAt(e)
      const x = Math.min(p.start.x, end.x), y = Math.min(p.start.y, end.y)
      const w = Math.abs(end.x - p.start.x) + 1, h = Math.abs(end.y - p.start.y) + 1
      if (w * h < 64) { setBox(null); showToast('That area is too small. Drag a bigger box.'); return }
      setRegion({ x, y, w, h })
      return
    }
    const { x, y } = pixelAt(e)
    const hex = sampleHex(x, y)
    const next = picked.includes(hex) ? picked : [hex, ...picked].slice(0, 12)
    setPicked(next)
    // Preview gets the picked colors in the order they were picked, as "Preview picked colors" does.
    offerPreview(next.slice(0, 6).reverse())
    showToast('Picked ' + hex, hex)
  }

  // The browser took over the gesture: drop the press, and any half-drawn box goes back to the
  // selected area (or away).
  const onCancel = () => {
    if (press.current?.dragging) setBox(region ? boxStyle({ x: region.x, y: region.y }, { x: region.x + region.w - 1, y: region.y + region.h - 1 }) : null)
    press.current = null
  }

  const where = region ? 'the selected area' : 'this image'
  const total = counts ? counts.warm + counts.cool + counts.neutral || 1 : 1
  const pct = (n: number) => Math.round(n / total * 100) + '%'
  const ready = extraction && extraction.key === extractKey

  return (
    <section className="panel" id="tab-image">
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">Colors from an image</h1>
          <p className="lede">Your image stays on this device. Nothing is uploaded.</p>
        </hgroup>
      </header>
      <Tip id="image" />
      <div className="image-grid">
        <div className="image-stage">
          {image && (
            <div className="image-tools">
              <div className="seg" role="group" aria-label="Image view">
                {VIEWS.map(v => <button key={v.id} data-view={v.id} title={v.title} aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
              </div>
              <button className="btn tiny ghost" onClick={() => fileRef.current?.click()}>New image</button>
            </div>
          )}
          {image && view !== 'color' && (
            <p className="view-note" id="viewNote">
              {view === 'temp' && counts ? (
                <>
                  <span className="temp-key"><i style={{ background: 'rgb(232,96,60)' }} />Warm {pct(counts.warm)}</span>
                  <span className="temp-key"><i style={{ background: 'rgb(60,120,232)' }} />Cool {pct(counts.cool)}</span>
                  <span className="temp-key"><i style={{ background: '#999' }} />Neutral {pct(counts.neutral)}</span>
                  Stronger tint means a stronger lean.
                </>
              ) : view !== 'temp' ? VIEW_NOTES[view] : null}
            </p>
          )}
          <div ref={dropRef} id="drop" className={'drop' + (over ? ' over' : '') + (image ? ' has-image' : '')} tabIndex={0}
            onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !image) fileRef.current?.click() }}
            onDragEnter={e => { e.preventDefault(); setOver(true) }} onDragOver={e => { e.preventDefault(); setOver(true) }}
            onDragLeave={e => { e.preventDefault(); if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
            onDrop={e => { e.preventDefault(); setOver(false); loadFile(e.dataTransfer.files[0]) }}>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { loadFile(e.target.files?.[0]); e.target.value = '' }} />
            {!image && (
              <div className="drop-empty">
                <p className="display small">{over ? 'Drop it' : 'Drop an image here'}</p>
                <p>or <button className="link" onClick={() => fileRef.current?.click()}>choose a file</button>.</p>
                <p className="shortcut-hint">Or paste a screenshot with <Keys keys={KEYS.paste} />.</p>
              </div>
            )}
            <canvas id="imgCanvas" ref={canvasRef} hidden={!image}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onPointerLeave={() => { if (!press.current) setLoupe(null) }} />
            {box && <div className="area-box" style={box} />}
            <div className="loupe" hidden={!loupe} style={loupe ? { left: loupe.left, top: loupe.top } : undefined}>
              <canvas ref={loupeRef} width={96} height={96} /><span className="mono">{loupe?.hex}</span>
            </div>
          </div>
          {image && <p className="hint">Click to pick a pixel. Drag a box to get the palette of just that area. Picked colors collect below.</p>}
          <div className="picked" id="picked">
            {picked.map(hex => (
              <div className="picked-item" key={hex}>
                <button className="sw" style={{ background: hex }} title={'Copy ' + hex} aria-label={'Copy ' + hex} onClick={() => copy(Color.formatColor(hex, useStore.getState().copyFormat), hex)} />
                <span className="mono">{hex}</span>
                <div className="row">
                  <button className="btn tiny ghost" title="Show harmony schemes for this color" onClick={() => set({ base: hex, tab: 'harmony' })}>Find matches</button>
                  <button className="btn tiny ghost" aria-label={'Remove ' + hex} onClick={() => setPicked(l => l.filter(h => h !== hex))}>×</button>
                </div>
              </div>
            ))}
            {picked.length > 1 && (
              <div className="picked-item">
                <button className="btn tiny picked-preview" onClick={() => openPreview(picked.slice(0, 6).reverse())}>Preview picked colors</button>
              </div>
            )}
          </div>
        </div>

        <div className="image-results" id="imageResults">
          {!image && (
            <div className="image-empty">
              <div className="ghost-strip" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</div>
              <p className="hint">Its palette will appear here.</p>
            </div>
          )}
          {image && !ready && <div className="loading" role="status" aria-label="Extracting colors">
            <div className="ghost-strip" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</div>
            <p className="hint">Extracting…</p>
          </div>}
          {image && ready && (
            <>
              {region && (
                <div className="view-note">Showing colors from the selected area.
                  <button className="btn tiny ghost" onClick={() => { setRegion(null); setBox(null) }}>Use whole image</button>
                </div>
              )}
              {/* Transparent pixels are skipped, so a fully transparent image or area has no colors. */}
              {!extraction.pal.colors.length && <p className="hint">There are no visible colors in {where}: it's fully transparent. Try another image{region ? ' or area' : ''}.</p>}
              {extraction.pal.colors.length > 0 && <>
              <div className="palette-group">
                <div className="palette-moods">
                  <span className="label">Palette</span>
                  <div className="seg" role="group" aria-label="Palette mood">
                    {PALETTE_MOODS.map(([id, label]) => <button key={id} data-mood={id} aria-pressed={mood === id} onClick={() => setMood(id)}>{label}</button>)}
                  </div>
                </div>
                <PaletteCard title={mood === 'balanced' ? `Colors from ${where} that work together` : `${PALETTE_MOODS.find(m => m[0] === mood)![1]} colors from ${where}`}
                  name={region ? 'From image area' : 'From image'}
                  blurb={MOOD_BLURBS[mood]}
                  pal={extraction.pal} showProps onChange={pal => setExtraction(x => (x ? { ...x, pal } : x))} undoKey={() => extractionKey.current}
                  actions={<button className="btn tiny ghost" onClick={() => setExtractNonce(n => n + 1)}>Extract again</button>} />
              </div>
              <div className="card">
                <h2 className="card-title">Most common colors</h2>
                <div className="share-list">
                  {extraction.dominant.map(c => (
                    <div className="share-row" key={c.hex}>
                      <button className="sw" style={{ background: c.hex }} title={'Copy ' + c.hex} aria-label={'Copy ' + c.hex} onClick={() => copy(Color.formatColor(c.hex, useStore.getState().copyFormat), c.hex)} />
                      <span className="mono">{c.hex}</span>
                      <span className="bar-track"><i style={{ width: `${Math.max(2, c.share * 100)}%` }} /></span>
                      <button className="btn tiny ghost" onClick={() => set({ base: c.hex, tab: 'harmony' })}>Find matches</button>
                    </div>
                  ))}
                </div>
                <p className="hint">Bars show each color's share of {where}. “Find matches” opens harmony schemes for that color.</p>
              </div>
              </>}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
