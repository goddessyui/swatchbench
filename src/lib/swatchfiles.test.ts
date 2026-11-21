import { describe, expect, it } from 'vitest';
import { ase, crc32, gpl, procreate, zip } from './swatchfiles';

const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

describe('swatch files', () => {
  it('writes a valid ASE header, block count and length', async () => {
    const names = ['blue', 'orange'];
    const out = await bytes(ase(['#2F6FB0', '#E59A3A'], names));
    const v = new DataView(out.buffer);
    expect(String.fromCharCode(...out.slice(0, 4))).toBe('ASEF');
    expect(v.getUint16(4)).toBe(1);
    expect(v.getUint16(6)).toBe(0);
    expect(v.getUint32(8)).toBe(2);
    const blockBytes = (n: string) => 6 + 2 + (n.length + 1) * 2 + 4 + 12 + 2;
    expect(out.length).toBe(12 + blockBytes('blue') + blockBytes('orange'));
    // First color's red channel as float32 after the name and "RGB ".
    const off = 12 + 6 + 2 + 5 * 2;
    expect(String.fromCharCode(...out.slice(off, off + 4))).toBe('RGB ');
    expect(v.getFloat32(off + 4)).toBeCloseTo(0x2F / 255, 5);
  });

  it('computes CRC-32', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
  });

  it('writes zip local headers and an end-of-central-directory record', async () => {
    const out = await bytes(zip([{ name: 'a.txt', data: new TextEncoder().encode('hi') }]));
    const v = new DataView(out.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(out.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(out.length - 22 + 10, true)).toBe(1);
  });

  it('packs a Procreate palette with HSB values in 0..1', async () => {
    const out = await bytes(procreate(['#2F6FB0', '#FFFFFF'], 'Test'));
    const v = new DataView(out.buffer);
    const nameLen = v.getUint16(26, true);
    expect(new TextDecoder().decode(out.slice(30, 30 + nameLen))).toBe('Swatches.json');
    const size = v.getUint32(18, true);
    const json = JSON.parse(new TextDecoder().decode(out.slice(30 + nameLen, 30 + nameLen + size)));
    expect(json[0].name).toBe('Test');
    expect(json[0].swatches).toHaveLength(2);
    for (const s of json[0].swatches) {
      for (const k of ['hue', 'saturation', 'brightness']) {
        expect(s[k]).toBeGreaterThanOrEqual(0);
        expect(s[k]).toBeLessThanOrEqual(1);
      }
    }
    expect(json[0].swatches[1]).toMatchObject({ saturation: 0, brightness: 1 });
  });

  it('writes a GIMP palette', async () => {
    const text = await gpl(['#2F6FB0'], 'Test', ['blue']).text();
    expect(text.startsWith('GIMP Palette\nName: Test\n')).toBe(true);
    expect(text).toContain(' 47 111 176\tblue');
  });

  it('keeps every name on its own line in a GIMP palette', async () => {
    // A name with a line break would add lines the format doesn't expect, and could fake a color row.
    const text = await gpl(['#2F6FB0'], 'Two\nlines\r\n255 0 0\tRed', ['blue\nsky\u0007']).text();
    expect(text.split('\n')).toEqual(['GIMP Palette', 'Name: Two lines  255 0 0 Red', 'Columns: 1', '#', ' 47 111 176\tblue sky ', '']);
  });
});
