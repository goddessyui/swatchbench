/* Swatch files for art apps, written in the browser with no libraries:
   - Adobe Swatch Exchange (.ase): Photoshop, Illustrator, InDesign, Affinity, Clip Studio
   - Procreate (.swatches): a ZIP holding Swatches.json with HSB values
   - GIMP palette (.gpl): GIMP, Krita, Inkscape, Aseprite */
(function (global) {
  'use strict';
  const { hexToRgb } = global.Color;

  // ---------- Adobe Swatch Exchange ----------
  // Big-endian. Header "ASEF", version 1.0, block count, then one block per color:
  // type 0x0001, length, name (UTF-16BE with terminator), model "RGB ", 3 × float32, type 2 (normal).
  function ase(colors, names = []) {
    const blocks = colors.map((hex, i) => {
      const name = (names[i] || hex).slice(0, 60);
      const nameLen = name.length + 1;
      const len = 2 + nameLen * 2 + 4 + 12 + 2;
      const buf = new DataView(new ArrayBuffer(6 + len));
      let o = 0;
      buf.setUint16(o, 0x0001); o += 2;
      buf.setUint32(o, len); o += 4;
      buf.setUint16(o, nameLen); o += 2;
      for (let k = 0; k < name.length; k++) { buf.setUint16(o, name.charCodeAt(k)); o += 2; }
      buf.setUint16(o, 0); o += 2;
      'RGB '.split('').forEach(ch => { buf.setUint8(o++, ch.charCodeAt(0)); });
      const { r, g, b } = hexToRgb(hex);
      [r, g, b].forEach(v => { buf.setFloat32(o, v); o += 4; });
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
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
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
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }

  // ---------- Procreate ----------
  function toHsb(hex) {
    const { r, g, b } = hexToRgb(hex);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { hue: h, saturation: max ? d / max : 0, brightness: max };
  }
  function procreate(colors, name = 'Swatchbench') {
    const json = [{ name, swatches: colors.slice(0, 30).map(hex => ({ ...toHsb(hex), alpha: 1, colorSpace: 0 })) }];
    return zip([{ name: 'Swatches.json', data: new TextEncoder().encode(JSON.stringify(json)) }]);
  }

  // ---------- GIMP / Krita ----------
  function gpl(colors, name = 'Swatchbench', names = []) {
    const lines = colors.map((hex, i) => {
      const { r, g, b } = hexToRgb(hex);
      const v = [r, g, b].map(x => String(Math.round(x * 255)).padStart(3, ' ')).join(' ');
      return `${v}\t${names[i] || hex}`;
    });
    return new Blob([`GIMP Palette\nName: ${name}\nColumns: ${Math.min(colors.length, 8)}\n#\n${lines.join('\n')}\n`], { type: 'text/plain' });
  }

  function download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  global.SwatchFiles = { ase, procreate, gpl, zip, crc32, download };
})(window);
