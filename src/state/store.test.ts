import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanPersisted, DEFAULT_GROUND_CUSTOM, useStore } from './store'

const palette = (hex: string) => ({ id: 0, name: 'P', tags: [], colors: [hex], at: '2026-11-13T00:00:00.000Z' })

describe('saved palette IDs', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T12:00:00Z'))
    useStore.setState({ saved: [] })
  })
  afterEach(() => vi.useRealTimers())

  it('gives imported palettes IDs no existing palette has', () => {
    useStore.setState({ saved: [{ ...palette('#111111'), id: Date.now() }] })
    useStore.getState().importSaved([palette('#222222'), palette('#333333')])
    const ids = useStore.getState().saved.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('imports only up to the 500-palette limit and says how many it skipped', () => {
    useStore.setState({ saved: Array.from({ length: 499 }, (_, i) => ({ ...palette('#' + i.toString(16).padStart(6, '0')), id: i + 1 })) })
    const result = useStore.getState().importSaved([palette('#AAAAAA'), palette('#BBBBBB'), palette('#CCCCCC'), palette('#000001')])
    // #000001 is already saved (palette 2), so it is neither added nor counted as skipped.
    expect(result).toEqual({ added: 1, skipped: 2 })
    expect(useStore.getState().saved).toHaveLength(500)
  })

  it('gives a new palette an ID no imported palette has', () => {
    useStore.getState().importSaved([palette('#222222'), palette('#333333'), palette('#444444')])
    useStore.getState().savePalette(['#555555'], 'P')
    const ids = useStore.getState().saved.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('cleans what it imports, whatever file it came from', () => {
    const at = '2026-11-13T00:00:00.000Z'
    const result = useStore.getState().importSaved([
      { id: 0, name: 'Two\nlines', tags: ['Imported'], colors: ['#2f6fb0'], at },
      { id: 0, name: 'Empty', tags: [], colors: [], at },
    ])
    expect(result).toEqual({ added: 1, skipped: 0 })
    expect(useStore.getState().saved[0]).toMatchObject({ name: 'Two lines', tags: ['imported'], colors: ['#2F6FB0'] })
  })
})

describe('browser storage failures', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  // Node has no localStorage, so every write here fails the way a full or blocked one does.
  // A fresh copy of the store, since the warning shows once per page load.
  it('warns once instead of losing palettes silently', async () => {
    vi.resetModules()
    const { useStore, STORAGE_FAILED } = await import('./store')
    useStore.getState().savePalette(['#666666'], 'P')
    vi.runAllTimers()
    expect(useStore.getState().toast?.msg).toBe(STORAGE_FAILED)
    // An action keeps the toast up for the longer 4.5s and leads to the backup controls.
    expect(useStore.getState().toast?.action?.label).toBe('Open Saved')
    useStore.getState().toast?.action?.run()
    expect(useStore.getState().tab).toBe('saved')
    const toast = useStore.getState().toast
    useStore.getState().savePalette(['#777777'], 'P')
    vi.runAllTimers()
    expect(useStore.getState().toast).not.toBe(toast)
    expect(useStore.getState().toast?.msg).not.toBe(STORAGE_FAILED)
  })
})

describe('undo', () => {
  beforeEach(() => useStore.setState({ undoStack: [], toast: null }))

  it('skips steps that no longer apply and undoes the newest one that does', () => {
    const done: string[] = []
    let current = 'a'
    useStore.getState().pushUndo('first', () => done.push('first'))
    useStore.getState().pushUndo('edit in a', () => done.push('edit in a'), () => current === 'a')
    current = 'b' // the palette that edit belonged to has been replaced
    useStore.getState().undo()
    expect(done).toEqual(['first'])
    expect(useStore.getState().undoStack).toEqual([])
  })

  it('says so when every step is stale', () => {
    useStore.getState().pushUndo('gone', () => { throw new Error('should not run') }, () => false)
    useStore.getState().undo()
    expect(useStore.getState().toast?.msg).toBe('Nothing to undo')
  })
})

describe('empty palettes', () => {
  // A fully transparent image extracts to no colors; Preview can't build roles from nothing.
  it('are not opened in Preview', () => {
    const before = useStore.getState().preview
    useStore.setState({ tab: 'image' })
    useStore.getState().openPreview([])
    expect(useStore.getState().tab).toBe('image')
    expect(useStore.getState().preview).toBe(before)
  })

  it('are not saved', () => {
    useStore.setState({ saved: [] })
    useStore.getState().savePalette([], 'Empty')
    expect(useStore.getState().saved).toEqual([])
  })
})

describe('stored state from older versions or other hands', () => {
  // A hand-edited or corrupted value used to crash the app on every load (hexToRgb(base)!, saved.length).
  it('drops every field that is not valid', () => {
    expect(cleanPersisted({ base: 'zzz', model: 'toString', vary: 'yes', ground: 'purple', groundCustom: 5, saved: 'x' })).toEqual({})
    expect(cleanPersisted(null)).toEqual({})
    expect(cleanPersisted('text')).toEqual({})
  })

  it('keeps valid fields, normalizing hex codes', () => {
    expect(cleanPersisted({ base: 'c2272d', model: 'oklch', vary: false, ground: 'custom', groundCustom: '#123' }))
      .toEqual({ base: '#C2272D', model: 'oklch', vary: false, ground: 'custom', groundPicked: true, groundCustom: '#112233' })
  })

  it("keeps a What's new date only in ISO form, and a first visit counts as seen", () => {
    expect(cleanPersisted({ seenNews: '2026-11-24' })).toEqual({ seenNews: '2026-11-24' })
    expect(cleanPersisted({ seenNews: 'soon' })).toEqual({})
  })

  it('keeps a valid last-backup time only', () => {
    expect(cleanPersisted({ backupAt: '2026-11-24T10:00:00.000Z' })).toEqual({ backupAt: '2026-11-24T10:00:00.000Z' })
    expect(cleanPersisted({ backupAt: 'yesterday-ish' })).toEqual({})
  })

  it('keeps a known copy format only', () => {
    expect(cleanPersisted({ copyFormat: 'oklch' })).toEqual({ copyFormat: 'oklch' })
    expect(cleanPersisted({ copyFormat: 'cmyk' })).toEqual({})
  })

  it('follows the system background until one is picked; a stored White alone was the old default', () => {
    expect(cleanPersisted({ ground: 'white' })).toEqual({})
    expect(cleanPersisted({ ground: 'dark' })).toEqual({ ground: 'dark', groundPicked: true })
    expect(cleanPersisted({ ground: 'white', groundPicked: true })).toEqual({ ground: 'white', groundPicked: true })
    expect(cleanPersisted({ ground: 'dark', groundPicked: false })).toEqual({})
  })

  it('keeps the tips switch and only known dismissed tips', () => {
    expect(cleanPersisted({ tipsOn: false, tipsSeen: ['mood', 'nonsense', 3, 'harmony'] }))
      .toEqual({ tipsOn: false, tipsSeen: ['harmony', 'mood'] })
    expect(cleanPersisted({ tipsOn: 'no', tipsSeen: 'mood' })).toEqual({})
  })

  it('keeps saved palettes that pass the backup rules and gives each a unique ID', () => {
    const { saved } = cleanPersisted({ saved: [
      { id: 5, name: 'Keep', tags: ['a'], colors: ['#2F6FB0'], at: '2026-11-13T00:00:00.000Z' },
      { id: 5, name: 'Same ID', colors: ['#E59A3A'] },
      { id: 'x', name: 'No ID', colors: ['#7FA7D6'] },
      { name: 'No colors', colors: [] },
      null, 7, 'palette',
    ] })
    expect(saved!.map(p => p.name)).toEqual(['Keep', 'Same ID', 'No ID'])
    expect(saved![0].id).toBe(5)
    expect(new Set(saved!.map(p => p.id)).size).toBe(3)
  })

  it('is what the store merges on load, over the defaults', () => {
    const { merge } = useStore.persist.getOptions()
    const merged = merge!({ base: 42, groundCustom: 'nope', saved: { length: 3 } }, useStore.getState())
    expect(merged.base).toBe(useStore.getState().base)
    expect(merged.groundCustom).toBe(DEFAULT_GROUND_CUSTOM)
    expect(merged.saved).toEqual(useStore.getState().saved)
  })

  it('reads stored state from before versioning without losing it', () => {
    const { migrate, version } = useStore.persist.getOptions()
    expect(version).toBe(1)
    const old = { ground: 'dark', saved: [] }
    expect(migrate!(old, 0)).toEqual(old)
  })
})
