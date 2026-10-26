/* Small stroke icons for the chip tools. */
const base = { viewBox: '0 0 16 16', 'aria-hidden': true } as const

export const CopyIcon = () => (
  <svg {...base}><rect x="5" y="5" width="8.5" height="8.5" rx="1.5" /><path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h6.5" /></svg>
)
export const EditIcon = () => (
  <svg {...base}><path d="M10.5 2.5l3 3L6 13H3v-3z" /></svg>
)
export const LockIcon = () => (
  <svg {...base}><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>
)
export const UnlockIcon = () => (
  <svg {...base}><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 4.9-.7" /></svg>
)
