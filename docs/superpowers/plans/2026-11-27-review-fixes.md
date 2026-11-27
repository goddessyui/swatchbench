# Review fixes: eight bugs and three hardening gaps

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the eight bugs and three low-severity security gaps found in the November 27, 2026 review, each with a test, without changing how the app looks or what it offers.

**Why:** the review found places where two features disagree (Export from a card versus from Mockups, a saved palette's colors versus its Mockups picks), one import path that skips validation, and a few edge cases (edge pixels, Forward, stale tabs after a deploy, the hard-coded domain).

**Architecture:** every fix is local to the file that owns the behavior. Two small pure modules are added so the logic can be unit-tested in Node: `src/lib/chunks.ts` (reload once when a lazy-loaded part fails) and one new function each in `src/lib/image.ts` and `src/state/helpers.ts`. Validation moves to one choke point: `importSaved` in the store cleans every palette, whatever file it came from.

**Tech stack:** React 19, TypeScript 7, zustand 5, Vite 8, Vitest 5 (Node environment, `src/**/*.test.ts`), Playwright (runs against the production build under the real CSP), a hand-written service worker (`public/sw.js`).

---

## Read this first

**Rules for this repo. Follow them exactly.**

1. **Run every command from `D:\YUI\Projects\Development\swatchbench` with an uppercase `D:`.** Vitest breaks from a lowercase `d:` path. In PowerShell, start each command with `Set-Location 'D:\YUI\Projects\Development\swatchbench';`.
2. **Batch, then test.** Make all the edits in Tasks 1–10 first. Do not run tests between tasks. Run everything once in Task 11. This is the owner's standing preference.
3. **Work on a branch named `review-fixes`.** Commit after each task. Push the branch when Task 11 passes. **Never push or merge to `main`:** it deploys the live site. Ask the owner first.
4. **Keep everything local.** Do not publish Artifacts or Claude Docs.
5. **Lint rejects unused exports and unused CSS classes** (`scripts/check-unused.mjs`). Every `export` you add must be imported by another file (a test counts). Do not add CSS classes: this plan reuses existing ones. The check reads Git-tracked files only, so new files must be committed before `npm run lint`.
6. **The CSP forbids inline scripts, inline styles in HTML, `innerHTML`, and `eval`.** `src/privacy.test.ts` enforces this. Do not add any of them. React `style={{…}}` props are fine.
7. **Do not add anything to `localStorage` or `sessionStorage`.** The Privacy page lists every stored setting, and a test checks it.
8. **Code style:** match the file you are editing. `src/lib/image.ts`, `src/lib/swatchfiles.ts`, and their tests end statements with semicolons. Everything else does not. Comments explain why, in plain words.
9. **Prose style (comments, toasts, commit messages):** US English, no em dashes, sentence case, plain words.

**Out of scope. Do not do these:**

- Returning a real 404 status for unknown addresses (needs a Vercel preview to verify)
- Moving image extraction to a Web Worker
- A timeout for the service worker's network-first page load
- Refactoring the three "wait for an element" helpers into one
- Any visual change

## File map

| File | Change | Task |
|---|---|---|
| `src/styles.test.ts` | Read the stylesheet with LF line endings | 1 |
| `src/lib/swatchimport.ts` | Own error class, plain message for damaged files, decompression cap, drop empty palettes | 2 |
| `src/lib/swatchimport.test.ts` | **New.** Tests for the above | 2 |
| `src/state/store.ts` | `importSaved` cleans every palette | 3 |
| `src/state/store.test.ts` | Test for the above | 3 |
| `src/state/helpers.ts` | New `mockupAfterEdit` | 4 |
| `src/tabs/SavedTab.tsx` | Use `mockupAfterEdit` when a saved palette's colors change | 4 |
| `src/state/mockup.test.ts` | Test for the above | 4 |
| `src/components/ExportDialogs.tsx` | Card Export uses `rolesFor` | 5 |
| `src/lib/image.ts` | New `averageAt` | 6 |
| `src/tabs/ImageTab.tsx` | Use `averageAt`; handle a transparent spot | 6 |
| `src/lib/image.test.ts` | Tests for `averageAt` | 6 |
| `src/App.tsx` | History position from `history.state`; per-section error boundaries; `loadOrReload`; unknown-address toast | 7, 8, 9 |
| `src/lib/chunks.ts` | **New.** `loadOrReload` | 8 |
| `src/lib/chunks.test.ts` | **New.** Tests for `loadOrReload` | 8 |
| `src/components/ErrorBoundary.tsx` | Optional `section` prop for an in-place error message | 8 |
| `public/sw.js` | Share target keeps images only; fallback install strips the Home snapshot | 9 |
| `scripts/prerender.mjs` | `SITE_URL` covers every address | 10 |
| `e2e/app.spec.ts` | Five new browser tests | 5, 7, 8, 9 |

---

### Task 0: Branch

- [ ] **Step 1: Confirm a clean tree on `main`, then branch**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git status --short; git checkout -b review-fixes
```

Expected: `git status --short` prints only `?? docs/research/` (the owner's untracked notes: leave them alone) and possibly this plan file. Then `Switched to a new branch 'review-fixes'`.

If other files show as modified, stop and ask the owner.

---

### Task 1: The style test passes on Windows

**Problem:** `src/styles.test.ts` searches the stylesheet for a string containing `\n`. On this machine Git checks files out with CRLF line endings, so the search finds nothing and the test throws `Missing @media (prefers-color-scheme: dark) {…`. CI runs on Linux and passes.

**Files:**
- Modify: `src/styles.test.ts` (line 8)

- [ ] **Step 1: Normalize line endings where the file is read**

Replace this line:

```ts
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')
```

with:

```ts
// Git on Windows may check the file out with CRLF line endings; the searches below expect LF.
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
```

- [ ] **Step 2: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/styles.test.ts; git commit -m "The style test reads the stylesheet the same on Windows and Linux"
```

---

### Task 2: Swatch import handles damaged and oversized files

**Problems, all in `src/lib/swatchimport.ts`:**

1. A damaged file shows the JavaScript engine's own error in a toast, for example "Offset is outside the bounds of the DataView".
2. A 5 MB `.swatches` file can decompress to gigabytes and crash the tab. Nothing limits the decompressed size.
3. `readSwatchFile` checks that palettes exist before it drops invalid colors, so it can return a palette with zero colors.

**Files:**
- Modify: `src/lib/swatchimport.ts`
- Create: `src/lib/swatchimport.test.ts`

- [ ] **Step 1: Add an error class and two constants**

Directly below the line `const MAX_FILE_BYTES = 5_000_000`, add:

```ts
// A real Procreate palette is a few kilobytes of JSON. Compressed data can expand a thousand
// times over, so the unpacked size has its own limit.
const MAX_UNZIPPED_BYTES = 1_000_000
const DAMAGED = "That file is damaged, or isn't a swatch file Swatchbench can read."
/** An error whose message is written for the person importing the file. Anything else thrown
    while reading a file (a read past its end, broken JSON, bad compression) is the engine's own
    wording, and is replaced with DAMAGED before it reaches a toast. */
class SwatchError extends Error {}
```

- [ ] **Step 2: Make every existing `throw` in the file a `SwatchError`**

There are six `throw new Error(` in `src/lib/swatchimport.ts` (in `parseGpl`, `parseAse`, `unzipEntry`, `parseProcreate`, and two in `readSwatchFile`). Replace every `throw new Error(` in this file with `throw new SwatchError(`. Change nothing else on those lines.

- [ ] **Step 3: Cap the decompressed size**

In `unzipEntry`, replace this block:

```ts
      if (method === 8) {
        const out = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
        return new Uint8Array(await new Response(out).arrayBuffer())
      }
```

with:

```ts
      if (method === 8) return inflate(data)
```

Then add this function directly above `async function unzipEntry`:

```ts
/** Unpacks deflate data, stopping as soon as it passes MAX_UNZIPPED_BYTES. */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > MAX_UNZIPPED_BYTES) {
      await reader.cancel()
      throw new SwatchError('That file is too big to be a swatch file.')
    }
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
```

If TypeScript rejects `new Blob([data])` here, note that the original code used the same expression, so copy its exact form.

- [ ] **Step 4: Rewrite `readSwatchFile`**

Replace the whole `readSwatchFile` function (from its `/** Reads any supported swatch file…` comment to the end of the file) with:

```ts
/** Reads any supported swatch file by its extension. Throws a message fit to show if it can't. */
export async function readSwatchFile(file: File): Promise<ImportedPalette[]> {
  if (file.size > MAX_FILE_BYTES) throw new SwatchError('That file is too big to be a swatch file.')
  const base = file.name.replace(/\.[^.]+$/, '') || 'Imported'
  const ext = (/\.([^.]+)$/.exec(file.name)?.[1] ?? '').toLowerCase()
  if (ext !== 'gpl' && ext !== 'ase' && ext !== 'swatches') throw new SwatchError('Swatchbench reads .swatches, .ase, and .gpl files.')
  let palettes: ImportedPalette[]
  try {
    palettes = ext === 'gpl' ? parseGpl(await file.text(), base)
      : ext === 'ase' ? parseAse(await file.arrayBuffer(), base)
      : await parseProcreate(await file.arrayBuffer(), base)
  } catch (e) {
    throw e instanceof SwatchError ? e : new SwatchError(DAMAGED)
  }
  // A color that isn't a real one (a NaN or infinite value in the file) is dropped, and so is a
  // palette left with none.
  const usable = palettes
    .map(p => ({ name: p.name.slice(0, 80), colors: p.colors.map(c => normalizeHex(c)).filter((c): c is Hex => !!c) }))
    .filter(p => p.colors.length > 0)
  if (!usable.length) throw new SwatchError('No colors were found in that file.')
  return usable
}
```

- [ ] **Step 5: Write the tests**

Create `src/lib/swatchimport.test.ts` with exactly this content:

```ts
import { describe, expect, it } from 'vitest'
import { readSwatchFile } from './swatchimport'
import { procreate, zip } from './swatchfiles'

/** A zip with one deflate-compressed entry, as other zip tools write them (ours stores entries
    uncompressed). Only the local header the reader looks at is filled in. */
async function deflatedZip(name: string, raw: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const packed = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  const nameBytes = new TextEncoder().encode(name)
  const head = new DataView(new ArrayBuffer(30))
  head.setUint32(0, 0x04034b50, true)
  head.setUint16(8, 8, true)
  head.setUint32(18, packed.length, true)
  head.setUint16(26, nameBytes.length, true)
  return new Blob([head.buffer, nameBytes, packed]).arrayBuffer()
}
const json = (value: unknown) => new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value))

describe('reading swatch files', () => {
  it('reads a Procreate file this app wrote', async () => {
    const file = new File([await procreate(['#2F6FB0', '#E59A3A'], 'Ocean').arrayBuffer()], 'ocean.swatches')
    const [p] = await readSwatchFile(file)
    expect(p.name).toBe('Ocean')
    expect(p.colors).toHaveLength(2)
  })

  it('reads a compressed Procreate file', async () => {
    const buf = await deflatedZip('Swatches.json', json([{ name: 'Sea', swatches: [{ hue: 0.6, saturation: 0.5, brightness: 0.5 }] }]))
    const [p] = await readSwatchFile(new File([buf], 'sea.swatches'))
    expect(p.name).toBe('Sea')
    expect(p.colors).toHaveLength(1)
  })

  it('stops unpacking a file that expands past the limit', async () => {
    // Two megabytes of zeros pack down to about two kilobytes.
    const buf = await deflatedZip('Swatches.json', new Uint8Array(2_000_000))
    expect(buf.byteLength).toBeLessThan(50_000)
    await expect(readSwatchFile(new File([buf], 'bomb.swatches'))).rejects.toThrow(/too big/)
  })

  it('says a damaged file is damaged, not what the engine tripped on', async () => {
    // An Adobe file whose one color block claims a 65,535-character name in a 4-byte body.
    const v = new DataView(new ArrayBuffer(22))
    'ASEF'.split('').forEach((ch, i) => v.setUint8(i, ch.charCodeAt(0)))
    v.setUint16(4, 1); v.setUint32(8, 1)
    v.setUint16(12, 0x0001); v.setUint32(14, 4); v.setUint16(18, 0xFFFF)
    await expect(readSwatchFile(new File([v.buffer], 'broken.ase'))).rejects.toThrow(/damaged/)
    // A Procreate file whose JSON is cut short.
    const cut = await zip([{ name: 'Swatches.json', data: json('[{"name":"x","swatches":[') }]).arrayBuffer()
    await expect(readSwatchFile(new File([cut], 'cut.swatches'))).rejects.toThrow(/damaged/)
  })

  it('drops colors that are not real colors, and palettes left empty', async () => {
    // 1e999 reads as Infinity, which no hue is.
    const bad = await zip([{ name: 'Swatches.json', data: json('[{"name":"x","swatches":[{"hue":1e999,"saturation":1,"brightness":1}]}]') }]).arrayBuffer()
    await expect(readSwatchFile(new File([bad], 'bad.swatches'))).rejects.toThrow(/No colors/)
  })

  it('keeps its own messages for the wrong kind of file', async () => {
    await expect(readSwatchFile(new File(['hello'], 'notes.txt'))).rejects.toThrow(/reads \.swatches, \.ase, and \.gpl/)
    await expect(readSwatchFile(new File(['hello'], 'notes.gpl'))).rejects.toThrow(/GIMP palette/)
  })
})
```

- [ ] **Step 6: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/lib/swatchimport.ts src/lib/swatchimport.test.ts; git commit -m "Swatch import: a plain message for damaged files, a limit on unpacked size, and no empty palettes"
```

---

### Task 3: Every imported palette gets the same checks

**Problem:** backup files go through `cleanPalette` (control characters removed from names, at most 12 colors, tags within limits). Swatch-file imports reach `importSaved` without it. The fix is to clean inside `importSaved`, so no caller can skip it.

**Files:**
- Modify: `src/state/store.ts` (the `importSaved` action, around line 357)
- Modify: `src/state/store.test.ts`

- [ ] **Step 1: Clean inside `importSaved`**

Replace these two lines at the top of `importSaved`:

```ts
    const existing = new Set(get().saved.map(s => s.colors.join(',')))
    const fresh = items.filter(i => !existing.has(i.colors.join(',')) && existing.add(i.colors.join(',')))
```

with:

```ts
    // Every way in (a backup file, a swatch file) gets the checks stored palettes get.
    const clean = items.map(cleanPalette).filter((p): p is SavedPalette => !!p)
    const existing = new Set(get().saved.map(s => s.colors.join(',')))
    const fresh = clean.filter(i => !existing.has(i.colors.join(',')) && existing.add(i.colors.join(',')))
```

`cleanPalette` is already imported at the top of `store.ts`. Leave the rest of the function as it is.

- [ ] **Step 2: Add a test**

In `src/state/store.test.ts`, inside the existing `describe('saved palette IDs', …)` block, add this test after the last `it(…)` in that block:

```ts
  it('cleans what it imports, whatever file it came from', () => {
    const at = '2026-11-13T00:00:00.000Z'
    const result = useStore.getState().importSaved([
      { id: 0, name: 'Two\nlines', tags: ['Imported'], colors: ['#2f6fb0'], at },
      { id: 0, name: 'Empty', tags: [], colors: [], at },
    ])
    expect(result).toEqual({ added: 1, skipped: 0 })
    expect(useStore.getState().saved[0]).toMatchObject({ name: 'Two lines', tags: ['imported'], colors: ['#2F6FB0'] })
  })
```

- [ ] **Step 3: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/state/store.ts src/state/store.test.ts; git commit -m "Imported palettes get the same checks as stored ones, in one place"
```

---

### Task 4: A saved palette's Mockups picks follow its colors

**Problem:** a saved palette can carry Mockups settings, including `overrides` (a role mapped to a hex, for example `primary: '#2F6FB0'`). Editing that color on the Saved tab updates `colors` but leaves `overrides` pointing at the old hex. Opening the palette in Mockups then shows a primary color that is no longer in the palette.

**Files:**
- Modify: `src/state/helpers.ts`
- Modify: `src/tabs/SavedTab.tsx` (the `onChange` of `SavedCard`, around line 43)
- Modify: `src/state/mockup.test.ts`

- [ ] **Step 1: Add `mockupAfterEdit` to helpers**

In `src/state/helpers.ts`, directly below the existing line that starts `export const mockupOf = `, add:

```ts
/** A saved palette's Mockups settings after its colors are edited in place: a role that was set
    to one of the old colors follows that color to its new value. Picks that aren't palette
    colors (a preset neutral, a custom color) stay as they are. */
export function mockupAfterEdit(mockup: MockupSettings, before: Hex[], after: Hex[]): MockupSettings {
  const moved = new Map<Hex, Hex>()
  before.forEach((old, i) => { if (after[i] && after[i] !== old) moved.set(old, after[i]) })
  const overrides: MockupSettings['overrides'] = {}
  for (const [role, hex] of Object.entries(mockup.overrides)) if (hex) overrides[role as RoleKey] = moved.get(hex) ?? hex
  return { ...mockup, overrides }
}
```

`Hex`, `MockupSettings`, and `RoleKey` are already imported in this file.

- [ ] **Step 2: Use it in `SavedCard`**

In `src/tabs/SavedTab.tsx`, replace this line inside `SavedCard`'s `onChange`:

```ts
        updateSaved(s.id, { colors: p.colors })
```

with:

```ts
        // Mockups picks that were one of the old colors follow the edit.
        updateSaved(s.id, { colors: p.colors, ...(s.mockup ? { mockup: mockupAfterEdit(s.mockup, s.colors, p.colors) } : {}) })
```

Then add this import below the existing `import { readSwatchFile } from '../lib/swatchimport'` line:

```ts
import { mockupAfterEdit } from '../state/helpers'
```

Undo works without more changes: it calls the same `onChange` with the earlier colors, which maps the picks back.

- [ ] **Step 3: Add tests**

In `src/state/mockup.test.ts`, change the first import line from:

```ts
import { paletteHash, parseMockupQuery, parsePaletteHash } from './helpers'
```

to:

```ts
import { mockupAfterEdit, paletteHash, parseMockupQuery, parsePaletteHash } from './helpers'
```

Then, inside the existing `describe('saved palettes', …)` block, add after its last `it(…)`:

```ts
  it('a role picked as a palette color follows that color when it is edited', () => {
    const after = mockupAfterEdit(settings, ['#2F6FB0', '#CC7A22'], ['#1D4E89', '#CC7A22'])
    // The primary was the first palette color, so it moves; the background was a preset, so it stays.
    expect(after.overrides).toEqual({ bg: '#0C0A09', primary: '#1D4E89' })
    expect([after.theme, after.neutrals, after.layout]).toEqual([settings.theme, settings.neutrals, settings.layout])
    // Undo sends the earlier colors back through the same function.
    expect(mockupAfterEdit(after, ['#1D4E89', '#CC7A22'], ['#2F6FB0', '#CC7A22'])).toEqual(settings)
  })
```

- [ ] **Step 4: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/state/helpers.ts src/tabs/SavedTab.tsx src/state/mockup.test.ts; git commit -m "Editing a saved palette's color carries its Mockups picks along"
```

---

### Task 5: Export gives the same roles from a card as from Mockups

**Problem:** Mockups works out roles with `rolesFor` (`src/lib/roles.ts`), which first sets aside near-white and near-black colors so brand colors lead. A palette card's Export calls `Theory.uiPalette` directly and skips that step. For a palette such as `#F7F1E6, #2F6FB0, #E59A3A`, the card exports the near-white as `--secondary` while Mockups shows orange.

**Files:**
- Modify: `src/components/ExportDialogs.tsx` (line 64)
- Modify: `e2e/app.spec.ts`

- [ ] **Step 1: Use `rolesFor` in `ExportDialog`**

In `src/components/ExportDialogs.tsx`, replace this line:

```ts
    const light = state?.roles?.light ?? Theory.uiPalette(colors), dark = state?.roles?.dark ?? Theory.uiPalette(colors, { dark: true })
```

with:

```ts
    // The same way Mockups works them out, so one palette exports the same roles from anywhere.
    const light = state?.roles?.light ?? rolesFor(colors, 'light', 'tinted', {}), dark = state?.roles?.dark ?? rolesFor(colors, 'dark', 'tinted', {})
```

Add this import below the existing `import { Term } from './Term'` line:

```ts
import { rolesFor } from '../lib/roles'
```

`Theory` is still used elsewhere in this file (`Theory.scale`), so keep its import.

- [ ] **Step 2: Add a browser test**

In `e2e/app.spec.ts`, add this test directly above the line `test('for print: CMYK values, As printed in Mockups, and print-safe Mood palettes'`:

```ts
test('Export gives the same roles from a palette card as from Mockups', async ({ page, errors }) => {
  // The first color is near-white. Both places keep it out of the brand roles.
  await page.goto('/preview/F7F1E6-2F6FB0-E59A3A')
  await page.locator('#pvSave').click()
  await page.locator('.pv-actions').getByRole('button', { name: 'More' }).click()
  await page.locator('#pvExport').click()
  const fromMockups = await page.locator('#exportDialog textarea').inputValue()
  expect(fromMockups).toContain('--secondary: #E59A3A;')
  await page.locator('#exportDialog').getByRole('button', { name: 'Close' }).click()
  await tab(page, 'Saved')
  await page.locator('#savedCards .card').first().getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  await expect(page.locator('#exportDialog textarea')).toHaveValue(fromMockups)
  void errors
})
```

If the `--secondary: #E59A3A;` line fails in Task 11 but the `toHaveValue(fromMockups)` line passes, the hand-worked value was wrong: remove that one `expect` and keep the rest. The equality is what matters.

- [ ] **Step 3: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/components/ExportDialogs.tsx e2e/app.spec.ts; git commit -m "Export works out roles the way Mockups does, from a palette card too"
```

---

### Task 6: Picking a pixel at the edge of an image

**Problem:** the Image tab picks a color by averaging a 3×3 block read from a canvas. On the last column or row the block runs off the canvas, and those pixels read as transparent black, so the picked color is about a third darker. Transparent pixels inside the image count as black too.

**Fix:** a pure function that averages only real, visible pixels from the `ImageData` the tab already holds in state.

**Files:**
- Modify: `src/lib/image.ts`
- Modify: `src/tabs/ImageTab.tsx` (`sampleHex`, `showLoupe`, `onUp`)
- Modify: `src/lib/image.test.ts`

- [ ] **Step 1: Add `averageAt` to `src/lib/image.ts`**

This file uses semicolons. Add at the end of the file:

```ts

/** The average color of the 3×3 block around a pixel, so one noisy pixel doesn't skew a pick.
    Only pixels inside the image that are at least half opaque count: at an edge the block is
    smaller, not padded with black. Null when none count (a transparent spot). */
export function averageAt(image: PixelData, x: number, y: number): Hex | null {
  let r = 0, g = 0, b = 0, n = 0;
  for (let yy = Math.max(0, y - 1); yy <= Math.min(image.height - 1, y + 1); yy++) {
    for (let xx = Math.max(0, x - 1); xx <= Math.min(image.width - 1, x + 1); xx++) {
      const o = (yy * image.width + xx) * 4;
      if (image.data[o + 3] < 128) continue;
      r += image.data[o]; g += image.data[o + 1]; b += image.data[o + 2]; n++;
    }
  }
  return n ? rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 }) : null;
}
```

`rgbToHex`, `Hex`, and `PixelData` are already available in this file.

- [ ] **Step 2: Use it in `ImageTab.tsx`**

Replace the whole `sampleHex` definition, including its comment:

```ts
  // Average a 3×3 block of the original so a single noisy pixel doesn't skew the pick.
  const sampleHex = (x: number, y: number): Hex => {
    const d = src.getContext('2d', { willReadFrequently: true })!.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data
    let r = 0, g = 0, b = 0, n = 0
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
    return Color.rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 })
  }
