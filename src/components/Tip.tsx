/* One-time tips: a short line under each tool's heading, with a small looping picture of the
   gesture it describes. "Got it" hides that tip for good; "Turn off tips" hides them all. The
   Show tips switch (Learn menu, and More on phones) brings them all back. The pictures stop
   for anyone who asks the system for reduced motion (styles.css). */
import { useId } from 'react'
import { useStore, type TipId } from '../state/store'
import { COLOR_FORMATS, type ColorFormat } from '../lib/color'
import { useMedia, NO_HOVER } from './useMedia'

type Texts = { touch: string; pointer: string }
const TIPS: Record<TipId, Texts> = {
  harmony: {
    pointer: 'Drag the ring or type a hex code to change your base color, and every scheme below follows. Click a swatch to copy its code.',
    touch: 'Drag the ring or type a hex code to change your base color, and every scheme below follows. Tap a swatch to copy or edit it.',
  },
  mood: {
    pointer: 'Pick a feeling. Lock the colors you like, then press Shuffle (or Space) to replace the rest.',
    touch: 'Pick a feeling. Tap a swatch and lock the colors you like, then press Shuffle to replace the rest.',
  },
  image: {
    pointer: 'Drop, paste, or choose a picture. Click it to pick one color, or drag a box to get the palette of just that area.',
    touch: 'Choose a picture. Tap it to pick one color, or drag a box to get the palette of just that area.',
  },
  preview: {
    pointer: 'Change a swatch and the mockup follows. If a pair is hard to read, the contrast check shows a Fix button.',
    touch: 'Change a swatch and the mockup follows. If a pair is hard to read, the contrast check below shows a Fix button.',
  },
}

/** Says what a change to the Show tips switch did, and where to undo it. */
function setTipsOn(on: boolean) {
  const { set, showToast } = useStore.getState()
  // Turning tips back on shows every tip again, including ones dismissed before.
  set(on ? { tipsOn: true, tipsSeen: [] } : { tipsOn: false })
  showToast(on ? 'Tips are on. Each tool shows its tip once.' : 'Tips are off. Turn them on again from Learn, or More on a phone.')
}

/** The Show tips switch, in the Learn menu and the phone's More sheet. */
export function TipsSwitch() {
  const on = useStore(s => s.tipsOn)
  return (
    <button type="button" role="switch" aria-checked={on} className="tips-switch" onClick={() => setTipsOn(!on)}>
      <span>Show tips</span><i className="switch" aria-hidden="true" />
    </button>
  )
}

const FORMAT_LABELS: Record<ColorFormat, string> = { hex: 'HEX', rgb: 'RGB', hsl: 'HSL', oklch: 'OKLCH' }

/** How a swatch's Copy writes its color, beside the Show tips switch. */
export function CopyFormatPicker() {
  const format = useStore(s => s.copyFormat)
  const labelId = useId()
  return (
    <div className="copy-format">
      <span id={labelId}>Copy colors as</span>
      <div className="seg" role="group" aria-labelledby={labelId}>
        {COLOR_FORMATS.map(f => (
          <button key={f} type="button" aria-pressed={format === f} onClick={() => useStore.getState().set({ copyFormat: f })}>{FORMAT_LABELS[f]}</button>
        ))}
      </div>
    </div>
  )
}

export function Tip({ id }: { id: TipId }) {
  const show = useStore(s => s.tipsOn && !s.tipsSeen.includes(id))
  const touch = useMedia(NO_HOVER)
  if (!show) return null
  const dismiss = () => {
    const { tipsSeen, set } = useStore.getState()
    set({ tipsSeen: [...new Set([...tipsSeen, id])] })
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  return (
    <aside className="tip" data-tip={id} aria-label="Tip">
      <TipDemo id={id} />
      <p className="tip-text">{TIPS[id][touch ? 'touch' : 'pointer']}</p>
      <div className="tip-actions">
        <button type="button" className="btn tiny" onClick={dismiss}>Got it</button>
        <button type="button" className="link tip-off" onClick={() => setTipsOn(false)}>Turn off tips</button>
      </div>
    </aside>
  )
}

/** The small looping picture: CSS only, drawn in the interface's own ink so it suits every background. */
function TipDemo({ id }: { id: TipId }) {
  return (
    <span className="tip-demo" data-demo={id} aria-hidden="true">
      {id === 'harmony' && <><i className="td-ring" /><i className="td-orbit"><b /></i></>}
      {id === 'mood' && <><i /><i className="td-locked" /><i /></>}
      {id === 'image' && <><i className="td-photo" /><i className="td-box" /></>}
      {id === 'preview' && <><i className="td-page"><b /><b /><b /></i></>}
    </span>
  )
}
