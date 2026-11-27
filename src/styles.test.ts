/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, type Hex } from './lib/color'

// Reads the color tokens from styles.css and checks them on every ground, so a token edit
// can't quietly break the contrast rules in the spec (docs/superpowers/specs/2026-11-13-minimal-redesign-design.md).
// Git on Windows may check the file out with CRLF line endings; the searches below expect LF.
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

const CHECKED = /^(ground|panel|panel-2|signature|rule-strong|ink|ink-2|ink-3)$/

// Returns the hex tokens a block declares itself. A checked token written in any other form
// (var(), rgb(), #abc, 8-digit hex) throws, so it can't be skipped and silently inherited.
function tokens(selector: string): Record<string, Hex> {
  const start = css.indexOf(selector + ' {')
  if (start < 0) throw new Error('Missing block ' + selector)
  const end = css.indexOf('\n}', start)
  if (end < 0) throw new Error('Unclosed block ' + selector)
  const out: Record<string, Hex> = {}
  for (const m of css.slice(start, end).matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const [, name, value] = m
    const hex = /^#[0-9A-Fa-f]{6}$/.test(value.trim())
    if (hex) out[name] = value.trim().toUpperCase() as Hex
    else if (CHECKED.test(name) && name !== 'ground')
      throw new Error(`${selector} --${name} must be a 6-digit hex, found "${value.trim()}"`)
  }
  return out
}

function need(t: Record<string, Hex>, key: string): Hex {
  if (!t[key]) throw new Error('Missing --' + key)
  return t[key]
}

// Each non-light block must declare its own tokens; otherwise the light value is tested in its place.
function own(selector: string, keys: string[]): Record<string, Hex> {
  const t = tokens(selector)
  for (const key of keys) if (!t[key]) throw new Error(`${selector} must declare its own --${key}`)
  return t
}

const root = tokens(':root')
const surfaces = ['panel', 'panel-2', 'signature', 'rule-strong']
const inks = ['ink', 'ink-2', 'ink-3']
const grounds: Record<string, Record<string, Hex>> = {
  light: { ...root, ground: need(root, 'ground-light') },
  white: { ...root, ...own(':root[data-ground="white"]', surfaces), ground: need(root, 'ground-white') },
  mid: { ...root, ...own(':root[data-ground="mid"]', [...surfaces, ...inks]), ground: need(root, 'ground-mid') },
  dark: { ...root, ...own(':root[data-ground="dark"]', [...surfaces, ...inks]), ground: need(root, 'ground-dark') },
}

describe('interface tokens', () => {
  for (const [name, t] of Object.entries(grounds)) {
    // On N5 only near-black reaches 4.5:1, so the mid ground relies on size and weight instead.
    const min = name === 'mid' ? { ink: 4.5, 'ink-2': 4.5, 'ink-3': 4.5 } : { ink: 7, 'ink-2': 6, 'ink-3': 4.5 }
    it(`text passes on the ${name} ground`, () => {
      for (const surface of ['ground', 'panel', 'panel-2'] as const)
        for (const [ink, ratio] of Object.entries(min))
          expect(contrast(need(t, ink), need(t, surface)), `${ink} on ${surface}`).toBeGreaterThanOrEqual(ratio)
    })
    it(`control borders reach 3:1 on the ${name} ground`, () => {
      expect(contrast(need(t, 'rule-strong'), need(t, 'ground'))).toBeGreaterThanOrEqual(3)
    })
  }
})

// Before the app sets a background (the first paint, and the Home screen built into the page), the
// page follows the system with copies of the White and Dark blocks. A missing or changed copy
// shows as a flicker when the app takes over.
it('the first-paint backgrounds match White and Dark exactly', () => {
  const decls = (start: number) => {
    const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start))
    return Object.fromEntries([...body.matchAll(/(--[\w-]+|color-scheme):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))
  }
  const at = (needle: string) => { const i = css.indexOf(needle); if (i < 0) throw new Error('Missing ' + needle); return i }
  expect(decls(at(':root:not([data-ground]) {'))).toEqual(decls(at(':root[data-ground="white"] {')))
  const media = at('@media (prefers-color-scheme: dark) {\n  :root:not([data-ground]) {')
  expect(decls(css.indexOf(':root:not', media))).toEqual(decls(at(':root[data-ground="dark"] {')))
})
