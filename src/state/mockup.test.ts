import { beforeEach, describe, expect, it } from 'vitest'
import { mockupAfterEdit, paletteHash, parseMockupQuery, parsePaletteHash } from './helpers'
import { cleanPalette } from './backup'
import { useStore, type MockupSettings } from './store'

const settings: MockupSettings = { theme: 'dark', neutrals: 'warm', layout: 'branding', overrides: { bg: '#0C0A09', primary: '#2F6FB0' } }

describe('Mockups links', () => {
  it('carry only the settings that differ from the defaults', () => {
    expect(paletteHash(['#2F6FB0', '#CC7A22'])).toBe('preview/2F6FB0-CC7A22')
    expect(paletteHash(['#2F6FB0'], { theme: 'light', neutrals: 'tinted', layout: 'website', overrides: {} })).toBe('preview/2F6FB0')
    expect(paletteHash(['#2F6FB0', '#CC7A22'], settings)).toBe('preview/2F6FB0-CC7A22?theme=dark&neutrals=warm&layout=branding&bg=0C0A09&primary=2F6FB0')
  })
  it('read back the colors and the settings', () => {
    const hash = paletteHash(['#2F6FB0', '#CC7A22'], settings)
    expect(parsePaletteHash(hash)).toEqual(['#2F6FB0', '#CC7A22'])
    expect(parseMockupQuery(hash)).toEqual(settings)
  })
  it('ignore settings they don\'t know, and old links have none', () => {
    expect(parseMockupQuery('preview/2F6FB0-CC7A22')).toBeUndefined()
    expect(parseMockupQuery('preview/2F6FB0?theme=purple')).toBeUndefined()
    expect(parseMockupQuery('preview/2F6FB0?layout=shop&text=nothex')).toEqual({ theme: 'light', neutrals: 'tinted', layout: 'shop', overrides: {} })
  })
})

describe('saved palettes', () => {
  beforeEach(() => useStore.setState({ saved: [] }))
  it('keep their Mockups settings, through a backup file too', () => {
    useStore.getState().savePalette(['#2F6FB0', '#CC7A22'], 'From preview', settings)
    const saved = useStore.getState().saved[0]
    expect(saved.mockup).toEqual(settings)
    expect(cleanPalette(JSON.parse(JSON.stringify(saved)))?.mockup).toEqual(settings)
  })
  it('take the newer settings when the same colors are saved again', () => {
    useStore.getState().savePalette(['#2F6FB0', '#CC7A22'], 'From preview', settings)
    useStore.getState().savePalette(['#2F6FB0', '#CC7A22'], 'From preview', { ...settings, theme: 'light' })
    expect(useStore.getState().saved).toHaveLength(1)
    expect(useStore.getState().saved[0].mockup?.theme).toBe('light')
  })
  it('open in Mockups with their settings', () => {
    useStore.getState().openPreview(['#2F6FB0', '#CC7A22'], settings)
    const p = useStore.getState().preview
    expect([p.theme, p.neutrals, p.layout, p.overrides]).toEqual([settings.theme, settings.neutrals, settings.layout, settings.overrides])
  })
  it('a role picked as a palette color follows that color when it is edited', () => {
    const after = mockupAfterEdit(settings, ['#2F6FB0', '#CC7A22'], ['#1D4E89', '#CC7A22'])
    // The primary was the first palette color, so it moves; the background was a preset, so it stays.
    expect(after.overrides).toEqual({ bg: '#0C0A09', primary: '#1D4E89' })
    expect([after.theme, after.neutrals, after.layout]).toEqual([settings.theme, settings.neutrals, settings.layout])
    // Undo sends the earlier colors back through the same function.
    expect(mockupAfterEdit(after, ['#1D4E89', '#CC7A22'], ['#2F6FB0', '#CC7A22'])).toEqual(settings)
  })
})
