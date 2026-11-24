/* What the header search can find: colors (a hex code or a color word), pages and tools, and the
   Theory entries and glossary. Pure data and matching; Search.tsx carries out the results. */
import { normalizeHex, type Hex } from './color'
import { LIBRARY, SHORT } from './library'
import { GLOSSARY } from './glossary'
import { MOODS, type MoodId } from './moods'
import { ALTERNATIVES } from './alternatives'
import { NEUTRALS } from './neutrals'
import { STARTERS } from './starters'

export type SearchAction =
  | { kind: 'base'; hex: Hex }
  | { kind: 'tab'; tab: 'home' | 'harmony' | 'mood' | 'image' | 'preview' | 'saved' | 'whites' | 'blacks' | 'theory'; focus?: string }
  | { kind: 'layout'; layout: 'website' | 'branding' | 'shop' | 'app' | 'social' | 'packaging' | 'poster' }
  | { kind: 'mood'; mood: MoodId }
  | { kind: 'entry'; id: string }
  | { kind: 'glossary'; id: string }
  | { kind: 'palette'; colors: Hex[] }
  | { kind: 'info'; page: 'privacy' | 'accessibility' | 'licenses' }
  | { kind: 'shortcuts' }
  | { kind: 'news' }

export interface SearchResult { group: 'Colors' | 'Pages and tools' | 'Theory and glossary'; label: string; detail?: string; swatch?: Hex; action: SearchAction }

/** Everyday color words, each with a representative color to start from. */
const COLOR_WORDS: Record<string, Hex> = {
  red: '#C2272D', crimson: '#A4161A', orange: '#E07A1F', amber: '#E8A317', yellow: '#F2C14E', gold: '#C9A227',
  lime: '#9BC53D', green: '#2E8B57', olive: '#6B7A2A', sage: '#9CAF88', mint: '#8FD6B4', teal: '#007674',
  turquoise: '#22A39F', cyan: '#1BA3C6', blue: '#2F6FB0', navy: '#1F3A5F', indigo: '#4B3F99', purple: '#7B4FA3',
  violet: '#8E5BC2', lavender: '#B9A6DA', magenta: '#C2297A', pink: '#E8789B', blush: '#E8B4B8', coral: '#F07F6A',
  peach: '#F4B48E', brown: '#7B4B2A', tan: '#C8A27A', beige: '#D9C7A7', cream: '#F3EAD8', ivory: '#FFFFF0',
  white: '#FAF9F6', gray: '#8A8A86', grey: '#8A8A86', charcoal: '#36454F', black: '#1C1917', espresso: '#3B2A22',
  terracotta: '#C66B3D', rust: '#A6461F', burgundy: '#7A1F2B', maroon: '#6E1E2A', mustard: '#D4A72C', khaki: '#BDB07F',
}

interface Item { result: SearchResult; text: string }
let index: Item[] | null = null

