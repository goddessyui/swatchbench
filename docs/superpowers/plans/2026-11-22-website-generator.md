# Website generator and Puspin Creatives mockups: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the website palette generator to the top of the Mockups tab (spec: `docs/superpowers/specs/2026-11-22-website-generator-design.md`), rebrand the mockups as Puspin Creatives, and add a Branding mockup with a text logo and a minimal cat mark.

**Architecture:** Part A moves the role and contrast logic into `src/lib` (`roles.ts`, `contrast.ts`) so a new pure module, `sitegen.ts`, can generate and judge palettes exactly as the tab does. The Mockups tab gets a Start from row that calls it through the existing undoable `edit()`. Part B is presentational: a `PuspinMark` SVG colored by the palette, the rename in `PreviewLayouts.tsx`, and a seventh layout, `branding`.

**Tech stack:** React 19, TypeScript, zustand, Vite, Vitest, Playwright, plain CSS with tokens (`scripts/check-tokens.mjs`).

**Branch:** `website-generator` (on `main` at `f415d4f`, plus the spec).

**Run everything with:** `npm run check` (lint, token check, typecheck, unit tests, build, end-to-end tests). End-to-end tests run against the production build, so rebuild (`npm run build`) before running Playwright alone.

**Deviation from the spec:** the spec calls Generate an "outline button." The app has no outline style; its rule is one filled `.btn` per screen and `.btn.ghost` (a text button) for every other action. Generate uses `.btn.ghost`, and Save palette stays the filled button.

---

## File structure

| File | Responsibility |
|---|---|
| `src/lib/roles.ts` (new) | `rolesFor(colors, theme, neutrals, overrides)`: the one calculation of the seven roles |
| `src/lib/contrast.ts` (new) | `ContrastCheck`, `contrastChecks`, `checkFails`, `RoleCheck`, `roleCheck`, `roleGrade` (moved from `state/helpers.ts`) |
| `src/lib/sitegen.ts` (new) | `generateSite(options)`: candidates, filter, rank, step |
| `src/lib/sitegen.test.ts` (new) | Unit tests for the generator |
| `src/lib/roles.test.ts` (new) | Unit test that `rolesFor` matches `currentRoles` |
| `src/state/helpers.ts` | `currentRoles` calls `rolesFor`; re-exports the moved contrast code |
| `src/lib/moods.ts` | Export `rng` |
| `src/lib/glossary.ts` | Add `brand` and `feel` |
| `src/state/store.ts` | `gen` state and `setGen` |
| `src/tabs/PreviewTab.tsx` | Start from row, brand notes, Generate; theme switch keeps the brand |
| `src/components/PuspinMark.tsx` (new) | The cat "P" mark and the wordmark, colored by the palette; the one place to swap in the real logo later |
| `src/components/PreviewLayouts.tsx` | Rename to Puspin Creatives; add the Branding layout |
| `src/styles.css` | Start from row; Branding layout; logo styles |
| `e2e/app.spec.ts` | Generator tests, Branding layout, renamed headings |

---

## Part A: the generator

### Task 1: `rolesFor` in `src/lib/roles.ts`

**Files:**
- Create: `src/lib/roles.ts`, `src/lib/roles.test.ts`
- Modify: `src/state/helpers.ts` (`currentRoles`)

- [ ] **Step 1: Write the failing test** (`src/lib/roles.test.ts`)

```ts
import { describe, expect, it } from 'vitest'
import { rolesFor } from './roles'
import { currentRoles } from '../state/helpers'

describe('rolesFor', () => {
  it('matches the Mockups tab for the same state', () => {
    const p = { colors: ['#2F6FB0', '#E59A3A', '#7FA7D6'], theme: 'dark', neutrals: 'warm', cvd: 'none', overrides: { accent: '#123456' }, layout: 'website' } as const
    expect(rolesFor(p.colors, p.theme, p.neutrals, p.overrides)).toEqual(currentRoles({ ...p, colors: [...p.colors], overrides: { ...p.overrides } }))
  })
  it('lets a manual pick win', () => {
    expect(rolesFor(['#2F6FB0', '#E59A3A'], 'light', 'tinted', { primary: '#F2C14E' }).primary).toBe('#F2C14E')
  })
})
```

- [ ] **Step 2: Run it and see it fail**

Run: `npx vitest run src/lib/roles.test.ts`
Expected: FAIL, cannot resolve `./roles`.

- [ ] **Step 3: Create `src/lib/roles.ts`**

