/* Mood → palette rules. Hue ranges are OKLCH degrees (red ≈ 25, orange ≈ 55, yellow ≈ 105,
   green ≈ 145, teal ≈ 190, blue ≈ 255, violet ≈ 305, pink ≈ 355).
   l / c are the lightness and chroma ranges for the lead colors. `src` keys point at entries
   in the Theory library (library.ts). */
import { clamp, mod, oklchToHex, hexToOklch, rgbToOklab, hexToRgb } from './color';
import type { Hex, RGB } from './color';
import { harmony } from './theory';

export type MoodId = 'calm' | 'trust' | 'energetic' | 'luxury' | 'playful' | 'natural' | 'romantic' | 'warm'
  | 'fresh' | 'tech' | 'minimal' | 'rugged' | 'dramatic' | 'retro' | 'friendly' | 'appetite';
type Range = [number, number];
/** Schemes the generator knows; a subset of theory's SchemeId plus its own offset tables. */
export type MoodScheme = 'analogous' | 'monochrome' | 'complementary' | 'split' | 'triadic' | 'tetradic' | 'square';
export interface Mood {
  id: MoodId;
  name: string;
  hues: Range[];
  l: Range;
  c: Range;
  schemes: MoodScheme[];
  dark?: boolean;
  accent?: { c: Range; l: Range };
  why: string;
  src: string[];
}
export interface Candidate { colors: Hex[]; scheme: MoodScheme; score?: number }

