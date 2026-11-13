/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, type Hex } from './lib/color'

// Reads the color tokens from styles.css and checks them on every ground, so a token edit
// can't quietly break the contrast rules in the spec (docs/superpowers/specs/2026-11-13-minimal-redesign-design.md).
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')

function tokens(selector: string): Record<string, Hex> {
  const start = css.indexOf(selector + ' {')
  if (start < 0) throw new Error('Missing block ' + selector)
  const block = css.slice(start, css.indexOf('\n}', start))
  const out: Record<string, Hex> = {}
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) out[m[1]] = m[2].toUpperCase() as Hex
  return out
}

const root = tokens(':root')
const grounds: Record<string, Record<string, Hex>> = {
  light: { ...root, ground: root['ground-light'] },
  white: { ...root, ...tokens(':root[data-ground="white"]'), ground: root['ground-white'] },
  mid: { ...root, ...tokens(':root[data-ground="mid"]'), ground: root['ground-mid'] },
  dark: { ...root, ...tokens(':root[data-ground="dark"]'), ground: root['ground-dark'] },
}

describe('interface tokens', () => {
  for (const [name, t] of Object.entries(grounds)) {
    // On N5 only near-black reaches 4.5:1, so the mid ground relies on size and weight instead.
    const min = name === 'mid' ? { ink: 4.5, 'ink-2': 4.5, 'ink-3': 4.5 } : { ink: 7, 'ink-2': 6, 'ink-3': 4.5 }
    it(`text passes on the ${name} ground`, () => {
      for (const surface of ['ground', 'panel', 'panel-2'] as const)
        for (const [ink, ratio] of Object.entries(min))
          expect(contrast(t[ink], t[surface]), `${ink} on ${surface}`).toBeGreaterThanOrEqual(ratio)
    })
    it(`control borders reach 3:1 on the ${name} ground`, () => {
      expect(t['rule-strong'], 'rule-strong is defined').toBeDefined()
      expect(contrast(t['rule-strong'], t.ground)).toBeGreaterThanOrEqual(3)
    })
  }
})
