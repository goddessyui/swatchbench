/* Contrast checks for the Mockups tab: the eight pairs in the contrast table, and how one role
   reads against its partner (the role picker's grades). Pure functions of the roles, so the
   website generator can use them too. */
import * as Color from './color'
import * as Theory from './theory'
import type { Hex } from './color'
import type { RoleId, Roles } from './theory'

export interface ContrastCheck {
  label: string
  fg: Hex
  bg: Hex
  large: boolean
  role: RoleId
  passes: (c: Hex) => boolean
}

// Each check names the role a fix may change and the test the new color must pass.
export function contrastChecks(roles: Roles): ContrastCheck[] {
  const on = (fill: Hex) => Theory.onColor(fill, roles)
  const fillPasses = (target: number) => (c: Hex) => Color.contrast(c, Theory.onColor(c, roles)) >= target
  return [
    { label: 'Body text on background', fg: roles.text, bg: roles.bg, large: false, role: 'text', passes: c => Color.contrast(c, roles.bg) >= 4.5 },
    { label: 'Muted text on background', fg: roles.muted, bg: roles.bg, large: false, role: 'muted', passes: c => Color.contrast(c, roles.bg) >= 4.5 },
    { label: 'Text on surface cards', fg: roles.text, bg: roles.surface, large: false, role: 'surface', passes: c => Color.contrast(roles.text, c) >= 4.5 },
    { label: 'Button label on primary', fg: on(roles.primary), bg: roles.primary, large: false, role: 'primary', passes: fillPasses(4.5) },
    { label: 'Quote on secondary band', fg: on(roles.secondary), bg: roles.secondary, large: true, role: 'secondary', passes: fillPasses(3) },
    { label: 'Tag on accent', fg: on(roles.accent), bg: roles.accent, large: false, role: 'accent', passes: fillPasses(4.5) },
    // Links in body text are body text, so they need the full 4.5:1 (guide §7).
    { label: 'Links and logo (primary) on background', fg: roles.primary, bg: roles.bg, large: false, role: 'primary', passes: c => Color.contrast(c, roles.bg) >= 4.5 },
    { label: 'Outline-button border vs. background', fg: roles.secondary, bg: roles.bg, large: true, role: 'secondary', passes: c => Color.contrast(c, roles.bg) >= 3 },
    // Borders and focus rings need 3:1 against what's behind them (WCAG 1.4.11). On the background
    // the text and link checks above already guarantee it; on cards nothing else does.
    { label: 'Outline-button border on surface cards', fg: roles.secondary, bg: roles.surface, large: true, role: 'secondary', passes: c => Color.contrast(c, roles.surface) >= 3 },
    { label: 'Focus ring (primary) on surface cards', fg: roles.primary, bg: roles.surface, large: true, role: 'primary', passes: c => Color.contrast(c, roles.surface) >= 3 },
  ]
}
export const checkFails = (ck: ContrastCheck) => Color.contrast(ck.fg, ck.bg) < (ck.large ? 3 : 4.5)

// ---------- Role picker checks ----------
export interface RoleCheck { ratio: number; need: number; against: string }
/** How a candidate color for one role reads against its partner, and the WCAG 2 level it needs. */
export function roleCheck(role: RoleId, hex: Hex, roles: Roles): RoleCheck {
  switch (role) {
    case 'bg': return { ratio: Color.contrast(roles.text, hex), need: 4.5, against: 'your text, for body text' }
    case 'surface': return { ratio: Color.contrast(roles.text, hex), need: 4.5, against: 'your text, on cards' }
    case 'text': return { ratio: Color.contrast(hex, roles.bg), need: 4.5, against: 'your background, for body text' }
    case 'muted': return { ratio: Color.contrast(hex, roles.bg), need: 4.5, against: 'your background, for secondary text' }
    case 'primary': return { ratio: Color.contrast(hex, roles.bg), need: 4.5, against: 'your background, for links' }
    case 'secondary': return { ratio: Color.contrast(hex, roles.bg), need: 3, against: 'your background, for outline borders' }
    case 'accent': return { ratio: Color.contrast(hex, Theory.onColor(hex, roles)), need: 4.5, against: 'its label text, for tags' }
  }
}
/** "AAA", "AA", "AA large" (3:1 checks), or "Fails". */
export const roleGrade = ({ ratio, need }: RoleCheck) => (ratio >= 7 ? 'AAA' : ratio >= need ? (need === 3 ? 'AA large' : 'AA') : 'Fails')