```ts
/* The seven website roles for a palette, as the Mockups tab shows them: the palette's chromatic
   colors through uiPalette, then the chosen neutrals, then any manual picks. The tab and the
   website generator both call this, so the generator's promises match what the tab shows. */
import { hexToOklch, type Hex } from './color'
import { uiPalette, type RoleId, type Roles } from './theory'
import { applyNeutrals, type NeutralsId } from './neutrals'

export function rolesFor(colors: Hex[], theme: 'light' | 'dark', neutrals: NeutralsId, overrides: Partial<Record<RoleId, Hex>>): Roles {
  // Mood and image palettes often contain their own very light or dark anchors; keep those
  // out of the chromatic roles so the brand colors lead.
  const chromatic = colors.filter(c => { const { L, C } = hexToOklch(c); return C > 0.03 && L > 0.2 && L < 0.94 })
  const dark = theme === 'dark'
  const roles = applyNeutrals(uiPalette(chromatic.length ? chromatic : colors, { dark }), neutrals, dark)
  return { ...roles, ...overrides }
}
```

- [ ] **Step 4: Make `currentRoles` call it** (`src/state/helpers.ts`)

```ts
import { rolesFor } from '../lib/roles'
// ...
export const currentRoles = (p: PreviewState): Roles => rolesFor(p.colors, p.theme, p.neutrals, p.overrides)
```

