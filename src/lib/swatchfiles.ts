/* Swatch files for art apps, written in the browser with no libraries:
   - Adobe Swatch Exchange (.ase): Photoshop, Illustrator, InDesign, Affinity, Clip Studio
   - Procreate (.swatches): a ZIP holding Swatches.json with HSB values
   - GIMP palette (.gpl): GIMP, Krita, Inkscape, Aseprite */
import { hexToRgb } from './color';
import type { Hex, RGB } from './color';

const rgbOf = (hex: Hex): RGB => hexToRgb(hex) as RGB;

// ---------- Adobe Swatch Exchange ----------
// Big-endian. Header "ASEF", version 1.0, block count, then one block per color:
// type 0x0001, length, name (UTF-16BE with terminator), model "RGB " (3 × float32) or "CMYK"
// (4 × float32, from lib/print's approximate conversion, for InDesign and Illustrator), type 2.
export function ase(colors: Hex[], names: string[] = [], cmyk?: (hex: Hex) => [number, number, number, number]): Blob {
  const blocks = colors.map((hex, i) => {
    const name = (names[i] || hex).slice(0, 60);
    const nameLen = name.length + 1;
    const len = 2 + nameLen * 2 + 4 + (cmyk ? 16 : 12) + 2;
    const buf = new DataView(new ArrayBuffer(6 + len));
    let o = 0;
    buf.setUint16(o, 0x0001); o += 2;
    buf.setUint32(o, len); o += 4;
    buf.setUint16(o, nameLen); o += 2;
    for (let k = 0; k < name.length; k++) { buf.setUint16(o, name.charCodeAt(k)); o += 2; }
    buf.setUint16(o, 0); o += 2;
    (cmyk ? 'CMYK' : 'RGB ').split('').forEach(ch => { buf.setUint8(o++, ch.charCodeAt(0)); });
    const { r, g, b } = rgbOf(hex);
    (cmyk ? cmyk(hex).map(v => v / 100) : [r, g, b]).forEach(v => { buf.setFloat32(o, v); o += 4; });
    buf.setUint16(o, 2);
    return new Uint8Array(buf.buffer);
  });
  const head = new DataView(new ArrayBuffer(12));
  'ASEF'.split('').forEach((ch, i) => head.setUint8(i, ch.charCodeAt(0)));
  head.setUint16(4, 1); head.setUint16(6, 0); head.setUint32(8, blocks.length);
  return new Blob([new Uint8Array(head.buffer), ...blocks], { type: 'application/octet-stream' });
}

// ---------- ZIP (stored, no compression) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes: Uint8Array): number {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
interface ZipEntry { name: string; data: Uint8Array }
export function zip(files: ZipEntry[]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  files.forEach(({ name, data }) => {
    const nameBytes = enc.encode(name), crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  });
  const cenSize = central.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: 'application/zip' });
}

// ---------- Procreate ----------
interface Hsb { hue: number; saturation: number; brightness: number }
function toHsb(hex: Hex): Hsb {
  const { r, g, b } = rgbOf(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { hue: h, saturation: max ? d / max : 0, brightness: max };
}
export function procreate(colors: Hex[], name = 'Swatchbench'): Blob {
  const json = [{ name, swatches: colors.slice(0, 30).map(hex => ({ ...toHsb(hex), alpha: 1, colorSpace: 0 })) }];
  return zip([{ name: 'Swatches.json', data: new TextEncoder().encode(JSON.stringify(json)) }]);
}

// ---------- GIMP / Krita ----------
// One line per entry: a line break or tab inside a name would start a new entry or field.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, ' ');
export function gpl(colors: Hex[], name = 'Swatchbench', names: string[] = []): Blob {
  const lines = colors.map((hex, i) => {
    const { r, g, b } = rgbOf(hex);
    const v = [r, g, b].map(x => String(Math.round(x * 255)).padStart(3, ' ')).join(' ');
    return `${v}\t${oneLine(names[i] || hex)}`;
  });
  return new Blob([`GIMP Palette\nName: ${oneLine(name)}\nColumns: ${Math.min(colors.length, 8)}\n#\n${lines.join('\n')}\n`], { type: 'text/plain' });
}

export function download(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
