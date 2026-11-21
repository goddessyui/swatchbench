/* Saved-palette backups: a small versioned JSON file people can keep and load back in,
   since palettes otherwise live only in one browser's storage. */
import { normalizeHex } from '../lib/color'
import type { SavedPalette } from './store'

const FORMAT = 'swatchbench-palettes'
// Browsers keep about 5 MB per site, and a palette is well under 1 KB. Without these limits one
// oversized file could fill storage, and every later save would be lost on reload.
export const MAX_BACKUP_CHARS = 1_000_000
/** The most palettes one backup file holds, and the most a restore fills Saved up to. */
export const MAX_PALETTES = 500
const MAX_TAG_CHARS = 40
// Tabs, line breaks and other control characters in a name would break line-based swatch files.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/g
const text = (s: string) => s.replace(CONTROL, ' ').trim()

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
    name: typeof r.name === 'string' && text(r.name) ? text(r.name).slice(0, 80) : 'Palette',
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string').map(t => text(t).toLowerCase().slice(0, MAX_TAG_CHARS)).filter(Boolean).slice(0, 20) : [],
    colors,
    at: typeof r.at === 'string' && !Number.isNaN(Date.parse(r.at)) ? r.at : new Date().toISOString(),
  }
}
