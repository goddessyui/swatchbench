/* Color math: sRGB, HSL, OKLab/OKLCH, CIELAB, WCAG contrast, CVD simulation. */

/** An uppercase `#RRGGBB` string (inputs may also be `#rgb` or lowercase). */
export type Hex = string;
/** sRGB channels in 0..1. */
export interface RGB { r: number; g: number; b: number }
export interface HSL { h: number; s: number; l: number }
export interface Oklab { L: number; a: number; b: number }
interface Oklch { L: number; C: number; H: number }
interface Lab { L: number; a: number; b: number }
export interface Lch { L: number; C: number; h: number; a: number; b: number }
type CvdType = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';
type WcagLevel = 'AAA' | 'AA' | 'AA large' | 'Fail';

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
const DEG = Math.PI / 180;

// ---------- sRGB <-> hex ----------
export function hexToRgb(hex: Hex): RGB | null {
  let h = String(hex).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = parseInt(h, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}
// Internal: callers that already validated their hex.
const rgbOf = (hex: Hex): RGB => hexToRgb(hex) as RGB;

export function rgbToHex({ r, g, b }: RGB): Hex {
  const to = (v: number) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
  return ('#' + to(r) + to(g) + to(b)).toUpperCase();
}
export function normalizeHex(hex: string): Hex | null {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHex(rgb) : null;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

// ---------- HSL ----------
function rgbToHsl({ r, g, b }: RGB): HSL {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}
function hslToRgb({ h, s, l }: HSL): RGB {
  h = mod(h, 360);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: r + m, g: g + m, b: b + m };
}

// ---------- OKLab / OKLCH (Björn Ottosson, 2020) ----------
export function rgbToOklab({ r, g, b }: RGB): Oklab {
  r = toLinear(r); g = toLinear(g); b = toLinear(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  };
}
// Returns unclamped sRGB (may be out of gamut).
function oklabToRgbRaw({ L, a, b }: Oklab): RGB {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  };
}
function rgbToOklch(rgb: RGB): Oklch {
  const { L, a, b } = rgbToOklab(rgb);
  const C = Math.hypot(a, b);
  return { L, C, H: C < 1e-4 ? 0 : mod(Math.atan2(b, a) / DEG, 360) };
}
function oklchToRgbRaw({ L, C, H }: Oklch): RGB {
  return oklabToRgbRaw({ L, a: C * Math.cos(H * DEG), b: C * Math.sin(H * DEG) });
}
const inGamut = ({ r, g, b }: RGB, e = 1e-4) => r >= -e && r <= 1 + e && g >= -e && g <= 1 + e && b >= -e && b <= 1 + e;

// Gamut map by reducing chroma at constant L and H (keeps perceived lightness and hue).
export function oklchToHex(L: number, C: number, H: number): Hex {
  L = clamp(L, 0, 1);
  let rgb = oklchToRgbRaw({ L, C, H });
  if (!inGamut(rgb)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToRgbRaw({ L, C: mid, H }))) lo = mid; else hi = mid;
    }
    rgb = oklchToRgbRaw({ L, C: lo, H });
  }
  return rgbToHex(rgb);
}
export const hexToOklch = (hex: Hex): Oklch => rgbToOklch(rgbOf(hex));

// ---------- CIELAB (D65) ----------
function rgbToLab(rgb: RGB): Lab {
  const r = toLinear(rgb.r), g = toLinear(rgb.g), b = toLinear(rgb.b);
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  const Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}
export function hexToLch(hex: Hex): Lch {
  const { L, a, b } = rgbToLab(rgbOf(hex));
  return { L, C: Math.hypot(a, b), h: mod(Math.atan2(b, a) / DEG, 360), a, b };
}

