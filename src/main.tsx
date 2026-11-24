import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts ship with the app (no request to Google), so nothing blocks the first paint and no
// third party sees the visit.
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
// The mockups use the type of the author's IT portfolio: Inter Tight, Instrument Serif
// italic accents, Geist Mono labels, and Gochi Hand for one handwritten touch.
import '@fontsource-variable/inter-tight'
import '@fontsource-variable/geist-mono'
import '@fontsource/gochi-hand/latin-400.css'
import './styles.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initInstall } from './state/install'

initInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

// Offline install. Service workers only run over http(s), and only in production builds.
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  // Trusted Types (vercel.json) only lets script URLs through a named policy. This one allows the
  // service worker and nothing else. Its address is absolute, so pages at /theory register the same one.
  type Policy = { createScriptURL: (u: string) => string }
  const tt = (window as { trustedTypes?: { createPolicy: (name: string, rules: { createScriptURL: (u: string) => string }) => Policy } }).trustedTypes
  const policy = tt?.createPolicy('swatchbench', {
    createScriptURL: u => { if (u === '/sw.js') return u; throw new TypeError('Blocked script URL: ' + u) },
  })
  navigator.serviceWorker.register((policy ? policy.createScriptURL('/sw.js') : '/sw.js') as string, { scope: '/' }).catch(() => { /* offline support is optional */ })
}
