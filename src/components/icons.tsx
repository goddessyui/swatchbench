/* Icons: shapes copied from Phosphor (MIT) by scripts/vendor-icons.mjs into phosphor.tsx, so only
   the weights we draw ship and nothing loads from the web. Section icons use the regular weight,
   and the fill weight for the page you're on. */
import type { JSX } from 'react'
import * as P from './phosphor'

const Svg = ({ children }: { children: JSX.Element }) => (
  <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">{children}</svg>
)

// Chip tools (PaletteCard.tsx).
export const CopyIcon = () => <Svg>{P.CopyBold}</Svg>
export const EditIcon = () => <Svg>{P.PencilSimpleBold}</Svg>
export const LockIcon = () => <Svg>{P.LockSimpleBold}</Svg>
export const UnlockIcon = () => <Svg>{P.LockSimpleOpenBold}</Svg>

// Sections (Header.tsx, BottomNav.tsx).
export const WheelIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.PaletteFill : P.Palette}</Svg>
export const MoodIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.SmileyFill : P.Smiley}</Svg>
export const ImageIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.ImageFill : P.Image}</Svg>
export const MockupsIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.LayoutFill : P.Layout}</Svg>
export const SavedIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.BookmarkSimpleFill : P.BookmarkSimple}</Svg>
export const WhitesIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.SunFill : P.Sun}</Svg>
export const BlacksIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.MoonFill : P.Moon}</Svg>
export const TheoryIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.BookOpenTextFill : P.BookOpenText}</Svg>
export const LearnIcon = ({ on }: { on?: boolean }) => <Svg>{on ? P.GraduationCapFill : P.GraduationCap}</Svg>
export const MoreIcon = () => <Svg>{P.DotsThreeBold}</Svg>
export const KeyboardIcon = () => <Svg>{P.Keyboard}</Svg>
export const InstallIcon = () => <Svg>{P.DownloadSimple}</Svg>
export const FeedbackIcon = () => <Svg>{P.ChatCircleText}</Svg>

