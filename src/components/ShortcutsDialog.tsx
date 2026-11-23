/* Keyboard shortcuts, listed in one place. Opens with "?" (when not typing) or from the Learn
   menu. Keys are named for the visitor's system: ⌘ on a Mac, Ctrl elsewhere. */
import { useStore } from '../state/store'
import { Dialog } from './Dialog'

const mac = /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = mac ? '⌘' : 'Ctrl'

/** Each row: what it does, then one or more key combinations (keys within one are joined by +). */
const ROWS: [string, string[][]][] = [
  ['Search colors, tools, and theory', [[MOD, 'K'], ['/']]],
  ['Undo', [[MOD, 'Z']]],
  ['Redo', mac ? [[MOD, 'Shift', 'Z']] : [[MOD, 'Shift', 'Z'], [MOD, 'Y']]],
  ['Shuffle the palettes (Mood)', [['Space']]],
  ['Turn the color wheel (when it has focus); hold Shift for bigger steps', [['←'], ['→']]],
  ['Paste an image (Image)', [[MOD, 'V']]],
  ['Close a menu, the search, or a dialog', [['Esc']]],
  ['Show this list', [['?']]],
]

export function ShortcutsDialog() {
  const open = useStore(s => s.shortcutsOpen)
  const close = () => useStore.getState().set({ shortcutsOpen: false })
  return (
    <Dialog open={open} onClose={close} id="shortcutsDialog">
      <h2 className="label">Keyboard shortcuts</h2>
      <dl className="shortcuts">
        {ROWS.map(([what, combos]) => (
          <div key={what}>
            <dt>{what}</dt>
            <dd>{combos.map((keys, i) => (
              <span key={i}>{i > 0 && <span className="or"> or </span>}{keys.map((k, j) => <span key={j}>{j > 0 && '+'}<kbd>{k}</kbd></span>)}</span>
            ))}</dd>
          </div>
        ))}
      </dl>
      <div className="export-actions">
        <button type="button" className="btn" onClick={close}>Close</button>
      </div>
    </Dialog>
  )
}
