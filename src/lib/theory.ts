/* Harmony schemes, the Ou & Luo harmony model, proportion and emotion estimates,
   and the role builder that turns a handful of colors into a usable UI palette. */
import { clamp, mod, oklchToHex, hexToOklch, hexToLch, hexToHsl, hslToHex, contrast, bestText } from './color';
import type { Hex, Lch } from './color';

export { contrast };

const DEG = Math.PI / 180;

export type ModelId = 'ryb' | 'oklch' | 'hsl';
export type SchemeId = 'complementary' | 'split' | 'analogous' | 'accented' | 'triadic' | 'tetradic' | 'square' | 'monochrome';
export interface Scheme {
  id: SchemeId;
  name: string;
  /** Hue offsets in degrees on the chosen wheel; null for monochrome (lightness steps instead). */
  offsets: number[] | null;
  blurb: string;
}
export interface Roles { bg: Hex; surface: Hex; text: Hex; muted: Hex; primary: Hex; secondary: Hex; accent: Hex }
export type RoleId = keyof Roles;
export interface ScaleStep { step: number; hex: Hex; source: boolean }
export interface Pad { pleasure: number; arousal: number; dominance: number }

// ---------- RYB (artists') wheel ----------
// Piecewise map from RYB wheel angle to RGB/HSL hue, the same table Adobe Kuler used
// for its "artistic" wheel. Red/green and blue/orange are complements on this wheel.
const RYB_TABLE: [number, number][] = [[0, 0], [15, 8], [30, 17], [45, 26], [60, 34], [75, 41], [90, 48], [105, 54], [120, 60],
  [135, 81], [150, 103], [165, 123], [180, 138], [195, 155], [210, 171], [225, 187], [240, 204], [255, 219],
  [270, 234], [285, 251], [300, 267], [315, 282], [330, 298], [345, 329], [360, 360]];
function interp(table: [number, number][], x: number, from: 0 | 1, to: 0 | 1): number {
  x = mod(x, 360);
  for (let i = 1; i < table.length; i++) {
    const a = table[i - 1], b = table[i];
    if (x <= b[from]) {
      const t = (x - a[from]) / (b[from] - a[from] || 1);
      return a[to] + t * (b[to] - a[to]);
    }
  }
  return x;
}
export const rybToHue = (a: number): number => interp(RYB_TABLE, a, 0, 1);
export const hueToRyb = (h: number): number => interp(RYB_TABLE, h, 1, 0);

// ---------- Harmony schemes ----------
export const SCHEMES: Scheme[] = [
  { id: 'complementary', name: 'Complementary', offsets: [0, 180],
    blurb: 'Opposites on the wheel. Maximum hue contrast, strong for a call to action against a calm field.' },
  { id: 'split', name: 'Split-complementary', offsets: [0, 150, 210],
    blurb: 'The base plus the two neighbors of its complement. Nearly the punch of complementary with less tension.' },
  { id: 'analogous', name: 'Analogous', offsets: [-30, 0, 30],
    blurb: 'Neighbors on the wheel. Reads as unified and calm; needs lightness contrast to stay legible.' },
  { id: 'accented', name: 'Accented analogous', offsets: [-30, 0, 30, 180],
    blurb: 'An analogous family with one complementary accent reserved for the thing you want clicked.' },
  { id: 'triadic', name: 'Triadic', offsets: [0, 120, 240],
    blurb: 'Three evenly spaced hues. Lively and balanced; let one dominate and mute the others.' },
  { id: 'tetradic', name: 'Tetradic (rectangle)', offsets: [0, 60, 180, 240],
    blurb: 'Two complementary pairs. Rich but hard to balance. Pick one lead and keep the rest small.' },
  { id: 'square', name: 'Square', offsets: [0, 90, 180, 270],
    blurb: 'Four hues 90° apart. The most varied scheme; works best with one hue carrying most of the area.' },
  { id: 'monochrome', name: 'Monochromatic', offsets: null,
    blurb: 'One hue at several lightness steps. Effortless coherence; contrast comes only from light and dark.' },
];

