/* Which icon each section uses, in the header, the Learn menu, and the phone's bottom bar. Kept
   apart from icons.tsx so that file exports only components (fast refresh needs that). */
import type { JSX } from 'react'
import type { TabId } from '../state/store'
import { WheelIcon, MoodIcon, ImageIcon, MockupsIcon, SavedIcon, WhitesIcon, BlacksIcon, TheoryIcon } from './icons'

type NavIconC = (p: { on?: boolean }) => JSX.Element
export const TAB_ICONS: Partial<Record<TabId, NavIconC>> = {
  harmony: WheelIcon, mood: MoodIcon, image: ImageIcon, preview: MockupsIcon, saved: SavedIcon,
  whites: WhitesIcon, blacks: BlacksIcon, theory: TheoryIcon,
}
