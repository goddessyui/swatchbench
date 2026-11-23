/* Small stroke icons for the chip tools. */
import type { JSX } from 'react'
import type { TabId } from '../state/store'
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

// Section icons (Header.tsx, BottomNav.tsx): 24px grid, 1.6 stroke.
const NavIcon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const WheelIcon = () => <NavIcon d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 3v9l6.4 6.4M12 12L3.5 9.3" />
export const MoodIcon = () => <NavIcon d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM8.5 14.5c1.9 2 5.1 2 7 0M9 9.5h.01M15 9.5h.01" />
export const ImageIcon = () => <NavIcon d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />
export const MockupsIcon = () => <NavIcon d="M3.5 4.5h17v15h-17zM3.5 9h17M9 9v10.5" />
export const MoreIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
)
export const SavedIcon = () => <NavIcon d="M6.5 3.5h11v17L12 16.5l-5.5 4z" />
/** Off-whites: a light disc with a soft edge. Off-blacks: a filled disc. */
export const WhitesIcon = () => <NavIcon d="M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM8 9.5a5 5 0 0 1 4-2.5" />
export const BlacksIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5" fill="currentColor" stroke="currentColor" strokeWidth="1.6" /></svg>
)
export const TheoryIcon = () => <NavIcon d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5c2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />
export const LearnIcon = () => <NavIcon d="M2.5 9L12 4.5L21.5 9L12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v5" />

export const TAB_ICONS: Partial<Record<TabId, () => JSX.Element>> = {
  harmony: WheelIcon, mood: MoodIcon, image: ImageIcon, preview: MockupsIcon, saved: SavedIcon,
  whites: WhitesIcon, blacks: BlacksIcon, theory: TheoryIcon,
}