export const MODELS: Record<ModelId, string> = {
  ryb: 'Artist wheel (RYB)',
  oklch: 'Perceptual (OKLCH)',
  hsl: 'Screen wheel (HSL)',
};

export function rotate(hex: Hex, deg: number, model: ModelId): Hex {
  if (deg === 0) return hex;
  if (model === 'oklch') {
    const { L, C, H } = hexToOklch(hex);
    return oklchToHex(L, C, H + deg);
  }
  const hsl = hexToHsl(hex);
  const h = model === 'ryb' ? rybToHue(hueToRyb(hsl.h) + deg) : hsl.h + deg;
  return hslToHex({ h, s: hsl.s, l: hsl.l });
}

function monochrome(hex: Hex): Hex[] {
  const { L, C, H } = hexToOklch(hex);
  // Five evenly spaced lightness levels; the one nearest the base becomes the base itself,
  // so very light or very dark bases still get four distinct partners.
  const levels = [0.22, 0.4, 0.58, 0.76, 0.94];
  const nearest = levels.reduce((bi, l, i) => (Math.abs(l - L) < Math.abs(levels[bi] - L) ? i : bi), 0);
  return levels.map((l, i) => {
    if (i === nearest) return hex;
    // Chroma tapers toward white and black, as real tints and shades do.
    const c = C * (1 - Math.pow(Math.abs(l - 0.6) / 0.45, 2) * 0.7);
    return oklchToHex(l, Math.max(0, c), H);
  }).sort((a, b) => hexToOklch(b).L - hexToOklch(a).L);
}

// Hue schemes at one lightness have no light–dark contrast, which both Ou & Luo and
// Schloss & Palmer found lowers harmony. This spreads the non-base colors lighter/darker.
// Each color tries several lightness steps; the Ou & Luo score against the base picks one
// (so e.g. yellows go light instead of turning olive), and no two colors share a lightness.
const L_STEPS = [0.26, -0.22, 0.14, -0.32, 0.36];
function varyLightness(hexes: Hex[], baseHex: Hex): Hex[] {
  const baseL = hexToOklch(baseHex).L;
  const used = [baseL];
  return ensureRange(hexes.map(h => {
    if (h === baseHex) return h;
    const { C, H } = hexToOklch(h);
    let best = h, bestScore = -Infinity, bestL = baseL;
    L_STEPS.forEach(step => {
      const l = clamp(baseL + step, 0.18, 0.96);
      const cand = oklchToHex(l, C, H);
      const crowded = used.some(u => Math.abs(u - l) < 0.08) ? 0.6 : 0;
      const s = ouLuo(baseHex, cand) - crowded;
      if (s > bestScore) { bestScore = s; best = cand; bestL = l; }
    });
    used.push(bestL);
    return best;
  }), baseHex);
}

// Re-light one color, choosing among target lightnesses by Ou & Luo score against the base.
function relight(hex: Hex, targets: number[], baseHex: Hex): { hex: Hex; score: number } {
  const { C, H } = hexToOklch(hex);
  let best = hex, bestScore = -Infinity;
  // Dark yellows and yellow-greens read as olive/mud: Palmer & Schloss found them among
  // the least liked colors, so they lose to any other way of filling the dark role.
  const muddy = (l: number) => l < 0.5 && H > 70 && H < 135 && C > 0.03;
  targets.forEach(l => {
    const cand = oklchToHex(clamp(l, 0.16, 0.97), C, H);
    const s = ouLuo(baseHex, cand) - (muddy(l) ? 0.8 : 0);
    if (s > bestScore) { bestScore = s; best = cand; }
  });
  return { hex: best, score: bestScore };
}

