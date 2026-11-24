import { useSyncExternalStore } from 'react'

/** True while a CSS media query matches, updating when it changes (a rotated phone, a resized window). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    notify => {
      const mq = matchMedia(query)
      mq.addEventListener('change', notify)
      return () => mq.removeEventListener('change', notify)
    },
    () => matchMedia(query).matches,
    // Build-time render of Home (entry-home.tsx): no screen to measure, so nothing matches.
    () => false,
  )
}

/** Phones: the width where the bottom bar replaces the header tabs (styles.css). */
export const PHONE = '(max-width: 640px)'
/** Touch screens with no hover: swatch tools open on a tap instead of on hover. */
export const NO_HOVER = '(hover: none)'
