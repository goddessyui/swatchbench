/* Reading swatch files back in: Procreate (.swatches), Adobe Swatch Exchange (.ase, from Photoshop,
   Illustrator, Affinity, Clip Studio), and GIMP palettes (.gpl, from GIMP, Krita, Aseprite,
   Inkscape). Each file becomes one or more palettes (an .ase group or a Procreate palette is one
   palette), capped at the 12 colors a saved palette holds. Everything stays on the device. */
import { normalizeHex, hslToHex, rgbToHex, type Hex } from './color'

interface ImportedPalette { name: string; colors: Hex[] }
const MAX_COLORS = 12
const MAX_FILE_BYTES = 5_000_000
// A real Procreate palette is a few kilobytes of JSON. Compressed data can expand a thousand
// times over, so the unpacked size has its own limit.
const MAX_UNZIPPED_BYTES = 1_000_000
const DAMAGED = "That file is damaged, or isn't a swatch file Swatchbench can read."
/** An error whose message is written for the person importing the file. Anything else thrown
    while reading a file (a read past its end, broken JSON, bad compression) is the engine's own
    wording, and is replaced with DAMAGED before it reaches a toast. */
class SwatchError extends Error {}

/** Splits long palettes into parts of at most 12, numbered "Name 1", "Name 2". */
function chunk(name: string, colors: Hex[]): ImportedPalette[] {
  const unique = [...new Set(colors)]
  if (unique.length <= MAX_COLORS) return unique.length ? [{ name, colors: unique }] : []
  const out: ImportedPalette[] = []
  for (let i = 0; i < unique.length; i += MAX_COLORS) out.push({ name: `${name} ${i / MAX_COLORS + 1}`, colors: unique.slice(i, i + MAX_COLORS) })
  return out
}

// ---------- GIMP / Krita (.gpl) ----------
export function parseGpl(text: string, fallbackName: string): ImportedPalette[] {
  const lines = text.split(/\r?\n/)
  if (!/^GIMP Palette/.test(lines[0] ?? '')) throw new SwatchError("That isn't a GIMP palette file.")
  let name = fallbackName
  const colors: Hex[] = []
  for (const line of lines.slice(1)) {
    const named = /^Name:\s*(.+)$/.exec(line)
    if (named) { name = named[1].trim() || name; continue }
    const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/.exec(line)
    if (m) colors.push(rgbToHex({ r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255 }))
  }
  return chunk(name, colors)
}

// ---------- Adobe Swatch Exchange (.ase) ----------
// Big-endian: "ASEF", version, block count, then blocks. 0xC001 starts a group (its name),
// 0xC002 ends it, 0x0001 is a color: a UTF-16 name, a color model, and float components.
const labToHex = (L: number, a: number, b: number): Hex => {
  // CIELAB (D50, as ASE stores it) to sRGB via XYZ and the Bradford-adapted matrix.
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200
  const inv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27))
  const X = 0.96422 * inv(fx), Y = inv(fy), Z = 0.82521 * inv(fz)
  const lin = [
    3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z,
    -0.9787684 * X + 1.9161415 * Y + 0.0334540 * Z,
    0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z,
  ].map(c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055))
  return rgbToHex({ r: lin[0], g: lin[1], b: lin[2] })
}

export function parseAse(buf: ArrayBuffer, fallbackName: string): ImportedPalette[] {
  const v = new DataView(buf)
  if (buf.byteLength < 12 || String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)) !== 'ASEF') throw new SwatchError("That isn't an Adobe swatch file.")
  const blocks = v.getUint32(8)
  let off = 12
  const groups: ImportedPalette[] = []
  let current: ImportedPalette = { name: fallbackName, colors: [] }
  const readName = (at: number) => {
    const len = v.getUint16(at)
    let s = ''
    for (let i = 0; i < len - 1; i++) s += String.fromCharCode(v.getUint16(at + 2 + i * 2))
    return { name: s, end: at + 2 + len * 2 }
  }
  for (let n = 0; n < blocks && off + 6 <= buf.byteLength; n++) {
    const type = v.getUint16(off), len = v.getUint32(off + 2), body = off + 6
    if (body + len > buf.byteLength) break
    if (type === 0xC001) {
      if (current.colors.length) groups.push(current)
      current = { name: readName(body).name || fallbackName, colors: [] }
    } else if (type === 0xC002) {
      if (current.colors.length) groups.push(current)
      current = { name: fallbackName, colors: [] }
    } else if (type === 0x0001) {
      const { end } = readName(body)
      const model = String.fromCharCode(v.getUint8(end), v.getUint8(end + 1), v.getUint8(end + 2), v.getUint8(end + 3))
      const f = (i: number) => v.getFloat32(end + 4 + i * 4)
      let hex: Hex | null = null
      if (model === 'RGB ') hex = rgbToHex({ r: f(0), g: f(1), b: f(2) })
      else if (model === 'Gray') hex = rgbToHex({ r: f(0), g: f(0), b: f(0) })
      // A plain conversion: without the printer's profile, CMYK on screen is approximate.
      else if (model === 'CMYK') hex = rgbToHex({ r: (1 - f(0)) * (1 - f(3)), g: (1 - f(1)) * (1 - f(3)), b: (1 - f(2)) * (1 - f(3)) })
      else if (model === 'LAB ') hex = labToHex(f(0) * 100, f(1), f(2))
      if (hex) current.colors.push(hex)
    }
    off = body + len
  }
  if (current.colors.length) groups.push(current)
  return groups.flatMap(g => chunk(g.name, g.colors))
}

