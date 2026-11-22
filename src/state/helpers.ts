/* Non-visual helpers shared by components: clipboard, share links, ground tokens, and the
   Preview role/contrast logic. */
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import type { Hex } from '../lib/color'
import type { Roles } from '../lib/theory'
import { applyNeutrals } from '../lib/neutrals'
import { useStore, type PreviewState, type RoleKey } from './store'

/** Copies text and shows a toast. Resolves true only if the clipboard accepted it. */
export async function copy(text: string, hex?: Hex): Promise<boolean> {
  const { showToast } = useStore.getState()
  try {
    await navigator.clipboard.writeText(text)
    showToast('Copied ' + (text.length > 24 ? 'to clipboard' : text), hex)
    return true
  } catch {
    showToast('Copy blocked by the browser. Select the text and copy it manually.')
    return false
  }
}

export const slug = (s: string, fallback = 'palette') =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback

// ---------- Share links: #preview/2F6FB0-E59A3A-7FA7D6 ----------
export const paletteHash = (colors: Hex[]) => 'preview/' + colors.map(c => c.slice(1)).join('-')
/** Keyboard shortcuts for "screenshot, then paste it into the Image tab", by platform
    (navigator.platform). On a Mac, ⌘⌃⇧4 copies the screenshot to the clipboard; ⌘⇧4 would
    save a file instead. Elsewhere the screenshot key varies, so only the paste key is named. */
export function pasteKeys(platform: string): { screenshot: string[] | null; paste: string[] } {
  if (/Mac|iPhone|iPad/.test(platform)) return { screenshot: ['⌘', '⌃', '⇧', '4'], paste: ['⌘', 'V'] }
  if (/Win/.test(platform)) return { screenshot: ['Win', 'Shift', 'S'], paste: ['Ctrl', 'V'] }
  return { screenshot: null, paste: ['Ctrl', 'V'] }
}

/** A hex code someone is typing. While typing (`final` false) only a full six-digit code
    counts, so #2F6 on the way to #2F6FB0 doesn't flash #22FF66. Once they press Enter or
    leave the field, the three-digit shorthand counts too. Null means not a hex code. */
