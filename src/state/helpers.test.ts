import { describe, expect, it } from 'vitest'
import { customGroundVars, readHash, parsePaletteHash, typedHex } from './helpers'

describe('typed hex codes', () => {
  it('waits for six digits while typing, so #2F6 on the way to #2F6FB0 is not applied', () => {
    expect(typedHex('#2F6', false)).toBeNull()
    expect(typedHex('#2F6F', false)).toBeNull()
    expect(typedHex('2f6fb0', false)).toBe('#2F6FB0')
  })

  it('accepts the three-digit shorthand once typing is finished', () => {
    expect(typedHex('#2F6', true)).toBe('#22FF66')
    expect(typedHex(' #2F6FB0 ', true)).toBe('#2F6FB0')
  })

  it('rejects codes that are not hex', () => {
    expect(typedHex('#2F6FG0', true)).toBeNull()
    expect(typedHex('#2F6F', true)).toBeNull()
    expect(typedHex('', true)).toBeNull()
  })
})

describe('share links', () => {
  it('decodes an encoded hash', () => {
    expect(readHash('preview%2F2F6FB0-E59A3A')).toBe('preview/2F6FB0-E59A3A')
  })

  it('treats a malformed hash as empty instead of throwing', () => {
    expect(() => readHash('preview/%E0%A4%A')).not.toThrow()
    expect(readHash('preview/%E0%A4%A')).toBe('')
    expect(parsePaletteHash(readHash('%'))).toBeNull()
  })
})

describe('custom ground swatch edge', () => {
  it('uses a light edge on a dark custom ground and the default edge on a light one', () => {
    expect(customGroundVars('#1E1E24')['--swatch-edge']).toContain('255,255,255')
    expect(customGroundVars('#F4F1EA')['--swatch-edge']).toBeUndefined()
  })
})
