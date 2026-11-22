import { describe, expect, it } from 'vitest'
import { generateSite } from './sitegen'
import { rolesFor } from './roles'
import { contrastChecks, checkFails } from './contrast'
import { MOODS } from './moods'

const base = { feel: 'any', dark: false, neutrals: 'tinted', seed: 0 } as const
const required = (colors: string[], brand: string | null, dark: boolean, neutrals: 'tinted' | 'warm') =>
  contrastChecks(rolesFor(colors, dark ? 'dark' : 'light', neutrals, brand ? { primary: brand } : {}))
    .filter(ck => !(brand && ck.role === 'primary'))

describe('generateSite', () => {
  for (const brand of ['#2F6FB0', '#E59A3A', '#F2C14E', '#C2272D', '#111111', null])
    for (const dark of [false, true])
      for (const neutrals of ['tinted', 'warm'] as const)
        it(`passes for brand ${brand ?? 'none'}, ${dark ? 'dark' : 'light'}, ${neutrals}`, () => {
          const r = generateSite({ ...base, brand, dark, neutrals })
          expect(r.passed).toBe(true)
          expect(required(r.colors, brand, dark, neutrals).filter(checkFails)).toEqual([])
          if (brand) expect(r.colors[0]).toBe(brand)
          expect(r.colors.length).toBeGreaterThanOrEqual(2)
          expect(r.colors.length).toBeLessThanOrEqual(6)
        })

  it('reports a brand that is too light for links, and still passes', () => {
    const r = generateSite({ ...base, brand: '#F2C14E' })
    expect(r.passed).toBe(true)
    expect(r.brandNotes.join(' ')).toMatch(/#F2C14E is hard to read as links/)
  })

  it('gives the same result for the same inputs, and a different one for the next seed', () => {
    const a = generateSite({ ...base, brand: '#2F6FB0' }), b = generateSite({ ...base, brand: '#2F6FB0' })
    expect(a).toEqual(b)
    expect(generateSite({ ...base, brand: '#2F6FB0', seed: 1 }).colors).not.toEqual(a.colors)
    expect(generateSite({ ...base, brand: null, seed: 1 }).colors).not.toEqual(generateSite({ ...base, brand: null }).colors)
  })

  it('starts over, and says so, when a brand color runs out of palettes', () => {
    let seed = 1
    while (!generateSite({ ...base, brand: '#2F6FB0', seed }).restarted && seed < 200) seed++
    expect(seed).toBeLessThan(200)
    expect(generateSite({ ...base, brand: '#2F6FB0', seed }).colors).toEqual(generateSite({ ...base, brand: '#2F6FB0' }).colors)
  })

  it('makes a palette for every mood (and reports moods that never pass)', () => {
    const neverPass = MOODS.filter(m => !generateSite({ ...base, brand: null, feel: m.id }).passed).map(m => m.id)
    for (const m of MOODS) expect(generateSite({ ...base, brand: null, feel: m.id }).colors.length).toBeGreaterThanOrEqual(2)
    // Reported, not hidden: update this list if the moods change.
    expect(neverPass).toEqual([])
  })
})
