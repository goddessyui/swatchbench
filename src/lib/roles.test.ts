import { describe, expect, it } from 'vitest'
import { rolesFor } from './roles'
import { currentRoles } from '../state/helpers'

describe('rolesFor', () => {
  it('matches the Mockups tab for the same state', () => {
    const p = { colors: ['#2F6FB0', '#E59A3A', '#7FA7D6'], theme: 'dark', neutrals: 'warm', cvd: 'none', overrides: { accent: '#123456' }, layout: 'website' } as const
    expect(rolesFor([...p.colors], p.theme, p.neutrals, { ...p.overrides })).toEqual(currentRoles({ ...p, colors: [...p.colors], overrides: { ...p.overrides } }))
  })
  it('never gives secondary or accent the hand-picked primary', () => {
    // A light brand that uiPalette would demote to secondary.
    for (const theme of ['light', 'dark'] as const) {
      const r = rolesFor(['#F2C14E', '#C97322', '#2E6B4F'], theme, 'tinted', { primary: '#F2C14E' })
      expect(r.primary).toBe('#F2C14E')
      expect(r.secondary).not.toBe('#F2C14E')
      expect(r.accent).not.toBe('#F2C14E')
    }
  })
  it('lets a manual pick win', () => {
    expect(rolesFor(['#2F6FB0', '#E59A3A'], 'light', 'tinted', { primary: '#F2C14E' }).primary).toBe('#F2C14E')
  })
})