```

with:

```ts
  // Always from the untouched original, whatever study view is showing. Null on a transparent spot.
  const sampleHex = (x: number, y: number): Hex | null => (image ? ImageTools.averageAt(image, x, y) : null)
```

In `showLoupe`, replace:

```ts
    setLoupe({ left: e.clientX - dr.left, top: e.clientY - dr.top, hex: sampleHex(x, y) })
```

with:

```ts
    setLoupe({ left: e.clientX - dr.left, top: e.clientY - dr.top, hex: sampleHex(x, y) ?? 'Transparent' })
```

In `onUp`, replace:

```ts
    const { x, y } = pixelAt(e)
    const hex = sampleHex(x, y)
```

with:

```ts
    const { x, y } = pixelAt(e)
    const hex = sampleHex(x, y)
    if (!hex) { showToast('That spot is transparent. Pick somewhere with color.'); return }
```

`Color` is still used in this file (`Color.formatColor`), so keep its import. The `src` canvas is still used by the loupe and the loader.

- [ ] **Step 3: Add tests**

In `src/lib/image.test.ts`, change the import line:

```ts
import { cropData, extract, fitsDecodeLimit, studyView } from './image';
```

to:

```ts
import { averageAt, cropData, extract, fitsDecodeLimit, studyView } from './image';
```

Then add this block at the end of the file:

```ts

