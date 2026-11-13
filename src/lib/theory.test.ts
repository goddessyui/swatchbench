import { describe, expect, it } from 'vitest';
import { contrast, hexToHsl, hexToOklch } from './color';
import { buildScheme, harmony, harmonyLabel, nudgeToPass, ouLuo, paletteScore, rotate, scale, SCHEMES, uiPalette } from './theory';

describe('RYB wheel', () => {
  it('puts green opposite red and yellow/orange opposite blue', () => {
    const redComp = hexToHsl(rotate('#FF0000', 180, 'ryb')).h;
    expect(redComp).toBeGreaterThanOrEqual(100);
    expect(redComp).toBeLessThanOrEqual(160);
    const blueComp = hexToHsl(rotate('#0000FF', 180, 'ryb')).h;
    expect(blueComp).toBeGreaterThanOrEqual(20);
    expect(blueComp).toBeLessThanOrEqual(65);
  });
});

describe('buildScheme', () => {
  it('guarantees a dark and a light color for 3+ color schemes when varying lightness', () => {
    for (const base of ['#2F6FB0', '#E8C547', '#1B2A3A']) {
      for (const s of SCHEMES.filter(s => s.offsets && s.offsets.length >= 3)) {
        const Ls = buildScheme(base, s.id, 'ryb', { vary: true }).map(h => hexToOklch(h).L);
        expect(Math.min(...Ls), `${base} ${s.id} dark`).toBeLessThanOrEqual(0.4);
        expect(Math.max(...Ls), `${base} ${s.id} light`).toBeGreaterThanOrEqual(0.8);
      }
    }
  });

  it('keeps the base color in every scheme', () => {
    for (const s of SCHEMES) expect(buildScheme('#2F6FB0', s.id, 'oklch', { vary: true })).toContain('#2F6FB0');
  });

  it('returns five distinct monochrome colors for light, mid and dark bases', () => {
    for (const base of ['#F4F8FF', '#2F6FB0', '#0A1420']) {
      const mono = buildScheme(base, 'monochrome', 'ryb');
      expect(mono).toHaveLength(5);
      expect(new Set(mono).size).toBe(5);
    }
  });
});

describe('Ou & Luo harmony', () => {
  it('scores navy on near-white as harmonious and dark olive with purple as not', () => {
    expect(ouLuo('#1F3A5F', '#F2F4F7')).toBeGreaterThan(0);
    expect(ouLuo('#6B6B1F', '#7A3A8A')).toBeLessThan(0);
  });

  it('averages pairs and treats a single color as neutral-positive', () => {
    expect(harmony(['#2F6FB0'])).toBe(0.5);
    expect(harmony(['#1F3A5F', '#F2F4F7'])).toBeCloseTo(ouLuo('#1F3A5F', '#F2F4F7'), 10);
  });

  // Cutoffs sit at the 10/35/65/90% points of paletteScore on the 10,743 rated palettes of
  // O'Donovan et al. (2011); mean human rating rises at every step.
  it('labels thresholds', () => {
    expect(harmonyLabel(0.4)).toBe('Very harmonious');
    expect(harmonyLabel(0.399)).toBe('Harmonious');
    expect(harmonyLabel(-0.05)).toBe('Harmonious');
    expect(harmonyLabel(-0.051)).toBe('Neutral');
    expect(harmonyLabel(-0.5)).toBe('Neutral');
    expect(harmonyLabel(-0.501)).toBe('Tense');
    expect(harmonyLabel(-1.05)).toBe('Tense');
    expect(harmonyLabel(-1.051)).toBe('Clashing');
  });
});

describe('paletteScore', () => {
  // Field test, November 10, 2026 (docs/field-test-2026-11-10.md). The portrait colors are exact;
  // mockup B was recorded by name only (cream, teal, coral, yellow, blush), so these are stand-ins.
  const portrait = ['#FEEFF2', '#5C4138', '#DAC0B2', '#A35D67'];
  const mockupB = ['#FFF6E5', '#1FA6A0', '#FF6F59', '#FFD23F', '#F8C8D0'];

  it('ranks the palette that worked by eye above the one that did not', () => {
    expect(paletteScore(portrait)).toBeGreaterThan(paletteScore(mockupB));
  });

  it('no longer calls the failed mockup harmonious', () => {
    expect(harmonyLabel(paletteScore(mockupB))).not.toMatch(/armonious/);
  });

  it('equals pair harmony when no color is more saturated than allowed', () => {
    expect(paletteScore(portrait)).toBeCloseTo(harmony(portrait), 10);
  });

  it("doesn't penalize a bold palette for the saturation its style asks for", () => {
    expect(paletteScore(mockupB, { allowChroma: 0.24 })).toBeCloseTo(harmony(mockupB), 10);
    expect(paletteScore(mockupB, { allowChroma: 0.24 })).toBeGreaterThan(paletteScore(mockupB));
  });
});

describe('scale', () => {
  it('returns 11 steps that include the source exactly once', () => {
    for (const hex of ['#2F6FB0', '#F2D16B', '#14151A']) {
      const steps = scale(hex);
      expect(steps.map(s => s.step)).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
      expect(steps.filter(s => s.source)).toHaveLength(1);
      expect(steps.filter(s => s.hex === hex)).toHaveLength(1);
    }
  });

  it('runs from light to dark', () => {
    const Ls = scale('#2F6FB0').map(s => hexToOklch(s.hex).L);
    for (let i = 1; i < Ls.length; i++) expect(Ls[i]).toBeLessThan(Ls[i - 1]);
  });
});

describe('nudgeToPass', () => {
  it('returns a passing color', () => {
    const passes = (c: string) => contrast(c, '#FFFFFF') >= 4.5;
    const fixed = nudgeToPass('#7FA7D6', passes);
    expect(fixed).not.toBeNull();
    expect(passes(fixed!)).toBe(true);
  });

  it('returns the input unchanged when it already passes', () => {
    expect(nudgeToPass('#111111', c => contrast(c, '#FFFFFF') >= 4.5)).toBe('#111111');
  });

  it('returns null when nothing in range can pass', () => {
    expect(nudgeToPass('#777777', () => false)).toBeNull();
  });
});

describe('uiPalette', () => {
  it('gives readable body text in light and dark themes', () => {
    for (const dark of [false, true]) {
      const r = uiPalette(['#2F6FB0', '#E59A3A', '#7FA7D6'], { dark });
      expect(contrast(r.text, r.bg)).toBeGreaterThanOrEqual(7);
      expect(r.primary).toBe('#2F6FB0');
    }
  });

  // Field test, November 10, 2026: an image palette leads with its background color.
  const portrait = ['#FEEFF2', '#5C4138', '#DAC0B2', '#A35D67'];

  it('never makes a near-background color the primary', () => {
    for (const dark of [false, true]) {
      const r = uiPalette(portrait, { dark });
      expect(contrast(r.primary, r.bg), dark ? 'dark' : 'light').toBeGreaterThanOrEqual(3);
    }
  });

  it('picks the most colorful palette color that can carry a button', () => {
    const r = uiPalette(portrait);
    expect(r.primary).toBe('#A35D67');
    expect([r.secondary, r.accent]).not.toContain('#A35D67');
  });

  it('adjusts the lightness when no palette color can carry a button', () => {
    const r = uiPalette(['#FEEFF2', '#F6E7EA']);
    expect(contrast(r.primary, r.bg)).toBeGreaterThanOrEqual(3);
  });
});
