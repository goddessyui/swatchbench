import { describe, expect, it } from 'vitest';
import { hexToRgb, rgbToOklab } from './color';
import { generate, MOODS, reroll } from './moods';
import { harmony, paletteScore } from './theory';

const lab = (h: string) => rgbToOklab(hexToRgb(h)!);
function minGap(cols: string[]): number {
  let m = Infinity;
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
    const a = lab(cols[i]), b = lab(cols[j]);
    m = Math.min(m, Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b));
  }
  return m;
}

describe('moods', () => {
  it('generates 6 palettes for every mood with no near-duplicate colors', () => {
    for (const mood of MOODS) {
      const out = generate(mood.id, { seed: 1 });
      expect(out, mood.id).toHaveLength(6);
      for (const p of out) expect(minGap(p.colors), mood.id).toBeGreaterThanOrEqual(0.06);
    }
  });

  it('is reproducible for a seed', () => {
    expect(generate('calm', { seed: 4 }).map(p => p.colors)).toEqual(generate('calm', { seed: 4 }).map(p => p.colors));
  });

  it('builds around an anchor color', () => {
    for (const p of generate('calm', { seed: 2, anchor: '#C0392B' })) expect(p.colors[0]).toBe('#C0392B');
  });

  it('reroll keeps locked colors in place and changes the rest', () => {
    const colors = generate('calm', { seed: 1 })[0].colors;
    const locked = colors.map((_, i) => i < 2);
    const next = reroll('calm', colors, locked, { seed: 5 });
    expect(next).toHaveLength(colors.length);
    expect(next[0]).toBe(colors[0]);
    expect(next[1]).toBe(colors[1]);
    expect(next.slice(2)).not.toEqual(colors.slice(2));
  });
});

describe('mood palettes and the saturation penalty', () => {
  // Each mood's cards allow the chroma the mood asks for (MoodTab passes the same allowance),
  // so a bold mood isn't scored down for being bold. Gamut clipping can nudge a color a little
  // past its range, hence the small tolerance.
  it('barely lowers any mood palette within its own allowance', () => {
    for (const m of MOODS) {
      const allow = Math.max(m.c[1], m.accent?.c[1] ?? 0);
      for (const seed of [1, 2, 3]) for (const p of generate(m.id, { seed, count: 6 })) {
        expect(harmony(p.colors) - paletteScore(p.colors, { allowChroma: allow }), `${m.id} ${p.colors.join(' ')}`).toBeLessThan(0.15);
      }
    }
  });
});
