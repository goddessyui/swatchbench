/* Icons: shapes copied from Phosphor (MIT) by scripts/vendor-icons.mjs into phosphor.tsx, so only
   the weights we draw ship and nothing loads from the web. Section icons use the regular weight,
   and the fill weight for the page you're on. */
import type { JSX } from 'react'
import * as P from './phosphor'
import type { TabId } from '../state/store'

const Svg = ({ children }: { children: JSX.Element }) => (
  <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">{children}</svg>
)
type NavIconC = (p: { on?: boolean }) => JSX.Element
const nav = (regular: JSX.Element, fill: JSX.Element): NavIconC => ({ on }) => <Svg>{on ? fill : regular}</Svg>

// Chip tools (PaletteCard.tsx).
export const CopyIcon = () => <Svg>{P.CopyBold}</Svg>
export const EditIcon = () => <Svg>{P.PencilSimpleBold}</Svg>
export const LockIcon = () => <Svg>{P.LockSimpleBold}</Svg>
export const UnlockIcon = () => <Svg>{P.LockSimpleOpenBold}</Svg>

// Sections (Header.tsx, BottomNav.tsx).
export const WheelIcon = nav(P.Palette, P.PaletteFill)
export const MoodIcon = nav(P.Smiley, P.SmileyFill)
export const ImageIcon = nav(P.Image, P.ImageFill)
export const MockupsIcon = nav(P.Layout, P.LayoutFill)
const SavedIcon = nav(P.BookmarkSimple, P.BookmarkSimpleFill)
const WhitesIcon = nav(P.Sun, P.SunFill)
const BlacksIcon = nav(P.Moon, P.MoonFill)
const TheoryIcon = nav(P.BookOpenText, P.BookOpenTextFill)
export const LearnIcon = nav(P.GraduationCap, P.GraduationCapFill)
export const MoreIcon = () => <Svg>{P.DotsThreeBold}</Svg>
export const KeyboardIcon = () => <Svg>{P.Keyboard}</Svg>
export const InstallIcon = () => <Svg>{P.DownloadSimple}</Svg>
export const FeedbackIcon = () => <Svg>{P.ChatCircleText}</Svg>

export const TAB_ICONS: Partial<Record<TabId, NavIconC>> = {
  harmony: WheelIcon, mood: MoodIcon, image: ImageIcon, preview: MockupsIcon, saved: SavedIcon,
  whites: WhitesIcon, blacks: BlacksIcon, theory: TheoryIcon,
}
