/* App state in one zustand store. Long-lived preferences and saved palettes persist to
   localStorage; everything else lives for the session. Undo is a stack of closures that each
   restore what one action changed. */
import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import type { Hex } from '../lib/color'
import type { ModelId, SchemeId } from '../lib/theory'
import type { MoodId } from '../lib/moods'

/** The custom background before anyone picks one; the swatch shows a hue ring until then. */
export const DEFAULT_GROUND_CUSTOM: Hex = '#F3EAD8'

export type TabId = 'harmony' | 'mood' | 'image' | 'preview' | 'saved' | 'theory'
/** Footer pages shown in place of the tabs: #privacy, #accessibility, #licenses. */
export type InfoId = 'privacy' | 'accessibility' | 'licenses'
export const INFO_IDS: InfoId[] = ['privacy', 'accessibility', 'licenses']
export const INFO_TITLES: Record<InfoId, string> = { privacy: 'Privacy', accessibility: 'Accessibility', licenses: 'Credits and licenses' }
export const TABS: TabId[] = ['harmony', 'mood', 'image', 'preview', 'saved', 'theory']
export const TAB_LABELS: Record<TabId, string> = {
  harmony: 'Harmony', mood: 'Mood', image: 'Image', preview: 'Preview', saved: 'Saved', theory: 'Theory',
}
export type GroundId = 'white' | 'light' | 'mid' | 'dark' | 'custom'
export type LayoutId = 'website' | 'shop' | 'portfolio' | 'app' | 'social'
export type CvdId = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'
export type RoleKey = 'bg' | 'surface' | 'text' | 'muted' | 'primary' | 'secondary' | 'accent'

/** A palette being worked on: colors plus which ones are locked against rerolls. */
export interface Pal {
  colors: Hex[]
  locked: boolean[]
  edited: boolean
  scheme?: string
}
export const newPal = (colors: Hex[], scheme?: string): Pal => ({ colors: [...colors], locked: colors.map(() => false), edited: false, scheme })
export const clonePal = (p: Pal): Pal => ({ ...p, colors: [...p.colors], locked: [...p.locked] })

export interface SavedPalette {
  id: number
  name: string
  tags: string[]
  colors: Hex[]
  at: string
}

export interface PreviewState {
  colors: Hex[]
  theme: 'light' | 'dark'
  cvd: CvdId
  overrides: Partial<Record<RoleKey, Hex>>
  layout: LayoutId
}

export interface ToastAction { label: string; run: () => void }
export interface Toast { id: number; msg: string; hex?: Hex; action?: ToastAction }
interface UndoStep { label: string; restore: () => void }

interface State {
  tab: TabId
  info: InfoId | null
  base: Hex
  model: ModelId
  vary: boolean
  sort: 'classic' | 'harmony'
  focusScheme: SchemeId
  ground: GroundId
  groundCustom: Hex
  mood: MoodId
  seed: number
  anchor: boolean
  moodPals: Pal[] | null
  preview: PreviewState
  saved: SavedPalette[]
  toast: Toast | null
  undoStack: UndoStep[]
  exportDialog: { colors: Hex[]; name: string } | null
  scalesDialog: { colors: Hex[]; names: string[] } | null
  sheetOpen: boolean

  set: (patch: Partial<State>) => void
  setPreview: (patch: Partial<PreviewState>) => void
  showToast: (msg: string, hex?: Hex, action?: ToastAction) => void
  pushUndo: (label: string, restore: () => void) => void
  undo: () => void
  savePalette: (colors: Hex[], name: string) => void
  updateSaved: (id: number, patch: Partial<SavedPalette>) => void
  /** Merge palettes from a backup file; skips ones already saved. Returns how many were added. */
  importSaved: (items: SavedPalette[]) => number
  deleteSaved: (id: number) => void
  openPreview: (colors: Hex[]) => void
}

export const STORAGE_FAILED = "This browser isn't saving your palettes, so they'll be gone after a reload. Back them up on the Saved tab."