describe('picking a pixel', () => {
  // A 4 × 4 image of one color, with the top-left pixel transparent.
  const flat = (): PixelData => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) data.set([200, 100, 50, 255], i * 4);
    data.set([0, 0, 0, 0], 0);
    return { data, width: 4, height: 4 };
  };

  it('gives the same color at an edge or corner as in the middle', () => {
    const img = flat();
    expect(averageAt(img, 2, 2)).toBe('#C86432');
    expect(averageAt(img, 3, 3)).toBe('#C86432');
    expect(averageAt(img, 3, 1)).toBe('#C86432');
  });

  it('leaves transparent pixels out of the average', () => {
    expect(averageAt(flat(), 1, 1)).toBe('#C86432');
  });

  it('has no color for a spot that is all transparent', () => {
    const data = new Uint8ClampedArray(2 * 2 * 4);
    expect(averageAt({ data, width: 2, height: 2 }, 0, 0)).toBeNull();
  });
});
```

- [ ] **Step 4: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/lib/image.ts src/tabs/ImageTab.tsx src/lib/image.test.ts; git commit -m "Picking a pixel at an image's edge, or beside a transparent one, gives its real color"
```

---

### Task 7: The Back button survives Forward

**Problem:** the header's Back button shows when `navDepth > 0`. `navDepth` goes up on each in-app page change and down on every `popstate`. Forward is also a `popstate`, so it lowers the count when it should raise it. After Home → Mood → Image, Back, Forward, the count is 0 and the button disappears with two pages behind it.

