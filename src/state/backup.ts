/* Saved-palette backups: a small versioned JSON file people can keep and load back in,
   since palettes otherwise live only in one browser's storage. */
import { normalizeHex } from '../lib/color'
import type { SavedPalette, MockupSettings } from './store'

const FORMAT = 'swatchbench-palettes'
// Browsers keep about 5 MB per site, and a palette is well under 1 KB. Without these limits one
// oversized file could fill storage, and every later save would be lost on reload.
export const MAX_BACKUP_CHARS = 1_000_000
/** The most palettes one backup file holds, and the most a restore fills Saved up to. */
export const MAX_PALETTES = 500
// Names and tags typed in the app follow these too, so nothing is cut short on the next load.
export const MAX_NAME_CHARS = 80
export const MAX_TAG_CHARS = 40
export const MAX_TAGS = 20
// Tabs, line breaks and other control characters in a name would break line-based swatch files.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/g
const text = (s: string) => s.replace(CONTROL, ' ').trim()

/** Tags, cleaned: trimmed, lowercase, each and the list within the limits, no repeats. */
const cleanTags = (tags: string[]) =>
  [...new Set(tags.map(t => text(t).toLowerCase().slice(0, MAX_TAG_CHARS).trim()).filter(Boolean))].slice(0, MAX_TAGS)
/** Tags typed into a palette's tag field, separated by commas. */
export const parseTags = (typed: string) => cleanTags(typed.split(','))

export function backupJson(saved: SavedPalette[]): string {
  return JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), palettes: saved }, null, 2) + '\n'
}

/** Parse a backup file. Accepts this app's format or a bare array; drops anything malformed. */
export function parseBackup(text: string): SavedPalette[] {
  if (text.length > MAX_BACKUP_CHARS) throw new Error("That file is too big to be a Swatchbench backup.")
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new Error("That file isn't valid JSON.") }
  const list = Array.isArray(data) ? data : (data as { palettes?: unknown })?.palettes
  if (!Array.isArray(list)) throw new Error("That file doesn't contain Swatchbench palettes.")
  const out: SavedPalette[] = []
  for (const raw of list.slice(0, MAX_PALETTES)) {
    const p = cleanPalette(raw)
    // IDs are given out on import, so none from the file can clash with one already saved.
    if (p) out.push({ ...p, id: 0 })
  }
  if (!out.length) throw new Error('No palettes found in that file.')
  return out
}

/** One palette from a backup file or browser storage, cleaned; null if it has no usable color.
    The ID is kept as found (0 if it isn't a number); callers make IDs unique. */
export function cleanPalette(raw: unknown): SavedPalette | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const colors = (Array.isArray(r.colors) ? r.colors : []).map(c => (typeof c === 'string' ? normalizeHex(c) : null)).filter((c): c is string => !!c).slice(0, 12)
  if (colors.length < 1) return null
  return {
    id: typeof r.id === 'number' && Number.isSafeInteger(r.id) && r.id > 0 ? r.id : 0,
    name: typeof r.name === 'string' && text(r.name) ? text(r.name).slice(0, MAX_NAME_CHARS) : 'Palette',
    tags: Array.isArray(r.tags) ? cleanTags(r.tags.filter((t): t is string => typeof t === 'string')) : [],
    colors,
    at: typeof r.at === 'string' && !Number.isNaN(Date.parse(r.at)) ? r.at : new Date().toISOString(),
    ...(cleanMockup(r.mockup) ? { mockup: cleanMockup(r.mockup)! } : {}),
  }
}

const THEMES = ['light', 'dark'] as const
const NEUTRAL_IDS = ['tinted', 'warm', 'neutral', 'cool', 'pure'] as const
const LAYOUT_IDS = ['website', 'branding', 'shop', 'app', 'social', 'packaging', 'poster'] as const
const ROLE_IDS = ['bg', 'surface', 'text', 'muted', 'primary', 'secondary', 'accent'] as const
/** Mockups settings stored with a palette, each field checked; anything unknown is dropped. */
export function cleanMockup(raw: unknown): MockupSettings | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const theme = THEMES.find(t => t === r.theme), neutrals = NEUTRAL_IDS.find(n => n === r.neutrals), layout = LAYOUT_IDS.find(l => l === r.layout)
  if (!theme || !neutrals || !layout) return null
  const overrides: MockupSettings['overrides'] = {}
  if (r.overrides && typeof r.overrides === 'object') for (const role of ROLE_IDS) {
    const v = (r.overrides as Record<string, unknown>)[role]
    const hex = typeof v === 'string' ? normalizeHex(v) : null
    if (hex) overrides[role] = hex
  }
  return { theme, neutrals, layout, overrides }
}