Remove the old body and the now-unused `applyNeutrals` import.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run`
Expected: all pass.

- [ ] **Step 6: Commit**: `git commit -m "Roles: one rolesFor calculation in lib, used by the Mockups tab"`

### Task 2: move the contrast checks to `src/lib/contrast.ts`

**Files:**
- Create: `src/lib/contrast.ts`
- Modify: `src/state/helpers.ts`

- [ ] **Step 1: Create `src/lib/contrast.ts`** with the exact code of `ContrastCheck`, `contrastChecks`, `checkFails`, `RoleCheck`, `roleCheck`, and `roleGrade` from `helpers.ts`. Imports:

```ts
import * as Color from './color'
import * as Theory from './theory'
import type { Hex } from './color'
import type { RoleId, Roles } from './theory'
```

Replace `RoleKey` with `RoleId` in the moved types and signatures (they are the same union).

- [ ] **Step 2: In `helpers.ts`**, delete the moved code and add:

```ts
export { contrastChecks, checkFails, roleCheck, roleGrade, type ContrastCheck, type RoleCheck } from '../lib/contrast'
import { contrastChecks, checkFails, type ContrastCheck } from '../lib/contrast'
```

(`fixCheck` and `fixAll` stay in `helpers.ts` and use the imports.)

- [ ] **Step 3: Run** `npx tsc -b && npx vitest run`. Expected: no type errors; all tests pass unchanged.

- [ ] **Step 4: Commit**: `git commit -m "Contrast and role checks move to lib/contrast.ts"`

### Task 3: export the seeded generator from `moods.ts`

- [ ] **Step 1:** In `src/lib/moods.ts` change `function rng(seed: number): Rng {` to `export function rng(seed: number): Rng {` and export its type: `export type Rng = ...` (keep the existing definition).
- [ ] **Step 2:** `npx tsc -b`. Expected: passes. Commit with Task 4.

### Task 4: `generateSite` in `src/lib/sitegen.ts`

**Files:**
- Create: `src/lib/sitegen.ts`, `src/lib/sitegen.test.ts`

- [ ] **Step 1: Write the failing tests** (`src/lib/sitegen.test.ts`)

```ts
import { describe, expect, it } from 'vitest'
import { generateSite } from './sitegen'
import { rolesFor } from './roles'
import { contrastChecks, checkFails } from './contrast'
import { MOODS } from './moods'

const base = { feel: 'any', dark: false, neutrals: 'tinted', seed: 0 } as const
const required = (colors: string[], brand: string | null, dark: boolean, neutrals: 'tinted' | 'warm') =>
  contrastChecks(rolesFor(colors, dark ? 'dark' : 'light', neutrals, brand ? { primary: brand } : {}))
    .filter(ck => !(brand && ck.role === 'primary'))

describe('generateSite', () => {
  for (const brand of ['#2F6FB0', '#E59A3A', '#F2C14E', '#C2272D', '#111111', null])
    for (const dark of [false, true])
      for (const neutrals of ['tinted', 'warm'] as const)
        it(`passes for brand ${brand ?? 'none'}, ${dark ? 'dark' : 'light'}, ${neutrals}`, () => {
          const r = generateSite({ ...base, brand, dark, neutrals })
          expect(r.passed).toBe(true)
          expect(required(r.colors, brand, dark, neutrals).filter(checkFails)).toEqual([])
          if (brand) expect(r.colors[0]).toBe(brand)
          expect(r.colors.length).toBeGreaterThanOrEqual(2)
          expect(r.colors.length).toBeLessThanOrEqual(6)
        })

  it('reports a brand that is too light for links, and still passes', () => {
    const r = generateSite({ ...base, brand: '#F2C14E' })
    expect(r.passed).toBe(true)
    expect(r.brandNotes.join(' ')).toMatch(/#F2C14E is hard to read as links/)
  })

  it('gives the same result for the same inputs, and a different one for the next seed', () => {
    const a = generateSite({ ...base, brand: '#2F6FB0' }), b = generateSite({ ...base, brand: '#2F6FB0' })
    expect(a).toEqual(b)
    expect(generateSite({ ...base, brand: '#2F6FB0', seed: 1 }).colors).not.toEqual(a.colors)
    expect(generateSite({ ...base, brand: null, seed: 1 }).colors).not.toEqual(generateSite({ ...base, brand: null }).colors)
  })

  it('starts over, and says so, when a brand color runs out of palettes', () => {
    let seed = 1
    while (!generateSite({ ...base, brand: '#2F6FB0', seed }).restarted && seed < 200) seed++
    expect(seed).toBeLessThan(200)
    expect(generateSite({ ...base, brand: '#2F6FB0', seed }).colors).toEqual(generateSite({ ...base, brand: '#2F6FB0' }).colors)
  })

  it('makes a palette for every mood (and reports moods that never pass)', () => {
    const neverPass = MOODS.filter(m => !generateSite({ ...base, brand: null, feel: m.id }).passed).map(m => m.id)
    for (const m of MOODS) expect(generateSite({ ...base, brand: null, feel: m.id }).colors.length).toBeGreaterThanOrEqual(2)
    // Reported, not hidden: update this list if the moods change.
    expect(neverPass).toEqual([])
  })
})
```

- [ ] **Step 2: Run and see it fail**: `npx vitest run src/lib/sitegen.test.ts`. Expected: FAIL, cannot resolve `./sitegen`.

- [ ] **Step 3: Create `src/lib/sitegen.ts`**

```ts
/* The website palette generator (spec: docs/superpowers/specs/2026-11-22-website-generator-design.md).
   Build candidates from harmony schemes or a mood, give each the roles the Mockups tab would,
   drop the ones that fail a contrast check, and rank the rest by harmony score. A brand color
   stays the primary; checks it fails can't be fixed by the generator, so they're reported
   instead of ruling a palette out. */
import { oklchToHex, contrast, hexToRgb, rgbToOklab, type Hex } from './color'
import { SCHEMES, buildScheme, paletteScore, type ModelId } from './theory'
import { MOODS, generate as moodPalettes, rng, type MoodId } from './moods'
import type { NeutralsId } from './neutrals'
import { rolesFor } from './roles'
import { contrastChecks, checkFails, type ContrastCheck } from './contrast'

export interface SiteOptions { brand: Hex | null; feel: MoodId | 'any'; dark: boolean; neutrals: NeutralsId; seed: number }
export interface SiteResult {
  colors: Hex[]
  passed: boolean
  failing: string[]
  brandNotes: string[]
  scheme: string
  /** True when a brand color ran out of palettes and this press started over at the best one. */
  restarted: boolean
}

interface Candidate { colors: Hex[]; scheme: string }
interface Judged extends Candidate { failing: string[]; brandNotes: string[]; score: number; primary: Hex; secondary: Hex }

/** How many results each random pool gives before the next press draws a new pool. */
const PER_POOL = 6
const MODELS: ModelId[] = ['ryb', 'oklch']

const BRAND_USE: Record<string, string> = {
  'Button label on primary': 'button color with readable labels',
  'Links and logo (primary) on background': 'links on this background',
}
const brandNote = (brand: Hex, ck: ContrastCheck) => {
  const need = ck.large ? 3 : 4.5
  return `${brand} is hard to read as ${BRAND_USE[ck.label] ?? ck.label.toLowerCase()}: ${contrast(ck.fg, ck.bg).toFixed(1)}:1, needs ${need}:1.`
}

const oklab = (h: Hex) => rgbToOklab(hexToRgb(h)!)
const dist = (a: Hex, b: Hex) => { const x = oklab(a), y = oklab(b); return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b) }

function tidy(colors: Hex[], brand: Hex | null): Hex[] {
  const list = brand ? [brand, ...colors.filter(c => c !== brand)] : colors
  return [...new Set(list)].slice(0, 6)
}

function schemeCandidates(bases: Hex[], brand: Hex | null): Candidate[] {
  const out: Candidate[] = []
  for (const b of bases) for (const s of SCHEMES) for (const model of MODELS) for (const vary of [true, false])
    out.push({ colors: tidy(buildScheme(b, s.id, model, { vary }), brand), scheme: s.name })
  return out
}

function candidates(o: SiteOptions, pool: number): Candidate[] {
  if (o.feel !== 'any') {
    const name = MOODS.find(m => m.id === o.feel)!.name
    return moodPalettes(o.feel, { seed: pool + 1, count: 12, anchor: o.brand }).map(c => ({ colors: tidy(c.colors, o.brand), scheme: name }))
  }
  if (o.brand) return schemeCandidates([o.brand], o.brand)
  const r = rng(pool * 7919 + 17)
  const bases = Array.from({ length: 30 }, () => oklchToHex(0.45 + r() * 0.35, 0.06 + r() * 0.14, r() * 360))
  return schemeCandidates(bases, null)
}

function judge(c: Candidate, o: SiteOptions): Judged {
  const roles = rolesFor(c.colors, o.dark ? 'dark' : 'light', o.neutrals, o.brand ? { primary: o.brand } : {})
  const checks = contrastChecks(roles)
  const isBrand = (ck: ContrastCheck) => !!o.brand && ck.role === 'primary'
  const mood = o.feel === 'any' ? null : MOODS.find(m => m.id === o.feel)!
  const allowChroma = mood ? Math.max(mood.c[1], mood.accent?.c[1] ?? 0) : undefined
  return {
    ...c,
    failing: checks.filter(ck => !isBrand(ck) && checkFails(ck)).map(ck => ck.label),
    brandNotes: o.brand ? checks.filter(ck => isBrand(ck) && checkFails(ck)).map(ck => brandNote(o.brand!, ck)) : [],
    score: paletteScore(c.colors, allowChroma === undefined ? undefined : { allowChroma }),
    primary: roles.primary, secondary: roles.secondary,
  }
}

/** Passing candidates, best first, without near-duplicates; or, if none pass, the closest one. */
function ranked(o: SiteOptions, pool: number): { list: Judged[]; passed: boolean } {
  const all = candidates(o, pool).filter(c => c.colors.length >= 2).map(c => judge(c, o))
  const pass = all.filter(j => !j.failing.length).sort((a, b) => b.score - a.score)
  const list: Judged[] = []
  for (const j of pass) if (!list.some(k => dist(k.primary, j.primary) < 0.06 && dist(k.secondary, j.secondary) < 0.06)) list.push(j)
  if (list.length) return { list, passed: true }
  const closest = [...all].sort((a, b) => a.failing.length - b.failing.length || b.score - a.score)
  return { list: closest.slice(0, 1), passed: false }
}

export function generateSite(o: SiteOptions): SiteResult {
  // A brand color with "Any" always gives the same 32 candidates, so it steps through one list
  // and starts over; every other case draws a fresh random pool every PER_POOL presses.
  const fixed = !!o.brand && o.feel === 'any'
  const pool = fixed ? 0 : Math.floor(o.seed / PER_POOL)
  const { list, passed } = ranked(o, pool)
  const index = fixed ? o.seed % list.length : (o.seed % PER_POOL) % list.length
  const pick = list[index]
  return {
    colors: pick.colors, passed, failing: pick.failing, brandNotes: pick.brandNotes, scheme: pick.scheme,
    restarted: fixed && o.seed > 0 && index === 0,
  }
}
```

- [ ] **Step 4: Run the tests**: `npx vitest run src/lib/sitegen.test.ts`. Expected: PASS. If a mood never passes, the last test names it: keep the test honest by listing it with a comment, and say so in the final report.

- [ ] **Step 5: Commit**: `git commit -m "Website generator: lib/sitegen.ts with tests"`

### Task 5: glossary entries

- [ ] **Step 1:** In `src/lib/glossary.ts`, add to `GLOSSARY` (before the website roles):

```ts
  brand: { term: 'Brand color', plain: 'The one color your brand must use, such as a logo color. The generator keeps it and builds the rest around it.' },
  feel: { term: 'Feel', plain: 'The mood you want the site to have. Each one uses the hues, lightness, and intensity that research links to that mood.' },
```

- [ ] **Step 2:** Update the glossary count in `e2e/app.spec.ts` (`toHaveCount(32)` becomes `toHaveCount(34)`).

### Task 6: generator state in the store

**Files:** `src/state/store.ts`

- [ ] **Step 1:** Add to `State`:

```ts
  /** The website generator's inputs, for the session only. `seed` steps through its results. */
  gen: { brand: Hex | null; feel: MoodId | 'any'; seed: number }
  /** Changing the brand or feel starts the results over. */
  setGen: (patch: Partial<State['gen']>) => void
```

- [ ] **Step 2:** Initial state `gen: { brand: null, feel: 'any', seed: 0 },` and the action:

```ts
  setGen: patch => set(s => ({ gen: { ...s.gen, ...patch, ...('brand' in patch || 'feel' in patch ? { seed: patch.seed ?? 0 } : {}) } })),
```

`gen` is not added to `partialize`.

### Task 7: the Start from row

**Files:** `src/tabs/PreviewTab.tsx`, `src/styles.css`

- [ ] **Step 1:** Imports: `generateSite` from `../lib/sitegen`, `MOODS` and `type MoodId` from `../lib/moods`, `typedHex` from `../state/helpers`.

- [ ] **Step 2:** In the component:

```ts
  const gen = useStore(s => s.gen)
  const base = useStore(s => s.base)
  const { setGen } = useStore.getState()
  const [brandDraft, setBrandDraft] = useState<string | null>(null)
  const brandRoles = gen.brand ? currentRoles({ ...p, overrides: { ...p.overrides, primary: gen.brand } }) : null
  const brandNotes = gen.brand && brandRoles
    ? contrastChecks(brandRoles).filter(ck => ck.role === 'primary' && checkFails(ck)).map(ck =>
      `${gen.brand} is hard to read as ${ck.label === 'Button label on primary' ? 'a button color with readable labels' : 'links on this background'}: ${Color.contrast(ck.fg, ck.bg).toFixed(1)}:1, needs ${ck.large ? 3 : 4.5}:1.`)
    : []
  const runGenerate = () => {
    const g = useStore.getState().gen
    const r = generateSite({ brand: g.brand, feel: g.feel, dark: p.theme === 'dark', neutrals: p.neutrals, seed: g.seed })
    edit('generated palette', { ...p, colors: r.colors, overrides: g.brand ? { primary: g.brand } : {} })
    setGen({ seed: g.seed + 1 })
    showToast(!r.passed ? 'No palette passed every check. This is the closest; the contrast table shows what still fails.'
      : r.restarted ? "That's every palette for this brand color. Starting over." : `Generated: ${r.scheme}`, r.colors[0], undoAction())
  }
```

- [ ] **Step 3:** The theme buttons keep the brand and reset the results:

```tsx
onClick={() => {
  if (p.theme === t) return
  edit('theme switch', { ...p, theme: t, overrides: gen.brand && p.overrides.primary === gen.brand ? { primary: gen.brand } : {} })
  setGen({ seed: 0 })
}}
```

The Neutrals `onChange` also calls `setGen({ seed: 0 })`.

- [ ] **Step 4:** The row, placed right after `</header>` and before `<div className="preview-controls">`:

```tsx
<section className="start-from" aria-labelledby="startFromTitle">
  <h2 className="label" id="startFromTitle">Start from</h2>
  <div className="sf-row">
    <div className="sf-brand">
      <span className={'base-chip sf-chip' + (gen.brand ? '' : ' empty')} style={gen.brand ? { background: gen.brand } : undefined}>
        <ColorInput value={gen.brand ?? base} label="Pick a brand color" onCommit={h => { setGen({ brand: h }); setBrandDraft(null) }} />
        {!gen.brand && <span aria-hidden="true">No brand color</span>}
      </span>
      <div className="sf-brand-text">
        <Term id="brand">Brand color</Term>
        <div className="sf-hexrow">
          <input className="mono" aria-label="Brand color hex" placeholder="#2F6FB0" spellCheck={false} autoComplete="off"
            value={brandDraft ?? gen.brand ?? ''}
            aria-invalid={brandDraft !== null && brandDraft !== '' && !typedHex(brandDraft, true) ? true : undefined}
            onChange={e => { setBrandDraft(e.target.value); const h = typedHex(e.target.value, false); if (h) setGen({ brand: h }) }}
            onBlur={() => { if (brandDraft !== null) { const h = typedHex(brandDraft, true); if (h) setGen({ brand: h }); if (h || brandDraft === '') setBrandDraft(null) } }} />
          {gen.brand && <button type="button" className="btn ghost" aria-label="Clear the brand color" onClick={() => { setGen({ brand: null }); setBrandDraft(null) }}>×</button>}
        </div>
        {gen.brand !== base && <button type="button" className="link sf-use-base" onClick={() => { setGen({ brand: base }); setBrandDraft(null) }}>Use my base color ({base})</button>}
      </div>
    </div>
    <div className="field inline">
      <Term id="feel">Feel</Term>
      <select aria-label="Feel" value={gen.feel} onChange={e => setGen({ feel: e.target.value as MoodId | 'any' })}>
        <option value="any">Any</option>
        {MOODS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </div>
    <button type="button" className="btn ghost" id="pvGenerate" onClick={runGenerate}>Generate</button>
  </div>
  {brandNotes.length > 0 && <ul className="sf-notes">{brandNotes.map(n => <li key={n}>{n}</li>)}</ul>}
</section>
```

- [ ] **Step 5:** Styles (`src/styles.css`, Mockups controls section; tokens only):

```css
/* Website generator: the Start from row at the top of Mockups. */
.start-from { padding-bottom: var(--s-5); margin-bottom: var(--s-5); border-bottom: 1px solid var(--rule); }
.start-from .label { margin-bottom: var(--s-3); }
.sf-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-4) var(--s-6); }
.sf-brand { display: flex; align-items: center; gap: var(--s-3); }
.sf-chip { width: 48px; height: 48px; }
.sf-chip.empty { background: transparent; box-shadow: none; border: 1.5px dashed var(--rule-strong); display: grid; place-items: center; text-align: center; font-size: var(--text-mono); line-height: 1.1; color: var(--ink-3); }
.sf-brand-text { display: grid; gap: var(--s-1); font-size: var(--text-ui); }
.sf-hexrow { display: flex; align-items: center; gap: var(--s-2); }
.sf-hexrow input { width: 7.5rem; font-size: var(--text-mono); padding: var(--s-1) var(--s-2); border: 1px solid var(--rule-strong); border-radius: var(--chip-r); background: transparent; }
.sf-hexrow input[aria-invalid="true"] { border-style: dashed; border-color: var(--ink); }
.sf-use-base { justify-self: start; font-size: var(--text-mono); color: var(--ink-2); }
.sf-notes { margin: var(--s-3) 0 0; padding-left: var(--s-5); font-size: var(--text-ui); color: var(--ink-2); }
@media (max-width: 640px) {
  .sf-row .field.inline { flex: 1 1 100%; }
  .sf-row .field.inline select { flex: 1; }
}
```

- [ ] **Step 6:** `npx tsc -b && node scripts/check-tokens.mjs`. Expected: both pass.

### Task 8: end-to-end tests for the generator

**Files:** `e2e/app.spec.ts` (add after the role picker test)

- [ ] **Step 1:**

```ts
test('the website generator builds around a brand color, steps, undoes, and keeps the brand in dark mode', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.getByLabel('Brand color hex').fill('#2F6FB0')
  await page.locator('#pvGenerate').click()
  await expect.poll(() => previewHexes(page).then(h => h[0])).toBe('#2F6FB0')
  await expect(page.locator('#fixAll')).toHaveCount(0)
  const first = await previewHexes(page)
  await page.locator('#pvGenerate').click()
  await expect.poll(() => previewHexes(page)).not.toEqual(first)
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await undo(page)
  await expect.poll(() => previewHexes(page)).toEqual(first)
  await page.locator('[data-theme="dark"]').click()
  await expect(page.locator('.role[data-role="primary"] .role-pill')).toHaveAttribute('data-hex', '#2F6FB0')
  void errors
})

