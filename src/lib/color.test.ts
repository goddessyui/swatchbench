import { describe, expect, it } from 'vitest';
import { apca, apcaUse, contrast, hexToHsl, hexToOklch, hexToRgb, normalizeHex, oklchToHex, rgbToHex, simulateCvd, wcagLevel } from './color';

describe('color', () => {
  it('round-trips hex and rgb', () => {
    for (const hex of ['#000000', '#FFFFFF', '#2F6FB0', '#E59A3A', '#7FA7D6']) {
      expect(rgbToHex(hexToRgb(hex)!)).toBe(hex);
    }
  });

  it('normalizes short, lowercase and unprefixed hex, and rejects junk', () => {
    expect(normalizeHex('#abc')).toBe('#AABBCC');
    expect(normalizeHex('2f6fb0')).toBe('#2F6FB0');
    expect(normalizeHex('nope')).toBeNull();
    expect(normalizeHex('#12345')).toBeNull();
  });

  it('round-trips OKLCH for an in-gamut color', () => {
    const { L, C, H } = hexToOklch('#2F6FB0');
    expect(oklchToHex(L, C, H)).toBe('#2F6FB0');
  });

  it('gamut-maps out-of-range chroma to a valid color at the same lightness', () => {
    const hex = oklchToHex(0.7, 0.5, 145);
    expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(hexToOklch(hex).L).toBeCloseTo(0.7, 2);
  });

  it('computes WCAG contrast', () => {
    expect(contrast('#FFFFFF', '#000000')).toBe(21);
    expect(contrast('#777777', '#777777')).toBe(1);
    expect(wcagLevel(4.5)).toBe('AA');
    expect(wcagLevel(3.2)).toBe('AA large');
    expect(wcagLevel(3.2, true)).toBe('AA');
    expect(wcagLevel(2)).toBe('Fail');
  });

  it('simulates achromatopsia as gray and leaves "none" untouched', () => {
    const g = hexToRgb(simulateCvd('#C2272D', 'achromatopsia'))!;
    expect(g.r).toBe(g.g);
    expect(g.g).toBe(g.b);
    expect(simulateCvd('#C2272D', 'none')).toBe('#C2272D');
  });

  it('reads HSL hue', () => {
    expect(hexToHsl('#FF0000').h).toBe(0);
    expect(hexToHsl('#0000FF').h).toBe(240);
  });
});

describe('APCA', () => {
  // Reference values published with APCA-W3 0.0.98G.
  it('matches the published black/white values', () => {
    expect(apca('#000000', '#FFFFFF')).toBeCloseTo(106.04, 1);
    expect(apca('#FFFFFF', '#000000')).toBeCloseTo(-107.88, 1);
  });
  it('is polarity-aware and zero for identical colors', () => {
    expect(apca('#777777', '#777777')).toBe(0);
    expect(apca('#333333', '#EEEEEE')).toBeGreaterThan(0);
    expect(apca('#EEEEEE', '#333333')).toBeLessThan(0);
  });
  it('maps Lc to draft use levels', () => {
    expect(apcaUse(106)).toBe('Body text');
    expect(apcaUse(-62)).toBe('Large text');
    expect(apcaUse(50)).toBe('Large UI only');
    expect(apcaUse(20)).toBe('Too low');
  });
});

describe('formatColor', () => {
  it('writes each CSS form', async () => {
    const { formatColor } = await import('./color')
    expect(formatColor('#2F6FB0', 'hex')).toBe('#2F6FB0')
    expect(formatColor('#2F6FB0', 'rgb')).toBe('rgb(47 111 176)')
    expect(formatColor('#2F6FB0', 'hsl')).toBe('hsl(210 58% 44%)')
    expect(formatColor('#2F6FB0', 'oklch')).toMatch(/^oklch\(53\.\d% 0\.12\d 25\d\)$/)
    expect(formatColor('#808080', 'oklch')).toMatch(/ 0\)$/)
  })
})