// The harmony model prefers light colors, so left alone it drifts to all-pastel schemes.
// A website needs somewhere to put text: guarantee a dark and a light (or, for a pair,
// a clear lightness gap). The color that harmonizes best in that role takes it.
function ensureRange(out: Hex[], baseHex: Hex): Hex[] {
  const L = (h: Hex) => hexToOklch(h).L;
  const idx = out.map((_, i) => i).filter(i => out[i] !== baseHex);
  if (!idx.length) return out;
  const baseL = L(baseHex);
  if (out.length === 2) {
    const i = idx[0];
    if (Math.abs(L(out[i]) - baseL) < 0.3) {
      const t = baseL > 0.55 ? [baseL - 0.32, baseL - 0.4, baseL - 0.48] : [baseL + 0.32, baseL + 0.38, baseL + 0.45];
      out[i] = relight(out[i], t, baseHex).hex;
    }
    return out;
  }
  const taken = new Set<number>();
  const assign = (targets: number[]) => {
    let bestI = -1;
    let best: { hex: Hex; score: number } | null = null;
    idx.filter(i => !taken.has(i)).forEach(i => {
      const r = relight(out[i], targets, baseHex);
      if (!best || r.score > best.score) { best = r; bestI = i; }
    });
    if (best && bestI >= 0) { out[bestI] = (best as { hex: Hex }).hex; taken.add(bestI); }
  };
  if (!out.some(h => L(h) <= 0.4)) assign([0.26, 0.32, 0.38]);
  if (!out.some(h => L(h) >= 0.8)) assign([0.84, 0.9, 0.94]);
  return out;
}

export function buildScheme(hex: Hex, schemeId: SchemeId, model: ModelId, { vary = false }: { vary?: boolean } = {}): Hex[] {
  const scheme = SCHEMES.find(s => s.id === schemeId) as Scheme;
  if (scheme.offsets === null) return monochrome(hex);
  const hues = scheme.offsets.map(o => rotate(hex, o, model));
  return vary ? varyLightness(hues, hex) : hues;
}

// Hue angle where a color sits on the chosen wheel (for drawing markers).
export function wheelAngle(hex: Hex, model: ModelId): number {
  if (model === 'oklch') return hexToOklch(hex).H;
  const h = hexToHsl(hex).h;
  return model === 'ryb' ? hueToRyb(h) : h;
}

// ---------- Ou & Luo (2006) two-colour harmony model ----------
// Li-Chen Ou & M. Ronnier Luo, "A colour harmony model for two-colour combinations",
// Color Research & Application 31(3). CH > 0 tends to be judged harmonious, < 0 disharmonious.
export function ouLuo(hexA: Hex, hexB: Hex): number {
  const c1 = hexToLch(hexA), c2 = hexToLch(hexB);
  const dh = Math.abs(c1.h - c2.h) > 180 ? 360 - Math.abs(c1.h - c2.h) : Math.abs(c1.h - c2.h);
  const dH = 2 * Math.sqrt(c1.C * c2.C) * Math.sin((dh * DEG) / 2);
  const dC = c1.C - c2.C;
  const deltaC = Math.sqrt(dH * dH + Math.pow(dC / 1.46, 2));
  const HC = 0.04 + 0.53 * Math.tanh(0.8 - 0.045 * deltaC);

  const HLsum = 0.28 + 0.54 * Math.tanh(-3.88 + 0.029 * (c1.L + c2.L));
  const HdL = 0.14 + 0.15 * Math.tanh(-2 + 0.2 * Math.abs(c1.L - c2.L));
  const HL = HLsum + HdL;

  const hsy = (c: Lch) => {
    const EC = 0.5 + 0.5 * Math.tanh(-2 + 0.5 * c.C);
    const HS = -0.08 - 0.14 * Math.sin((c.h + 50) * DEG) - 0.07 * Math.sin((2 * c.h + 90) * DEG);
    const t = (90 - c.h) / 10;
    const EY = ((0.22 * c.L - 12.8) / 10) * Math.exp(t - Math.exp(t));
    return EC * (HS + EY);
  };
  return HC + HL + hsy(c1) + hsy(c2);
}

/** Pair harmony: the mean Ou & Luo score over every pair. Used inside generators (image
    extraction, mood palettes) to compare candidates; what people see is paletteScore. */