test('a brand color that is too light gets a note, and Use my base color fills the field', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.getByLabel('Brand color hex').fill('#F2C14E')
  await expect(page.locator('.sf-notes')).toContainText('#F2C14E is hard to read as links')
  await page.locator('#pvGenerate').click()
  await expect(page.locator('.role[data-role="primary"] .role-flag')).toHaveText('Fails')
  await page.getByRole('button', { name: /^Use my base color/ }).click()
  await expect(page.getByLabel('Brand color hex')).toHaveValue('#2F6FB0')
  void errors
})
```

- [ ] **Step 2:** `npm run check`. Expected: everything passes.
- [ ] **Step 3: Commit** Tasks 5–8: `git commit -m "Mockups: website generator (Start from row)"`

---

## Part B: Puspin Creatives

### Task 9: the logo component

**Files:** Create `src/components/PuspinMark.tsx`

- [ ] **Step 1:**

```tsx
/* Puspin Creatives' logo, drawn in SVG so the palette colors it: a rounded "P" whose bowl is a
   cat's head (two ears, two eyes). This is a stand-in; to use the real logo, replace the
   shapes inside <svg> (keep fill="currentColor" so it follows the palette) or swap the whole
   component for an <img>. Everything that shows the logo goes through this file. */
export function PuspinMark({ className = 'pm-mark', eye = 'var(--s-bg)' }: { className?: string; eye?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round">
        <path d="M30 34 L36 12 L50 27 Z" />
        <path d="M62 27 L77 11 L82 36 Z" />
      </g>
      <ellipse cx="57" cy="50" rx="31" ry="27" fill="currentColor" />
      <rect x="14" y="30" width="26" height="62" rx="13" fill="currentColor" />
      <circle cx="50" cy="53" r="4.5" fill={eye} />
      <circle cx="67" cy="53" r="4.5" fill={eye} />
    </svg>
  )
}

