import { describe, expect, it } from 'vitest'
import { backupJson, MAX_TAG_CHARS, MAX_TAGS, parseBackup, parseTags } from './backup'

const sample = [{ id: 1, name: 'Calm', tags: ['client'], colors: ['#2F6FB0', '#E59A3A'], at: '2026-10-26T00:00:00.000Z' }]

describe('palette backups', () => {
  it('round-trips through the backup format', () => {
    const back = parseBackup(backupJson(sample))
    expect(back).toHaveLength(1)
    expect(back[0]).toMatchObject({ name: 'Calm', tags: ['client'], colors: ['#2F6FB0', '#E59A3A'] })
  })

  it('accepts a bare array and normalizes colors and tags', () => {
    const back = parseBackup(JSON.stringify([{ name: '  Warm ', tags: [' Logo ', 3], colors: ['e59a3a', 'nope', '#fff'] }]))
    expect(back[0].name).toBe('Warm')
    expect(back[0].tags).toEqual(['logo'])
    expect(back[0].colors).toEqual(['#E59A3A', '#FFFFFF'])
  })

  it('turns control characters in names and tags into spaces', () => {
    const back = parseBackup(JSON.stringify([{ name: 'Two\nlines\u0000', tags: ['a\tb', '\u007f'], colors: ['#2F6FB0'] }]))
    expect(back[0].name).toBe('Two lines')
    expect(back[0].tags).toEqual(['a b'])
  })

  // Typed tags follow the same limits as stored ones, so nothing is cut short on the next load.
  it('parses typed tags within the stored limits', () => {
    expect(parseTags(' Client, warm,,client , Logo ')).toEqual(['client', 'warm', 'logo'])
    expect(parseTags('x'.repeat(60))[0]).toHaveLength(MAX_TAG_CHARS)
    expect(parseTags(Array.from({ length: 30 }, (_, i) => 't' + i).join(','))).toHaveLength(MAX_TAGS)
    const tags = parseTags('a\tb, ' + 'y'.repeat(50))
    expect(parseBackup(JSON.stringify([{ colors: ['#2F6FB0'], tags }]))[0].tags).toEqual(tags)
  })

  it('rejects files that are not palettes', () => {
    expect(() => parseBackup('not json')).toThrow(/valid JSON/)
    expect(() => parseBackup('{"hello":1}')).toThrow(/doesn't contain/)
    expect(() => parseBackup('[{"colors":["zzz"]}]')).toThrow(/No palettes/)
  })

  it('rejects files too big to keep in browser storage', () => {
    const huge = JSON.stringify([{ name: 'Big', colors: ['#2F6FB0'], tags: ['x'.repeat(1_100_000)] }])
    expect(() => parseBackup(huge)).toThrow(/too big/)
  })

  it('keeps at most 500 palettes and 40 characters per tag', () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ name: 'P' + i, colors: ['#' + i.toString(16).padStart(6, '0')], tags: ['t'.repeat(100)] }))
    const back = parseBackup(JSON.stringify(many))
    expect(back).toHaveLength(500)
    expect(back[0].tags[0]).toHaveLength(40)
  })
})