export function typedHex(text: string, final: boolean): Hex | null {
  const digits = text.trim().replace(/^#/, '')
  if (!final && digits.length !== 6) return null
  return Color.normalizeHex(digits)
}

/** Decodes a URL hash. A malformed one (#%E0%A4%A) reads as empty: decodeURIComponent would
    throw, and since a reload keeps the hash, the app would crash on every load. */
export function readHash(raw: string): string {
  try { return decodeURIComponent(raw) } catch { return '' }
}
export function parsePaletteHash(hash: string): Hex[] | null {
  const m = /^preview\/([0-9a-f-]+)$/i.exec(hash)
  if (!m) return null
  // Repeats are dropped as openPreview drops them; a single color is fine, since openPreview
  // adds its complement, the same palette a one-color Preview shows and links to.
  const cols = [...new Set(m[1].split('-').map(h => Color.normalizeHex(h)).filter((h): h is Hex => !!h))].slice(0, 6)
  return cols.length ? cols : null
}
export const shareLink = (colors: Hex[]) => location.href.split('#')[0] + '#' + paletteHash(colors)
export function copyShareLink(colors: Hex[]) {
  const { showToast } = useStore.getState()
  navigator.clipboard.writeText(shareLink(colors)).then(
    () => showToast(location.protocol === 'file:' ? 'Link copied. It works on this computer now and for anyone once the app is online.' : 'Link copied'),
    () => showToast('Copy blocked by the browser. The link is in the address bar.'))
}

// ---------- Custom ground ----------
// Panels a step lighter (or darker on very light grounds) in the same hue. Ink levels must
// clear 7 / 6 / 4.5:1 on every surface (web-design-guide §7), so on mid-tone grounds all three
// can end up near-black or near-white.
/** Below this OKLCH lightness a custom ground gets light ink, a light swatch edge and dark native controls. */
export const isDarkGround = (hex: Hex) => Color.hexToOklch(hex).L < 0.6

export function customGroundVars(hex: Hex): Record<string, string> {
  const { L, C, H } = Color.hexToOklch(hex)
  const dark = isDarkGround(hex), c = Math.min(C, 0.06)
  // Step from a clamped base so a near-black ground still gets panels distinct from it.
  const base = Math.max(L, 0.08)
  const step = (d: number) => d === 0 ? hex : Color.oklchToHex(Math.min(0.995, Math.max(0.08, base + d)), c, H)
  const toward = dark ? 1 : L > 0.9 ? -1 : 1
  const minContrast = (c2: Hex, on: Hex[]) => Math.min(...on.map(s => Color.contrast(c2, s)))
  // When no nudged ink reaches the target, take black or white, whichever is weakest-surface best.
  const fallback = (on: Hex[]) => (['#000000', '#FFFFFF'] as Hex[]).reduce((a, b) => minContrast(b, on) > minContrast(a, on) ? b : a)
  const ink = (start: Hex, target: number, on: Hex[]) =>
    Theory.nudgeToPass(start, c2 => on.every(s => Color.contrast(c2, s) >= target)) || fallback(on)
  const ink0Start: Hex = dark ? '#EDEDEC' : '#141414'
  const ink2Start: Hex = dark ? '#C4C4C2' : '#3E3E41'
  // Secondary text: 6:1 where the surfaces allow it, else down to the 4.5:1 minimum, and never stronger
  // than --ink on its weakest surface (when it would be, it takes --ink's color: hierarchy by size and weight).
  const secondaryInk = (primary: Hex, on: Hex[]): Hex => {
    const cand = Theory.nudgeToPass(ink2Start, c2 => on.every(s => Color.contrast(c2, s) >= 6))
      || Theory.nudgeToPass(ink2Start, c2 => on.every(s => Color.contrast(c2, s) >= 4.5))
      || fallback(on)
    return minContrast(cand, on) > minContrast(primary, on) + 0.01 ? primary : cand
  }

  // Ink has to reach 7:1 on every surface; if none does (mid-tone grounds can't give any ink 7:1,
  // even on the panels), a second pass settles for the 4.5:1 AA minimum. --ink-2 needs 4.5:1.
  function pickInk(surfaces: Hex[]): { ink0: Hex, ink2: Hex } | null {
    for (const target of [7, 4.5]) {
      // Black or white is the strongest ink there is: if neither reaches the target, no ink does.
      if (minContrast('#000000', surfaces) < target && minContrast('#FFFFFF', surfaces) < target) continue
      const ink0 = ink(ink0Start, target, surfaces)
      if (minContrast(ink0, surfaces) < target) continue
      const ink2 = secondaryInk(ink0, surfaces)
      if (minContrast(ink2, surfaces) >= 4.5) return { ink0, ink2 }
    }
    return null
  }

  // Panels step a clear amount away from the ground. On saturated mid-tone grounds that can leave
  // neither black nor white readable on every surface, so the steps shrink, down to zero, until
  // some ink passes. The normal steps are kept whenever they already work.
  let surfaces: Hex[] = [hex, step(0.05 * toward), step(0.025 * toward)]
  let picked: { ink0: Hex, ink2: Hex } | null = null
  for (const k of [1, 0.75, 0.5, 0.25, 0]) {
    surfaces = [hex, step(0.05 * toward * k), step(0.025 * toward * k)]
    picked = pickInk(surfaces)
    if (picked) break
  }
  const ink0 = picked?.ink0 ?? fallback(surfaces)
  const ink2 = picked?.ink2 ?? secondaryInk(ink0, surfaces)
  const ink3 = ink(dark ? '#A5A5A3' : '#5B5B5E', 4.5, surfaces)
  const inks = [ink0, ink2, ink3]
  return {
    ...(dark ? { '--swatch-edge': 'inset 0 0 0 1px rgba(255,255,255,.16)' } : {}),
    '--ground': hex, '--panel': surfaces[1], '--panel-2': surfaces[2], '--rule': step(dark ? 0.12 : -0.16),
    // The footer wordmark: faint and decorative, a step quieter than the hairline.
    '--signature': step(dark ? 0.05 : -0.11),
    // Control borders need 3:1 against the ground (WCAG 1.4.11); fall back to the strongest ink.
    '--rule-strong': Theory.nudgeToPass(dark ? '#7A7A7C' : '#828280', c2 => Color.contrast(c2, hex) >= 3) || inks[0],
    '--ink': inks[0], '--ink-2': inks[1], '--ink-3': inks[2], '--focus': inks[0],
  }
}
export const GROUND_VARS = ['--ground', '--panel', '--panel-2', '--signature', '--rule', '--rule-strong', '--ink', '--ink-2', '--ink-3', '--focus', '--swatch-edge']

// ---------- Preview roles ----------
export function currentRoles(p: PreviewState): Roles {
  // Mood and image palettes often contain their own very light/dark anchors; keep those
  // out of the chromatic roles so the brand colors lead.
  const chromatic = p.colors.filter(c => { const { L, C } = Color.hexToOklch(c); return C > 0.03 && L > 0.2 && L < 0.94 })
  const dark = p.theme === 'dark'
  const roles = applyNeutrals(Theory.uiPalette(chromatic.length ? chromatic : p.colors, { dark }), p.neutrals, dark)
  return { ...roles, ...p.overrides }
}

export interface ContrastCheck {
  label: string
  fg: Hex
  bg: Hex
  large: boolean
  role: RoleKey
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
  ]
}
export const checkFails = (ck: ContrastCheck) => Color.contrast(ck.fg, ck.bg) < (ck.large ? 3 : 4.5)

/** Replace a role's color everywhere it's used, so fixes carry into Save and Export. */
export function withRoleColor(p: PreviewState, role: RoleKey, hex: Hex, roles: Roles): PreviewState {
  const old = roles[role]
  const colors = p.colors.map(c => (c === old ? hex : c))
  const overrides: PreviewState['overrides'] = {}
  for (const [k, v] of Object.entries(p.overrides)) overrides[k as RoleKey] = v === old ? hex : v
  overrides[role] = hex
  return { ...p, colors, overrides }
}

/** Apply one check's fix to a preview state; returns null when no lightness change works. */
export function fixCheck(p: PreviewState, ck: ContrastCheck): PreviewState | null {
  const roles = currentRoles(p)
  const fixed = Theory.nudgeToPass(roles[ck.role], ck.passes)
  return fixed ? withRoleColor(p, ck.role, fixed, roles) : null
}

/** Fix every failing pair. Fixes can interact (primary serves the logo and the button), so take a few passes. */
export function fixAll(p: PreviewState): PreviewState {
  let next = p
  for (let pass = 0; pass < 3; pass++) {
    const failing = contrastChecks(currentRoles(next)).filter(checkFails)
    if (!failing.length) break
    for (const ck of failing) {
      const fresh = contrastChecks(currentRoles(next)).find(c => c.label === ck.label)
      if (fresh && checkFails(fresh)) next = fixCheck(next, fresh) ?? next
    }
  }
  return next
}

// ---------- Role picker checks ----------
export interface RoleCheck { ratio: number; need: number; against: string }
/** How a candidate color for one role reads against its partner, and the WCAG 2 level it needs. */
export function roleCheck(role: RoleKey, hex: Hex, roles: Roles): RoleCheck {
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
