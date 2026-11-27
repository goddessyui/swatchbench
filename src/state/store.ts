/* App state in one zustand store. Long-lived preferences and saved palettes persist to
   localStorage; everything else lives for the session. Undo is a stack of closures that each
   restore what one action changed. A step can carry a check that it still applies: an edit to a
   Mood palette means nothing once that set of palettes has been replaced, and restoring it then
   would put the old colors into a different palette. */
import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { bestText, normalizeHex, COLOR_FORMATS, type ColorFormat, type Hex } from '../lib/color'
import { MODELS, rotate, type ModelId, type Roles, type SchemeId } from '../lib/theory'
import type { MoodId } from '../lib/moods'
import type { NeutralsId } from '../lib/neutrals'
import { cleanPalette, MAX_PALETTES } from './backup'
import { keepStorage } from './storage'
import { WHATS_NEW } from '../lib/whatsnew'

/** The custom background before anyone picks one; the swatch shows a hue ring until then. */
export const DEFAULT_GROUND_CUSTOM: Hex = '#F3EAD8'

export type TabId = 'home' | 'harmony' | 'mood' | 'image' | 'preview' | 'saved' | 'whites' | 'blacks' | 'theory'
/** Footer pages shown in place of the tabs: #privacy, #accessibility, #licenses. */
export type InfoId = 'privacy' | 'accessibility' | 'licenses'
export const INFO_IDS: InfoId[] = ['privacy', 'accessibility', 'licenses']
export const INFO_TITLES: Record<InfoId, string> = { privacy: 'Privacy', accessibility: 'Accessibility', licenses: 'Credits and licenses' }
/** The header's tab row, which is also every page a #hash can open. The logo leads Home too. */
export const TABS: TabId[] = ['home', 'harmony', 'mood', 'image', 'preview', 'saved', 'whites', 'blacks', 'theory']
/** What the header shows: the tools and Saved as links, and the reference pages under Learn. Home is the logo. */
export const NAV_TOOLS: TabId[] = ['harmony', 'mood', 'image', 'preview', 'saved']
export const NAV_LEARN: TabId[] = ['whites', 'blacks', 'theory']
export const TAB_LABELS: Record<TabId, string> = {
  home: 'Home', harmony: 'Color wheel', mood: 'Mood', image: 'Image', preview: 'Mockups', saved: 'Saved', whites: 'Off-whites', blacks: 'Off-blacks', theory: 'Theory',
}
/** The one-time tips (components/Tip.tsx), one per tool. */
export type TipId = 'harmony' | 'mood' | 'image' | 'preview'
const TIP_IDS: TipId[] = ['harmony', 'mood', 'image', 'preview']
export type GroundId = 'white' | 'light' | 'mid' | 'dark' | 'custom'
/** The background that matches the system setting: dark for dark mode, white otherwise. */
export const systemGround = (): GroundId =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'white'
const GROUNDS: GroundId[] = ['white', 'light', 'mid', 'dark', 'custom']
export type LayoutId = 'website' | 'branding' | 'shop' | 'app' | 'social' | 'packaging' | 'poster'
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

/** What the Mockups tab adds to a palette: theme, neutrals, layout, and manual role picks. */
export interface MockupSettings {
  theme: 'light' | 'dark'
  neutrals: NeutralsId
  layout: LayoutId
  overrides: Partial<Record<RoleKey, Hex>>
}

export interface SavedPalette {
  id: number
  name: string
  tags: string[]
  colors: Hex[]
  at: string
  /** Saved from Mockups: the settings to restore when it opens there again. */
  mockup?: MockupSettings
}

export interface PreviewState {
  colors: Hex[]
  theme: 'light' | 'dark'
  /** Background, surface, and text: tinted with the primary, or a preset (lib/neutrals). */
  neutrals: NeutralsId
  cvd: CvdId
  overrides: Partial<Record<RoleKey, Hex>>
  layout: LayoutId
}

interface ToastAction { label: string; run: () => void }
export interface Toast { id: number; msg: string; hex?: Hex; action?: ToastAction }
/** How to redo a step after it's undone, and (when it differs from the undo check) whether
    the redo still applies. Steps without one can be undone but not redone. */