**Fix:** store each history entry's position in `history.state` as `{ i: number }` and read it back, instead of counting moves.

**Files:**
- Modify: `src/App.tsx` (`useRoute`)
- Modify: `e2e/app.spec.ts`

- [ ] **Step 1: Add `stepOf` above `useRoute`**

In `src/App.tsx`, directly above the line `function useRoute() {`, add:

```ts
/** How many pages back this history entry can go within this visit. Each page change made here
    stores its position on its entry; an entry without one (the page the visit landed on) is 0.
    Read from the entry, not counted, so Back and Forward both land on the right number. */
const stepOf = (state: unknown): number => {
  const i = (state as { i?: unknown } | null)?.i
  return typeof i === 'number' && i > 0 ? i : 0
}
```

- [ ] **Step 2: Read the position on load and on Back or Forward**

In `useRoute`'s first `useEffect`, replace:

```ts
    openPlace(placeOf(new URL(location.href)), false)
```

with:

```ts
    // A reload keeps the entry and its position.
    useStore.setState({ navDepth: stepOf(history.state) })
    openPlace(placeOf(new URL(location.href)), false)
```

In the same effect, replace:

```ts
    const onPop = () => {
      useStore.setState(s => ({ navDepth: Math.max(0, s.navDepth - 1) }))
      openPlace(placeOf(new URL(location.href)), true)
    }
```

