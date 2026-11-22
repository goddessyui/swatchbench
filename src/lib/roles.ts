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
  const pool = chromatic.length ? chromatic : colors
  const roles = applyNeutrals(uiPalette(pool, { dark }), neutrals, dark)
  const out = { ...roles, ...overrides }
  // A hand-picked primary (a brand color) can be one uiPalette had demoted to secondary, or the
  // source of a darker primary it made up. Secondary and accent then come from the other colors,
  // so two roles never end up as the same color.
  const picked = overrides.primary
  if (picked) {
    const rest = pool.filter(c => c !== picked)
    if (!overrides.secondary && rest.length && (out.secondary === picked || !pool.includes(out.secondary))) out.secondary = rest[0]
    if (!overrides.accent && rest.length && (out.accent === picked || !pool.includes(out.accent))) out.accent = rest[rest.length - 1]
  }
  return out
}