/** Mark plus the words, as one logo. `stacked` puts the words under the mark. */
export function PuspinLogo({ stacked = false, eye }: { stacked?: boolean; eye?: string }) {
  return (
    <span className={'pm-logo' + (stacked ? ' stacked' : '')}>
      <PuspinMark eye={eye} />
      <span className="pm-word">Puspin <em>Creatives</em></span>
    </span>
  )
}
```

### Task 10: rename the mockups

**Files:** `src/components/PreviewLayouts.tsx`, `src/styles.css`, `e2e/app.spec.ts`

- [ ] **Step 1:** Replace `const Logo = () => <span className="site-logo">goddess<em>yui</em></span>` with `const Logo = () => <span className="site-logo"><PuspinLogo /></span>` and import `PuspinLogo, PuspinMark` from `./PuspinMark`.
- [ ] **Step 2:** Copy changes (the studio speaks as "we"):
  - `@goddessyui` becomes `@puspincreatives` (website footer, social post)
  - `© 2026 goddessyui` becomes `© 2026 Puspin Creatives`
  - Poster top `goddessyui` becomes `Puspin Creatives`
  - Hero lede `I design apps, websites, and brand identities for small teams who care how things look and work.` becomes `We design apps, websites, and brand identities for small teams who care how things look and work.`
  - `How I work →` becomes `How we work →`; `What I do` becomes `What we do`
  - Contact `I reply within two working days.` becomes `We reply within two working days.`
  - File and CSS comments that say goddessyui say Puspin Creatives.
- [ ] **Step 3:** Logo styles:

```css
.pm-logo { display: inline-flex; align-items: center; gap: .4em; color: var(--s-primary); }
.pm-logo.stacked { flex-direction: column; gap: .3em; text-align: center; }
.pm-mark { width: 1.6em; height: 1.6em; flex: none; }
.pm-word { font-family: var(--site-sans); font-weight: 600; letter-spacing: -.03em; white-space: nowrap; }
.pm-word em { font-family: var(--site-serif); font-weight: 400; font-style: italic; letter-spacing: 0; }
```

Remove the old `.site-logo em` rule.
- [ ] **Step 4:** In `e2e/app.spec.ts` change the expected Services heading from `What I do` to `What we do`.

### Task 11: the Branding mockup

**Files:** `src/state/store.ts` (`LayoutId`), `src/tabs/PreviewTab.tsx` (`LAYOUTS`), `src/components/PreviewLayouts.tsx`, `src/styles.css`, `e2e/app.spec.ts`

- [ ] **Step 1:** `LayoutId` gains `'branding'`; `LAYOUTS` gains `['branding', 'Branding']` after Website.
- [ ] **Step 2:** The layout (a brand board):

```tsx
<div className="layout" data-for="branding">
  <div className="bb">
    <div className="bb-head"><span>Brand identity</span><span>Puspin Creatives · 2026</span></div>
    <div className="bb-hero"><PuspinLogo /></div>
    <div className="bb-grid">
      <div className="bb-tile on-primary"><PuspinLogo eye="var(--s-primary)" /><span>On primary</span></div>
      <div className="bb-tile on-secondary"><PuspinMark className="pm-mark big" eye="var(--s-secondary)" /><span>Mark</span></div>
      <div className="bb-tile on-surface"><PuspinLogo stacked /><span>Stacked</span></div>
      <div className="bb-tile on-accent"><span className="bb-avatar"><PuspinMark className="pm-mark" eye="var(--s-accent)" /></span><span>Profile picture</span></div>
    </div>
    <div className="bb-colors" aria-hidden="true">
      {(['bg', 'surface', 'text', 'primary', 'secondary', 'accent'] as const).map(r => <div key={r}><i style={{ background: `var(--s-${r})` }} /><span>{({ bg: 'Background', surface: 'Surface', text: 'Text', primary: 'Primary', secondary: 'Secondary', accent: 'Accent' })[r]}</span></div>)}
    </div>
    <div className="bb-type">
      <div><b className="bb-sans">Aa</b><span>Inter Tight · headings and text</span></div>
      <div><b className="bb-serif">Aa</b><span>Instrument Serif italic · accents</span></div>
    </div>
    <div className="bb-cards">
      <div className="bb-card front"><PuspinMark className="pm-mark big" eye="var(--s-primary)" /></div>
      <div className="bb-card back"><PuspinLogo /><span>Brand, web &amp; UI design</span><span>@puspincreatives</span></div>
    </div>
  </div>
