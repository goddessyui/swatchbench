import { describe, expect, it } from 'vitest'
import { LIBRARY, SHORT, SOURCES } from './library'

describe('theory library', () => {
  it('gives every entry a plain "In short" line, and none to entries that don\'t exist', () => {
    const ids = LIBRARY.map(e => e.id)
    expect(Object.keys(SHORT).sort()).toEqual([...ids].sort())
    for (const id of Object.keys(SOURCES)) expect(ids).toContain(id)
  })
  it('links sources over https only', () => {
    for (const list of Object.values(SOURCES)) for (const s of list) expect(s.url).toMatch(/^https:\/\//)
  })
})

it("Home's count of Theory entries matches the library", async () => {
  const { LIBRARY_COUNT } = await import('./glossary')
  expect(LIBRARY_COUNT).toBe(LIBRARY.length)
})

it('every Try it belongs to a real Theory entry', async () => {
  const { TRY_IT } = await import('./tryit')
  const ids = new Set(LIBRARY.map(e => e.id))
  expect(Object.keys(TRY_IT).filter(id => !ids.has(id))).toEqual([])
})