// ---------- Procreate (.swatches: a zip holding Swatches.json) ----------
/** Unpacks deflate data, stopping as soon as it passes MAX_UNZIPPED_BYTES. */
async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > MAX_UNZIPPED_BYTES) {
      await reader.cancel()
      throw new SwatchError('That file is too big to be a swatch file.')
    }
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

async function unzipEntry(buf: ArrayBuffer, wanted: RegExp): Promise<Uint8Array | null> {
  const v = new DataView(buf)
  let off = 0
  while (off + 30 <= buf.byteLength && v.getUint32(off, true) === 0x04034b50) {
    const method = v.getUint16(off + 8, true), size = v.getUint32(off + 18, true)
    const nameLen = v.getUint16(off + 26, true), extraLen = v.getUint16(off + 28, true)
    const name = new TextDecoder().decode(new Uint8Array(buf, off + 30, nameLen))
    const start = off + 30 + nameLen + extraLen
    if (wanted.test(name)) {
      const data = new Uint8Array(buf, start, size)
      if (method === 0) return data
      if (method === 8) return inflate(data)
      throw new SwatchError('That Procreate file uses a compression this app can’t read.')
    }
    off = start + size
  }
  return null
}

function hsbToHex(h: number, s: number, b: number): Hex {
  // HSB (HSV) to HSL, which the color module converts.
  const l = b * (1 - s / 2)
  const sl = l === 0 || l === 1 ? 0 : (b - l) / Math.min(l, 1 - l)
  return hslToHex({ h: h * 360, s: sl, l })
}

export async function parseProcreate(buf: ArrayBuffer, fallbackName: string): Promise<ImportedPalette[]> {
  const bytes = await unzipEntry(buf, /(^|\/)Swatches\.json$/i)
  if (!bytes) throw new SwatchError("That isn't a Procreate swatches file.")
  const json: unknown = JSON.parse(new TextDecoder().decode(bytes))
  const list = Array.isArray(json) ? json : [json]
  return list.flatMap((p: { name?: unknown; swatches?: unknown }) => {
    const swatches = Array.isArray(p?.swatches) ? p.swatches : []
    const colors = swatches.flatMap((w: { hue?: unknown; saturation?: unknown; brightness?: unknown } | null) =>
      w && typeof w.hue === 'number' && typeof w.saturation === 'number' && typeof w.brightness === 'number' ? [hsbToHex(w.hue, w.saturation, w.brightness)] : [])
    return chunk(typeof p?.name === 'string' && p.name.trim() ? p.name.trim() : fallbackName, colors)
  })
}

/** Reads any supported swatch file by its extension. Throws a message fit to show if it can't. */
export async function readSwatchFile(file: File): Promise<ImportedPalette[]> {
  if (file.size > MAX_FILE_BYTES) throw new SwatchError('That file is too big to be a swatch file.')
  const base = file.name.replace(/\.[^.]+$/, '') || 'Imported'
  const ext = (/\.([^.]+)$/.exec(file.name)?.[1] ?? '').toLowerCase()
  if (ext !== 'gpl' && ext !== 'ase' && ext !== 'swatches') throw new SwatchError('Swatchbench reads .swatches, .ase, and .gpl files.')
  let palettes: ImportedPalette[]
  try {
    palettes = ext === 'gpl' ? parseGpl(await file.text(), base)
      : ext === 'ase' ? parseAse(await file.arrayBuffer(), base)
      : await parseProcreate(await file.arrayBuffer(), base)
  } catch (e) {
    throw e instanceof SwatchError ? e : new SwatchError(DAMAGED)
  }
  // A color that isn't a real one (a NaN or infinite value in the file) is dropped, and so is a
  // palette left with none.
  const usable = palettes
    .map(p => ({ name: p.name.slice(0, 80), colors: p.colors.map(c => normalizeHex(c)).filter((c): c is Hex => !!c) }))
    .filter(p => p.colors.length > 0)
  if (!usable.length) throw new SwatchError('No colors were found in that file.')
  return usable
}