function build(): Item[] {
  const items: Item[] = []
  const add = (result: SearchResult, words: string) => items.push({ result, text: (result.label + ' ' + (result.detail ?? '') + ' ' + words).toLowerCase() })

  // Pages and tools
  const tools: [string, string, SearchAction, string][] = [
    ['Home', 'Start here', { kind: 'tab', tab: 'home' }, 'start welcome'],
    ['Color wheel', 'Schemes from one base color', { kind: 'tab', tab: 'harmony' }, 'harmony scheme complementary analogous triadic base wheel'],
    ['Mood', 'Palettes by feeling', { kind: 'tab', tab: 'mood' }, 'feeling emotion shuffle'],
    ['Image', 'Colors from a picture', { kind: 'tab', tab: 'image' }, 'photo picture extract eyedropper pick upload'],
    ['Mockups', 'See a palette on designs', { kind: 'tab', tab: 'preview' }, 'preview website mockup layout'],
    ['Contrast check', 'Is the text readable?', { kind: 'tab', tab: 'preview', focus: 'contrastTable' }, 'contrast readable accessibility wcag aa aaa apca legibility fix'],
    ['Website generator', 'Build a palette from a brand color', { kind: 'tab', tab: 'preview', focus: 'pvGenerate' }, 'generate brand website start from feel'],
    ['Neutrals', 'Background and text presets', { kind: 'tab', tab: 'preview', focus: 'pvNeutrals' }, 'neutral background warm cool pure'],
    ['Color vision', 'Simulate color blindness', { kind: 'tab', tab: 'preview', focus: 'pvCvd' }, 'color blind blindness protanopia deuteranopia tritanopia cvd'],
    ['Saved palettes', 'Your saved colors, backups', { kind: 'tab', tab: 'saved' }, 'saved library backup restore favorites'],
    ['Export', 'Code and art-app files from any palette card (More, then Export)', { kind: 'tab', tab: 'harmony' }, 'export css tailwind scss json design tokens figma dtcg procreate adobe ase krita download'],
    ['Gradient', 'A smooth blend through a palette, from any palette card (More)', { kind: 'tab', tab: 'harmony' }, 'gradient blend fade css oklab'],
    ['For print', 'CMYK values and colors that may print duller, in Export', { kind: 'tab', tab: 'harmony' }, 'print cmyk printer ink paper gamut proof indesign illustrator'],
    ['As printed', 'Preview a palette as it would likely print', { kind: 'tab', tab: 'preview', focus: 'pvAsPrinted' }, 'print printed paper cmyk preview proof'],
    ['Print-safe palettes', 'Mood and the website generator', { kind: 'tab', tab: 'mood', focus: 'printSafe' }, 'print safe printable cmyk'],
    ['Light and dark side by side', 'Both, in Mockups', { kind: 'tab', tab: 'preview', focus: 'pvBoth' }, 'dark mode light compare both themes side by side'],
    ['Import swatch files', 'Procreate, Adobe, and GIMP palettes, on Saved', { kind: 'tab', tab: 'saved', focus: 'importSwatches' }, 'import open procreate swatches ase gpl adobe krita gimp aseprite'],
    ['Pick from screen', 'Take any color on your screen (Chrome and Edge)', { kind: 'tab', tab: 'harmony', focus: 'pickFromScreen' }, 'eyedropper pick screen sample'],
    ['Starter palettes', 'Ready-made palettes for brands, illustration, websites, and print', { kind: 'tab', tab: 'home', focus: 'startersTitle' }, 'starter examples ideas inspiration ready-made'],
    ['Color-blind check', 'Palettes say when colors look alike, with a Fix', { kind: 'tab', tab: 'saved' }, 'color blind blindness check fix merge'],
    ['Keyboard shortcuts', 'Every shortcut in one list', { kind: 'shortcuts' }, 'keyboard shortcuts keys hotkeys'],
    ["What's new", 'The latest changes', { kind: 'news' }, 'new changes updates release'],
    ['Privacy', 'What stays on your device, and the no-tracking promise', { kind: 'info', page: 'privacy' }, 'privacy data tracking delete storage terms'],
    ['Accessibility', 'How Swatchbench works for everyone', { kind: 'info', page: 'accessibility' }, 'accessibility screen reader keyboard'],
    ['Tints and shades', 'From any palette card (More)', { kind: 'tab', tab: 'harmony' }, 'tints shades scale 50 950 lighter darker'],
    ['Off-whites', 'Alternatives to pure white', { kind: 'tab', tab: 'whites' }, 'white off-white cream paper background'],
    ['Off-blacks', 'Alternatives to pure black', { kind: 'tab', tab: 'blacks' }, 'black off-black charcoal dark mode'],
    ['Theory', 'The research behind the suggestions', { kind: 'tab', tab: 'theory' }, 'theory research science learn'],
  ]
  for (const [label, detail, action, words] of tools) add({ group: 'Pages and tools', label, detail, action }, words)
  const layouts: [string, SearchAction & { kind: 'layout' }][] = [
    ['Website mockup', { kind: 'layout', layout: 'website' }], ['Branding mockup', { kind: 'layout', layout: 'branding' }],
    ['Shop mockup', { kind: 'layout', layout: 'shop' }], ['Phone app mockup', { kind: 'layout', layout: 'app' }],
    ['Social post mockup', { kind: 'layout', layout: 'social' }], ['Packaging mockup', { kind: 'layout', layout: 'packaging' }],
    ['Poster mockup', { kind: 'layout', layout: 'poster' }],
  ]
  for (const [label, action] of layouts) add({ group: 'Pages and tools', label, detail: 'Mockups', action }, 'mockup layout logo brand')
  for (const m of MOODS) add({ group: 'Pages and tools', label: 'Mood: ' + m.name, action: { kind: 'mood', mood: m.id } }, m.id)
  for (const st of STARTERS) add({ group: 'Pages and tools', label: 'Palette: ' + st.name, detail: st.note, swatch: st.colors[0], action: { kind: 'palette', colors: st.colors } }, 'starter palette ' + st.group)

  // Named colors: off-whites, off-blacks, neutral presets
  for (const g of ALTERNATIVES) for (const a of g.items)
    add({ group: 'Colors', label: a.name, detail: (g.id === 'white' ? 'Off-white ' : 'Off-black ') + a.hex, swatch: a.hex, action: { kind: 'tab', tab: g.id === 'white' ? 'whites' : 'blacks' } }, a.hex)
  for (const n of NEUTRALS) if (n.light) add({ group: 'Colors', label: 'Neutrals: ' + n.label, detail: 'Mockups', swatch: n.light.bg, action: { kind: 'tab', tab: 'preview', focus: 'pvNeutrals' } }, 'neutral')

  // Theory and glossary
  for (const e of LIBRARY) add({ group: 'Theory and glossary', label: e.title, detail: SHORT[e.id] ?? e.who, action: { kind: 'entry', id: e.id } }, e.who + ' ' + e.cat)
  for (const [id, g] of Object.entries(GLOSSARY)) add({ group: 'Theory and glossary', label: g.term, detail: g.plain, action: { kind: 'glossary', id } }, 'glossary term definition')
  return items
}

/** Up to `limit` results for a query, colors first. */
export function search(query: string, limit = 9): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const out: SearchResult[] = []
  // A hex code becomes a base color right away.
  const hex = /^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(q) ? normalizeHex(q.startsWith('#') ? q : '#' + q) : null
  if (hex) out.push({ group: 'Colors', label: 'Use ' + hex + ' as the base color', swatch: hex, action: { kind: 'base', hex } })
  for (const [word, h] of Object.entries(COLOR_WORDS))
    if (word.startsWith(q) && q.length >= 2) out.push({ group: 'Colors', label: 'Start from ' + word, detail: 'Base color ' + h, swatch: h, action: { kind: 'base', hex: h } })
  index ??= build()
  const terms = q.split(/\s+/)
  const scored = index
    .filter(it => terms.every(t => it.text.includes(t)))
    .map(it => ({ it, score: (it.result.label.toLowerCase().startsWith(q) ? 0 : it.result.label.toLowerCase().includes(q) ? 1 : 2) }))
    .sort((a, b) => a.score - b.score)
  for (const { it } of scored) out.push(it.result)
  const order = ['Colors', 'Pages and tools', 'Theory and glossary']
  return out.slice(0, limit).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
}