// ---------- WCAG 2.x contrast ----------
export function luminance(hex: Hex): number {
  const { r, g, b } = rgbOf(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}
export function contrast(hexA: Hex, hexB: Hex): number {
  const a = luminance(hexA), b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
/** A contrast ratio for display, rounded down: WCAG says a ratio may not be rounded up to pass
    (4.499:1 fails 4.5:1), so 4.499 shows as 4.49, never 4.50. A hair of slack absorbs float noise. */
export function formatRatio(ratio: number, digits = 2): string {
  const f = 10 ** digits
  return (Math.floor(ratio * f + 1e-9) / f).toFixed(digits)
}
export function wcagLevel(ratio: number, large = false): WcagLevel {
  if (large) return ratio >= 4.5 ? 'AAA' : ratio >= 3 ? 'AA' : 'Fail';
  return ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Fail';
}

// ---------- APCA (proposed; taken out of the WCAG 3 draft in 2023) ----------
// Accessible Perceptual Contrast Algorithm, APCA-W3 0.0.98G-4g constants (Andrew Somers).
// Returns Lc, roughly -108..106: positive for dark text on a light background, negative for light
// on dark. Unlike the WCAG 2 ratio it is polarity-aware and models how thin, small and dark-mode
// text actually reads. It is a draft, so this app shows it as a second opinion only.
const APCA = {
  mainTRC: 2.4, sR: 0.2126729, sG: 0.7151522, sB: 0.072175,
  normBG: 0.56, normTXT: 0.57, revTXT: 0.62, revBG: 0.65,
  blkThrs: 0.022, blkClmp: 1.414, scale: 1.14, loOffset: 0.027, loClip: 0.1, deltaYmin: 0.0005,
};
function apcaY(hex: Hex): number {
  const { r, g, b } = rgbOf(hex);
  const y = APCA.sR * r ** APCA.mainTRC + APCA.sG * g ** APCA.mainTRC + APCA.sB * b ** APCA.mainTRC;
  // Soft clamp near black, where screens and eyes lose detail.
  return y > APCA.blkThrs ? y : y + (APCA.blkThrs - y) ** APCA.blkClmp;
}
export function apca(textHex: Hex, bgHex: Hex): number {
  const txt = apcaY(textHex), bg = apcaY(bgHex);
  if (Math.abs(bg - txt) < APCA.deltaYmin) return 0;
  if (bg > txt) {
    const s = (bg ** APCA.normBG - txt ** APCA.normTXT) * APCA.scale;
    return s < APCA.loClip ? 0 : (s - APCA.loOffset) * 100;
  }
  const s = (bg ** APCA.revBG - txt ** APCA.revTXT) * APCA.scale;
  return s > -APCA.loClip ? 0 : (s + APCA.loOffset) * 100;
}
/** Draft APCA guidance for |Lc|: 75 body text, 60 large or bold text, 45 large UI and headlines. */
export function apcaUse(lc: number): 'Body text' | 'Large text' | 'Large UI only' | 'Too low' {
  const v = Math.abs(lc);
  return v >= 75 ? 'Body text' : v >= 60 ? 'Large text' : v >= 45 ? 'Large UI only' : 'Too low';
}

// Pick whichever of the candidates reads best on the background.
export function bestText(bg: Hex, candidates: Hex[] = ['#FFFFFF', '#111111']): Hex {
  return candidates.reduce((best, c) => (contrast(bg, c) > contrast(bg, best) ? c : best));
}

// ---------- Color-vision deficiency simulation ----------
// Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear RGB.
type Matrix3 = [[number, number, number], [number, number, number], [number, number, number]];
const CVD: Record<'protanopia' | 'deuteranopia' | 'tritanopia', Matrix3> = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
export function simulateCvd(hex: Hex, type?: CvdType | null): Hex {
  if (!type || type === 'none') return hex;
  const { r, g, b } = rgbOf(hex);
  const lin = [toLinear(r), toLinear(g), toLinear(b)];
  if (type === 'achromatopsia') {
    const y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    const v = fromLinear(y);
    return rgbToHex({ r: v, g: v, b: v });
  }
  const M = CVD[type];
  const out = M.map(row => fromLinear(clamp(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
  return rgbToHex({ r: out[0], g: out[1], b: out[2] });
}

// ---------- Plain-language names ----------
export function describe(hex: Hex): string {
  const { L, C, H } = hexToOklch(hex);
  let tone = '';
  if (L > 0.9) tone = 'pale ';
  else if (L > 0.75) tone = 'light ';
  else if (L < 0.3) tone = 'deep ';
  else if (L < 0.45) tone = 'dark ';
  if (C < 0.025) {
    if (L > 0.96) return 'white';
    if (L < 0.2) return 'near black';
    return tone + 'gray';
  }
  const muted = C < 0.07 ? 'muted ' : C > 0.18 ? 'vivid ' : '';
  // Hue ranges in OKLCH, checked against named reference colors (red #FF0000 at 29°, cyan #00FFFF
  // at 195°, magenta #FF00FF at 328°, and so on). Lightness and saturation split the families a
  // hue alone can't: teal and cyan share a hue, as do purple and magenta.
  let name: string;
  if (H >= 345 || H < 15) name = L < 0.45 ? 'red' : 'pink';
  else if (H < 45) name = 'red';
  else if (H < 70) name = L < 0.5 ? 'brown' : 'orange';
  else if (H < 95) name = L < 0.5 ? 'brown' : C < 0.08 && L > 0.6 ? (L > 0.85 ? 'beige' : 'tan') : 'amber';
  else if (H < 125) name = L < 0.65 ? 'olive' : 'yellow';
  else if (H < 140) name = L < 0.6 ? 'olive' : 'lime';
  else if (H < 170) name = 'green';
  else if (H < 215) name = L < 0.7 ? 'teal' : 'cyan';
  else if (H < 245) name = L < 0.6 ? 'blue' : 'sky blue';
  else if (H < 285) name = 'blue';
  else if (H < 310) name = L < 0.4 ? 'indigo' : 'violet';
  else name = L < 0.55 ? 'purple' : C >= 0.24 ? 'magenta' : 'purple';
  return (tone + muted + name).trim();
}

export const hslToHex = (hsl: HSL): Hex => rgbToHex(hslToRgb(hsl));
export const hexToHsl = (hex: Hex): HSL => rgbToHsl(rgbOf(hex));

// ---------- Copying a color as CSS ----------
export type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'oklch'
export const COLOR_FORMATS: ColorFormat[] = ['hex', 'rgb', 'hsl', 'oklch']
/** A color written the way CSS takes it, in the modern space-separated syntax. */
export function formatColor(hex: Hex, format: ColorFormat): string {
  if (format === 'rgb') { const { r, g, b } = rgbOf(hex); return `rgb(${[r, g, b].map(v => Math.round(v * 255)).join(' ')})` }
  if (format === 'hsl') { const { h, s, l } = hexToHsl(hex); return `hsl(${Math.round(h || 0)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)` }
  if (format === 'oklch') { const { L, C, H } = hexToOklch(hex); return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.0005 ? 0 : Math.round(H || 0)})` }
  return hex
}
