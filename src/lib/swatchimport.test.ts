import { describe, expect, it } from 'vitest'
import { readSwatchFile } from './swatchimport'
import { procreate, zip } from './swatchfiles'

/** A zip with one deflate-compressed entry, as other zip tools write them (ours stores entries
    uncompressed). Only the local header the reader looks at is filled in. */
async function deflatedZip(name: string, raw: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const packed = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  const nameBytes = new TextEncoder().encode(name)
  const head = new DataView(new ArrayBuffer(30))
  head.setUint32(0, 0x04034b50, true)
  head.setUint16(8, 8, true)
  head.setUint32(18, packed.length, true)
  head.setUint16(26, nameBytes.length, true)
  return new Blob([head.buffer, nameBytes, packed]).arrayBuffer()
}
const json = (value: unknown) => new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value))

describe('reading swatch files', () => {
  it('reads a Procreate file this app wrote', async () => {
    const file = new File([await procreate(['#2F6FB0', '#E59A3A'], 'Ocean').arrayBuffer()], 'ocean.swatches')
    const [p] = await readSwatchFile(file)
    expect(p.name).toBe('Ocean')
    expect(p.colors).toHaveLength(2)
  })

  it('reads a compressed Procreate file', async () => {
    const buf = await deflatedZip('Swatches.json', json([{ name: 'Sea', swatches: [{ hue: 0.6, saturation: 0.5, brightness: 0.5 }] }]))
    const [p] = await readSwatchFile(new File([buf], 'sea.swatches'))
    expect(p.name).toBe('Sea')
    expect(p.colors).toHaveLength(1)
  })

  it('stops unpacking a file that expands past the limit', async () => {
    // Two megabytes of zeros pack down to about two kilobytes.
    const buf = await deflatedZip('Swatches.json', new Uint8Array(2_000_000))
    expect(buf.byteLength).toBeLessThan(50_000)
    await expect(readSwatchFile(new File([buf], 'bomb.swatches'))).rejects.toThrow(/too big/)
  })

  it('says a damaged file is damaged, not what the engine tripped on', async () => {
    // An Adobe file whose one color block claims a 65,535-character name in a 4-byte body.
    const v = new DataView(new ArrayBuffer(22))
    'ASEF'.split('').forEach((ch, i) => v.setUint8(i, ch.charCodeAt(0)))
    v.setUint16(4, 1); v.setUint32(8, 1)
    v.setUint16(12, 0x0001); v.setUint32(14, 4); v.setUint16(18, 0xFFFF)
    await expect(readSwatchFile(new File([v.buffer], 'broken.ase'))).rejects.toThrow(/damaged/)
    // A Procreate file whose JSON is cut short.
    const cut = await zip([{ name: 'Swatches.json', data: json('[{"name":"x","swatches":[') }]).arrayBuffer()
    await expect(readSwatchFile(new File([cut], 'cut.swatches'))).rejects.toThrow(/damaged/)
  })

  it('drops colors that are not real colors, and palettes left empty', async () => {
    // 1e999 reads as Infinity, which no hue is.
    const bad = await zip([{ name: 'Swatches.json', data: json('[{"name":"x","swatches":[{"hue":1e999,"saturation":1,"brightness":1}]}]') }]).arrayBuffer()
    await expect(readSwatchFile(new File([bad], 'bad.swatches'))).rejects.toThrow(/No colors/)
  })

  it('keeps its own messages for the wrong kind of file', async () => {
    await expect(readSwatchFile(new File(['hello'], 'notes.txt'))).rejects.toThrow(/reads \.swatches, \.ase, and \.gpl/)
    await expect(readSwatchFile(new File(['hello'], 'notes.gpl'))).rejects.toThrow(/GIMP palette/)
  })
})