with:

```ts
    const onPop = (e: PopStateEvent) => {
      useStore.setState({ navDepth: stepOf(e.state) })
      openPlace(placeOf(new URL(location.href)), true)
    }
```

Also update the comment two lines above `onPop`. Replace:

```ts
    // Back and Forward (the phone's gesture, the browser's buttons, or the Back button) open the
    // place in the address; each undoes one step this visit made.
```

with:

```ts
    // Back and Forward (the phone's gesture, the browser's buttons, or the Back button) open the
    // place in the address, and the entry they land on says how far back it can go.
```

- [ ] **Step 3: Write the position when pushing, and keep it when replacing**

In `useRoute`'s second `useEffect`, replace:

```ts
      if (lastPlace.current !== null && place !== lastPlace.current) { history.pushState(null, '', url); useStore.setState(s => ({ navDepth: s.navDepth + 1 })) }
      else history.replaceState(null, '', url)
```

with:

```ts
      if (lastPlace.current !== null && place !== lastPlace.current) {
        const i = stepOf(history.state) + 1
        history.pushState({ i }, '', url)
        useStore.setState({ navDepth: i })
      }
      else history.replaceState(history.state, '', url)
```

- [ ] **Step 4: Add a browser test**

In `e2e/app.spec.ts`, add this test directly above the line `test('a link straight to a section has no Back until you move @phone'`:

```ts
test('Back is still there after going back and forward @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const back = page.getByRole('button', { name: 'Back', exact: true })
  await page.locator('.bottom-nav').getByRole('link', { name: 'Mood' }).click()
  await page.locator('.bottom-nav').getByRole('link', { name: 'Image' }).click()
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('region', { name: 'Image' })).toBeVisible()
  // Two pages lie behind this one, so Back shows and steps through both.
  await expect(back).toHaveCount(1)
  await back.click()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  await back.click()
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  await expect(back).toHaveCount(0)
  void errors
})
```

