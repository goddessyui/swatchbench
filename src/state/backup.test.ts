import { describe, expect, it } from 'vitest'
import { backupJson, parseBackup } from './backup'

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

  it('rejects files that are not palettes', () => {
    expect(() => parseBackup('not json')).toThrow(/valid JSON/)
    expect(() => parseBackup('{"hello":1}')).toThrow(/doesn't contain/)
    expect(() => parseBackup('[{"colors":["zzz"]}]')).toThrow(/No palettes/)
  })
})