export const MOODS: Mood[] = [
  { id: 'calm', name: 'Calm & serene', hues: [[185, 265], [140, 165]], l: [0.68, 0.9], c: [0.03, 0.09], schemes: ['analogous', 'monochrome'],
    why: 'High lightness with low saturation is the combination Valdez & Mehrabian found most pleasant and least arousing. Blues and blue-greens are among the most consistently liked hues (Palmer & Schloss) and are linked with relief and calm across cultures (Jonauskaite et al.).',
    src: ['valdez', 'palmer', 'jonauskaite'] },
  { id: 'trust', name: 'Trustworthy & professional', hues: [[235, 268]], l: [0.32, 0.62], c: [0.07, 0.15], schemes: ['analogous', 'split', 'monochrome'],
    why: 'Blue is the color most associated with competence in brand-personality research (Labrecque & Milne). Mid-to-dark values add weight and seriousness; a single warm accent keeps it from feeling cold.',
    src: ['labrecque', 'valdez'] },
  { id: 'energetic', name: 'Energetic & bold', hues: [[20, 70], [95, 110]], l: [0.58, 0.8], c: [0.16, 0.24], schemes: ['complementary', 'triadic', 'split'],
    why: 'Saturation drives arousal (Valdez & Mehrabian). Red and orange map to excitement in brand-personality studies (Labrecque & Milne). Complementary pairs maximize hue contrast.',
    src: ['valdez', 'labrecque', 'itten'] },
  { id: 'luxury', name: 'Luxurious & sophisticated', hues: [[290, 320], [70, 90], [15, 30]], l: [0.18, 0.42], c: [0.03, 0.11], schemes: ['monochrome', 'complementary'], dark: true,
    why: 'Black and purple are tied to sophistication (Labrecque & Milne). Low brightness raises perceived dominance (Valdez & Mehrabian). Restraint matters: few hues, deep values, one metallic-feeling accent.',
    src: ['labrecque', 'valdez', 'kobayashi'] },
  { id: 'playful', name: 'Playful & fun', hues: [[0, 360]], l: [0.68, 0.86], c: [0.13, 0.21], schemes: ['triadic', 'square', 'tetradic'],
    why: 'Multiple bright, light hues read as cheerful and youthful on Kobayashi\'s image scale. Even spacing (triadic, square) keeps many hues balanced.',
    src: ['kobayashi', 'itten'] },
  { id: 'natural', name: 'Natural & organic', hues: [[100, 150], [50, 75]], l: [0.42, 0.82], c: [0.04, 0.11], schemes: ['analogous', 'split'],
    why: 'Muted greens and earth browns borrow from the objects they evoke. That is the core idea of ecological valence theory (Palmer & Schloss). Brown is associated with ruggedness (Labrecque & Milne).',
    src: ['palmer', 'labrecque'] },
  { id: 'romantic', name: 'Romantic & soft', hues: [[345, 370], [295, 320]], l: [0.76, 0.92], c: [0.04, 0.11], schemes: ['analogous', 'monochrome'],
    why: 'Red and pink are both linked to love across cultures (Jonauskaite et al.), and red to attraction in dating contexts, though later studies found that effect small (Elliot & Maier). Pale values keep it gentle.',
    src: ['jonauskaite', 'elliot'] },
  { id: 'warm', name: 'Warm & cozy', hues: [[30, 85]], l: [0.45, 0.85], c: [0.06, 0.14], schemes: ['analogous', 'monochrome'],
    why: 'Warm hues sit on the warm end of Kobayashi\'s warm–cool axis. Moderate saturation keeps arousal low enough to feel comfortable rather than urgent.',
    src: ['kobayashi', 'valdez', 'itten'] },
  { id: 'fresh', name: 'Fresh & healthy', hues: [[130, 195], [105, 125]], l: [0.7, 0.9], c: [0.1, 0.17], schemes: ['analogous', 'split'],
    why: 'Light greens and teals evoke plants and water, which carry positive valence (Palmer & Schloss). High lightness keeps them clean and airy.',
    src: ['palmer', 'valdez'] },
  { id: 'tech', name: 'Tech & futuristic', hues: [[190, 300]], l: [0.62, 0.82], c: [0.14, 0.22], schemes: ['analogous', 'complementary', 'split'], dark: true,
    why: 'A dark base with luminous cool accents mimics screens and light sources. Cool hues read as modern and “hard” on Kobayashi\'s scale; high saturation adds energy.',
    src: ['kobayashi', 'valdez'] },
  { id: 'minimal', name: 'Minimal & clean', hues: [[0, 360]], l: [0.35, 0.7], c: [0.0, 0.03], schemes: ['monochrome', 'complementary'], accent: { c: [0.12, 0.2], l: [0.5, 0.7] },
    why: 'Near-neutral colors carry no strong emotional charge, so a single saturated accent draws all the attention. That is the logic behind the 60-30-10 rule and Itten\'s contrast of saturation.',
    src: ['sixty', 'itten'] },
  { id: 'rugged', name: 'Rugged & earthy', hues: [[45, 75], [110, 135]], l: [0.3, 0.6], c: [0.04, 0.1], schemes: ['analogous', 'split'],
    why: 'Brown is the color most associated with ruggedness (Labrecque & Milne). Darker, desaturated values increase perceived dominance (Valdez & Mehrabian).',
    src: ['labrecque', 'valdez'] },
  { id: 'dramatic', name: 'Dramatic & moody', hues: [[300, 375]], l: [0.2, 0.42], c: [0.06, 0.15], schemes: ['monochrome', 'analogous', 'complementary'], dark: true,
    why: 'Low brightness raises dominance and lowers pleasure (Valdez & Mehrabian), which suits gravity and intensity. Deep wine and plum keep warmth so it stays inviting.',
    src: ['valdez', 'kobayashi'] },
  { id: 'retro', name: 'Retro & vintage', hues: [[80, 100], [185, 205], [35, 50]], l: [0.5, 0.8], c: [0.07, 0.13], schemes: ['triadic', 'split'],
    why: 'Mid-century print palettes used mustard, teal, and rust at moderate saturation, which is what ink and aged paper could produce. Muting chroma is what makes them read as “old.”',
    src: ['kobayashi'] },
  { id: 'friendly', name: 'Friendly & approachable', hues: [[60, 105], [160, 210]], l: [0.68, 0.86], c: [0.09, 0.15], schemes: ['complementary', 'split', 'analogous'],
    why: 'Yellow is the hue most linked with joy across 30 countries (Jonauskaite et al.). Light values and moderate saturation keep it warm without shouting.',
    src: ['jonauskaite', 'valdez'] },
  { id: 'appetite', name: 'Appetizing (food)', hues: [[25, 95], [125, 145]], l: [0.55, 0.8], c: [0.14, 0.22], schemes: ['analogous', 'monochrome'],
    why: 'Red, orange, and yellow are the warm, high-arousal hues common to food brands, often with a fresh herb green. Evidence that they literally raise appetite is weak; the convention itself is what makes them read as “food.”',
    src: ['valdez', 'myths'] },
];

export type Rng = () => number;
// Small seeded PRNG so "Shuffle" is reproducible per seed.
export function rng(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r: Rng, [a, b]: Range) => a + r() * (b - a);
const pick = <T>(r: Rng, arr: T[]): T => arr[Math.floor(r() * arr.length)];

const OFFSETS: Record<MoodScheme, number[]> = {
  analogous: [0, 28, -28, 52],
  monochrome: [0, 0, 0, 0],
  complementary: [0, 180, 18, 196],
  split: [0, 150, 210, 20],
  triadic: [0, 120, 240, 20],
  tetradic: [0, 60, 180, 240],
  square: [0, 90, 180, 270],
};

