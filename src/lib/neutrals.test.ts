import { describe, expect, it } from 'vitest';
import { contrast } from './color';
import { applyNeutrals, NEUTRALS, neutralName, neutralOptions } from './neutrals';
import type { Roles } from './theory';

const tinted: Roles = { bg: '#F7FBFF', surface: '#E4F0FD', text: '#121B26', muted: '#545F6C', primary: '#2F6FB0', secondary: '#E59A3A', accent: '#7FA7D6' };

describe('neutral presets', () => {
  for (const n of NEUTRALS.filter(n => n.light)) {
    for (const theme of ['light', 'dark'] as const) {
      const set = n[theme]!;
      it(`${n.id} ${theme}: text and muted text pass on background and surface`, () => {
        // Body text gets AAA on the background; everything else at least AA (4.5:1).
        expect(contrast(set.text, set.bg)).toBeGreaterThanOrEqual(7);
        expect(contrast(set.text, set.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(set.muted, set.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(set.muted, set.surface)).toBeGreaterThanOrEqual(4.5);
      });
      it(`${n.id} ${theme}: surface is a visible step from the background`, () => {
        expect(set.surface).not.toBe(set.bg);
      });
    }
  }
});

describe('applyNeutrals', () => {
  it('keeps the tinted roles as they are', () => {
    expect(applyNeutrals(tinted, 'tinted', false)).toEqual(tinted);
  });
  it('replaces only background, surface, text and muted text', () => {
    const warm = applyNeutrals(tinted, 'warm', false);
    expect(warm.bg).toBe('#F0EEE9');
    expect(warm.text).toBe('#292524');
    expect([warm.primary, warm.secondary, warm.accent]).toEqual([tinted.primary, tinted.secondary, tinted.accent]);
  });
  it('uses the dark set on a dark theme', () => {
    expect(applyNeutrals(tinted, 'pure', true).bg).toBe('#000000');
  });
});

describe('names', () => {
  it('names the preset colors', () => {
    expect(neutralName('#F0EEE9')).toBe('Cloud Dancer');
    expect(neutralName('#123456')).toBeUndefined();
  });
  it('offers each preset value for a role once, by theme', () => {
    const opts = neutralOptions('bg', false);
    expect(opts).toContain('#F0EEE9');
    expect(opts).toContain('#FFFFFF');
    expect(new Set(opts).size).toBe(opts.length);
    expect(neutralOptions('bg', true)).toContain('#121212');
  });
});