export function harmony(hexes: Hex[]): number {
  const list = [...new Set(hexes)];
  if (list.length < 2) return 0.5;
  let sum = 0, n = 0;
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) { sum += ouLuo(list[i], list[j]); n++; }
  return sum / n;
}

// ---------- Palette score (what the cards show) ----------
// Pair harmony alone ranked palettes only moderately like people do (Spearman 0.38 on the 10,743
// rated palettes of O'Donovan, Agarwala & Hertzmann, 2011), and called clashing saturated sets
// "harmonious". The strongest single predictor in that data was the most saturated color: very
// saturated colors pull ratings down. Subtracting saturation beyond an allowance raised agreement
// to 0.53 on palettes the settings were never chosen on. A style that asks for saturation (the
// bold moods) raises the allowance, so those palettes are judged against what they're meant to be.
export const SATURATION_ALLOWANCE = 0.12; // OKLCH chroma
const SATURATION_PENALTY = 8;
export function paletteScore(hexes: Hex[], { allowChroma = SATURATION_ALLOWANCE }: { allowChroma?: number } = {}): number {
  const maxC = Math.max(...hexes.map(h => hexToOklch(h).C));
  return harmony(hexes) - SATURATION_PENALTY * Math.max(0, maxC - Math.max(SATURATION_ALLOWANCE, allowChroma));
}

export type HarmonyLabel = 'Very harmonious' | 'Harmonious' | 'Neutral' | 'Tense' | 'Clashing';
/** Labels for paletteScore. Cutoffs are the 10/35/65/90% points of the score on the rated
    palettes above, rounded; the mean human rating rises at every step. */
export function harmonyLabel(score: number): HarmonyLabel {
  if (score >= 0.4) return 'Very harmonious';
  if (score >= -0.05) return 'Harmonious';
  if (score >= -0.5) return 'Neutral';
  if (score >= -1.05) return 'Tense';
  return 'Clashing';
}

// ---------- Itten's contrast of extension ----------
// Goethe/Itten: area should be inversely proportional to a hue's luminosity
// (yellow 9 : violet 3 → violet gets three times the area). OKLCH L stands in for luminosity,
// and saturated colors get a little less area because they carry more visual weight.
export function proportions(hexes: Hex[]): number[] {
  const w = hexes.map(h => {
    const { L, C } = hexToOklch(h);
    return 1 / (Math.max(L, 0.12) * (1 + C * 3));
  });
  const total = w.reduce((a, b) => a + b, 0);
  return w.map(v => v / total);
}

// ---------- Valdez & Mehrabian (1994) ----------
// Pleasure = .69B + .22S, Arousal = -.31B + .60S, Dominance = -.76B + .32S
// (B = brightness, S = saturation, standardized). Here B and S are approximated from OKLCH
// and centered so 0 is "average"; treat the output as a direction, not a measurement.
export function pad(hexes: Hex[]): Pad {
  let B = 0, S = 0;
  hexes.forEach(h => { const { L, C } = hexToOklch(h); B += L; S += C; });
  B = (B / hexes.length - 0.6) / 0.22;
  S = (S / hexes.length - 0.1) / 0.07;
  const squash = (v: number) => Math.tanh(v / 1.4);
  return {
    pleasure: squash(0.69 * B + 0.22 * S),
    arousal: squash(-0.31 * B + 0.60 * S),
    dominance: squash(-0.76 * B + 0.32 * S),
  };
}

