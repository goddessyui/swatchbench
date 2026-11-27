/* Image sampling and palette extraction.
   Extraction runs k-means in OKLab (perceptually even distances), then picks the subset
   of extracted colors that scores best on the Ou & Luo harmony model. */
import { rgbToOklab, rgbToHex, hexToOklch, hexToRgb } from './color';
import type { Hex, RGB, Oklab } from './color';
import { harmony } from './theory';

export interface ExtractedColor { hex: Hex; share: number }
export interface Extraction { dominant: ExtractedColor[]; harmonious: ExtractedColor[] }
/** The part of ImageData these functions read; real ImageData satisfies it. */
export interface PixelData { data: Uint8ClampedArray; width: number; height: number }
type StudyMode = 'value' | 'notan3' | 'notan5' | 'temp';
interface TempCounts { warm: number; cool: number; neutral: number }
export interface Region { x: number; y: number; w: number; h: number }

type Point = [number, number, number, RGB];
type Center = [number, number, number];

/** The browser decodes the whole image (4 bytes a pixel) before it can be scaled down, so a
    30,000 × 30,000 file needs 3.6 GB and can freeze the tab. 50 megapixels (about 200 MB) still
    takes nearly every phone photo. */
export const MAX_IMAGE_PIXELS = 50_000_000;
export const fitsDecodeLimit = (width: number, height: number): boolean => width * height <= MAX_IMAGE_PIXELS;

// ImageData exists in browsers; in Node (tests) fall back to a plain object of the same shape.
function makeImageData(w: number, h: number): ImageData {
  if (typeof ImageData !== 'undefined') return new ImageData(w, h);
  return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h, colorSpace: 'srgb' } as unknown as ImageData;
}

// Downsample pixels into OKLab points. Transparent pixels are skipped.
function samplePixels(imageData: PixelData, maxPoints = 12000): Point[] {
  const { data, width, height } = imageData;
  const total = width * height;
  const step = Math.max(1, Math.floor(total / maxPoints));
  const pts: Point[] = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 128) continue;
    const rgb = { r: data[o] / 255, g: data[o + 1] / 255, b: data[o + 2] / 255 };
    const lab = rgbToOklab(rgb);
    pts.push([lab.L, lab.a, lab.b, rgb]);
  }
  return pts;
}

