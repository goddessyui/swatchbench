/* Last-resort screen if rendering throws: explains what happened and how to recover, instead
   of leaving a blank page. Saved palettes live in localStorage, so a reload keeps them. */
import { Component, type ReactNode } from 'react'
import { STORAGE_KEY } from '../state/store'

/** Rewrites stored state with only the saved palettes, then reloads: a way out when a stored
    setting is what keeps crashing the app. */
function resetSettings() {
  try {
    let saved: unknown = []
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')?.state?.saved ?? [] } catch { /* unreadable: nothing to keep */ }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { saved }, version: 1 }))
  } catch { /* storage is blocked, so nothing stored can be the problem */ }
  location.reload()
}

/** Around the whole app it is the last-resort screen. With `section` (a section's name) it
    stands in for that section alone, and the rest of the app keeps working. */
export class ErrorBoundary extends Component<{ children: ReactNode; section?: string }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.section) return (
      <div className="crash" role="alert">
        <h2 className="display small">{this.props.section} hit an error</h2>
        <p>The rest of Swatchbench still works, and your saved palettes are safe. Reloading usually fixes it.</p>
        <p className="crash-actions">
          <button className="btn" onClick={() => location.reload()}>Reload Swatchbench</button>
          <button className="btn ghost" onClick={() => this.setState({ error: null })}>Try again</button>
        </p>
        <p className="hint">The error was: {this.state.error.message}</p>
      </div>
    )
    return (
      <main className="crash" role="alert">
        <h1 className="display">Something went wrong</h1>
        <p>Swatchbench hit an error and stopped. Your saved palettes are safe; they're stored in this browser.</p>
        <p className="crash-actions">
          <button className="btn" onClick={() => location.reload()}>Reload Swatchbench</button>
          <button className="btn ghost" onClick={resetSettings}>Reset settings (keeps palettes)</button>
        </p>
        <p className="hint">If it keeps happening, the error was: {this.state.error.message}</p>
      </main>
    )
  }
}
