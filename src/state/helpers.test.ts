import { describe, expect, it } from 'vitest'
import { contrast, hexToOklch, type Hex } from '../lib/color'
import { copy, customGroundVars, GROUND_VARS, isDarkGround, pasteKeys, readHash, parsePaletteHash, typedHex } from './helpers'

describe('screenshot and paste keys', () => {
  it('names the clipboard screenshot shortcut on Windows', () => {
    expect(pasteKeys('Win32')).toEqual({ screenshot: ['Win', 'Shift', 'S'], paste: ['Ctrl', 'V'] })
  })

  it('uses the Mac shortcut that copies to the clipboard instead of saving a file', () => {
    expect(pasteKeys('MacIntel')).toEqual({ screenshot: ['⌘', '⌃', '⇧', '4'], paste: ['⌘', 'V'] })
  })

  it('only names the paste key where the screenshot shortcut varies', () => {
    expect(pasteKeys('Linux x86_64')).toEqual({ screenshot: null, paste: ['Ctrl', 'V'] })
  })
})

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

describe('dark custom grounds', () => {
  it('tells dark grounds from light ones, so ink, edges and native controls follow', () => {
    expect(isDarkGround('#202040')).toBe(true)
    expect(isDarkGround('#F4F1EA')).toBe(false)
  })
})

describe('custom ground swatch edge', () => {
  it('uses a light edge on a dark custom ground and the default edge on a light one', () => {
    expect(customGroundVars('#1E1E24')['--swatch-edge']).toContain('255,255,255')
    expect(customGroundVars('#F4F1EA')['--swatch-edge']).toBeUndefined()
  })
})

describe('custom ground control borders', () => {
  it.each(['#808080', '#C06040', '#5C8A6E', '#9A7B5C', '#202040', '#F4F1EA'])(
    'keeps --rule-strong at 3:1 or more on %s (WCAG 1.4.11)', ground => {
      const vars = customGroundVars(ground as Hex)
      expect(contrast(vars['--rule-strong'] as Hex, ground as Hex)).toBeGreaterThanOrEqual(3)
    })
})

describe('custom ground tab and wordmark tokens', () => {
  it.each(['#808080', '#C06040', '#5C8A6E', '#9A7B5C', '#202040', '#F4F1EA', '#FFFFFF'])(
    'sets --raised lighter than --panel-2, with --ink readable on it, and a --signature on %s', ground => {
      const vars = customGroundVars(ground as Hex)
      expect(vars['--raised']).toMatch(/^#[0-9a-f]{6}$/i)
      expect(hexToOklch(vars['--raised'] as Hex).L).toBeGreaterThan(hexToOklch(vars['--panel-2'] as Hex).L)
      expect(contrast(vars['--ink'] as Hex, vars['--raised'] as Hex)).toBeGreaterThanOrEqual(4.5)
      expect(vars['--signature']).toMatch(/^#[0-9a-f]{6}$/i)
      expect(GROUND_VARS).toEqual(expect.arrayContaining(['--raised', '--signature']))
    })
})

describe('copy', () => {
  // Node has no clipboard, so this is the "blocked by the browser" path.
  it('reports failure when the clipboard is unavailable, so nothing claims "Copied"', async () => {
    await expect(copy('#2F6FB0')).resolves.toBe(false)
  })
})