</div>
```

- [ ] **Step 3:** Styles in the mock-site section (font sizes there are exempt from the token check; spacing must use tokens):

```css
/* Branding: a brand board for Puspin Creatives */
.site[data-layout="branding"] .layout[data-for="branding"] { display: block; }
.bb { display: grid; gap: var(--s-5); padding: var(--s-6); }
.bb-head { display: flex; justify-content: space-between; font-family: var(--site-mono); font-size: 0.75rem; letter-spacing: .06em; text-transform: uppercase; color: var(--s-muted); }
.bb-hero { display: grid; place-items: center; padding: var(--s-8) var(--s-4); background: var(--s-bg); border: 1px solid color-mix(in srgb, var(--s-text) 12%, transparent); border-radius: 6px; font-size: 2.6rem; }
.bb-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-3); }
.bb-tile { display: grid; place-items: center; gap: var(--s-3); padding: var(--s-5) var(--s-3); border-radius: 6px; min-height: 150px; font-size: 1.05rem; }
.bb-tile > span:last-child { font-family: var(--site-mono); font-size: 0.6875rem; letter-spacing: .06em; text-transform: uppercase; opacity: .8; }
.bb-tile.on-primary { background: var(--s-primary); color: var(--s-on-primary); }
.bb-tile.on-primary .pm-logo { color: var(--s-on-primary); }
.bb-tile.on-secondary { background: var(--s-secondary); color: var(--s-on-secondary); }
.bb-tile.on-secondary .pm-mark { color: var(--s-on-secondary); }
.bb-tile.on-surface { background: var(--s-surface); color: var(--s-text); }
.bb-tile.on-accent { background: var(--s-accent); color: var(--s-on-accent); }
.bb-avatar { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: var(--s-bg); color: var(--s-primary); }
.bb-avatar .pm-mark { width: 40px; height: 40px; }
.pm-mark.big { width: 64px; height: 64px; }
.bb-colors { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--s-2); font-size: 0.75rem; color: var(--s-muted); }
.bb-colors > div { display: grid; gap: var(--s-1); }
.bb-colors i { display: block; height: 56px; border-radius: 4px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--s-text) 12%, transparent); }
.bb-type { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-4); }
.bb-type > div { display: flex; align-items: baseline; gap: var(--s-3); color: var(--s-muted); font-size: 0.8125rem; }
.bb-type b { color: var(--s-text); font-size: 3rem; line-height: 1; }
.bb-sans { font-family: var(--site-sans); font-weight: 600; letter-spacing: -.03em; }
.bb-serif { font-family: var(--site-serif); font-weight: 400; font-style: italic; }
.bb-cards { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-4); }
.bb-card { aspect-ratio: 1.75; border-radius: 6px; display: grid; place-items: center; box-shadow: 0 10px 24px -12px rgba(0,0,0,.35); }
.bb-card.front { background: var(--s-primary); color: var(--s-on-primary); }
.bb-card.front .pm-mark { color: var(--s-on-primary); }
.bb-card.back { background: var(--s-bg); color: var(--s-text); align-content: center; gap: var(--s-1); font-size: 0.8125rem; }
.bb-card.back .pm-logo { font-size: 1.2rem; margin-bottom: var(--s-2); }
.bb-card.back span:last-child { color: var(--s-muted); font-family: var(--site-mono); font-size: 0.6875rem; }
```

Phone rules (inside the mock-site phone block): `.bb { padding: var(--s-4); } .bb-grid { grid-template-columns: 1fr 1fr; } .bb-colors { grid-template-columns: repeat(3, minmax(0, 1fr)); } .bb-type, .bb-cards { grid-template-columns: minmax(0, 1fr); } .bb-hero { font-size: 1.8rem; padding: var(--s-6) var(--s-3); }`

- [ ] **Step 4:** The layout test's list gains `'branding'`.
- [ ] **Step 5:** `npm run check`, check by eye at 1440px and 360px in light and dark, then commit: `git commit -m "Mockups: Puspin Creatives brand and a Branding mockup"`

---

## Self-review

- **Spec coverage:** §1 interface (Task 7), §2 generation (Task 4), §3 brand handling (Tasks 4, 7: notes, theme switch, role picker unchanged and still works), §4 state (Task 6), §5 code changes (Tasks 1–7), §6 testing (Tasks 4, 8). §7 follow-ups and "Out of scope" are not built, by design.
- **Placeholders:** none.
- **Names:** `rolesFor`, `contrastChecks`, `checkFails`, `roleCheck`, `roleGrade`, `generateSite`, `SiteResult.restarted`, `setGen`, `PuspinMark`, `PuspinLogo`, and `#pvGenerate` are used the same way in every task.
