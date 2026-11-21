import { describe, expect, it } from 'vitest'
import { contrast, type Hex } from '../lib/color'
import { copy, customGroundVars, GROUND_VARS, isDarkGround, paletteHash, pasteKeys, readHash, parsePaletteHash, typedHex } from './helpers'
import { useStore } from './store'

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

  // Preview needs two colors; openPreview adds a complement to a single one. A reload reads the
  // link back, so it has to land on the same palette that was showing.
  it('reloads to the palette that was showing, even from one color', () => {
    for (const colors of [['#2F6FB0'], ['#2F6FB0', '#2F6FB0'], ['#808080'], ['#2F6FB0', '#E59A3A', '#2F6FB0']] as Hex[][]) {
      useStore.getState().openPreview(colors)
      const shown = useStore.getState().preview.colors
      expect(shown.length).toBeGreaterThanOrEqual(2)
      useStore.getState().openPreview(parsePaletteHash(paletteHash(shown))!)
      expect(useStore.getState().preview.colors).toEqual(shown)
    }
  })

  it('reads a one-color link, and repeated colors once', () => {
    expect(parsePaletteHash('preview/2F6FB0')).toEqual(['#2F6FB0'])
    expect(parsePaletteHash('preview/2F6FB0-2f6fb0-E59A3A')).toEqual(['#2F6FB0', '#E59A3A'])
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

describe('custom ground wordmark token', () => {
  it.each(['#808080', '#C06040', '#5C8A6E', '#9A7B5C', '#202040', '#F4F1EA', '#FFFFFF', '#3A6EA5', '#0000FF', '#5A5A5A', '#000000'])(
    'sets a --signature on %s', ground => {
      const vars = customGroundVars(ground as Hex)
      expect(vars['--signature']).toMatch(/^#[0-9a-f]{6}$/i)
      expect(GROUND_VARS).toContain('--signature')
    })
})

describe('custom ground text contrast over a grid of grounds', () => {
  // 9 x 9 x 9 RGB grid (steps of 0x20, last one clamped to 0xFF) plus saturated mid blues and reds
  // where black and white used to fall short once the panels stepped away from the ground.
  const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => Math.min(255, i * 32))
  const hex2 = (n: number) => n.toString(16).padStart(2, '0')
  const grounds = ['#0066CC', '#007788', '#EE1111', '#EE1122', '#DD00AA', '#BB22EE']
  for (const r of levels) for (const g of levels) for (const b of levels) grounds.push(('#' + hex2(r) + hex2(g) + hex2(b)).toUpperCase())

  it('keeps ink and ink-2 at 4.5:1 on every surface', () => {
    const failures: string[] = []
    for (const ground of grounds) {
      const v = customGroundVars(ground as Hex)
      const ratio = (fg: string, bg: string) => contrast(v[fg] as Hex, v[bg] as Hex)
      const surfaceTokens = ['--ground', '--panel', '--panel-2']
      const bad = [
        ...surfaceTokens.filter(s => ratio('--ink', s) < 4.5).map(s => 'ink on ' + s),
        ...surfaceTokens.filter(s => ratio('--ink-2', s) < 4.5).map(s => 'ink-2 on ' + s),
        // Secondary text stays quieter than primary: never stronger than --ink on its weakest surface.
        ...(Math.min(...surfaceTokens.map(s => ratio('--ink-2', s))) > Math.min(...surfaceTokens.map(s => ratio('--ink', s))) + 0.01 ? ['ink-2 stronger than ink'] : []),
      ]
      if (bad.length) failures.push(ground + ': ' + bad.join(', '))
    }
    // The count leads the message so a failing run says how many grounds are affected.
    expect(failures, failures.length + ' of ' + grounds.length + ' grounds fail').toEqual([])
  })
})

describe('copy', () => {
  // Node has no clipboard, so this is the "blocked by the browser" path.
  it('reports failure when the clipboard is unavailable, so nothing claims "Copied"', async () => {
    await expect(copy('#2F6FB0')).resolves.toBe(false)
  })
})