// localStorage can throw (private windows, blocked or full storage); fall back to memory, but say
// so once, since palettes kept only in memory are lost on reload. The warning waits a tick
// because showing it is itself a state change, which would write (and fail) again.
const memory = new Map<string, string>()
let storageWarned = false
const safeStorage: StateStorage = {
  getItem: k => { try { return localStorage.getItem(k) } catch { return memory.get(k) ?? null } },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v)
      storageWarned = false
    } catch {
      memory.set(k, v)
      if (!storageWarned) {
        storageWarned = true
        setTimeout(() => useStore.getState().showToast(STORAGE_FAILED, undefined, { label: 'Open Saved', run: () => useStore.getState().set({ tab: 'saved' }) }), 0)
      }
    }
  },
  removeItem: k => { try { localStorage.removeItem(k) } catch { memory.delete(k) } },
}

/** A saved-palette ID after every existing one. Date.now() alone can repeat an imported ID,
    and then deleting one palette would delete both. */
const nextId = (saved: SavedPalette[]) => Math.max(Date.now(), ...saved.map(p => p.id + 1))

export const useStore = create<State>()(persist((set, get) => ({
  tab: 'harmony',
  info: null,
  base: '#2F6FB0',
  model: 'ryb',
  vary: true,
  sort: 'classic',
  focusScheme: 'complementary',
  ground: 'light',
  groundCustom: DEFAULT_GROUND_CUSTOM,
  mood: 'calm',
  seed: 1,
  anchor: false,
  moodPals: null,
  preview: { colors: ['#2F6FB0', '#E59A3A', '#7FA7D6'], theme: 'light', cvd: 'none', overrides: {}, layout: 'website' },
  saved: [],
  toast: null,
  undoStack: [],
  exportDialog: null,
  scalesDialog: null,
  sheetOpen: false,

  // Choosing a tab always leaves a footer page.
  set: patch => set('tab' in patch && !('info' in patch) ? { ...patch, info: null } : patch),
  setPreview: patch => set(s => ({ preview: { ...s.preview, ...patch } })),
  showToast: (msg, hex, action) => set({ toast: { id: Date.now() + Math.random(), msg, hex, action } }),
  pushUndo: (label, restore) => set(s => ({ undoStack: [...s.undoStack.slice(-59), { label, restore }] })),
  undo: () => {
    const stack = get().undoStack
    const step = stack[stack.length - 1]
    if (!step) { get().showToast('Nothing to undo'); return }
    set({ undoStack: stack.slice(0, -1) })
    step.restore()
    get().showToast('Undid ' + step.label)
  },
  savePalette: (colors, name) => {
    const key = colors.join(',')
    if (get().saved.some(s => s.colors.join(',') === key)) { get().showToast('Already saved'); return }
    set(s => ({ saved: [{ id: nextId(s.saved), name: name || 'Palette', tags: [], colors: [...colors], at: new Date().toISOString() }, ...s.saved] }))
    get().showToast('Saved to Saved palettes', colors[0])
  },
  updateSaved: (id, patch) => set(s => ({ saved: s.saved.map(p => (p.id === id ? { ...p, ...patch } : p)) })),
  importSaved: items => {
    const existing = new Set(get().saved.map(s => s.colors.join(',')))
    const fresh = items.filter(i => !existing.has(i.colors.join(',')) && existing.add(i.colors.join(',')))
    const base = nextId(get().saved)
    if (fresh.length) set(s => ({ saved: [...s.saved, ...fresh.map((p, i) => ({ ...p, id: base + i }))] }))
    return fresh.length
  },
  deleteSaved: id => {
    const s = get(), index = s.saved.findIndex(p => p.id === id)
    if (index < 0) return
    const removed = s.saved[index]
    set({ saved: s.saved.filter(p => p.id !== id) })
    get().pushUndo('delete of ' + removed.name, () => set(st => {
      const saved = [...st.saved]
      saved.splice(index, 0, removed)
      return { saved }
    }))
    get().showToast('Deleted ' + removed.name, removed.colors[0], { label: 'Undo', run: () => get().undo() })
  },
  openPreview: colors => set(s => ({ tab: 'preview', preview: { ...s.preview, colors: [...new Set(colors)].slice(0, 6), overrides: {} } })),
}), {
  name: 'swatchbench:v2',
  storage: createJSONStorage(() => safeStorage),
  partialize: s => ({ base: s.base, model: s.model, vary: s.vary, ground: s.ground, groundCustom: s.groundCustom, saved: s.saved }),
}))

/** Shorthand for the common toast-with-undo after an undoable action. */
export const undoAction = (): ToastAction => ({ label: 'Undo', run: () => useStore.getState().undo() })
