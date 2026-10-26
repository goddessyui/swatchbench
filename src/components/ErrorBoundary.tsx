/* Last-resort screen if rendering throws: explains what happened and how to recover, instead
   of leaving a blank page. Saved palettes live in localStorage, so a reload keeps them. */
import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="crash" role="alert">
        <h1 className="display">Something went wrong</h1>
        <p>Swatchbench hit an error and stopped. Your saved palettes are safe; they're stored in this browser.</p>
        <p><button className="btn" onClick={() => location.reload()}>Reload Swatchbench</button></p>
        <p className="hint">If it keeps happening, the error was: {this.state.error.message}</p>
      </main>
    )
  }
}
