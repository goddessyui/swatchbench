/* The seven website roles for a palette, as the Mockups tab shows them: the palette's chromatic
   colors through uiPalette, then the chosen neutrals, then any manual picks. The tab and the
   website generator both call this, so the generator's promises match what the tab shows. */
import { hexToOklch, type Hex } from './color'
import { uiPalette, type RoleId, type Roles } from './theory'
import { applyNeutrals, type NeutralsId } from './neutrals'

export function rolesFor(colors: Hex[], theme: 'light' | 'dark', neutrals: NeutralsId, overrides: Partial<Record<RoleId, Hex>>): Roles {
  // Mood and image palettes often contain their own very light or dark anchors; keep those
  // out of the chromatic roles so the brand colors lead.
  const chromatic = colors.filter(c => { const { L, C } = hexToOklch(c); return C > 0.03 && L > 0.2 && L < 0.94 })
  const dark = theme === 'dark'
  const roles = applyNeutrals(uiPalette(chromatic.length ? chromatic : colors, { dark }), neutrals, dark)
  return { ...roles, ...overrides }
}
