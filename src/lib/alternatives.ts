/* Alternatives to pure white and pure black, from 2026 trend research (checked November 22,
   2026). Color-of-the-year picks are the brands' own announcements; their hex values come from
   color databases and are approximate. "Trend" picks come from design blogs, not research. */
import type { Hex } from './color'

export interface Source { label: string; url: string }
export interface Alternative {
  name: string
  hex: Hex
  note: string
  sources: Source[]
  /** Black alternatives dark enough to be a dark-mode background, not only text. */
  darkBg?: boolean
}
export interface AlternativeGroup { id: 'white' | 'black'; title: string; intro: string; items: Alternative[] }

const PANTONE: Source = { label: 'Pantone', url: 'https://www.pantone.com/articles/press-releases/pantone-announces-color-of-the-year-2026-cloud-dancer' }
const CPW: Source = { label: 'Color Picker Web', url: 'https://www.colorpickerweb.com/web-design-color-trends-2026/' }
const TRENDS: Source = { label: '2026 color trends', url: 'https://color-tools-et1.pages.dev/blog/web-design-color-trends-2026.html' }
const TOOLSJAM: Source = { label: 'ToolsJam', url: 'https://www.toolsjam.co/blog/color-trends-2026' }
const DEV: Source = { label: 'DEV dark-mode guide', url: 'https://dev.to/imran_khan_a3cc224344dbcf/dark-mode-website-template-ultimate-guide-2026-mb9' }

export const ALTERNATIVES: AlternativeGroup[] = [
  {
    id: 'white', title: 'Alternatives to white',
    intro: 'Each shown as a page background with dark text. Warm, paper-like whites are the strongest trend this year, led by a white Color of the Year.',
    items: [
      { name: 'Cloud Dancer', hex: '#F0EEE9', note: 'Pantone\'s 2026 Color of the Year, the first white it has ever picked. The hex is a third-party conversion.', sources: [PANTONE, CPW] },
      { name: 'Warm off-white', hex: '#FAF9F6', note: 'The most-cited paper white: no glare, text stays crisp.', sources: [{ label: 'Inspo AI', url: 'https://www.inspoai.io/blogs/off-white-color-palette' }, { label: 'Visily', url: 'https://www.visily.ai/blog/off-white-color' }] },
      { name: 'Warm white', hex: '#FFFDF7', note: 'A softer white with a hint of cream.', sources: [CPW] },
      { name: 'Stone 50', hex: '#FAFAF9', note: 'A barely warm near-white (Tailwind palette).', sources: [TRENDS] },
      { name: 'Neutral near-white', hex: '#FAFAFA', note: 'The safest neutral swap for pure white.', sources: [{ label: 'BSC Web Design', url: 'https://bscwebdesign.at/en/blog/5-modern-alternatives-to-pure-white-ffffff-2025/' }] },
      { name: 'Cool near-white', hex: '#F9FAFB', note: 'A faintly blue near-white for clean, technical interfaces.', sources: [{ label: 'BSC Web Design', url: 'https://bscwebdesign.at/en/blog/5-modern-alternatives-to-pure-white-ffffff-2025/' }] },
      { name: 'Whitesmoke', hex: '#F5F5F5', note: 'A light gray white, also a standard web color name.', sources: [{ label: 'Canva', url: 'https://www.canva.com/colors/color-meanings/off-white/' }] },
      { name: 'Ivory', hex: '#FFFFF0', note: 'A yellow-tinged white, a standard web color name.', sources: [{ label: 'Canva', url: 'https://www.canva.com/colors/color-meanings/off-white/' }] },
      { name: 'Snow', hex: '#FFFAFA', note: 'A pink-tinged white, a standard web color name.', sources: [{ label: 'Canva', url: 'https://www.canva.com/colors/color-meanings/off-white/' }] },
      { name: 'Melodious Ivory', hex: '#E3CAAF', note: 'Dutch Boy\'s 2026 Color of the Year: a buttery beige, much darker than an off-white, so a warm background tint rather than a white.', sources: [{ label: 'Dutch Boy', url: 'https://www.dutchboy.com/content/dam/cbg-dutchboy/color/color-collections/coty-2026/Dutch-Boy-2026-Color-Trends-Brochure.pdf' }, { label: 'MyPerfectColor (hex)', url: 'https://www.myperfectcolor.com/paint/518048-dutch-boy-313-2db-melodious-ivory' }] },
    ],
  },
  {
    id: 'black', title: 'Alternatives to black',
    intro: 'Each shown as text on white, and the darkest ones as a dark-mode background too. Warm charcoals, espresso browns, and blue-blacks are replacing pure black.',
    items: [
      { name: 'Silhouette', hex: '#57504C', note: 'Benjamin Moore\'s 2026 Color of the Year, a warm charcoal. Light for a "black": use it for text, not a dark background.', sources: [{ label: 'Paint brands roundup', url: 'https://www.fox5ny.com/news/2026-paint-color-of-the-year' }, { label: 'ColorXS (hex)', url: 'https://www.colorxs.com/color/silhouette-af-655' }] },
      { name: 'Warm charcoal brown', hex: '#1C1917', note: 'Replacing #000000 as a default dark; less harsh beside colored accents.', sources: [TOOLSJAM], darkBg: true },
      { name: 'Deep blue-black', hex: '#0F172A', note: 'The cooler version of the same trend.', sources: [TOOLSJAM], darkBg: true },
      { name: 'Espresso', hex: '#292524', note: 'Espresso and chocolate browns are back as alternatives to black.', sources: [{ label: 'Living Finds', url: 'https://livingfinds.com/posts/color-trends-2026-what-designers-are-betting-on' }, TRENDS], darkBg: true },
      { name: 'Charcoal', hex: '#18181B', note: 'Charcoal text in place of black on light backgrounds.', sources: [TRENDS], darkBg: true },
      { name: 'Near-black', hex: '#050505', note: '"Never use pure black": a base for dark mode, with lighter cards above it.', sources: [DEV, { label: 'Inkbot Design', url: 'https://inkbotdesign.com/dark-mode/' }], darkBg: true },
      { name: 'Material dark', hex: '#121212', note: 'The long-standing dark-mode surface from Google\'s Material Design.', sources: [{ label: 'Material Design', url: 'https://m2.material.io/design/color/dark-theme.html' }], darkBg: true },
    ],
  },
]

/** Also trending as "the new black", with no reliable hex to show: dark jade and teal. */
export const COLORED_DARKS_NOTE = { text: 'Also trending as "the new black": dark jade and teal, such as Behr\'s 2026 pick Hidden Gem (a smoky jade) and WGSN and Coloro\'s Transformative Teal. No reliable hex values were found, so they aren\'t shown.', sources: [{ label: 'Paint brands roundup', url: 'https://www.fox5ny.com/news/2026-paint-color-of-the-year' }, { label: 'DepositPhotos', url: 'https://blog.depositphotos.com/fall-color-trends-2026.html' }] as Source[] }
