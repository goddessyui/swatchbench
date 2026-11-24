/* Build time only: the Home screen as a first-time visitor sees it, rendered to HTML for
   scripts/prerender.mjs to place in dist/index.html. It shows while the app's script downloads;
   main.tsx then renders the live app over it. Never shipped to the browser. */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { WHATS_NEW } from './lib/whatsnew'
import { useStore } from './state/store'

export function renderHome(): string {
  // A first visit has nothing stored, so it counts the What's new note as seen (store.ts merge).
  // On the server zustand renders the store's initial state, so that is what gets the change.
  useStore.getInitialState().seenNews = WHATS_NEW.date
  return renderToString(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>)
}
