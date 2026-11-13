import { describe, expect, it } from 'vitest'
import { readHash, parsePaletteHash } from './helpers'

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
