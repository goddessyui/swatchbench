/* Color-blind clashes, print gamut, gradients, swatch import, and color names. */
import { describe, expect, it } from 'vitest'
import { cvdClashes, fixCvdClashes } from './cvd'
import { printCheck, maxPrintChroma } from './print'
import { gradientStops, gradientCss } from './gradient'
import { parseAse, parseGpl, parseProcreate } from './swatchimport'
import * as SwatchFiles from './swatchfiles'
import { describe as nameOf, hexToOklch } from './color'

describe('color-blind clashes', () => {
  it('flags red and green for red-green color blindness, not blue and orange', () => {
    expect(cvdClashes(['#D62728', '#2CA02C']).some(c => c.kind === 'red-green')).toBe(true)
    expect(cvdClashes(['#2F6FB0', '#E59A3A'])).toEqual([])
  })
  it('leaves near-identical colors alone: they look alike to everyone', () => {
    expect(cvdClashes(['#2F6FB0', '#3070B1'])).toEqual([])
  })
  it('Fix pulls a clashing pair apart by lightness and keeps the hue', () => {
    const fixed = fixCvdClashes(['#D62728', '#2CA02C'])
    expect(cvdClashes(fixed).filter(c => c.kind === 'red-green')).toEqual([])
    expect(Math.abs(hexToOklch(fixed[1]).H - hexToOklch('#2CA02C').H)).toBeLessThan(4)
    expect(fixed[0]).toBe('#D62728')
  })
})

describe('print check (coated CMYK, estimated)', () => {
  it('flags screen primaries and passes muted colors and grays', () => {
    expect(printCheck('#00FF00').printable).toBe(false)
    expect(printCheck('#0000FF').printable).toBe(false)
    expect(printCheck('#808080').printable).toBe(true)
    expect(printCheck('#9C8B6E').printable).toBe(true)
  })
  it('the suggestion keeps the hue, fits the estimate, and stays as colorful as print allows', () => {
    const { closest } = printCheck('#00FF00')
    const a = hexToOklch('#00FF00'), b = hexToOklch(closest)
    expect(Math.abs(a.H - b.H)).toBeLessThan(4)
    expect(b.C).toBeLessThanOrEqual(maxPrintChroma(b.L, b.H) + 0.02)
    // Nearer than the pale green at the same lightness would be.
    const sameL = maxPrintChroma(a.L, a.H)
    expect(Math.hypot(b.L - a.L, b.C - a.C)).toBeLessThan(a.C - sameL)
    expect(b.C).toBeGreaterThan(sameL * 1.5)
  })
})

describe('gradients', () => {
  it('passes through each palette color, with stops between', () => {
    const stops = gradientStops(['#2F6FB0', '#E59A3A'], 4)
    expect(stops).toHaveLength(5)
    expect(stops[0]).toBe('#2F6FB0'); expect(stops[4]).toBe('#E59A3A')
  })
  it('blue to yellow stays colorful in the middle (sRGB would pass through gray)', () => {
    const mid = gradientStops(['#0000FF', '#FFFF00'], 2)[1]
    expect(hexToOklch(mid).C).toBeGreaterThan(0.05)
  })
  it('writes CSS with an OKLab line and a fallback before it', () => {
    const css = gradientCss(['#2F6FB0', '#E59A3A'], 'to right')
    expect(css.split('\n')[1]).toBe('background: linear-gradient(to right in oklab, #2F6FB0, #E59A3A);')
  })
})

describe('swatch import reads what the export writes', () => {
  const colors = ['#2F6FB0', '#E59A3A', '#7FA7D6']
  it('.gpl', async () => {
    const [p] = parseGpl(await SwatchFiles.gpl(colors, 'Ocean').text(), 'x')
    expect(p).toEqual({ name: 'Ocean', colors })
  })
  it('.ase', async () => {
    const [p] = parseAse(await SwatchFiles.ase(colors, ['a', 'b', 'c']).arrayBuffer(), 'Ocean')
    expect(p.colors).toEqual(colors)
  })
  it('.swatches (Procreate)', async () => {
    const [p] = await parseProcreate(await SwatchFiles.procreate(colors, 'Ocean').arrayBuffer(), 'x')
    expect(p.name).toBe('Ocean')
    // Procreate stores hue, saturation, and brightness as fractions: a step of rounding is allowed.
    p.colors.forEach((c, i) => expect(parseInt(c.slice(1), 16)).toBeCloseTo(parseInt(colors[i].slice(1), 16), -5))
  })
  it('splits long palettes into parts of 12 and refuses files that aren\'t swatches', () => {
    const many = Array.from({ length: 30 }, (_, i) => `${i} ${i} ${i}\tc${i}`).join('\n')
    const parts = parseGpl(`GIMP Palette\nName: Big\n#\n${many}\n`, 'x')
    expect(parts.map(p => [p.name, p.colors.length])).toEqual([['Big 1', 12], ['Big 2', 12], ['Big 3', 6]])
    expect(() => parseGpl('hello', 'x')).toThrow()
    expect(() => parseAse(new ArrayBuffer(4), 'x')).toThrow()
  })
})

describe('color names', () => {
  it('names reference colors the way people do', () => {
    const cases: [string, string][] = [['#FF00FF', 'magenta'], ['#800080', 'purple'], ['#4B0082', 'indigo'], ['#8000FF', 'violet'],
      ['#00FFFF', 'cyan'], ['#008080', 'teal'], ['#87CEEB', 'sky blue'], ['#808000', 'olive'], ['#D2B48C', 'tan'], ['#8B4513', 'brown'],
      ['#FF0000', 'red'], ['#FFC0CB', 'pink'], ['#2F6FB0', 'blue']]
    for (const [hex, word] of cases) expect(nameOf(hex), hex).toMatch(new RegExp(`(^| )${word}$`))
  })
})

describe('print: CMYK, as printed, print-safe', async () => {
  const { toCmyk, cmykText, asPrinted, printCheck: check } = await import('./print')
  const { generateSite } = await import('./sitegen')
  it('converts to approximate CMYK percentages', () => {
    expect(toCmyk('#FFFFFF')).toEqual([0, 0, 0, 0])
    expect(toCmyk('#000000')).toEqual([0, 0, 0, 100])
    expect(toCmyk('#FF0000')).toEqual([0, 100, 100, 0])
    expect(cmykText('#00FFFF')).toBe('C 100 M 0 Y 0 K 0')
  })
  it('as printed: screen white turns to paper, bright colors dull, printable colors stay', () => {
    expect(asPrinted('#FFFFFF')).not.toBe('#FFFFFF')
    expect(hexToOklch(asPrinted('#00FF00')).C).toBeLessThan(hexToOklch('#00FF00').C)
    expect(asPrinted('#9C8B6E')).toBe('#9C8B6E')
  })
  it('the CMYK Adobe file reads back as close colors', async () => {
    const [p] = parseAse(await SwatchFiles.ase(['#2F6FB0', '#C2711B'], [], toCmyk).arrayBuffer(), 'x')
    expect(p.colors).toHaveLength(2)
    p.colors.forEach((c, i) => expect(Math.abs(hexToOklch(c).L - hexToOklch(['#2F6FB0', '#C2711B'][i]).L)).toBeLessThan(0.02))
  })
  it('the website generator gives only printable colors when asked (the brand color aside)', () => {
    for (const feel of ['any', 'energetic', 'playful'] as const) {
      const r = generateSite({ brand: null, feel, dark: false, neutrals: 'tinted', seed: 0, printSafe: true })
      expect(r.colors.filter(c => !check(c).printable), feel).toEqual([])
    }
  })
})
