/* The color math checked against published reference values, so a slip in a constant or a
   formula can't go unnoticed. Sources are named beside each group. */
import { describe, expect, it } from 'vitest'
import * as C from './color'
import * as T from './theory'

const near = (got: number, want: number, tol: number) => expect(Math.abs(got - want), `${got} vs ${want}`).toBeLessThanOrEqual(tol)

describe('OKLab / OKLCH (Ottosson 2020, reference conversions)', () => {
  it('converts the sRGB primaries and white', () => {
    const cases: [string, number, number, number][] = [
      ['#FFFFFF', 1.0, 0, 0],
      ['#FF0000', 0.62796, 0.22486, 0.12585],
      ['#00FF00', 0.86644, -0.23389, 0.17950],
      ['#0000FF', 0.45201, -0.03246, -0.31153],
    ]
    for (const [hex, L, a, b] of cases) {
      const lab = C.rgbToOklab(C.hexToRgb(hex)!)
      near(lab.L, L, 2e-4); near(lab.a, a, 2e-4); near(lab.b, b, 2e-4)
    }
  })
  it('round-trips through OKLCH without drifting', () => {
    for (const hex of ['#2F6FB0', '#C2711B', '#7FA7D6', '#18181A', '#F3EAD8', '#00A86B']) {
      const { L, C: ch, H } = C.hexToOklch(hex)
      expect(C.oklchToHex(L, ch, H)).toBe(hex)
    }
  })
})

describe('CIELAB, D65 (the values every Lab converter gives)', () => {
  it('converts white, black, and the primaries', () => {
    const cases: [string, number, number, number][] = [
      ['#FFFFFF', 100, 0, 0], ['#000000', 0, 0, 0],
      ['#FF0000', 53.24, 80.09, 67.20], ['#00FF00', 87.73, -86.18, 83.18], ['#0000FF', 32.30, 79.19, -107.86],
    ]
    for (const [hex, L, a, b] of cases) {
      const lch = C.hexToLch(hex)
      near(lch.L, L, 0.02); near(lch.a, a, 0.02); near(lch.b, b, 0.02)
    }
  })
})

describe('WCAG 2 contrast (W3C definition)', () => {
  it('matches the known ratios', () => {
    near(C.contrast('#000000', '#FFFFFF'), 21, 1e-9)
    near(C.contrast('#FFFFFF', '#FFFFFF'), 1, 1e-9)
    near(C.contrast('#767676', '#FFFFFF'), 4.54, 0.005) // the lightest gray that passes AA on white
    near(C.contrast('#777777', '#FFFFFF'), 4.48, 0.005) // and the first that fails
    near(C.contrast('#FF0000', '#FFFFFF'), 4.0, 0.005)
    near(C.contrast('#0000FF', '#FFFFFF'), 8.59, 0.005)
  })
  it('is symmetric', () => {
    expect(C.contrast('#2F6FB0', '#F3EAD8')).toBe(C.contrast('#F3EAD8', '#2F6FB0'))
  })
  it('levels: 7 for AAA, 4.5 for AA, 3 for large text, never rounding up', () => {
    expect(C.wcagLevel(7)).toBe('AAA'); expect(C.wcagLevel(6.999)).toBe('AA')
    expect(C.wcagLevel(4.5)).toBe('AA'); expect(C.wcagLevel(4.499)).toBe('AA large')
    expect(C.wcagLevel(3, true)).toBe('AA'); expect(C.wcagLevel(2.999, true)).toBe('Fail')
  })
})

describe('ratios shown to people round down, as WCAG requires', () => {
  it('never shows a failing ratio as a passing number', () => {
    expect(C.formatRatio(4.4999)).toBe('4.49')
    expect(C.formatRatio(4.4999, 1)).toBe('4.4')
    expect(C.formatRatio(4.5)).toBe('4.50')
    expect(C.formatRatio(6.96, 1)).toBe('6.9')
    expect(C.formatRatio(21)).toBe('21.00')
    // Floating point: 4.5 computed as 4.4999999999 still reads 4.50.
    expect(C.formatRatio(4.5 - 1e-12)).toBe('4.50')
  })
})

describe('APCA 0.0.98G-4g (reference values from the APCA documentation)', () => {
  it('black on white and white on black', () => {
    near(C.apca('#000000', '#FFFFFF'), 106.04, 0.01)
    near(C.apca('#FFFFFF', '#000000'), -107.88, 0.01)
  })
  it('the same color is no contrast', () => {
    expect(C.apca('#777777', '#777777')).toBe(0)
  })
})