interface RedoOpts { redo: () => void; valid?: () => boolean }
interface UndoStep { label: string; restore: () => void; valid?: () => boolean; redo?: RedoOpts }

interface State {
  tab: TabId
  info: InfoId | null
  base: Hex
  model: ModelId
  vary: boolean
  sort: 'classic' | 'harmony'
  focusScheme: SchemeId
  ground: GroundId
  /** False until someone picks a background: until then it follows the system's light or dark setting. */
  groundPicked: boolean
  groundCustom: Hex
  /** First-visit tips: shown at all (the Show tips switch), and the ones already dismissed. */
  tipsOn: boolean
  /** The What's new note last dismissed (its ISO date). A first visit counts as seen. */
  seenNews: string | null
  /** The footer's What's new link reopened the note. */
  newsOpen: boolean
  /** When Back up all last ran (ISO time), so Saved can say which palettes aren't in a backup yet. */
  backupAt: string | null
  /** How a swatch's Copy writes its color: #hex, rgb(), hsl(), or oklch(). */
  copyFormat: ColorFormat
  tipsSeen: TipId[]
  mood: MoodId
  seed: number
  anchor: boolean
  moodPals: Pal[] | null
  /** Changes whenever the Mood palettes are replaced (new mood, anchor or shuffle), not on edits. */
  moodGen: number
  preview: PreviewState
  /** The website generator's inputs, for the session only. `seed` steps through its results. */
  gen: { brand: Hex | null; feel: MoodId | 'any'; seed: number }
  /** The palette last worked on in another tab (a base color, an edit, a pick). Opening the
      Preview tab shows it, once; the Preview tab's own edits stay until there's a newer one. */
  previewNext: Hex[] | null
  /** New saves this visit; the header's count pops when it changes (not on load or a delete). */
  saveTick: number
  /** How many pages this visit can step back through (tab changes made here). Shows the Back button. */
  navDepth: number
  saved: SavedPalette[]
  toast: Toast | null
  undoStack: UndoStep[]
  /** Steps undone, newest last; any new action clears it. */
  redoStack: UndoStep[]
  /** `roles` comes from the Mockups tab: the roles as tuned there, for each theme. Without it,
      the export works the roles out from the colors. */
  exportDialog: { colors: Hex[]; name: string; roles?: { light: Roles; dark: Roles } } | null
  scalesDialog: { colors: Hex[]; names: string[] } | null
  sheetOpen: boolean
  shortcutsOpen: boolean
  /** Mood and the website generator suggest only colors likely to print well (lib/print.ts). */
  printSafe: boolean
  /** The Gradient dialog's palette (GradientDialog.tsx). */
  gradientDialog: { colors: Hex[] } | null
  /** The install steps for Safari, which has no install prompt (InstallDialog.tsx). */
  installHelp: boolean

  set: (patch: Partial<State>) => void
  setPreview: (patch: Partial<PreviewState>) => void
  /** Changing the brand or feel starts the generator's results over. */
  setGen: (patch: Partial<State['gen']>) => void
  showToast: (msg: string, hex?: Hex, action?: ToastAction) => void
  pushUndo: (label: string, restore: () => void, valid?: () => boolean, redo?: RedoOpts) => void
  undo: () => void
  redo: () => void
  savePalette: (colors: Hex[], name: string, mockup?: MockupSettings) => void
  updateSaved: (id: number, patch: Partial<SavedPalette>) => void
  /** Merge palettes from a backup file; skips ones already saved. Returns how many were added,
      and how many new ones were left out because Saved reached MAX_PALETTES. */
  importSaved: (items: SavedPalette[]) => { added: number; skipped: number }
  deleteSaved: (id: number) => void
  openPreview: (colors: Hex[], mockup?: MockupSettings) => void
  /** Offer a palette to the Preview tab: it shows these colors the next time it opens. */
  offerPreview: (colors: Hex[]) => void
}

/** The localStorage key for preferences and saved palettes. */
export const STORAGE_KEY = 'swatchbench:v2'

export const STORAGE_FAILED = "This browser isn't saving your palettes, so they'll be gone after a reload. Back them up on the Saved tab."