- [ ] **Step 5: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/App.tsx e2e/app.spec.ts; git commit -m "The Back button reads its place from the history entry, so Forward no longer hides it"
```

---

### Task 8: A section that fails to load, or crashes, doesn't take the app down

**Problems:**

1. Theory, Mockups, Image, Off-whites, Off-blacks, and the footer pages load on demand. After a deploy, the service worker prunes the old build's files on the next page load in any tab. An older open tab that then opens one of these sections for the first time gets a failed download, and the whole app is replaced by the "Something went wrong" screen.
2. One error boundary wraps the entire app. An error in one section loses work in the others (an open image, edited Mood palettes).

**Fix:**

- `loadOrReload`: when an on-demand download fails, reload the page once. A fresh page finds the current build's files. If the page was itself just reloaded, do not reload again: let the error show. This uses the browser's own record of how the page was loaded, so nothing is stored.
- An error boundary around each section, which shows a message in that section's place and leaves the rest working.

**Trade-off to know:** the one automatic reload drops unsaved session state, the same as the manual reload the crash screen asks for today. Saved palettes are in `localStorage` and survive.

**Files:**
- Create: `src/lib/chunks.ts`
- Create: `src/lib/chunks.test.ts`
- Modify: `src/components/ErrorBoundary.tsx`
- Modify: `src/App.tsx`
- Modify: `e2e/app.spec.ts`

- [ ] **Step 1: Create `src/lib/chunks.ts`**

```ts
/* Loading a part of the app on demand (Theory, Mockups, Image, the footer pages). After a deploy,
   a tab that was already open still asks for the previous build's files, which may be gone: the
   download fails. Reloading the page fixes that, since a fresh page names the current files, so
   it is done once, automatically. If this page was itself just reloaded, the cause is something
   a reload doesn't fix (offline without a saved copy), and the error is passed on to show.
   How the page was loaded comes from the browser, so nothing is stored to remember the reload. */
interface Env { navType: () => string | undefined; reload: () => void }

const browser: Env = {
  navType: () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type,
  reload: () => location.reload(),
}

export function loadOrReload<T>(load: () => Promise<T>, env: Env = browser): Promise<T> {
  return load().catch((e: unknown) => {
    if (env.navType() === 'reload') throw e
    env.reload()
    // The page is about to go: stay pending, so no error flashes first.
    return new Promise<T>(() => {})
  })
}
```

- [ ] **Step 2: Create `src/lib/chunks.test.ts`**

```ts
import { describe, expect, it, vi } from 'vitest'
import { loadOrReload } from './chunks'