function candidate(mood: Mood, r: Rng, anchor: Hex | null): Candidate {
  const scheme = pick(r, mood.schemes);
  let H: number, L: number, C: number;
  if (anchor) ({ H, L, C } = hexToOklch(anchor));
  else {
    // The first hue range is the mood's core family; lead from it most of the time.
    H = between(r, r() < 0.75 ? mood.hues[0] : pick(r, mood.hues));
    L = between(r, mood.l);
    C = between(r, mood.c);
  }
  const offs = OFFSETS[scheme];
  const colors: Hex[] = [anchor || oklchToHex(L, C, H)];
  for (let i = 1; i < 4; i++) {
    let h = H + offs[i] + (r() - 0.5) * 12;
    // Stay inside the mood's hue family. Contrast schemes may place one accent outside it.
    const inMood = mood.hues.some(([a, b]) => { const x = mod(h - a, 360); return x <= mod(b - a, 360) || b - a >= 360; });
    const contrastSlot = (scheme === 'complementary' || scheme === 'split') && i === 1;
    if (!inMood && !contrastSlot) h = between(r, pick(r, mood.hues));
    let l = scheme === 'monochrome'
      ? clamp(L + [0, 0.2, -0.18, 0.32][i] * (r() < 0.5 ? 1 : -1), mood.l[0] - 0.12, Math.min(0.96, mood.l[1] + 0.1))
      : between(r, mood.l);
    let c = between(r, mood.c);
    if (mood.accent && i === 3) { c = between(r, mood.accent.c); l = between(r, mood.accent.l); }
    colors.push(oklchToHex(l, c, h));
  }
  // Light and dark anchors so every palette has somewhere to put text.
  colors.push(mood.dark ? oklchToHex(0.16 + r() * 0.05, Math.min(C, 0.04), H) : oklchToHex(0.96 + r() * 0.025, Math.min(C, 0.025), H));
  return { colors: [...new Set(colors)], scheme };
}

const lab = (h: Hex) => rgbToOklab(hexToRgb(h) as RGB);
function minGap(cols: Hex[]): number {
  let m = Infinity;
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
    const a = lab(cols[i]), b = lab(cols[j]);
    m = Math.min(m, Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b));
  }
  return m;
}

const findMood = (moodId: MoodId): Mood => MOODS.find(m => m.id === moodId) as Mood;

// Replace only the unlocked colors of an existing palette, keeping its length and the
// positions of locked colors. Best of up to 40 valid candidates by harmony.
export function reroll(moodId: MoodId, colors: Hex[], locked: boolean[], { seed = 1, anchor = null }: { seed?: number; anchor?: Hex | null } = {}): Hex[] {
  const mood = findMood(moodId);
  const r = rng(seed * 15485863 + 7);
  let best: Hex[] | null = null, bestScore = -Infinity, valid = 0;
  for (let i = 0; i < 400 && valid < 40; i++) {
    const cand = candidate(mood, r, anchor).colors;
    const next = colors.map((c, k) => (locked[k] ? c : cand[k] || cand[cand.length - 1]));
    if (next.every((c, k) => c === colors[k])) continue;
    if (minGap(next) < 0.06) continue;
    valid++;
    const s = harmony(next);
    if (s > bestScore) { bestScore = s; best = next; }
  }
  return best || colors;
}

export function generate(moodId: MoodId, { seed = 1, count = 6, anchor = null }: { seed?: number; count?: number; anchor?: Hex | null } = {}): Candidate[] {
  const mood = findMood(moodId);
  const r = rng(seed * 7919 + moodId.length * 104729);
  const pool: Candidate[] = [];
  for (let i = 0; i < 400 && pool.length < 48; i++) {
    const cand = candidate(mood, r, anchor);
    // Moon & Spencer: near-but-not-identical colors read as mistakes, so reject them.
    if (minGap(cand.colors) < 0.06) continue;
    cand.score = harmony(cand.colors);
    pool.push(cand);
  }
  pool.sort((a, b) => (b.score as number) - (a.score as number));
  // Keep the best few, skipping near-duplicates of an already chosen lead hue.
  const leadHue = (p: Candidate) => hexToOklch(p.colors[1] || p.colors[0]).H;
  const out: Candidate[] = [];
  for (const p of pool) {
    if (out.length === count) break;
    if (out.some(o => Math.abs(mod(leadHue(o) - leadHue(p) + 180, 360) - 180) < 14)) continue;
    out.push(p);
  }
  for (const p of pool) if (out.length < count && !out.includes(p)) out.push(p);
  return out;
}
