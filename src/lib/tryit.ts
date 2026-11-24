/* "Try it" on Theory: the tool where each idea is at work, opened with the setting that shows it.
   Entries that only explain or warn (myths, culture, preference studies) have none. */
import type { ModelId } from './theory'
import type { CvdId } from '../state/store'

export interface TryIt {
  label: string
  tab: 'harmony' | 'mood' | 'preview'
  /** Settings to apply first. */
  model?: ModelId
  sort?: 'classic' | 'harmony'
  vary?: boolean
  cvd?: CvdId
  /** The element to bring into view and focus once the tool is open. */
  focus?: string
}

export const TRY_IT: Record<string, TryIt> = {
  newton: { label: 'See the hue wheel', tab: 'harmony', focus: 'wheel' },
  goethe: { label: 'See swatch widths on the Color wheel', tab: 'harmony', focus: 'schemeCards' },
  ryb: { label: "Use the artist's wheel", tab: 'harmony', model: 'ryb', focus: 'wheel' },
  hsl: { label: 'Use the screen wheel', tab: 'harmony', model: 'hsl', focus: 'wheel' },
  munsell: { label: 'Use the perceptual wheel', tab: 'harmony', model: 'oklch', focus: 'wheel' },
  oklch: { label: 'Use the perceptual wheel', tab: 'harmony', model: 'oklch', focus: 'wheel' },
  chevreul: { label: 'Judge your colors in place in Mockups', tab: 'preview', focus: 'site' },
  itten: { label: 'Browse the eight schemes', tab: 'harmony', focus: 'schemeCards' },
  extension: { label: 'See swatch widths on the Color wheel', tab: 'harmony', focus: 'schemeCards' },
  albers: { label: 'Judge your colors in place in Mockups', tab: 'preview', focus: 'site' },
  ouluo: { label: 'Sort schemes by harmony', tab: 'harmony', sort: 'harmony', focus: 'schemeCards' },
  odonovan: { label: 'Sort schemes by harmony', tab: 'harmony', sort: 'harmony', focus: 'schemeCards' },
  schloss: { label: 'Turn on Vary lightness', tab: 'harmony', vary: true, focus: 'schemeCards' },
  valdez: { label: 'See the emotion bars on Mood', tab: 'mood', focus: 'moodCards' },
  jonauskaite: { label: 'Browse palettes by mood', tab: 'mood' },
  kobayashi: { label: 'Browse palettes by mood', tab: 'mood' },
  palmer: { label: 'Browse palettes by mood', tab: 'mood' },
  labrecque: { label: 'Browse palettes by mood', tab: 'mood' },
  sixty: { label: 'See the balance in Mockups', tab: 'preview', focus: 'contrastTable' },
  wcag: { label: 'Check contrast in Mockups', tab: 'preview', focus: 'contrastTable' },
  apca: { label: 'See Lc beside each ratio in Mockups', tab: 'preview', focus: 'contrastTable' },
  cvd: { label: 'Simulate color blindness in Mockups', tab: 'preview', cvd: 'deuteranopia', focus: 'pvCvd' },
  neutral: { label: 'Change the neutrals in Mockups', tab: 'preview', focus: 'pvNeutrals' },
  cvdcheck: { label: 'Browse palettes on the Color wheel', tab: 'harmony', focus: 'schemeCards' },
  printgamut: { label: 'Preview As printed in Mockups', tab: 'preview', focus: 'pvAsPrinted' },
}
