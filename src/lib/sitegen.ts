/* The website palette generator (spec: docs/superpowers/specs/2026-11-22-website-generator-design.md).
   Build candidates from harmony schemes or a mood, give each the roles the Mockups tab would,
   repair what a lightness nudge can fix (as Fix all does, hue kept), drop the ones that still
   fail a contrast check, and rank the rest by harmony score. A brand color
   stays the primary; checks it fails can't be fixed by the generator, so they're reported
   instead of ruling a palette out. */
import { oklchToHex, contrast, formatRatio, hexToRgb, rgbToOklab, type Hex } from './color'
import { SCHEMES, buildScheme, nudgeToPass, paletteScore, type ModelId } from './theory'
import { MOODS, generate as moodPalettes, rng, type MoodId } from './moods'
import type { NeutralsId } from './neutrals'
import { rolesFor } from './roles'
import { contrastChecks, checkFails, type ContrastCheck } from './contrast'
import { printable } from './print'

interface SiteOptions { brand: Hex | null; feel: MoodId | 'any'; dark: boolean; neutrals: NeutralsId; seed: number; printSafe?: boolean }
interface SiteResult {
  colors: Hex[]
  passed: boolean
  failing: string[]
  brandNotes: string[]
  scheme: string
  /** True when a brand color ran out of palettes and this press started over at the best one. */
  restarted: boolean
}

interface Candidate { colors: Hex[]; scheme: string }
interface Judged extends Candidate { failing: string[]; brandNotes: string[]; score: number; primary: Hex; secondary: Hex }

/** Palettes that needed a nudge rank below ones that passed as they were. */
const NUDGE_COST = 0.05

/** How many results each random pool gives before the next press draws a new pool. */
const PER_POOL = 6
const MODELS: ModelId[] = ['ryb', 'oklch']

const BRAND_USE: Record<string, string> = {
  'Button label on primary': 'a button color with readable labels',
  'Links and logo (primary) on background': 'links on this background',
}
/** A plain sentence about a check the brand color fails, with the numbers. */
export const brandNote = (brand: Hex, ck: ContrastCheck) =>
  `${brand} is hard to read as ${BRAND_USE[ck.label] ?? ck.label.toLowerCase()}: ${formatRatio(contrast(ck.fg, ck.bg), 1)}:1, needs ${ck.large ? 3 : 4.5}:1.`

const oklab = (h: Hex) => rgbToOklab(hexToRgb(h)!)
const dist = (a: Hex, b: Hex) => { const x = oklab(a), y = oklab(b); return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b) }

function tidy(colors: Hex[], brand: Hex | null): Hex[] {
  const list = brand ? [brand, ...colors.filter(c => c !== brand)] : colors
  return [...new Set(list)].slice(0, 6)
}

function schemeCandidates(bases: Hex[], brand: Hex | null): Candidate[] {
  const out: Candidate[] = []
  for (const b of bases) for (const s of SCHEMES) for (const model of MODELS) for (const vary of [true, false])
    out.push({ colors: tidy(buildScheme(b, s.id, model, { vary }), brand), scheme: s.name })
  return out
}

function candidates(o: SiteOptions, pool: number): Candidate[] {
  if (o.feel !== 'any') {
    const name = MOODS.find(m => m.id === o.feel)!.name
    return moodPalettes(o.feel, { seed: pool + 1, count: 12, anchor: o.brand }).map(c => ({ colors: tidy(c.colors, o.brand), scheme: name }))
  }
  if (o.brand) return schemeCandidates([o.brand], o.brand)
  const r = rng(pool * 7919 + 17)
  const bases = Array.from({ length: 30 }, () => oklchToHex(0.45 + r() * 0.35, 0.06 + r() * 0.14, r() * 360))
  return schemeCandidates(bases, null)
}

const theme = (o: SiteOptions) => (o.dark ? 'dark' : 'light')
const brandPick = (o: SiteOptions) => (o.brand ? { primary: o.brand } : {})