describe('HSL', () => {
  it('converts both ways', () => {
    const { h, s, l } = C.hexToHsl('#2F6FB0')
    near(h, 210.2, 0.1); near(s, 0.579, 0.001); near(l, 0.437, 0.001)
    expect(C.hslToHex({ h: 0, s: 1, l: 0.5 })).toBe('#FF0000')
    expect(C.hslToHex({ h: 120, s: 1, l: 0.25 })).toBe('#008000')
    expect(C.hslToHex(C.hexToHsl('#C2711B'))).toBe('#C2711B')
  })
})

describe('color-vision simulation (Machado, Oliveira & Fernandes 2009, severity 1)', () => {
  it('leaves grays alone, since each matrix row sums to 1', () => {
    for (const t of ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const)
      for (const g of ['#000000', '#808080', '#FFFFFF']) expect(C.simulateCvd(g, t)).toBe(g)
  })
  it('makes red and green hard to tell apart for red- and green-blindness', () => {
    for (const t of ['protanopia', 'deuteranopia'] as const) {
      const r = C.hexToOklch(C.simulateCvd('#D62728', t)), g = C.hexToOklch(C.simulateCvd('#2CA02C', t))
      // Both land in the same yellow-brown hue family once simulated.
      expect(Math.abs(r.H - g.H)).toBeLessThan(25)
    }
  })
})

describe('harmony schemes place hues where the wheel says', () => {
  const ryb = (hex: string) => T.wheelAngle(hex, 'ryb')
  const gap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
  it("the painter's wheel pairs red with green, yellow with violet, and blue with orange", () => {
    const comp = (hex: string) => T.buildScheme(hex, 'complementary', 'ryb')[1]
    near(C.hexToHsl(comp('#FF0000')).h, 138, 1) // green
    near(C.hexToHsl(comp('#FFFF00')).h, 267, 1) // violet
    near(C.hexToHsl(comp(C.hslToHex({ h: 204, s: 1, l: 0.5 }))).h, 34, 1) // RYB blue to orange
  })
  for (const model of ['ryb', 'hsl', 'oklch'] as const) {
    it(`offsets hold on the ${model} wheel`, () => {
      const at = (hex: string) => (model === 'ryb' ? ryb(hex) : T.wheelAngle(hex, model))
      const base = '#2F6FB0'
      const want: Record<string, number[]> = { complementary: [0, 180], split: [0, 150, 210], triadic: [0, 120, 240], square: [0, 90, 180, 270], tetradic: [0, 60, 180, 240] }
      for (const [id, offsets] of Object.entries(want)) {
        const colors = T.buildScheme(base, id as T.SchemeId, model)
        offsets.forEach((o, i) => near(gap(at(colors[i]), at(base) + o), 0, model === 'oklch' ? 1.5 : 1))
      }
    })
  }
})

describe('Ou & Luo (2006) two-color harmony', () => {
  it('is symmetric and rates a light, low-chroma pair above a dark, clashing one', () => {
    expect(T.ouLuo('#2F6FB0', '#F3EAD8')).toBeCloseTo(T.ouLuo('#F3EAD8', '#2F6FB0'), 12)
    expect(T.ouLuo('#E8EEF6', '#C9D6E6')).toBeGreaterThan(T.ouLuo('#5A1A1A', '#1A5A1A'))
  })
})

describe('Valdez & Mehrabian (1994) emotion estimates', () => {
  it('brighter palettes read more pleasant and less dominant; more saturated ones more arousing', () => {
    const light = T.pad(['#F3EAD8', '#E8EEF6']), dark = T.pad(['#2A2A2E', '#1E1E22'])
    expect(light.pleasure).toBeGreaterThan(dark.pleasure)
    expect(light.dominance).toBeLessThan(dark.dominance)
    expect(T.pad(['#FF2A00', '#00C853']).arousal).toBeGreaterThan(T.pad(['#9A9A96', '#A7A39B']).arousal)
  })
})

describe('contrast fixing', () => {
  it('finds a passing color with the same hue, or reports that none exists', () => {
    const passes = (c: string) => C.contrast(c, '#FFFFFF') >= 4.5
    const fixed = T.nudgeToPass('#7FA7D6', passes)!
    expect(passes(fixed)).toBe(true)
    near(C.hexToOklch(fixed).H, C.hexToOklch('#7FA7D6').H, 3)
    expect(T.nudgeToPass('#7FA7D6', () => false)).toBeNull()
  })
})
