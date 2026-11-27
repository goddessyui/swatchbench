import { describe, expect, it } from 'vitest';
import { hexToOklch, hexToRgb, rgbToOklab } from './color';
import { averageAt, cropData, extract, fitsDecodeLimit, studyView } from './image';
import type { PixelData } from './image';

// Top half sky blue, bottom half sand, written as RGBA pixels.
function twoRegion(w = 40, h = 40): PixelData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    const c = y < h / 2 ? [110, 160, 220] : [220, 200, 150];
    data.set([c[0], c[1], c[2], 255], o);
  }
  return { data, width: w, height: h };
}
const near = (hex: string, rgb: number[]) => {
  const a = rgbToOklab(hexToRgb(hex)!), b = rgbToOklab({ r: rgb[0] / 255, g: rgb[1] / 255, b: rgb[2] / 255 });
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b) < 0.02;
};

describe('image', () => {
  it('extracts both colors of a two-region image', () => {
    const { dominant, harmonious } = extract(twoRegion());
    expect(dominant.some(c => near(c.hex, [110, 160, 220]))).toBe(true);
    expect(dominant.some(c => near(c.hex, [220, 200, 150]))).toBe(true);
    expect(harmonious.length).toBeGreaterThanOrEqual(2);
    const total = dominant.reduce((a, c) => a + c.share, 0);
    expect(total).toBeGreaterThan(0.99);
  });

  it('crops the requested sub-rectangle', () => {
    const src = twoRegion(10, 10);
    const out = cropData(src, { x: 2, y: 4, w: 3, h: 2 });
    expect(out.width).toBe(3);
    expect(out.height).toBe(2);
    expect(Array.from(out.data.slice(0, 4))).toEqual([110, 160, 220, 255]); // row 4 is still sky
    expect(Array.from(out.data.slice(12, 16))).toEqual([220, 200, 150, 255]); // row 5 is sand
  });

  it('renders the value view as gray', () => {
    const { image, counts } = studyView(twoRegion(8, 8), 'value');
    expect(counts).toBeNull();
    for (let i = 0; i < image.data.length; i += 4) {
      expect(image.data[i]).toBe(image.data[i + 1]);
      expect(image.data[i + 1]).toBe(image.data[i + 2]);
    }
  });

  it('counts warm and cool pixels in the temperature view', () => {
    const { counts } = studyView(twoRegion(8, 8), 'temp');
    expect(counts).toEqual({ warm: 32, cool: 32, neutral: 0 });
  });

  it('bands values into three levels for notan3', () => {
    const { image } = studyView(twoRegion(8, 8), 'notan3');
    const levels = new Set<number>();
    for (let i = 0; i < image.data.length; i += 4) levels.add(image.data[i]);
    for (const v of levels) expect([33, 128, 235]).toContain(v);
  });
});

// Eight vertical bands: two vivid, two muted, two deep, two dark.
function moodBands(w = 80, h = 40): PixelData {
  const bands = [[230, 40, 50], [250, 190, 30], [150, 160, 165], [190, 180, 170], [30, 90, 110], [110, 40, 60], [20, 22, 30], [45, 30, 25]];
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = bands[Math.floor(x / (w / bands.length))];
    data.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
  }
  return { data, width: w, height: h };
}

describe('image palette moods', () => {
  const img = moodBands();
  const lc = (hex: string) => hexToOklch(hex);
  it('bright picks saturated, light colors', () => {
    const { harmonious } = extract(img, 10, 'bright');
    expect(harmonious.length).toBeGreaterThanOrEqual(2);
    expect(harmonious.some(c => near(c.hex, [230, 40, 50]) || near(c.hex, [250, 190, 30]))).toBe(true);
  });
  it('muted keeps chroma low', () => {
    const { harmonious } = extract(img, 10, 'muted');
    const fitting = harmonious.filter(c => lc(c.hex).C <= 0.07);
    expect(fitting.length).toBeGreaterThanOrEqual(2);
  });
  it('dark keeps lightness low', () => {
    const { harmonious } = extract(img, 10, 'dark');
    expect(harmonious.filter(c => lc(c.hex).L <= 0.42).length).toBeGreaterThanOrEqual(2);
  });
  it('never returns an empty palette, even when nothing fits', () => {
    const { harmonious } = extract(twoRegion(), 10, 'dark');
    expect(harmonious.length).toBeGreaterThanOrEqual(2);
  });
});

describe('image size limit', () => {
  it('accepts phone photos up to 50 megapixels', () => {
    expect(fitsDecodeLimit(4000, 3000)).toBe(true);
    expect(fitsDecodeLimit(8160, 6120)).toBe(true);
  });

  it('refuses images too big to decode safely', () => {
    expect(fitsDecodeLimit(30000, 30000)).toBe(false);
    expect(fitsDecodeLimit(10000, 6000)).toBe(false);
  });
});

describe('picking a pixel', () => {
  // A 4 × 4 image of one color, with the top-left pixel transparent.
  const flat = (): PixelData => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) data.set([200, 100, 50, 255], i * 4);
    data.set([0, 0, 0, 0], 0);
    return { data, width: 4, height: 4 };
  };

  it('gives the same color at an edge or corner as in the middle', () => {
    const img = flat();
    expect(averageAt(img, 2, 2)).toBe('#C86432');
    expect(averageAt(img, 3, 3)).toBe('#C86432');
    expect(averageAt(img, 3, 1)).toBe('#C86432');
  });

  it('leaves transparent pixels out of the average', () => {
    expect(averageAt(flat(), 1, 1)).toBe('#C86432');
  });

  it('has no color for a spot that is all transparent', () => {
    const data = new Uint8ClampedArray(2 * 2 * 4);
    expect(averageAt({ data, width: 2, height: 2 }, 0, 0)).toBeNull();
  });
});