// k-means++ seeding, then Lloyd iterations.
function kmeans(pts: Point[], k: number, iters = 14): ExtractedColor[] {
  if (pts.length === 0) return [];
  k = Math.min(k, pts.length);
  const d2 = (p: Point | Center, c: Center) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
  const head = (p: Point): Center => [p[0], p[1], p[2]];
  const centers: Center[] = [head(pts[Math.floor(pts.length / 2)])];
  while (centers.length < k) {
    const dists = pts.map(p => Math.min(...centers.map(c => d2(p, c))));
    const sum = dists.reduce((a, b) => a + b, 0);
    let t = Math.random() * sum, idx = 0;
    while (t > dists[idx] && idx < dists.length - 1) t -= dists[idx++];
    centers.push(head(pts[idx]));
  }
  let assign: number[] = new Array(pts.length).fill(0);
  for (let it = 0; it < iters; it++) {
    assign = pts.map(p => {
      let best = 0, bd = Infinity;
      centers.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; best = i; } });
      return best;
    });
    const acc = centers.map(() => [0, 0, 0, 0]);
    pts.forEach((p, i) => { const a = acc[assign[i]]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; });
    acc.forEach((a, i) => { if (a[3]) centers[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  // Report the average sRGB of each cluster (avoids OKLab→sRGB gamut issues).
  const sums = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
  pts.forEach((p, i) => { const s = sums[assign[i]]; s.r += p[3].r; s.g += p[3].g; s.b += p[3].b; s.n++; });
  return sums.filter(s => s.n > 0).map(s => ({
    hex: rgbToHex({ r: s.r / s.n, g: s.g / s.n, b: s.b / s.n }),
    share: s.n / pts.length,
  })).sort((a, b) => b.share - a.share);
}

const oklabOf = (hex: Hex): Oklab => rgbToOklab(hexToRgb(hex) as RGB);

// Merge clusters that are visually near-identical.
function dedupe(colors: ExtractedColor[], minDist = 0.045): ExtractedColor[] {
  const out: (ExtractedColor & { lab: Oklab })[] = [];
  colors.forEach(c => {
    const lab = oklabOf(c.hex);
    const twin = out.find(o => Math.hypot(o.lab.L - lab.L, o.lab.a - lab.a, o.lab.b - lab.b) < minDist);
    if (twin) twin.share += c.share; else out.push({ ...c, lab });
  });
  return out.map(({ hex, share }) => ({ hex, share }));
}

function* combos<T>(arr: T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) { yield acc; return; }
  for (let i = start; i < arr.length; i++) yield* combos(arr, k, i + 1, [...acc, arr[i]]);
}

// Best-harmonizing subset. Small weight for coverage so the result still represents the image.
// The harmony model rewards similar colors, so on its own it would return five shades of
// the same tan. Members must be clearly distinct (Moon & Spencer's "no ambiguity") and
// light–dark range is rewarded so the set is usable for text and backgrounds.
function harmoniousSubset(colors: ExtractedColor[], size = 5): ExtractedColor[] {
  const labs = new Map(colors.map(c => [c, oklabOf(c.hex)]));
  const gap = (a: ExtractedColor, b: ExtractedColor) => {
    const x = labs.get(a) as Oklab, y = labs.get(b) as Oklab;
    return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
  };
  for (let n = Math.min(size, colors.length); n >= 2; n--) {
    for (const minGap of [0.1, 0.07]) {
      let best: ExtractedColor[] | null = null, bestScore = -Infinity;
      for (const set of combos(colors, n)) {
        let ok = true;
        for (let i = 0; i < n && ok; i++) for (let j = i + 1; j < n; j++) if (gap(set[i], set[j]) < minGap) { ok = false; break; }
        if (!ok) continue;
        const hexes = set.map(c => c.hex);
        const coverage = set.reduce((a, c) => a + c.share, 0);
        const Ls = hexes.map(h => hexToOklch(h).L);
        const spread = Math.max(...Ls) - Math.min(...Ls);
        const score = harmony(hexes) + 0.4 * coverage + 0.8 * spread;
        if (score > bestScore) { bestScore = score; best = set; }
      }
      if (best) return best;
    }
  }
  return colors.slice(0, size);
}

// Palette moods for image extraction (the idea Adobe Color offers): the same image can give a
// bright, muted, deep or dark set. Each mood keeps clusters that fit it, ranked by how well they
// fit; if fewer than six fit, the best-ranked of the rest fill in so the result is never thin.
export type PaletteMood = 'balanced' | 'bright' | 'muted' | 'deep' | 'dark';
const MOOD_FIT: Record<Exclude<PaletteMood, 'balanced'>, { fits: (L: number, C: number) => boolean; rank: (L: number, C: number) => number }> = {
  bright: { fits: (L, C) => C >= 0.09 && L >= 0.5, rank: (L, C) => C + (L >= 0.5 ? 0.05 : 0) },
  muted: { fits: (L, C) => C <= 0.07 && L >= 0.3 && L <= 0.9, rank: (_L, C) => -C },
  deep: { fits: (L, C) => C >= 0.05 && L >= 0.22 && L <= 0.6, rank: (L, C) => C * (1.2 - L) },
  dark: { fits: L => L <= 0.42, rank: L => -L },
};

export function extract(imageData: PixelData, k = 10, mood: PaletteMood = 'balanced'): Extraction {
  const pts = samplePixels(imageData);
  const all = dedupe(kmeans(pts, k));
  // Vivid colors that cover little area (a red flower) still matter: add the most
  // saturated cluster from a finer pass if it isn't already represented.
  const fine = kmeans(pts, 18).filter(c => c.share > 0.004);
  const vivid = fine.slice().sort((a, b) => hexToOklch(b.hex).C - hexToOklch(a.hex).C)[0];
  const pool = vivid ? dedupe([...all, { ...vivid, share: Math.min(vivid.share, 0.02) }]) : all;
  const byLightness = (list: ExtractedColor[]) => list.slice().sort((a, b) => hexToOklch(b.hex).L - hexToOklch(a.hex).L);
  let harmonious: ExtractedColor[];
  if (mood === 'balanced') {
    harmonious = harmoniousSubset(pool.slice(0, 12), 5);
  } else {
    const { fits, rank } = MOOD_FIT[mood];
    const score = (c: ExtractedColor) => { const { L, C } = hexToOklch(c.hex); return rank(L, C); };
    const candidates = dedupe([...fine, ...pool]).sort((a, b) => score(b) - score(a));
    const fitting = candidates.filter(c => { const { L, C } = hexToOklch(c.hex); return fits(L, C); });
    // Keep at least six candidates (the closest-ranked fill in) so the distinct-colors rule in
    // harmoniousSubset still has enough to choose from; fewer gave two-color palettes.
    const chosen = fitting.length >= 6 ? fitting : [...fitting, ...candidates.filter(c => !fitting.includes(c))].slice(0, 6);
    harmonious = harmoniousSubset(chosen.slice(0, 10), 5);
  }
  return { dominant: pool.slice().sort((a, b) => b.share - a.share), harmonious: byLightness(harmonious) };
}

// ---------- Study views ----------
// value:  grayscale by luminance — what's left when hue and saturation are removed.
// notan3 / notan5: lightness bands by CIE L* (a painter's value study / notan).
// temp:   warm–cool map. Each pixel's OKLab chroma is projected onto the orange↔blue axis
//         (OKLCH hue 55° vs 235°); low-chroma pixels stay gray.
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const fromLin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const BANDS3 = [0.13, 0.5, 0.92], BANDS5 = [0.08, 0.3, 0.5, 0.72, 0.95];
const WARM = [232, 96, 60], COOL = [60, 120, 232];

export function studyView(src: PixelData, mode: StudyMode): { image: ImageData; counts: TempCounts | null } {
  const out = makeImageData(src.width, src.height);
  const s = src.data, d = out.data;
  const axis = 55 * Math.PI / 180, ax = Math.cos(axis), ay = Math.sin(axis);
  const counts: TempCounts | null = mode === 'temp' ? { warm: 0, cool: 0, neutral: 0 } : null;
  for (let i = 0; i < s.length; i += 4) {
    const r = s[i] / 255, g = s[i + 1] / 255, b = s[i + 2] / 255;
    const Y = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    const Lstar = Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : Y * 24389 / 27;
    let v = 0;
    if (mode === 'value') v = fromLin(Y);
    else if (mode === 'notan3' || mode === 'notan5') {
      const bands = mode === 'notan3' ? BANDS3 : BANDS5;
      v = bands[Math.min(bands.length - 1, Math.floor(Lstar / 100 * bands.length))];
    }
    if (mode === 'temp' && counts) {
      const lab = rgbToOklab({ r, g, b });
      const t = lab.a * ax + lab.b * ay;              // + warm, − cool
      const gray = fromLin(Y) * 255;
      const k = Math.min(1, Math.abs(t) / 0.1);
      const tint = t > 0 ? WARM : COOL;
      if (Math.abs(t) < 0.02) counts.neutral++; else if (t > 0) counts.warm++; else counts.cool++;
      for (let c = 0; c < 3; c++) d[i + c] = gray * (1 - k * 0.85) + tint[c] * k * 0.85;
    } else {
      const g8 = Math.round(v * 255);
      d[i] = d[i + 1] = d[i + 2] = g8;
    }
    d[i + 3] = s[i + 3];
  }
  return { image: out, counts };
}

export function cropData(src: PixelData, { x, y, w, h }: Region): ImageData {
  const out = makeImageData(w, h);
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * src.width + x) * 4;
    out.data.set(src.data.subarray(from, from + w * 4), row * w * 4);
  }
  return out;
}

/** The average color of the 3×3 block around a pixel, so one noisy pixel doesn't skew a pick.
    Only pixels inside the image that are at least half opaque count: at an edge the block is
    smaller, not padded with black. Null when none count (a transparent spot). */
export function averageAt(image: PixelData, x: number, y: number): Hex | null {
  let r = 0, g = 0, b = 0, n = 0;
  for (let yy = Math.max(0, y - 1); yy <= Math.min(image.height - 1, y + 1); yy++) {
    for (let xx = Math.max(0, x - 1); xx <= Math.min(image.width - 1, x + 1); xx++) {
      const o = (yy * image.width + xx) * 4;
      if (image.data[o + 3] < 128) continue;
      r += image.data[o]; g += image.data[o + 1]; b += image.data[o + 2]; n++;
    }
  }
  return n ? rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 }) : null;
}