describe('loading a part on demand', () => {
  it('hands back what loaded', async () => {
    const reload = vi.fn()
    await expect(loadOrReload(() => Promise.resolve('part'), { navType: () => 'navigate', reload })).resolves.toBe('part')
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads the page once when a part fails to load', async () => {
    const reload = vi.fn()
    const result = loadOrReload(() => Promise.reject(new Error('gone')), { navType: () => 'navigate', reload })
    // It stays pending while the page reloads: neither loaded nor failed.
    const settled = await Promise.race([result.then(() => 'loaded', () => 'failed'), new Promise(r => setTimeout(() => r('pending'), 20))])
    expect(settled).toBe('pending')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('passes the error on when the page was already reloaded', async () => {
    const reload = vi.fn()
    await expect(loadOrReload(() => Promise.reject(new Error('gone')), { navType: () => 'reload', reload })).rejects.toThrow('gone')
    expect(reload).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 3: Give `ErrorBoundary` an in-place form**

In `src/components/ErrorBoundary.tsx`, replace the class (from `export class ErrorBoundary` to the end of the file) with:

```tsx
/** Around the whole app it is the last-resort screen. With `section` (a section's name) it
    stands in for that section alone, and the rest of the app keeps working. */
export class ErrorBoundary extends Component<{ children: ReactNode; section?: string }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.section) return (
      <div className="crash" role="alert">
        <h2 className="display small">{this.props.section} hit an error</h2>
        <p>The rest of Swatchbench still works, and your saved palettes are safe. Reloading usually fixes it.</p>
        <p className="crash-actions">
          <button className="btn" onClick={() => location.reload()}>Reload Swatchbench</button>
          <button className="btn ghost" onClick={() => this.setState({ error: null })}>Try again</button>
        </p>
        <p className="hint">The error was: {this.state.error.message}</p>
      </div>
    )
    return (
      <main className="crash" role="alert">
        <h1 className="display">Something went wrong</h1>
        <p>Swatchbench hit an error and stopped. Your saved palettes are safe; they're stored in this browser.</p>
        <p className="crash-actions">
          <button className="btn" onClick={() => location.reload()}>Reload Swatchbench</button>
          <button className="btn ghost" onClick={resetSettings}>Reset settings (keeps palettes)</button>
        </p>
        <p className="hint">If it keeps happening, the error was: {this.state.error.message}</p>
      </main>
    )
  }
}
```

The classes `crash`, `crash-actions`, `display`, `small`, `btn`, `ghost`, and `hint` all exist already. Add no CSS.

- [ ] **Step 4: Wire both into `src/App.tsx`**

Add two imports below the existing `import { CONTACT_URL, PORTFOLIO } from './lib/links'` line:

```ts
import { ErrorBoundary } from './components/ErrorBoundary'
import { loadOrReload } from './lib/chunks'
```

Replace the five `lazy(…)` lines. Each currently looks like `lazy(() => import('…').then(m => ({ default: m.X })))`. Wrap the `import(…)` call in `loadOrReload(() => …)`:

```ts
const TheoryTab = lazy(() => loadOrReload(() => import('./tabs/TheoryTab')).then(m => ({ default: m.TheoryTab })))
const AlternativesTab = lazy(() => loadOrReload(() => import('./components/AlternativesPage')).then(m => ({ default: m.AlternativesTab })))
```

```ts
const PreviewTab = lazy(() => loadOrReload(() => import('./tabs/PreviewTab')).then(m => ({ default: m.PreviewTab })))
```

```ts
const ImageTab = lazy(() => loadOrReload(() => import('./tabs/ImageTab')).then(m => ({ default: m.ImageTab })))
const InfoPage = lazy(() => loadOrReload(() => import('./components/InfoPages')).then(m => ({ default: m.InfoPage })))
```

Keep the comments that sit between those lines as they are.

In the JSX, replace this line:

```tsx
            {visited.has(t) || t === 'image' ? <Suspense fallback={<p className="hint loading">Loading…</p>}>{view}</Suspense> : null}
```

with:

```tsx
            {visited.has(t) || t === 'image' ? <ErrorBoundary section={TAB_LABELS[t]}><Suspense fallback={<p className="hint loading">Loading…</p>}>{view}</Suspense></ErrorBoundary> : null}
```

And replace this line:

```tsx
        {info && <Suspense fallback={<p className="hint loading">Loading…</p>}><InfoPage id={info} /></Suspense>}
```

with:

```tsx
        {info && <ErrorBoundary key={info} section={INFO_TITLES[info]}><Suspense fallback={<p className="hint loading">Loading…</p>}><InfoPage id={info} /></Suspense></ErrorBoundary>}
```

`TAB_LABELS` and `INFO_TITLES` are already imported in `App.tsx`. The outer `ErrorBoundary` in `src/main.tsx` stays as the last resort.

- [ ] **Step 5: Add a browser test**

In `e2e/app.spec.ts`, find the block that starts `test.describe('loading on demand', () => {`. Inside it, directly after the line `test.use({ serviceWorkers: 'block' })`, add:

```ts
  test('a section whose file is gone reloads once, then says so and leaves the rest working', async ({ page, errors }) => {
    // As after a deploy: the old build's Theory file no longer exists.
    await page.route(/assets\/TheoryTab-[\w-]+\.js$/, r => r.abort())
    let loads = 0
    page.on('load', () => { loads++ })
    await page.goto('/harmony')
    await expect(page.locator('#schemeCards .card').first()).toBeVisible()
    await tab(page, 'Theory')
    const alert = page.locator('#panel-theory').getByRole('alert')
    await expect(alert).toContainText('Theory hit an error')
    // One load for the visit, one for the automatic reload, and no more.
    expect(loads).toBe(2)
    // The header and the other sections still work.
    await tab(page, 'Color wheel')
    await expect(page.locator('#schemeCards .card').first()).toBeVisible()
    // The failed download and the caught error are logged, as they should be: expected here.
    errors.length = 0
  })
```

- [ ] **Step 6: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add src/lib/chunks.ts src/lib/chunks.test.ts src/components/ErrorBoundary.tsx src/App.tsx e2e/app.spec.ts; git commit -m "A section that fails to load reloads the page once; a section that crashes leaves the others working"
```

---

### Task 9: Service worker hardening and unknown addresses

**Three small changes:**

1. **Share target.** `/share-target` takes any file from any POST and keeps it in a cache. Keep only images up to 50 MB.
2. **Fallback install.** When the full precache fails, the worker caches `/index.html` as served, with the first-visit Home snapshot still in it. Every other path strips the snapshot. Strip it here too.
3. **Unknown addresses.** `/no-such-page` silently becomes Home. Say so in a toast.

**Files:**
- Modify: `public/sw.js`
- Modify: `src/App.tsx` (`useRoute`)
- Modify: `e2e/app.spec.ts`

- [ ] **Step 1: Share target keeps images only**

In `public/sw.js`, replace:

```js
const SHARE_CACHE = 'swatchbench-share'
async function receiveShare(req) {
  try {
    const file = (await req.formData()).get('image')
    if (file && typeof file !== 'string') {
```

with:

```js
const SHARE_CACHE = 'swatchbench-share'
// Bigger than any photo a phone shares; anything larger isn't kept.
const MAX_SHARE_BYTES = 50_000_000
async function receiveShare(req) {
  try {
    const file = (await req.formData()).get('image')
    // Images only (some apps share without naming a type), and within the size limit.
    if (file && typeof file !== 'string' && (!file.type || file.type.startsWith('image/')) && file.size <= MAX_SHARE_BYTES) {
```

Leave the rest of the function as it is. Do not change `VERSION`: the caching scheme is the same.

- [ ] **Step 2: Fallback install strips the snapshot**

In `public/sw.js`, replace:

```js
  e.waitUntil(precache()
    .catch(() => caches.open(VERSION).then(c => c.addAll([PAGE, ...STATIC])))
    .then(() => self.skipWaiting()))
```

with:

```js
  e.waitUntil(precache()
    .catch(async () => {
      const cache = await caches.open(VERSION)
      const got = await fetch(PAGE, { cache: 'no-cache' })
      if (!got.ok) throw new Error('page ' + got.status)
      await cache.put(PAGE, await withoutSnapshot(got))
      await cache.addAll(STATIC)
    })
    .then(() => self.skipWaiting()))
```

- [ ] **Step 3: Toast for an unknown address**

In `src/App.tsx`, in `useRoute`'s first `useEffect`, replace the two lines Task 7 left there:

```ts
    useStore.setState({ navDepth: stepOf(history.state) })
    openPlace(placeOf(new URL(location.href)), false)
```

with:

```ts
    useStore.setState({ navDepth: stepOf(history.state) })
    const landed = placeOf(new URL(location.href))
    openPlace(landed, false)
    // An address that names no page shows Home; say so, since the address bar is about to change.
    if (landed && !isPlace(landed)) useStore.getState().showToast("There's no page at that address. This is Home.")
```

- [ ] **Step 4: Add two browser tests**

In `e2e/app.spec.ts`, add both tests directly above the line `test('for print: CMYK values, As printed in Mockups, and print-safe Mood palettes'`:

```ts
test('the share target keeps images only', async ({ page, errors, browserName }) => {
  test.skip(!!process.env.BASE_URL, 'changes the cache of the live site test run')
  test.skip(browserName !== 'chromium', 'sharing to an installed web app (Web Share Target) exists only in Chrome on Android')
  await page.goto('/harmony')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const kept = await page.evaluate(async () => {
    const form = new FormData(); form.append('image', new File(['hello'], 'note.txt', { type: 'text/plain' }))
    await fetch('/share-target', { method: 'POST', body: form })
    return !!(await (await caches.open('swatchbench-share')).match('/shared-image'))
  })
  expect(kept).toBe(false)
  void errors
})

test('an address that names no page opens Home and says so', async ({ page, errors }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  await expect(page.locator('.toast')).toContainText("There's no page at that address")
  expect(new URL(page.url()).pathname).toBe('/')
  void errors
})
```

- [ ] **Step 5: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add public/sw.js src/App.tsx e2e/app.spec.ts; git commit -m "The share target keeps images only, the fallback offline copy drops the Home snapshot, and an unknown address says it opened Home"
```

---

### Task 10: `SITE_URL` covers every address

**Problem:** `SITE_URL=https://your.domain npm run build` is the documented way to build for another domain. It rewrites the section pages only. Home's canonical link and `og:url`, every page's `og:image`, the `ld+json` block, `robots.txt`, and `security.txt` keep `https://swatchbench.vercel.app`. A domain move is planned, so this would ship wrong link previews and a wrong canonical address.

**Files:**
- Modify: `scripts/prerender.mjs`

- [ ] **Step 1: Replace the live address everywhere the build writes it**

In `scripts/prerender.mjs`, replace:

```js
const SITE = (process.env.SITE_URL ?? 'https://swatchbench.vercel.app').replace(/\/$/, '')
```

with:

```js
// The address written into index.html, robots.txt, and security.txt in the repo.
const LIVE = 'https://swatchbench.vercel.app'
const SITE = (process.env.SITE_URL ?? LIVE).replace(/\/$/, '')
```

Then replace:

```js
const page = readFileSync('dist/index.html', 'utf8')
```

with:

```js
// Every address in the page (canonical, link previews and their image, the search-engine data)
// follows SITE; the per-section values are then set below as before.
const page = readFileSync('dist/index.html', 'utf8').replaceAll(LIVE, SITE)
// So do the two plain-text files that name the site.
for (const file of ['dist/robots.txt', 'dist/.well-known/security.txt']) writeFileSync(file, readFileSync(file, 'utf8').replaceAll(LIVE, SITE))
```

The rest of the script already writes `dist/app.html` and the final `dist/index.html` from `page`, so both pick this up.

- [ ] **Step 2: Update the script's header comment**

In the same file, replace:

```js
//   SITE_URL=https://example.com npm run build   (for another domain; the default is the live site)
```

with:

```js
//   SITE_URL=https://example.com npm run build   (for another domain; the default is the live site)
// With SITE_URL set, every address the build writes follows it: each page's canonical link and
// link-preview tags, sitemap.xml, robots.txt, and security.txt.
```

- [ ] **Step 3: Commit**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git add scripts/prerender.mjs; git commit -m "Building for another domain rewrites every address, not only the section pages"
```

---

### Task 11: Test everything once

- [ ] **Step 1: Check the build for another domain**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; $env:SITE_URL = 'https://example.com'; npm run build; Remove-Item Env:SITE_URL
```

Expected: the build finishes and the last line starts with `prerender: Home screen`.

Then search the build output for the old address with the Grep tool: pattern `swatchbench\.vercel\.app`, path `dist`, output mode `files_with_matches`.

Expected: no files match. If a file matches, open it, find which source wrote that address, and extend the replacement in `scripts/prerender.mjs` to cover it.

Also confirm with Grep that `dist/index.html` contains `<link rel="canonical" href="https://example.com/" />`.

- [ ] **Step 2: Run the full check**

This rebuilds for the real domain, then runs lint, type check, unit tests, and the browser tests in Chrome, WebKit, and Firefox. It takes several minutes.

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; npm run check
```

Expected: every stage passes. Unit tests: 242 existing plus 14 new, 0 failed.

- [ ] **Step 3: If something fails, fix the cause**

Read the failure before changing anything. Likely causes, in order:

| Failure | Likely cause | What to do |
|---|---|---|
| Lint: `"X" is exported but no other file uses it` | A new export isn't imported anywhere | Check the test file for that task imports it |
| Lint: `class ".x" isn't used` | A CSS class was added | Remove it; this plan adds none |
| Type error on `new Blob([…])` in a test | TypeScript 7 typed-array generics | Pass `.buffer` of the array, as the header in `deflatedZip` does |
| `swatchimport.test.ts` "damaged" test gets `/No colors/` | The crafted bytes took a different path through the parser | Read `parseAse` and adjust the bytes so `readName` reads past the buffer. Do not weaken the assertion |
| An existing browser test about Back now sees a Back button after `page.reload()` | A reload now keeps the history position, on purpose | Confirm Back works in that state, then update that test's expectation |
| The Export test fails on `--secondary: #E59A3A;` only | The hand-worked value was wrong | Remove that one `expect`, as Task 5 says |
| The "file is gone" test sees `loads` of 3 or more | The reload guard isn't reading the navigation type in that browser | Stop and report: do not add storage to work around it |

Do not skip a test, loosen an assertion to make it pass, or delete a test, except the single line named above. If a failure isn't in this table and the cause isn't clear within two attempts, stop and report what you found.

- [ ] **Step 4: Commit any fixes, then push the branch**

```powershell
Set-Location 'D:\YUI\Projects\Development\swatchbench'; git status --short; git push -u origin review-fixes
```

Commit first if `git status --short` shows changes from Step 3. Do not merge into `main` and do not push `main`.

- [ ] **Step 5: Report**

Tell the owner, in plain sentences:

- The result of `npm run check`: each stage, with the unit and browser test counts
- Anything that differed from this plan, and why
- That the branch `review-fixes` is pushed and `main` is untouched
- That Safari and Firefox on real devices are still to be checked by hand for Task 7 (Back and Forward) and Task 8 (the automatic reload), since Playwright's builds stand in for them here

---

## What each task fixes, for the record

| Task | Review finding |
|---|---|
| 1 | Bug 1: a unit test fails on Windows |
| 2 | Bug 4 (raw engine errors, empty palettes) and the unbounded decompression gap |
| 3 | Bug 4 (import skips the backup checks) |
| 4 | Bug 2: stale Mockups picks after editing a saved palette |
| 5 | Bug 3: Export roles differ between a card and Mockups |
| 6 | Bug 5: darker color at an image's edge |
| 7 | Bug 6: Back button vanishes after Forward |
| 8 | Bug 7: a stale tab crashes after a deploy; one section's crash takes down the app |
| 9 | The share-target gap, the service worker's unstripped fallback copy, and silent unknown addresses |
| 10 | Bug 8: hard-coded domain |
