/* Saved-palette backups: a small versioned JSON file people can keep and load back in,
   since palettes otherwise live only in one browser's storage. */
import { normalizeHex } from '../lib/color'
import type { SavedPalette } from './store'

const FORMAT = 'swatchbench-palettes'
// Browsers keep about 5 MB per site, and a palette is well under 1 KB. Without these limits one
// oversized file could fill storage, and every later save would be lost on reload.
export const MAX_BACKUP_CHARS = 1_000_000
const MAX_PALETTES = 500
const MAX_TAG_CHARS = 40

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
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const colors = (Array.isArray(r.colors) ? r.colors : []).map(c => (typeof c === 'string' ? normalizeHex(c) : null)).filter((c): c is string => !!c).slice(0, 12)
    if (colors.length < 1) continue
    out.push({
      id: 0,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : 'Palette',
      tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string').map(t => t.trim().toLowerCase().slice(0, MAX_TAG_CHARS)).filter(Boolean).slice(0, 20) : [],
      colors,
      at: typeof r.at === 'string' && !Number.isNaN(Date.parse(r.at)) ? r.at : new Date().toISOString(),
    })
  }
  if (!out.length) throw new Error('No palettes found in that file.')
  return out
}
