/* Install app, for browsers without an install prompt (Safari): the steps, in that browser's words. */
import { useStore } from '../state/store'
import { useInstallWay, startInstall } from '../state/install'
import { Dialog } from './Dialog'
import { InstallIcon } from './icons'

export function InstallDialog() {
  const open = useStore(s => s.installHelp)
  const way = useInstallWay()
  const close = () => useStore.getState().set({ installHelp: false })
  return (
    <Dialog open={open} onClose={close} id="installDialog">
      <h2 className="label">Install Swatchbench</h2>
      <p>It gets its own icon and window, works offline, and updates itself whenever it opens online.</p>
      {way === 'mac-safari' ? (
        <ol className="install-steps">
          <li>In Safari's menu bar, choose <b>File</b>.</li>
          <li>Choose <b>Add to Dock</b>, then <b>Add</b>.</li>
        </ol>
      ) : (
        <ol className="install-steps">
          <li>Tap <b>Share</b>: the square with an arrow pointing up, in the toolbar or the address bar.</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
          <li>Tap <b>Add</b>.</li>
        </ol>
      )}
      <p className="hint">Your saved palettes stay in this browser. To bring them into the app, use <b>Back up all</b> on Saved here, then <b>Restore from backup</b> in the app.</p>
      <div className="export-actions">
        <button type="button" className="btn" onClick={close}>Close</button>
      </div>
    </Dialog>
  )
}

/** The Install app entry: in the Learn menu (`menu`), the More sheet (`sheet`), or on Home (`link`).
    Nothing when this browser can't install, or the app already runs installed. */
export function InstallButton({ variant, onDone }: { variant: 'menu' | 'sheet' | 'link'; onDone?: () => void }) {
  const way = useInstallWay()
  if (!way) return null
  const go = () => { onDone?.(); startInstall() }
  if (variant === 'link') return <button type="button" className="link install-link" onClick={go}><InstallIcon />Install the app: works offline</button>
  return <button type="button" className={variant === 'menu' ? 'learn-item' : 'more-item'} onClick={go}><InstallIcon />Install app</button>
}