// localStorage can throw (private windows, blocked or full storage); fall back to memory, but say
// so once, since palettes kept only in memory are lost on reload. The warning waits a tick
// because showing it is itself a state change, which would write (and fail) again.
const memory = new Map<string, string>()
let storageWarned = false
// True while this tab takes in palettes another tab saved: writing them straight back would
// also write this tab's preferences over the other tab's.
let applyingOtherTab = false
const safeStorage: StateStorage = {
  getItem: k => { try { return localStorage.getItem(k) } catch { return memory.get(k) ?? null } },
  setItem: (k, v) => {
    if (applyingOtherTab) return
    try {
      // Persist writes on every state change (toasts, hovers). Skipping writes that change
      // nothing keeps this tab from touching storage another tab may be using.
      if (localStorage.getItem(k) === v) { memory.delete(k); return }
      localStorage.setItem(k, v)
      memory.delete(k)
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

/** The colors Preview shows for a palette: repeats dropped, at most six, and a single color
    gets its complement, as Preview's add-color button does (or black or white for a gray, whose
    complement is itself). Empty when there are no colors. */
function previewColors(colors: Hex[]): Hex[] {
  const unique = [...new Set(colors)].slice(0, 6)
  if (unique.length === 1) {
    const c = unique[0], complement = rotate(c, 180, 'ryb')
    unique.push(complement !== c ? complement : bestText(c))
  }
  return unique
}

/** A saved-palette ID after every existing one. Date.now() alone can repeat an imported ID,
    and then deleting one palette would delete both. */
const nextId = (saved: SavedPalette[]) => Math.max(Date.now(), ...saved.map(p => p.id + 1))

type Persisted = Partial<Pick<State, 'base' | 'model' | 'vary' | 'ground' | 'groundPicked' | 'groundCustom' | 'tipsOn' | 'tipsSeen' | 'copyFormat' | 'backupAt' | 'seenNews' | 'saved'>>

/** The stored fields that are valid, each checked on its own. Storage can hold anything (a
    hand edit, another version of the app), and one bad value such as a base that isn't a hex
    code would otherwise crash every load. Saved palettes follow the backup-file rules. */
export function cleanPersisted(raw: unknown): Persisted {
  if (!raw || typeof raw !== 'object') return {}
  const r = raw as Record<string, unknown>
  const out: Persisted = {}
  const hex = (v: unknown) => (typeof v === 'string' ? normalizeHex(v) : null)
  const base = hex(r.base), groundCustom = hex(r.groundCustom)
  if (base) out.base = base
  if (groundCustom) out.groundCustom = groundCustom
  if (typeof r.model === 'string' && Object.hasOwn(MODELS, r.model)) out.model = r.model as ModelId
  if (typeof r.vary === 'boolean') out.vary = r.vary
  // A background counts as picked when it says so. Before the flag existed every visit stored its
  // background, and White was the default, so a stored White alone says nothing was picked.
  if (GROUNDS.includes(r.ground as GroundId)) {
    const picked = typeof r.groundPicked === 'boolean' ? r.groundPicked : r.ground !== 'white'
    if (picked) { out.ground = r.ground as GroundId; out.groundPicked = true }
  }
  if (typeof r.tipsOn === 'boolean') out.tipsOn = r.tipsOn
  if (COLOR_FORMATS.includes(r.copyFormat as ColorFormat)) out.copyFormat = r.copyFormat as ColorFormat
  if (typeof r.backupAt === 'string' && !Number.isNaN(Date.parse(r.backupAt))) out.backupAt = r.backupAt
  if (typeof r.seenNews === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.seenNews)) out.seenNews = r.seenNews
  if (Array.isArray(r.tipsSeen)) out.tipsSeen = TIP_IDS.filter(t => (r.tipsSeen as unknown[]).includes(t))
  if (Array.isArray(r.saved)) {
    const saved = r.saved.map(cleanPalette).filter((p): p is SavedPalette => !!p)
    // Deleting by ID removes every palette with that ID, so IDs must be unique.
    const seen = new Set<number>()
    let next = nextId(saved)
    out.saved = saved.map(p => {
      const id = p.id > 0 && !seen.has(p.id) ? p.id : next++
      seen.add(id)
      return { ...p, id }
    })
  }
  return out
}

export const useStore = create<State>()(persist((set, get) => ({
  tab: 'home',
  info: null,
  base: '#2F6FB0',
  model: 'ryb',
  vary: true,
  sort: 'classic',
  focusScheme: 'complementary',
  ground: systemGround(),
  groundPicked: false,
  groundCustom: DEFAULT_GROUND_CUSTOM,
  tipsOn: true,
  copyFormat: 'hex',
  backupAt: null,
  seenNews: null,
  newsOpen: false,
  tipsSeen: [],
  mood: 'calm',
  seed: 1,
  // Mood builds around the base color unless someone unticks it; it isn't saved, so every visit starts this way.
  anchor: true,
  moodPals: null,
  moodGen: 0,
    // Passes every contrast check on the light theme, so the first thing a visitor sees isn't a failure.
  preview: { colors: ['#2F6FB0', '#C2711B', '#7FA7D6'], theme: 'light', neutrals: 'tinted', cvd: 'none', overrides: {}, layout: 'website' },
  previewNext: null,
  navDepth: 0,
  saveTick: 0,
  gen: { brand: null, feel: 'any', seed: 0 },
  saved: [],
  toast: null,
  undoStack: [],
  redoStack: [],
  exportDialog: null,
  scalesDialog: null,
  sheetOpen: false,
  shortcutsOpen: false,
  gradientDialog: null,
  printSafe: false,
  installHelp: false,

  // Choosing a tab always leaves a footer page.
  set: patch => {
    const next = 'tab' in patch && !('info' in patch) ? { ...patch, info: null } : patch
    const s = get()
    // Opening Preview shows the palette last worked on elsewhere, and the replacement can be undone.
    if (next.tab === 'preview' && s.previewNext) {
      const colors = s.previewNext, before = s.preview
      const after = { ...before, colors, overrides: {} }
      if (colors.join() !== before.colors.join()) get().pushUndo('switch to the new palette', () => set({ preview: before }), undefined, { redo: () => set({ preview: after }) })
      set({ ...next, previewNext: null, preview: after })
      return
    }
    set(next)
  },
  setPreview: patch => set(s => ({ preview: { ...s.preview, ...patch } })),
  setGen: patch => set(s => ({ gen: { ...s.gen, ...patch, ...('brand' in patch || 'feel' in patch ? { seed: patch.seed ?? 0 } : {}) } })),
  showToast: (msg, hex, action) => set({ toast: { id: Date.now() + Math.random(), msg, hex, action } }),
  // A new action starts a new branch of history, so whatever was undone can't be redone after it.
  pushUndo: (label, restore, valid, redo) => set(s => ({ undoStack: [...s.undoStack.slice(-59), { label, restore, valid, redo }], redoStack: [] })),
  undo: () => {
    // Steps whose palette is gone are dropped; the newest step that still applies is undone.
    const stack = [...get().undoStack]
    let step = stack.pop()
    while (step?.valid && !step.valid()) step = stack.pop()
    set({ undoStack: stack })
    if (!step) { get().showToast('Nothing to undo'); return }
    step.restore()
    const done = step
    if (done.redo) set(s => ({ redoStack: [...s.redoStack, done] }))
    get().showToast('Undid ' + done.label, undefined, done.redo ? { label: 'Redo', run: () => get().redo() } : undefined)
  },
  redo: () => {
    const stack = [...get().redoStack]
    let step = stack.pop()
    while (step?.redo?.valid && !step.redo.valid()) step = stack.pop()
    set({ redoStack: stack })
    if (!step?.redo) { get().showToast('Nothing to redo'); return }
    step.redo.redo()
    // Back on the undo stack as it was, without clearing what's left to redo.
    const done = step
    set(s => ({ undoStack: [...s.undoStack.slice(-59), done] }))
    get().showToast('Redid ' + done.label, undefined, undoAction())
  },
  savePalette: (colors, name, mockup) => {
    if (!colors.length) { get().showToast('There are no colors to save'); return }
    const key = colors.join(',')
    const existing = get().saved.find(s => s.colors.join(',') === key)
    if (existing) {
      // The same colors saved again from Mockups keep the newer settings.
      if (mockup && JSON.stringify(mockup) !== JSON.stringify(existing.mockup)) {
        get().updateSaved(existing.id, { mockup })
        get().showToast('Updated the saved palette with these Mockups settings', colors[0])
      } else get().showToast('Already saved')
      return
    }
    set(s => ({ saved: [{ id: nextId(s.saved), name: name || 'Palette', tags: [], colors: [...colors], at: new Date().toISOString(), ...(mockup ? { mockup } : {}) }, ...s.saved], saveTick: s.saveTick + 1 }))
    get().showToast('Saved to Saved palettes', colors[0])
    void keepStorage()
  },
  updateSaved: (id, patch) => set(s => ({ saved: s.saved.map(p => (p.id === id ? { ...p, ...patch } : p)) })),
  importSaved: items => {
    // Every way in (a backup file, a swatch file) gets the checks stored palettes get.
    const clean = items.map(cleanPalette).filter((p): p is SavedPalette => !!p)
    const existing = new Set(get().saved.map(s => s.colors.join(',')))
    const fresh = clean.filter(i => !existing.has(i.colors.join(',')) && existing.add(i.colors.join(',')))
    // Restores stop at the limit, so repeated restores can't fill browser storage.
    const added = fresh.slice(0, Math.max(0, MAX_PALETTES - get().saved.length))
    const base = nextId(get().saved)
    if (added.length) set(s => ({ saved: [...s.saved, ...added.map((p, i) => ({ ...p, id: base + i }))] }))
    return { added: added.length, skipped: fresh.length - added.length }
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
    }), undefined, { redo: () => set(st => ({ saved: st.saved.filter(p => p.id !== id) })) })
    get().showToast('Deleted ' + removed.name, removed.colors[0], { label: 'Undo', run: () => get().undo() })
  },
  openPreview: (colors, mockup) => {
    const unique = previewColors(colors)
    if (!unique.length) { get().showToast('There are no colors to preview'); return }
    // These colors win over any palette waiting for the Preview tab. Saved settings come back with them.
    set(s => ({ tab: 'preview', previewNext: null, preview: { ...s.preview, colors: unique, overrides: {}, ...(mockup ? { ...mockup, overrides: { ...mockup.overrides } } : {}) } }))
  },
  offerPreview: colors => {
    const unique = previewColors(colors)
    if (unique.length) set({ previewNext: unique })
  },
}), {
  name: STORAGE_KEY,
  storage: createJSONStorage(() => safeStorage),
  partialize: (s): Persisted => ({ base: s.base, model: s.model, vary: s.vary, ...(s.groundPicked ? { ground: s.ground, groundPicked: true } : {}), groundCustom: s.groundCustom, tipsOn: s.tipsOn, tipsSeen: s.tipsSeen, copyFormat: s.copyFormat, backupAt: s.backupAt, seenNews: s.seenNews, saved: s.saved }),
  // Version 1 adds the checks in merge; the stored values themselves didn't change, so
  // version 0 state (and the ground a returning visitor chose) is kept as it is.
  version: 1,
  migrate: persisted => persisted as Persisted,
  // A first visit (nothing stored yet) has nothing new to catch up on: the What's new note is for
  // people who used Swatchbench before.
  merge: (persisted, current) => {
    const clean = cleanPersisted(persisted)
    return { ...current, ...clean, seenNews: clean.seenNews ?? (persisted ? null : WHATS_NEW.date) }
  },
}))

// Each open tab keeps its own copy of the saved palettes and writes all of it back on the next
// change. When another tab writes, take its saved palettes first, so a palette saved there isn't
// overwritten by this tab's older list. Only the palettes: another tab's base color or ground
// shouldn't move this one's. And not while this tab's palettes live only in memory (storage
// full or blocked), since storage then holds an older list than this tab.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key !== STORAGE_KEY || e.newValue === null || memory.has(STORAGE_KEY)) return
    let stored: unknown
    try { stored = JSON.parse(e.newValue)?.state } catch { return }
    const { saved } = cleanPersisted(stored)
    if (!saved) return
    applyingOtherTab = true
    try { useStore.setState({ saved }) } finally { applyingOtherTab = false }
  })
}

/** Shorthand for the common toast-with-undo after an undoable action. */
export const undoAction = (): ToastAction => ({ label: 'Undo', run: () => useStore.getState().undo() })
