/* On the Privacy page: everything Swatchbench keeps in this browser, read live from storage, and
   one button that deletes all of it (palettes, settings, and the offline copy). */
import { useState } from 'react'
import { useStore, STORAGE_KEY } from '../state/store'
import { MODELS, type ModelId } from '../lib/theory'

const yesNo = (v: unknown) => (v ? 'yes' : 'no')

/** The stored settings in plain words. Anything not listed falls through to the raw data below. */
function describe(state: Record<string, unknown>): [string, string][] {
  const rows: [string, string][] = []
  const saved = Array.isArray(state.saved) ? state.saved.length : 0
  rows.push(['Saved palettes', saved ? `${saved} (names, tags, colors, and the date each was saved)` : 'none'])
  if (typeof state.base === 'string') rows.push(['Base color', state.base])
  if (typeof state.model === 'string') rows.push(['Color wheel', MODELS[state.model as ModelId] ?? state.model])
  if ('vary' in state) rows.push(['Vary lightness', yesNo(state.vary)])
  rows.push(['Background', state.groundPicked ? `${String(state.ground)} (you picked it)` : 'follows your device'])
  if (typeof state.groundCustom === 'string') rows.push(['Custom background color', state.groundCustom])
  if (typeof state.copyFormat === 'string') rows.push(['Copy colors as', state.copyFormat.toUpperCase()])
  if ('tipsOn' in state) rows.push(['Show tips', yesNo(state.tipsOn)])
  if (Array.isArray(state.tipsSeen)) rows.push(['Tips dismissed', state.tipsSeen.length ? state.tipsSeen.join(', ') : 'none'])
  rows.push(['Last backup', typeof state.backupAt === 'string' ? new Date(state.backupAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'never'])
  return rows
}

function readStored(): { raw: string | null; state: Record<string, unknown> } {
  let raw: string | null = null
  try { raw = localStorage.getItem(STORAGE_KEY) } catch { /* storage blocked: nothing kept */ }
  let state: Record<string, unknown> = {}
  try { state = raw ? (JSON.parse(raw)?.state ?? {}) : {} } catch { /* unreadable: show the raw text only */ }
  return { raw, state }
}

async function deleteEverything() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* nothing to remove */ }
  // The offline copy: the app's own files, cached by the service worker.
  if ('caches' in window) await Promise.all((await caches.keys()).map(k => caches.delete(k)))
  if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()))
  // Reload before anything writes the in-memory settings back.
  location.reload()
}

export function StoredData() {
  // Any change to the app's state re-renders this, and each render reads storage afresh, so the
  // list matches what was just saved.
  useStore(s => s)
  const stored = readStored()
  const [confirming, setConfirming] = useState(false)
  const rows = describe(stored.state)
  const pretty = stored.raw ? (() => { try { return JSON.stringify(JSON.parse(stored.raw), null, 2) } catch { return stored.raw } })() : ''
  return (
    <section className="stored" aria-labelledby="storedTitle">
      <h3 id="storedTitle">On this device right now</h3>
      {stored.raw ? (
        <>
          <dl className="stored-list">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <details className="stored-raw">
            <summary>Show exactly what's stored</summary>
            <pre className="mono">{pretty}</pre>
          </details>
        </>
      ) : <p>Nothing yet. Settings are kept here once you change something or save a palette.</p>}
      {!confirming ? (
        <button type="button" className="btn ghost" onClick={() => setConfirming(true)}>Delete everything on this device</button>
      ) : (
        <div className="stored-confirm" role="group" aria-label="Confirm delete">
          <p>This deletes your saved palettes, your settings, and the offline copy, then reloads the page. It can't be undone.{Array.isArray(stored.state.saved) && stored.state.saved.length > 0 && <> Back up your palettes on <a href="#saved">Saved</a> first if you want to keep them.</>}</p>
          <button type="button" className="btn" onClick={deleteEverything}>Yes, delete everything</button>
          <button type="button" className="btn ghost" onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      )}
    </section>
  )
}
