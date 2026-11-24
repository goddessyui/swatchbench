import { describe, expect, it } from 'vitest'
import { STARTERS } from './starters'
import { cvdClashes } from './cvd'
import { printCheck } from './print'
import { rolesFor } from './roles'
import { contrastChecks, checkFails } from './contrast'
import { paletteScore } from './theory'

describe('starter palettes meet the app’s own standards', () => {
  for (const s of STARTERS) {
    it(s.name, () => {
      expect(cvdClashes(s.colors), 'colors that merge for color-blind viewers').toEqual([])
      expect(paletteScore(s.colors), 'harmony at least Neutral').toBeGreaterThanOrEqual(-0.5)
      if (s.group !== 'Illustration')
        expect(contrastChecks(rolesFor(s.colors, 'light', 'tinted', {})).filter(checkFails).map(c => c.label), 'contrast in Mockups').toEqual([])
      if (s.group === 'Print') expect(s.colors.filter(c => !printCheck(c).printable), 'printable').toEqual([])
    })
  }
})
