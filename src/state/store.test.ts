import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './store'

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

  it('gives a new palette an ID no imported palette has', () => {
    useStore.getState().importSaved([palette('#222222'), palette('#333333'), palette('#444444')])
    useStore.getState().savePalette(['#555555'], 'P')
    const ids = useStore.getState().saved.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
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
