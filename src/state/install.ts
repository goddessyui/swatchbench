/* Installing the app. Chrome, Edge, and Android Chrome fire `beforeinstallprompt` when the app
   can be installed; keeping that event lets our own Install app button open the browser's
   prompt. Safari (iPhone, iPad, and Mac) has no prompt, so the button opens instructions there
   instead (InstallDialog.tsx). Nothing shows where installing isn't possible, or once the app is
   installed and running in its own window. */
import { useSyncExternalStore } from 'react'
import { useStore } from './store'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** How this browser installs: its own prompt, or the steps for Safari on an iPhone or iPad, or on a Mac. */
type InstallWay = 'prompt' | 'ios' | 'mac-safari' | null

let deferred: InstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

/** Starts listening; call it before the app renders, since the browser can fire the event early. */
export function initInstall() {
  window.addEventListener('beforeinstallprompt', e => {
    // Hold the browser's own banner back: the Install app button offers the same prompt.
    e.preventDefault()
    deferred = e as InstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    emit()
    useStore.getState().showToast('Installed. Open Swatchbench from your home screen or apps.')
  })
  matchMedia('(display-mode: standalone)').addEventListener('change', emit)
}

function currentWay(): InstallWay {
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  if (installed || standalone) return null
  if (deferred) return 'prompt'
  const ua = navigator.userAgent
  // iPadOS reports itself as a Mac; touch tells them apart.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Macintosh/.test(ua) && /Version\/\d+.*Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|Firefox|OPR\//.test(ua)) return 'mac-safari'
  return null
}

export const useInstallWay = () => useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, currentWay,
  // Build-time render of Home: no browser, so no install button until the app runs.
  () => null)

/** The Install app button: the browser's prompt where there is one, otherwise the steps. */
export async function startInstall() {
  const ev = deferred
  if (!ev) { useStore.getState().set({ installHelp: true }); return }
  // A prompt can be shown once; the browser fires a new event if installing is offered again.
  deferred = null
  emit()
  await ev.prompt()
  const { outcome } = await ev.userChoice
  if (outcome === 'dismissed') useStore.getState().showToast('Not installed. The Install app button comes back when the browser offers it again.')
}