// ---------- UI roles ----------
// Turn 2–5 colors into roles a website needs: background, surface, text, muted text,
// primary, secondary, accent. Neutrals are tinted with the primary hue so they belong.
// The primary has to carry buttons and links, so it needs 3:1 against the background built
// from it (WCAG 1.4.11). The first color stays primary when it can; an image palette often
// leads with its background color, so otherwise the most colorful color that passes wins,
// and if none does, the first color's lightness is nudged until it passes.
export function uiPalette(hexes: Hex[], { dark = false }: { dark?: boolean } = {}): Roles {
  const bgFor = (hex: Hex) => {
    const { H, C } = hexToOklch(hex);
    const tint = Math.min(C, 0.1);
    return dark ? oklchToHex(0.17, tint * 0.25, H) : oklchToHex(0.985, tint * 0.12, H);
  };
  const carries = (hex: Hex) => contrast(hex, bgFor(hex)) >= 3;
  const usable = hexes.filter(carries);
  const primary = carries(hexes[0]) ? hexes[0]
    : usable.length ? usable.reduce((best, h) => (hexToOklch(h).C > hexToOklch(best).C ? h : best))
    : nudgeToPass(hexes[0], carries) ?? (dark ? '#FFFFFF' : '#111111');
  const others = hexes.includes(primary) ? hexes.filter(h => h !== primary) : hexes.slice(1);
  const byChroma = [primary, ...others].sort((a, b) => hexToOklch(b).C - hexToOklch(a).C);
  const secondary = others[0] || byChroma[1] || primary;
  const accent = others[others.length - 1] && others.length > 1 ? others[others.length - 1] : (byChroma[0] !== primary ? byChroma[0] : secondary);
  const { H, C } = hexToOklch(primary);
  const tint = Math.min(C, 0.1);
  const bg = dark ? oklchToHex(0.17, tint * 0.25, H) : oklchToHex(0.985, tint * 0.12, H);
  const surface = dark ? oklchToHex(0.23, tint * 0.3, H) : oklchToHex(0.95, tint * 0.22, H);
  const text = dark ? oklchToHex(0.95, tint * 0.1, H) : oklchToHex(0.22, tint * 0.25, H);
  const muted = dark ? oklchToHex(0.74, tint * 0.2, H) : oklchToHex(0.48, tint * 0.25, H);
  return { bg, surface, text, muted, primary, secondary, accent };
}

// Readable foreground for any fill, preferring the palette's own text colors.
export function onColor(fill: Hex, roles: Pick<Roles, 'text' | 'bg'>): Hex {
  return bestText(fill, [roles.text, roles.bg, '#FFFFFF', '#111111']);
}

// ---------- Tint & shade scales ----------
// The 50–950 ladder design systems use. Lightness targets follow the curve of Tailwind's
// default palette in OKLCH; chroma tapers toward white and black. The step nearest the
// source color is replaced by the source itself, so the brand color is always in the scale.
export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const SCALE_L = [0.975, 0.945, 0.89, 0.815, 0.72, 0.63, 0.54, 0.46, 0.39, 0.33, 0.25];
export function scale(hex: Hex): ScaleStep[] {
  const { L, C, H } = hexToOklch(hex);
  const nearest = SCALE_L.reduce((bi, l, i) => (Math.abs(l - L) < Math.abs(SCALE_L[bi] - L) ? i : bi), 0);
  return SCALE_STEPS.map((step, i) => {
    if (i === nearest) return { step, hex, source: true };
    const l = SCALE_L[i];
    const taper = 1 - Math.pow(Math.abs(l - 0.6) / 0.42, 2.2) * 0.75;
    return { step, hex: oklchToHex(l, Math.max(0, C * Math.max(0.12, taper)), H), source: false };
  });
}

// ---------- Contrast fixing ----------
// Smallest change in OKLCH lightness (hue and chroma held) that makes `passes` true.
// Tries both directions in small steps and returns the closer success, or null.
export function nudgeToPass(hex: Hex, passes: (candidate: Hex) => boolean, maxShift = 0.7): Hex | null {
  if (passes(hex)) return hex;
  const { L, C, H } = hexToOklch(hex);
  for (let d = 0.005; d <= maxShift; d += 0.005) {
    for (const sign of [1, -1]) {
      const l = L + sign * d;
      if (l < 0 || l > 1) continue;
      const cand = oklchToHex(l, C, H);
      if (passes(cand)) return cand;
    }
  }
  return null;
}