/** Fix failing pairs by moving a palette color's lightness (hue and chroma kept), as Fix all
    does. The brand color never moves. Returns the colors and how many were moved. */
function repair(colors: Hex[], o: SiteOptions): { colors: Hex[]; moved: number } {
  let list = colors, moved = 0
  for (let pass = 0; pass < 3; pass++) {
    const roles = rolesFor(list, theme(o), o.neutrals, brandPick(o))
    const failing = contrastChecks(roles).filter(ck => checkFails(ck) && !(o.brand && ck.role === 'primary'))
    if (!failing.length) break
    for (const ck of failing) {
      const cur = roles[ck.role]
      if (!list.includes(cur) || cur === o.brand) continue
      const fixed = nudgeToPass(cur, ck.passes)
      if (fixed && fixed !== cur && !list.includes(fixed)) { list = list.map(c => (c === cur ? fixed : c)); moved++ }
    }
  }
  return { colors: list, moved }
}

// Print-safe: every color but the brand color becomes its nearest printable version, before the
// contrast repair and again after it (a lightness nudge can leave the print gamut). Candidates
// that then fail a check drop out like any other.
const forPrint = (colors: Hex[], o: SiteOptions) => (o.printSafe ? [...new Set(colors.map(c => (c === o.brand ? c : printable(c))))] : colors)

function judge(original: Candidate, o: SiteOptions): Judged {
  const repaired = repair(forPrint(original.colors, o), o)
  const colors = forPrint(repaired.colors, o), moved = repaired.moved
  const c = { ...original, colors }
  const roles = rolesFor(c.colors, theme(o), o.neutrals, brandPick(o))
  const checks = contrastChecks(roles)
  const isBrand = (ck: ContrastCheck) => !!o.brand && ck.role === 'primary'
  const mood = o.feel === 'any' ? null : MOODS.find(m => m.id === o.feel)!
  const allowChroma = mood ? Math.max(mood.c[1], mood.accent?.c[1] ?? 0) : undefined
  return {
    ...c,
    failing: checks.filter(ck => !isBrand(ck) && checkFails(ck)).map(ck => ck.label),
    brandNotes: o.brand ? checks.filter(ck => isBrand(ck) && checkFails(ck)).map(ck => brandNote(o.brand!, ck)) : [],
    score: paletteScore(c.colors, allowChroma === undefined ? undefined : { allowChroma }) - moved * NUDGE_COST,
    primary: roles.primary, secondary: roles.secondary,
  }
}

/** Passing candidates, best first, without near-duplicates; or, if none pass, the closest one. */
function ranked(o: SiteOptions, pool: number): { list: Judged[]; passed: boolean } {
  const all = candidates(o, pool).filter(c => c.colors.length >= 2).map(c => judge(c, o))
  const pass = all.filter(j => !j.failing.length).sort((a, b) => b.score - a.score)
  const list: Judged[] = []
  for (const j of pass) if (!list.some(k => dist(k.primary, j.primary) < 0.06 && dist(k.secondary, j.secondary) < 0.06)) list.push(j)
  if (list.length) return { list, passed: true }
  const closest = [...all].sort((a, b) => a.failing.length - b.failing.length || b.score - a.score)
  return { list: closest.slice(0, 1), passed: false }
}

export function generateSite(o: SiteOptions): SiteResult {
  // A brand color with "Any" always gives the same 32 candidates, so it steps through one list
  // and starts over; every other case draws a fresh random pool every PER_POOL presses.
  const fixed = !!o.brand && o.feel === 'any'
  const pool = fixed ? 0 : Math.floor(o.seed / PER_POOL)
  const { list, passed } = ranked(o, pool)
  const index = fixed ? o.seed % list.length : (o.seed % PER_POOL) % list.length
  const pick = list[index]
  return {
    colors: pick.colors, passed, failing: pick.failing, brandNotes: pick.brandNotes, scheme: pick.scheme,
    restarted: fixed && o.seed > 0 && index === 0,
  }
}
