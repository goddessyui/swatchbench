# Gallery redesign implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle Swatchbench so the user's colors lead every screen, with IBM Plex type, a near-white default ground, a base color strip on Harmony, and a shared palette card with a More menu.

**Architecture:** Almost all work is in `src/styles.css` and the tab components. One new component, `src/components/MoreMenu.tsx`, serves palette cards and Preview. No store or library logic changes except the default ground.

**Tech stack:** React 19, TypeScript, Vite, Zustand, Fontsource, Vitest, Playwright with axe.

**Spec:** `docs/superpowers/specs/2026-11-22-gallery-redesign-design.md`

**Rules for every task**
- Work on branch `gallery-redesign`.
- After each task run `npm run check` (lint and token check, typecheck, unit tests, build, e2e and axe). It must pass before the commit. It takes a few minutes; run it with a 10-minute timeout.
- `scripts/check-tokens.mjs` fails on raw px/rem in `padding`, `margin`, or `gap`, and on any `font-size` that isn't a `--text-*` token. Use tokens (`--s-1` … `--s-9`, `--space-*`).
- End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Fonts, tokens, and the White default ground

**Files:**
- Modify: `package.json`, `src/main.tsx`, `src/styles.css` (tokens, `.display`, `.btn`), `src/state/store.ts:132`, `index.html:2,8`, `src/lib/brandsheet.ts:9-10`, `scripts/og.mjs`
- Regenerate: `src/generated/licenses.ts`, `public/og.png`

- [ ] **Step 1: Swap the font packages**

```bash
npm uninstall @fontsource-variable/geist @fontsource-variable/geist-mono
npm install @fontsource-variable/ibm-plex-sans @fontsource/ibm-plex-mono
ls node_modules/@fontsource-variable/ibm-plex-sans/files | grep latin-wght-normal
ls node_modules/@fontsource/ibm-plex-mono/files | grep "latin-[45]00-normal.woff2"
```

Expected: `ibm-plex-sans-latin-wght-normal.woff2`, `ibm-plex-mono-latin-400-normal.woff2`, `ibm-plex-mono-latin-500-normal.woff2`.

- [ ] **Step 2: Imports in `src/main.tsx`**

Replace the two Geist imports with:

```ts
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
```

Keep both Instrument Serif imports (the Preview sample site and the brand sheet use them).

- [ ] **Step 3: Tokens in `src/styles.css`**

In `:root`:

```css
  --ground-white: #FAFAF9;
```

```css
  /* Type: five sizes; weights 400 (text), 500 (titles, buttons, current tab), 600 (scheme names, headings). */
  --text-title: clamp(1.875rem, 1.25rem + 1.8vw, 2.5rem); /* 30–40px: the page title, one per page */
```

```css
  --body: 'IBM Plex Sans Variable', 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: 'IBM Plex Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace;
```

Replace the `:root[data-ground="white"]` block's values:

```css
:root[data-ground="white"] {
  --ground: var(--ground-white);
  --panel: #F1F1EF;
  --panel-2: #E6E6E3;
  --raised: #FFFFFF;
  --signature: #ECECE9;
  --rule: #E2E2DE;
  --rule-strong: #8A8A86;
}
```

(`--raised` is removed in Task 2.)

Replace `.display` and `.display.small`:

```css
.display { font-weight: 500; font-size: var(--text-title); line-height: 1.05; letter-spacing: -.025em; margin: 0; }
.display.small { font-size: var(--text-heading); letter-spacing: -.01em; margin: 0 0 var(--s-2); }
```

In `.btn` change `font-weight: 600` to `font-weight: 500`. In `.btn.ghost` change `font-weight: 400` to `font-weight: 500`.

Add after `.mono { … }`:

```css
/* Text for screen readers only. */
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
```

Replace the header comment's last line reference with both specs:

```css
   by whitespace and hairlines, not boxes (docs/superpowers/specs/2026-11-13-minimal-redesign-design.md,
   docs/superpowers/specs/2026-11-22-gallery-redesign-design.md). */
```

- [ ] **Step 4: Default ground**

`src/state/store.ts` line 132: `ground: 'light',` becomes `ground: 'white',`.

`index.html`: `<html lang="en" data-ground="light">` becomes `data-ground="white"`, and `<meta name="theme-color" content="#E4E4E2" />` becomes `content="#FAFAF9"`.

- [ ] **Step 5: Brand sheet fonts**

`src/lib/brandsheet.ts` lines 9–10:

```ts
const SANS = '"IBM Plex Sans Variable", "IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", Consolas, monospace';
```

- [ ] **Step 6: OG image script**

In `scripts/og.mjs`:

```js
const PLEX = font('@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2')
const MONO = font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')
```

Replace the two `@font-face` lines:

```css
@font-face { font-family: Plex; src: url('${PLEX}') format('woff2'); font-weight: 100 900; }
@font-face { font-family: PlexMono; src: url('${MONO}') format('woff2'); font-weight: 400; }
```

Then replace every `Geist, sans-serif` with `Plex, sans-serif`, `GeistMono` with `PlexMono`, `background: #E4E4E2` with `background: #FAFAF9`, the `.scheme` border color `#C9C9C6` with `#E2E2DE`, and in `h1` use `font-weight: 500; letter-spacing: -.025em;`. Update the font check near the end: `['Plex', 'PlexMono']`.

Run: `npm run build && node scripts/og.mjs`
Expected: `public/og.png` rewritten; open it and check the fonts are Plex (no serif fallback).

- [ ] **Step 7: Licenses**

Run: `npm run licenses`
Expected: `src/generated/licenses.ts` lists `@fontsource-variable/ibm-plex-sans` and `@fontsource/ibm-plex-mono`, not Geist.

- [ ] **Step 8: Check and commit**

Run: `npm run check` → all green. `src/styles.test.ts` covers the new White ground values.

```bash
git add -A
git commit -m "Type and ground: IBM Plex, 30–40px titles, near-white default ground

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Header and footer

**Files:**
- Modify: `src/components/Header.tsx:79-89`, `src/styles.css` (tokens, header section, forced colors, ≤900px and ≤640px header rules), `src/styles.test.ts`

- [ ] **Step 1: Drop the tab track in `Header.tsx`**

Remove the `<div className="tabs-track">` wrapper and its closing `</div>` so `<nav className="tabs" …>` is a direct child of the header. No other markup changes.

- [ ] **Step 2: Remove `--raised` from tests first**

In `src/styles.test.ts`:
- `CHECKED`: `/^(ground|panel|panel-2|signature|rule-strong|ink|ink-2|ink-3)$/`
- `surfaces`: `['panel', 'panel-2', 'signature', 'rule-strong']`
- Delete the whole `it(\`the current tab's ink passes on --raised …\`)` test.
- Add a replacement test inside the loop: the current tab's underline is `--ink` on `--ground`, already covered by "text passes"; nothing else to add.

- [ ] **Step 3: Remove `--raised` tokens**

Delete `--raised` from `:root`, white, mid, and dark blocks; delete `--raised-shadow` and `--space-track` from `:root`.

- [ ] **Step 4: Header CSS**

Replace `.bar { … }` (both rules) and the "Tabs" block through `.count.bump` with:

```css
.bar {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: stretch; gap: var(--s-6);
  /* Inline padding matches main's column, so the brand starts where the page title starts. */
  padding: 0 max(var(--space-gutter), calc((100% - var(--content-max)) / 2 + var(--space-gutter)));
  min-height: 56px;
  background: color-mix(in srgb, var(--ground) 92%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--rule);
}
.brand { align-self: center; margin-right: auto; }
```

Keep the existing `.brand`, `.brand-name`, `.brand-mark` rules; add `align-self` and `margin-right` to `.brand` as above (merge into the existing rule).

```css
/* Tabs: plain text; the current tab is ink with a 2px underline on the header's bottom edge. */
.tabs { display: flex; gap: var(--s-5); }
.tabs button {
  background: none; border: 0; border-bottom: 2px solid transparent; padding: 0; margin-bottom: -1px;
  color: var(--ink-3); cursor: pointer; white-space: nowrap; font-size: var(--text-ui);
}
.tabs button:hover { color: var(--ink); }
.tabs button[aria-selected="true"] { color: var(--ink); font-weight: 500; border-bottom-color: var(--ink); }
.tabs button:focus-visible { outline-offset: -2px; }
/* Reserve the heavier width so the current tab doesn't shift the others. */
.tab-label { display: inline-grid; }
.tab-label::after { content: attr(data-text); font-weight: 500; height: 0; visibility: hidden; overflow: hidden; }
.count { font-family: var(--mono); font-size: var(--text-mono); font-weight: 400; color: var(--ink-3); margin-left: var(--s-1); display: inline-block; font-variant-numeric: tabular-nums; }
.count.bump { animation: bump .3s ease-out; }
```

Replace `.ground { … }`:

```css
.ground { display: flex; align-items: center; gap: var(--s-2); padding-left: var(--s-5); border-left: 1px solid var(--rule); align-self: center; }
```

In `.ground button, .ground-custom, .ground-toggle i` change `width: 20px; height: 20px;` to `width: 16px; height: 16px;`.

In the forced-colors block, delete the `.tabs-track` line, and replace the current-tab line with:

```css
  .tabs button[aria-selected="true"] { forced-color-adjust: none; background: Highlight; color: HighlightText; border-bottom-color: Highlight; }
```

- [ ] **Step 5: Narrow screens**

In `@media (max-width: 1000px)` keep `.bar { gap: var(--s-4); }`.

In `@media (max-width: 900px)` replace the header rules (from `.bar { flex-wrap… }` through `.tabs::-webkit-scrollbar`) with:

```css
  /* Six tabs don't fit beside the brand: they get their own row and scroll sideways. */
  .bar { flex-wrap: wrap; row-gap: 0; }
  .brand, .ground-wrap { min-height: 52px; }
  .tabs { order: 3; flex-basis: 100%; min-width: 0; overflow-x: auto; scrollbar-width: none; padding-right: var(--s-7); scroll-padding-inline: var(--s-7); }
  .tabs::-webkit-scrollbar { display: none; }
  .tabs button { padding: var(--s-2) 0 var(--s-3); }
```

In `@media (max-width: 640px)` replace the `.ground-toggle { … }` and `.ground-toggle i` rules with:

```css
  /* One dot showing the current background; the name is in the accessible label. */
  .ground-toggle {
    display: grid; place-items: center; min-width: var(--target-touch); min-height: var(--target-touch);
    padding: 0; border: 0; background: none; cursor: pointer; align-self: center;
  }
  .ground-toggle i { width: 24px; height: 24px; }
  .ground-toggle-name { display: none; }
```

and in the `.ground { position: absolute … }` rule add `border-left: 0; padding: var(--s-2) var(--s-3);` (replacing its padding).

In `@media (hover: none) and (pointer: coarse)` the `.tabs button` min-height stays.

- [ ] **Step 6: Check and commit**

Run: `npm run check` → green. Then screenshot Harmony at 1440 × 900 and 390 × 844 (see Task 9, Step 1 for the script) and confirm: underline sits on the header's bottom border; tabs scroll on the phone; the ground dot opens the options.

```bash
git add -A
git commit -m "Header: plain tabs with an underline, ground dots without a capsule

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Shared palette card and the More menu

**Files:**
- Create: `src/components/MoreMenu.tsx`
- Modify: `src/components/PaletteCard.tsx`, `src/styles.css` (palette cards section, `.card` hairline rule), `e2e/app.spec.ts`

- [ ] **Step 1: Write the failing e2e tests**

In `e2e/app.spec.ts`, change the helper on line 17:

```ts
const cardHexes = (page: Page, scope: string) => page.locator(`${scope} .card`).first().locator('.chip-hex').allTextContents()
```

Replace every other `.locator('.hexes span')` with `.locator('.chip-hex')` (lines 25, 32, 90, 130, 134, 216 as `#savedCards .card .chip-hex`, 267).

In the "art-app swatch files" test replace the Export click with:

```ts
  const card = page.locator('#schemeCards .card').first()
  await card.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
```

Add a new test after it:

```ts
test('the More menu works by keyboard', async ({ page, errors }) => {
  await page.goto('/')
  const more = page.locator('#schemeCards .card').first().getByRole('button', { name: 'More' })
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Export' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Tints & shades' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Export' })).toBeFocused()
  await expect(page.getByText(/^Harmony score [+-]\d\.\d\d$/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(more).toBeFocused()
  void errors
})
```

Run: `npm run build && npx playwright test -g "More menu|swatch files|harmony schemes follow"`
Expected: FAIL (no `.chip-hex` text at rest is fine, but no More button and no menu).

- [ ] **Step 2: Create `src/components/MoreMenu.tsx`**

```tsx
/* A text button that opens a small menu (ARIA menu button pattern): Enter, Space or ArrowDown
   opens it with the first item focused; arrows, Home and End move; Escape closes and returns
   focus to the button; Tab or a click outside closes it. An optional note sits under the items. */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface MoreItem { label: string; onSelect: () => void; title?: string; id?: string }

export function MoreMenu({ items, note, label = 'More' }: { items: MoreItem[]; note?: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    pop.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const close = () => { setOpen(false); btn.current?.focus() }
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const els = [...(pop.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const i = els.indexOf(document.activeElement as HTMLElement)
    const next = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: els.length - 1 } as Record<string, number>)[e.key]
    if (next === undefined) return
    e.preventDefault()
    els[(next + els.length) % els.length]?.focus()
  }

  return (
    <div className="more">
      <button ref={btn} className="btn tiny ghost" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(o => !o)}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }}>{label}</button>
      {open && (
        <div className="menu-pop" ref={pop} onKeyDown={onMenuKey}>
          <div role="menu" id={id} aria-label={label}>
            {items.map(it => (
              <button key={it.label} id={it.id} role="menuitem" tabIndex={-1} title={it.title}
                onClick={() => { close(); it.onSelect() }}>{it.label}</button>
            ))}
          </div>
          {note && <p className="menu-note">{note}</p>}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Rewrite the card's strip, head, and actions in `PaletteCard.tsx`**

Add `import { MoreMenu } from './MoreMenu'`.

`ChipProps` gains `share?: number`. In `Chip`, merge the share into the style and replace the `chip-hex` span:

```tsx
      style={{ background: shown, color: Color.bestText(shown), ['--chip-bg' as string]: shown, ...(share !== undefined ? { flexGrow: share } : null) }}
```

```tsx
      <span className="chip-label">
        <span className="chip-hex">{copied ? 'Copied ✓' : shown}</span>
        {share !== undefined && <span className="chip-share">{Math.round(share * 100)}%</span>}
      </span>
```

Delete the `PropBar` component (nothing else imports it).

In `PaletteCard`, compute `const shares = showProps ? Theory.proportions(pal.colors) : undefined` and replace the returned JSX with:

```tsx
    <article className="card" onMouseEnter={onActivate} onFocus={onActivate}>
      <div className="strip" title={shares ? "Widths show suggested areas, after Itten's contrast of extension" : undefined}>
        {pal.colors.map((hex, i) => (
          <Chip key={i} hex={hex} share={shares?.[i]} locked={!!pal.locked[i]} lockable={lockable} onEdit={h => edit(i, h)} onToggleLock={() => toggleLock(i)} />
        ))}
      </div>
      {shares && <p className="sr-only">Suggested area: {shares.map(v => Math.round(v * 100) + '%').join(', ')}</p>}
      <div className="card-top">
        <div className="card-head">
          {typeof title === 'string' ? <h2 className="card-title">{title}</h2> : title}
          <span className="score" title="Ou & Luo (2006) pair harmony, lowered for colors more saturated than the palette calls for. Labels are calibrated on 10,743 palettes rated by people (O’Donovan et al., 2011).">
            {Theory.harmonyLabel(ch)}
          </span>
          <div className="actions">
            <button className="btn tiny ghost" onClick={() => savePalette(pal.colors, name)}>Save</button>
            <button className="btn tiny ghost" onClick={() => openPreview(pal.colors)}>Preview</button>
            {lockable && (
              <button className="btn tiny ghost" onClick={nLocked === pal.colors.length ? () => showToast('All colors are locked. Unlock one to reroll it.') : reroll}
                title={nLocked ? `Keeps the ${nLocked} locked color${nLocked > 1 ? 's' : ''}` : 'Lock colors you like first to keep them'}>
                {nLocked ? 'Reroll unlocked' : 'Reroll'}
              </button>
            )}
            {actions}
            <MoreMenu
              items={[
                { label: 'Export', onSelect: () => set({ exportDialog: { colors: [...pal.colors], name } }) },
                { label: 'Tints & shades', title: 'Tint and shade scales (50 to 950) for each color', onSelect: () => {
                  const colors = [...new Set(pal.colors)]
                  set({ scalesDialog: { colors, names: colors.map((_, i) => 'color-' + (i + 1)) } })
                } },
              ]}
              note={<>Harmony score {(ch >= 0 ? '+' : '') + ch.toFixed(2)}</>} />
          </div>
        </div>
        {meta}
        {blurb && <p className="card-blurb">{pal.edited ? blurb + ' (edited)' : blurb}</p>}
      </div>
      {showPad && <PadBars colors={pal.colors} />}
    </article>
```

Update the file's top comment: "harmony label, color strip with values inside and copy/edit/lock tools, optional emotion bars, and actions (Export and Tints & shades under More)."

- [ ] **Step 4: Card CSS**

Add a token in `:root` after `--ground-dot`:

```css
  --strip-h: 168px;                   /* palette strips; 132px on phones */
```

Change `.card, .report, .entry { border-top… }` to `.report, .entry { … }` (cards lose the hairline; whitespace separates them).

Replace the palette-card rules from `.card { display: grid…` through `.chip:hover .chip-hex, …{ opacity: 1; }` and the `.hexes`, `.hexes span`, `.prop-group`, `.prop-label`, `.score`, `.score b`, `.actions` rules with:

```css
.card { display: grid; gap: var(--s-3); grid-template-columns: minmax(0, 1fr); min-width: 0; align-content: start; }
.card-head { display: flex; align-items: baseline; gap: var(--s-1) var(--s-3); flex-wrap: wrap; }
.card-title { font-weight: 600; font-size: var(--text-body); margin: 0; }
.card-top { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-label); }
.card-blurb { font-size: var(--text-ui); color: var(--ink-2); margin: 0; max-width: 60ch; }
.score { font-size: var(--text-ui); color: var(--ink-3); white-space: nowrap; }
.card-head .actions { margin-left: auto; }
.actions { display: flex; align-items: baseline; gap: var(--s-2) var(--s-4); flex-wrap: wrap; }
.actions .btn.ghost { text-decoration-color: transparent; }
.actions .btn.ghost:hover { text-decoration-color: currentColor; }
/* contain keeps the hover resize of a chip from relaying out the whole card grid. */
.strip { display: flex; height: var(--strip-h); border-radius: var(--chip-r); overflow: hidden; contain: strict; }
.chip {
  flex: 1; position: relative; cursor: pointer; min-width: 0;
  display: flex; flex-direction: column; justify-content: space-between; transition: flex-grow .25s cubic-bezier(.2, .7, .2, 1), background-color .2s ease-out, color .2s ease-out;
}
.chip:hover, .chip:focus-within { flex-grow: 1.7; }
.chip:focus-visible { outline-offset: -3px; }
.chip-label { display: grid; padding: var(--s-2); font-family: var(--mono); font-size: var(--text-mono); line-height: 1.35; white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
.chip-share { opacity: .8; }
.chip-tools { display: flex; flex-wrap: wrap; gap: var(--s-1); padding: var(--s-1); opacity: 0; transition: opacity .15s; }
.chip:hover .chip-tools, .chip:focus-within .chip-tools { opacity: 1; }
.chip.copied .chip-hex { animation: fade .18s ease-out; }
```

Delete the `.prop` rules but keep `.balance` (Preview uses it):

```css
.balance { display: flex; overflow: hidden; height: 26px; border-radius: var(--chip-r); }
.balance i { display: block; height: 100%; }
```

Add the menu styles after the palette-card rules:

```css
/* More menu: a floating layer, so it gets --panel and --shadow. */
.more { position: relative; }
.menu-pop { position: absolute; right: 0; top: calc(100% + var(--s-1)); z-index: 30; min-width: 200px; background: var(--panel); border-radius: var(--r); box-shadow: var(--shadow); padding: var(--s-1); animation: fade .12s ease-out; }
.menu-pop [role="menu"] { display: grid; }
.menu-pop [role="menuitem"] { text-align: left; background: none; border: 0; border-radius: var(--chip-r); padding: var(--s-2) var(--s-3); cursor: pointer; font-size: var(--text-ui); color: var(--ink); white-space: nowrap; }
.menu-pop [role="menuitem"]:hover { background: var(--panel-2); }
.menu-pop [role="menuitem"]:focus-visible { outline-offset: -2px; }
.menu-note { margin: var(--s-1) 0 0; padding: var(--s-2) var(--s-3) var(--s-1); border-top: 1px solid var(--rule); font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-3); }
```

In `@media (max-width: 640px)` replace `.strip { height: 96px; }` with `:root { --strip-h: 132px; }`. Delete the `@media (max-width: 380px)` `.hexes` block. In `@media (hover: none)` change `.chip-tools, .chip-hex, .pv-swatch button` to `.chip-tools, .pv-swatch button`.

- [ ] **Step 5: Run the tests**

Run: `npm run build && npx playwright test -g "More menu|swatch files|harmony schemes follow|copied swatch"`
Expected: PASS.

- [ ] **Step 6: Check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Palette card: colors first, values inside, Export and shades under More

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Harmony and the base color strip

**Files:**
- Modify: `src/tabs/HarmonyTab.tsx`, `src/styles.css` (Harmony section and its responsive rules), `e2e/app.spec.ts`

- [ ] **Step 1: Write the failing phone test**

Add to `e2e/app.spec.ts`:

```ts
test('the first scheme shows on the first screen of a phone @phone', async ({ page, errors }) => {
  await page.goto('/')
  const box = await page.locator('#schemeCards .card .strip').first().boundingBox()
  expect(box!.y + 40, 'first strip starts on screen').toBeLessThan(page.viewportSize()!.height)
  void errors
})
```

Run: `npm run build && npx playwright test --project=phone -g "first screen"`
Expected: FAIL (the strip starts about two screens down).

- [ ] **Step 2: Wheel at its smaller size**

In `Wheel`, change the canvas to `width={256} height={256}` and the geometry and marks:

```ts
    const W = wheel.width, c = W / 2, rOut = W / 2 - 8, rIn = rOut - 30
```

```ts
    ctx.beginPath(); ctx.arc(c, c, rIn - 12, 0, Math.PI * 2); ctx.fillStyle = base; ctx.fill()
```

```ts
      ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([])
```

```ts
      ctx.beginPath(); ctx.arc(p.x, p.y, p.isBase ? 11 : 8, 0, Math.PI * 2)
      ctx.fillStyle = p.hex; ctx.fill()
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke()
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke()
```

Replace the caption paragraph with a hidden description, and point the canvas at it (`aria-describedby="wheelHint"` and `title="Drag the ring, or use the arrow keys, to change hue"` on the `<canvas>`):

```tsx
      <p className="sr-only" id="wheelHint">{schemeName} · {Theory.MODELS[model]}. Drag the ring, or use the arrow keys, to change hue.</p>
```

- [ ] **Step 3: The strip markup**

In `HarmonyTab`, add `const [moreValues, setMoreValues] = useState(false)` and replace everything from `<div className="harmony-grid">` to its closing `</div>` with:

```tsx
      <div className="base-strip">
        <label className="base-chip" style={{ background: base }}>
          <ColorInput value={base} label="Pick a base color" onDraft={setBase} onCommit={setBase} />
        </label>
        <div className="base-hex">
          <label className="field">
            <span className="sr-only">Hex</span>
            <input className="mono" value={hexDraft ?? base} spellCheck={false} autoComplete="off"
              aria-invalid={hexInvalid || undefined} aria-describedby={hexInvalid ? 'hexHint' : undefined}
              onChange={e => { setHexDraft(e.target.value); setHexInvalid(false); const h = typedHex(e.target.value, false); if (h) set({ base: h }) }}
              onKeyDown={e => { if (e.key === 'Enter') finishHex() }}
              onBlur={finishHex} />
          </label>
          <button className="btn ghost" onClick={() => setBase(Color.oklchToHex(0.45 + Math.random() * 0.35, 0.06 + Math.random() * 0.14, Math.random() * 360))}>Random</button>
        </div>
        <dl className="readout mono" id="baseValues" data-open={moreValues}>
          <div className="extra"><dt>RGB</dt><dd>{[r, g, b].map(v => Math.round(v * 255)).join(' ')}</dd></div>
          <div><dt>OKLCH</dt><dd>{(ok.L * 100).toFixed(1)}% {ok.C.toFixed(3)} {Math.round(ok.H)}°</dd></div>
          <div><dt>On white</dt><dd>{Color.contrast(base, '#FFFFFF').toFixed(2)}:1</dd></div>
          <div className="extra"><dt>HSL</dt><dd>{Math.round(hsl.h)}° {pct(hsl.s)} {pct(hsl.l)}</dd></div>
          <div className="extra"><dt>On black</dt><dd>{Color.contrast(base, '#000000').toFixed(2)}:1</dd></div>
        </dl>
        <button className="btn tiny ghost more-values" aria-expanded={moreValues} aria-controls="baseValues" onClick={() => setMoreValues(o => !o)}>
          {moreValues ? 'Fewer values' : 'More values'}
        </button>
        <Wheel colors={focused.colors} base={base} model={model} schemeName={focused.s.name} onHue={onHue} />
      </div>
      <p className="hint" id="hexHint" hidden={!hexInvalid}>Use 3 or 6 hex digits, like #2F6FB0.</p>
      <div className="base-opts">
        <label className="field inline">
          <span>Wheel</span>
          <select value={model} onChange={e => set({ model: e.target.value as ModelId })}>
            {Object.entries(Theory.MODELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="check" title="Hues at one lightness have no light–dark contrast, which lowers harmony in the studies. Turn this off to see the pure scheme.">
          <input type="checkbox" checked={vary} onChange={e => set({ vary: e.target.checked })} />
          <span>Vary lightness</span>
        </label>
        <p className="hint">{MODEL_HINTS[model]}</p>
      </div>
      <div className="cards two" id="schemeCards">
        {schemes.map(({ s, colors }) => (
          <SchemeCard key={s.id} name={s.name} blurb={s.blurb} colors={colors} base={base} onFocus={() => { if (focusScheme !== s.id) set({ focusScheme: s.id }) }} />
        ))}
      </div>
```

The e2e tests find the hex field with `getByLabel('Hex', { exact: true })`; the `sr-only` span keeps that label.

- [ ] **Step 4: Harmony CSS**

Replace the whole Harmony section (`.harmony-grid` through `.wheel-caption`) with:

```css
/* ========== Harmony ========== */
/* The base color strip: swatch, hex, values, and wheel in one row under the title. */
.base-strip { display: flex; align-items: center; gap: var(--s-4) var(--s-6); flex-wrap: wrap; }
.base-chip { position: relative; display: block; width: 64px; height: 64px; flex: none; border-radius: var(--r); cursor: pointer; box-shadow: var(--swatch-edge); overflow: hidden; }
.base-hex { display: flex; align-items: center; gap: var(--s-4); }
.base-hex input { width: 8.5em; }
.readout { display: grid; grid-template-columns: repeat(3, auto auto); gap: var(--s-1) var(--s-3); margin: 0; font-size: var(--text-mono); color: var(--ink); }
.readout div { display: contents; }
.readout dt { color: var(--ink-3); }
.readout dd { margin: 0 var(--s-4) 0 0; white-space: nowrap; }
.more-values { display: none; }
.wheel-wrap { margin-left: auto; display: grid; }
#wheel { width: 128px; height: 128px; cursor: grab; touch-action: none; }
#wheel:active { cursor: grabbing; }
#wheel:focus-visible { outline-offset: 4px; border-radius: 50%; }
.base-opts { display: flex; align-items: center; gap: var(--s-2) var(--s-6); flex-wrap: wrap; margin-top: var(--s-4); padding-bottom: var(--space-field); margin-bottom: var(--space-field); border-bottom: 1px solid var(--rule); }
.base-opts .hint { margin: 0; flex: 1 1 320px; }
```

Add grid variants after `.cards { … }`:

```css
.cards.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.cards.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@media (max-width: 1100px) { .cards.three { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 900px) { .cards.two, .cards.three { grid-template-columns: minmax(0, 1fr); } }
```

Delete from the responsive section: `.harmony-grid …` and `.base { position: static; }` (≤900px), the whole tablet block `@media (min-width: 641px) and (max-width: 900px)`, and `.base-chip { height: 96px; }` (≤640px). Add to `@media (max-width: 640px)`:

```css
  .base-strip { gap: var(--s-3) var(--s-4); }
  .base-chip { width: 48px; height: 48px; }
  .base-hex input { width: 7.5em; }
  #wheel { width: 96px; height: 96px; }
  .readout { order: 5; flex-basis: 100%; grid-template-columns: repeat(2, auto auto); }
  .readout:not([data-open="true"]) .extra { display: none; }
  .more-values { display: inline-flex; order: 6; }
```

- [ ] **Step 5: Run the tests**

Run: `npm run build && npx playwright test -g "first screen|hex field|harmony schemes|keyboard"`
Expected: PASS on desktop and phone.

- [ ] **Step 6: Check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Harmony: base color strip under the title, schemes in two columns

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Mood

**Files:**
- Modify: `src/tabs/MoodTab.tsx:88-126`, `src/styles.css` (Mood section)

- [ ] **Step 1: Markup**

Replace the returned JSX with:

```tsx
    <section className="panel" id="tab-mood">
      <header className="page-head">
        <h1 className="display">What should it feel like?</h1>
        <div className="mood-list" role="radiogroup" aria-label="Mood">
          {Moods.MOODS.map(m => (
            <button key={m.id} className="pill" role="radio" aria-checked={m.id === mood} onClick={() => set({ mood: m.id, seed: 1 })}>
              <span className="mood-dots" aria-hidden="true">{dots[m.id].map((c, i) => <i key={i} style={{ background: c }} />)}</span>
              {m.name}
            </button>
          ))}
        </div>
      </header>
      <div className="tool-row">
        <button className="btn" id="shuffleMood" onClick={shuffle} aria-keyshortcuts="Space">Shuffle</button>
        <span className="hint shortcut-hint">or press <kbd>Space</kbd></span>
        <label className="check">
          <input type="checkbox" checked={anchorOn} onChange={e => set({ anchor: e.target.checked })} />
          <span>Build around my color</span>
          <span className="mini-chip" style={{ background: base }} />
        </label>
      </div>
      <div className="cards three" id="moodCards">
        {(moodPals ?? []).map((pal, i) => (
          <PaletteCard key={`${mood}-${seed}-${i}`} allowChroma={Math.max(current.c[1], current.accent?.c[1] ?? 0)} title={`${current.name} ${i + 1}`} name={current.name} blurb={`Structure: ${schemeName(pal.scheme)}.`}
            pal={pal} showPad onChange={p => updatePal(i, p)} undoKey={moodGenNow}
            onReroll={p => Moods.reroll(mood, p.colors, p.locked, { seed: seed * 997 + i * 31 + ++rerolls.current, anchor })}
            actions={<button className="btn tiny ghost" onClick={() => set({ base: pal.colors[0], tab: 'harmony' })}>Use first color as base</button>} />
        ))}
      </div>
      <section className="why" aria-labelledby="whyTitle">
        <h2 className="label" id="whyTitle">Why these colors</h2>
        <p><strong>{current.name}. </strong>{current.why}</p>
        <p className="srcs">Sources: {current.src.map(id => {
          const entry = LIBRARY.find(x => x.id === id)
          return entry ? <button key={id} className="link" onClick={() => onShowEntry(id)}>{entry.title}</button> : null
        })}</p>
      </section>
    </section>
```

- [ ] **Step 2: CSS**

Replace the Mood section with:

```css
/* ========== Mood ========== */
.mood-list { display: flex; flex-wrap: wrap; gap: var(--s-1) var(--s-2); }
.mood-list .pill { border-color: transparent; border-radius: 999px; padding: var(--s-2) var(--s-3) var(--s-2) var(--s-2); color: var(--ink-2); }
.mood-list .pill:hover { border-color: transparent; background: var(--panel-2); color: var(--ink); }
/* A three-color mini strip before each name. */
.mood-dots { display: inline-flex; border-radius: 3px; overflow: hidden; box-shadow: var(--swatch-edge); }
.mood-dots i { width: 8px; height: 14px; }
.tool-row { display: flex; gap: var(--s-4); align-items: center; flex-wrap: wrap; padding-bottom: var(--space-field); margin-bottom: var(--space-field); border-bottom: 1px solid var(--rule); }
.tool-row .check { margin-left: var(--s-4); }
/* The research note sits after the palettes it explains. */
.why { margin-top: var(--space-cards); padding-top: var(--s-5); border-top: 1px solid var(--rule); max-width: 68ch; font-size: var(--text-ui); color: var(--ink-2); }
.why .label { margin-bottom: var(--s-2); }
.why p { margin: 0 0 var(--s-2); }
.srcs .link { margin-right: var(--s-4); color: var(--ink); }
```

In forced-colors mode the pill border becomes visible again on its own; no extra rule.

- [ ] **Step 3: Check and commit**

Run: `npm run check` → green (the Space-shuffle and mood tests cover the moved controls).

```bash
git add -A
git commit -m "Mood: borderless mood chips, palettes before the research note

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Image and Saved

**Files:**
- Modify: `src/tabs/ImageTab.tsx:204-206, 236-249, 278`, `src/tabs/SavedTab.tsx:70-102`, `src/styles.css`

- [ ] **Step 1: Image page head and empty states**

Replace the Image `<header className="page-head">…</header>` with:

```tsx
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">Colors from an image</h1>
          <p className="lede">Your image stays on this device. Nothing is uploaded.</p>
        </hgroup>
      </header>
```

In `drop-empty`, replace the `shortcut-hint` paragraph and delete the "The image stays on your device" hint:

```tsx
                <p className="shortcut-hint">Or paste a screenshot with <Keys keys={KEYS.paste} />.</p>
```

Replace `{!image && <p className="hint">Add an image to extract its palette.</p>}` with:

```tsx
          {!image && <>
            <div className="ghost-strip" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</div>
            <p className="hint">Its palette will appear here.</p>
          </>}
```

- [ ] **Step 2: Saved head and empty state**

Replace the Saved `<header>` and cards with:

```tsx
      <header className="page-head">
        <div className="page-head-row">
          <hgroup className="page-title">
            <h1 className="display">Saved palettes</h1>
            <p className="lede">They live in this browser only. Clearing your browsing data removes them, so back them up now and then.</p>
          </hgroup>
          <div className="saved-tools">
            <label className="field inline search">
              <span className="sr-only">Search</span>
              <input type="search" id="savedSearch" placeholder="Name, tag, or hex" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            <button className="btn ghost" onClick={saved.length ? backup : () => showToast('Nothing to back up yet. Save a palette first.')}>Back up all</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>Restore from backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Backup file"
              onChange={e => { restore(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>
      </header>
      {allTags.length > 0 && (
        <div className="tag-filter" id="tagFilter">
          <button className="pill" aria-pressed={!activeTag} onClick={() => setTag(null)}>All</button>
          {allTags.map(t => <button key={t} className="pill" aria-pressed={activeTag === t} onClick={() => setTag(activeTag === t ? null : t)}>#{t}</button>)}
        </div>
      )}
      {!saved.length && (
        <div className="empty-saved">
          <div className="ghost-row" aria-hidden="true">
            {[4, 3, 5].map((n, k) => <div className="ghost-strip" key={k}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>)}
          </div>
          <p className="empty">Nothing saved yet. Press <b>Save</b> on any palette in Harmony, Mood, Image, or Preview.</p>
        </div>
      )}
      <div className="cards three" id="savedCards">
        {saved.length > 0 && !list.length && <p className="empty">No saved palettes match. Try a different name, tag, or hex code.</p>}
        {list.map(s => <SavedCard key={s.id} s={s} />)}
      </div>
```

Search an e2e test for `'No saved palettes yet'` and update it to `'Nothing saved yet'` if present.

- [ ] **Step 3: CSS**

Add to the Image section:

```css
/* Where a palette will land, before there is one: same height as a real strip. */
.ghost-strip { display: flex; gap: var(--space-hairline); height: var(--strip-h); border-radius: var(--chip-r); overflow: hidden; }
.ghost-strip i { flex: 1; background: var(--panel-2); }
```

Add to the Saved section:

```css
.ghost-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-columns); }
.ghost-row .ghost-strip { height: 100px; }
.empty-saved .empty { padding: var(--s-4) 0 0; color: var(--ink); }
.empty-saved .empty b { font-weight: 500; }
```

In `@media (max-width: 640px)` add `.ghost-row { grid-template-columns: minmax(0, 1fr); } .ghost-row .ghost-strip + .ghost-strip { display: none; }`.

- [ ] **Step 4: Check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Image and Saved: privacy line up top, placeholder strips for empty states

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Preview controls and contrast check

**Files:**
- Modify: `src/tabs/PreviewTab.tsx:66-173`, `src/styles.css` (Preview controls section, ≤640px Preview rules), `e2e/app.spec.ts:165-168`

- [ ] **Step 1: Update the e2e test first**

Lines 165 and 168 click `#pvScales` and `#pvSheet`. Before each, open the menu:

```ts
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('#pvScales').click()
```

```ts
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('#pvSheet').click()
```

Search the file for `#pvShare` and add the same line before it if present.

- [ ] **Step 2: Toolbar and roles markup**

Add `import { MoreMenu } from '../components/MoreMenu'`. Replace `<div className="preview-controls">…</div>` and `<div className="roles">…</div>` with:

```tsx
      <div className="preview-controls">
        <div className="pv-palette">
          {p.colors.map((hex, i) => (
            <label key={i} className="pv-swatch" style={{ background: hex }} title={hex + '. Click to change'}>
              <ColorInput value={hex} label={'Change color ' + (i + 1)}
                onDraft={h => draftColor(i, h)} onCommit={h => { draftColor(i, h); drag.current = null }} />
              {p.colors.length > 2 && (
                <button aria-label={'Remove ' + hex} onClick={e => { e.preventDefault(); edit('removing ' + hex, { ...p, colors: p.colors.filter((_, k) => k !== i), overrides: {} }) }}>×</button>
              )}
            </label>
          ))}
          {p.colors.length < 6 && (
            <button className="pv-add" title="Add a color" aria-label="Add a color"
              onClick={() => edit('adding a color', { ...p, colors: [...p.colors, Theory.rotate(p.colors[0], 180, 'ryb')] })}>+</button>
          )}
        </div>
        <div className="seg" id="layoutSeg" role="group" aria-label="Layout">
          {LAYOUTS.map(([id, label]) => <button key={id} data-layout={id} aria-pressed={p.layout === id} onClick={() => setPreview({ layout: id })}>{label}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map(t => (
            <button key={t} data-theme={t} aria-pressed={p.theme === t}
              onClick={() => { if (p.theme !== t) edit('theme switch', { ...p, theme: t, overrides: {} }) }}>{t === 'light' ? 'Light' : 'Dark'}</button>
          ))}
        </div>
        <label className="field inline">
          <span>Simulate</span>
          <select value={p.cvd} onChange={e => setPreview({ cvd: e.target.value as CvdId })}>
            {CVDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <div className="pv-actions">
          <button className="btn" id="pvSave" onClick={() => savePalette(p.colors, 'From preview')}>Save palette</button>
          <MoreMenu items={[
            { label: 'Tints & shades', id: 'pvScales', onSelect: () => {
              const brand = ([['primary', roles.primary], ['secondary', roles.secondary], ['accent', roles.accent]] as const)
                .filter((x, i, a) => a.findIndex(y => y[1] === x[1]) === i)
              set({ scalesDialog: { colors: brand.map(b => b[1]), names: brand.map(b => b[0]) } })
            } },
            { label: 'Brand sheet', id: 'pvSheet', onSelect: () => set({ sheetOpen: true }) },
            { label: 'Copy link', id: 'pvShare', onSelect: () => copyShareLink(p.colors) },
          ]} />
        </div>
      </div>

      <div className="roles">
        {ROLES.map(([key, label]) => {
          const options = [...new Set([...p.colors, auto[key], roles[key]])]
          return (
            <label className="role" key={key}>
              <i style={{ background: roles[key] }} />{label}<span className="mono role-hex">{roles[key]}</span>
              <select className="role-select" aria-label={label + ' color'} value={roles[key]}
                onChange={e => edit(label.toLowerCase() + ' change', { ...p, overrides: { ...p.overrides, [key]: e.target.value } })}>
                {options.map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
          )
        })}
      </div>
```

- [ ] **Step 3: Contrast check markup**

Under `report-head`, add `<p className="hint report-sub">WCAG ratio and APCA Lc for each pairing</p>`. Change `<h2 className="label">Contrast check</h2>` to keep its text. In each row, replace `<span className="badge">{lvl}</span>` with `<span className="grade">{lvl}</span>`.

- [ ] **Step 4: CSS**

Replace `.preview-controls` through `.role i` with:

```css
.preview-controls { display: flex; gap: var(--s-4); flex-wrap: wrap; align-items: center; margin-bottom: var(--s-4); }
.pv-palette { display: flex; gap: var(--s-2); flex-wrap: wrap; margin-right: var(--s-2); }
.pv-swatch { position: relative; width: 40px; height: 40px; border-radius: var(--chip-r); box-shadow: var(--swatch-edge); overflow: hidden; }
.pv-swatch button { position: absolute; top: 0; right: 0; width: 20px; height: 20px; border-radius: 0 0 0 var(--chip-r); border: 0; font-size: var(--text-ui); line-height: 20px; padding: 0; cursor: pointer; background: rgba(0,0,0,.6); color: #fff; opacity: 0; }
.pv-swatch:hover button, .pv-swatch button:focus-visible { opacity: 1; }
.pv-add { width: 40px; height: 40px; border-radius: var(--chip-r); border: 1px dashed var(--rule-strong); background: transparent; cursor: pointer; font-size: var(--text-heading); color: var(--ink-3); }
.pv-actions { display: flex; align-items: center; gap: var(--s-4); margin-left: auto; }
/* Roles: pills with the native select stretched invisibly over each one. */
.roles { display: flex; flex-wrap: wrap; gap: var(--s-2); padding-bottom: var(--s-5); margin-bottom: var(--space-field); border-bottom: 1px solid var(--rule); }
.role { position: relative; display: inline-flex; align-items: center; gap: var(--s-2); border: 1px solid var(--rule-strong); border-radius: 999px; padding: var(--s-1) var(--s-3) var(--s-1) var(--s-1); font-size: var(--text-ui); color: var(--ink); cursor: pointer; }
.role:hover { border-color: var(--ink); }
.role:focus-within { outline: 2px solid var(--focus); outline-offset: 2px; }
.role i { width: 22px; height: 22px; border-radius: 50%; box-shadow: var(--swatch-edge); }
.role-hex { font-size: var(--text-mono); color: var(--ink-3); }
.role-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
```

Replace `.contrast .lc` and `.badge`:

```css
.contrast .lc { color: var(--ink-3); }
.contrast .lc::before { content: " · "; }
.grade { font-family: var(--body); font-weight: 500; }
.report-sub { margin: 0 0 var(--s-2); }
```

Change `.contrast td:nth-child(3) { white-space: nowrap; }` to keep, and right-align the grade column: `.contrast td:last-child { padding-right: 0; text-align: right; }`.

In `@media (max-width: 640px)` delete `.pv-opts …` rules (three lines) and add:

```css
  .pv-actions { margin-left: 0; flex-basis: 100%; }
  .preview-controls .field.inline { flex: 1 1 100%; min-width: 0; }
  .preview-controls select { width: 100%; }
```

Keep `#layoutSeg` rules. In the touch block replace `.pv-swatch button { width: 28px; … }` (keep) and add `.role { min-height: var(--target-touch); }`. In the iOS font-size line replace `.role select` with `.role-select`.

- [ ] **Step 5: Check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Preview: one toolbar row, role pills, plain contrast grades

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Theory, dialogs, toast, info pages

**Files:**
- Modify: `src/tabs/TheoryTab.tsx`, `src/styles.css` (shared fills rule, Theory section)

- [ ] **Step 1: Evidence meter and filter tabs**

In `TheoryTab.tsx` add:

```tsx
const EV_STEPS: Record<Evidence, number> = { standard: 4, empirical: 3, mixed: 2, heuristic: 1 }
const Ev = ({ ev }: { ev: Evidence }) => (
  <span className="ev">
    <span className="ev-meter" aria-hidden="true">{[1, 2, 3, 4].map(n => <i key={n} data-on={n <= EV_STEPS[ev]} />)}</span>
    {EV_LABEL[ev]}
  </span>
)
```

Use `<Ev ev={ev} />` in the legend and `<Ev ev={e.evidence} />` in each entry, replacing the `<span className={'ev ' + …}>` elements. Change the filter wrapper from `className="seg"` to `className="filter-tabs"` (keep `role="group"` and `aria-pressed`). Replace `<p className="use"><b>In this app: </b>{e.use}</p>` with `<p className="use"><span className="sr-only">In this app: </span>{e.use}</p>`.

- [ ] **Step 2: CSS**

In the shared "Selected or primary" rule, remove `, .ev.standard`.

Replace the Theory section with:

```css
/* ========== Theory ========== */
.legend { display: flex; flex-wrap: wrap; gap: var(--s-2) var(--s-6); align-items: center; font-size: var(--text-ui); color: var(--ink-3); }
.legend-item { display: inline-flex; align-items: center; gap: var(--s-2); }
/* Evidence: a four-step meter and the word. */
.ev { display: inline-flex; align-items: center; gap: var(--s-2); font-size: var(--text-mono); color: var(--ink-2); }
.ev-meter { display: inline-flex; gap: var(--space-hairline); }
.ev-meter i { width: 10px; height: 10px; border-radius: 2px; background: var(--panel-2); }
.ev-meter i[data-on="true"] { background: var(--ink); }
@media (forced-colors: active) { .ev-meter i { forced-color-adjust: none; background: Canvas; border: 1px solid CanvasText; } .ev-meter i[data-on="true"] { background: CanvasText; } }
/* Filters look like the header tabs. */
.filter-tabs { display: flex; gap: var(--s-5); border-bottom: 1px solid var(--rule); overflow-x: auto; scrollbar-width: none; }
.filter-tabs button { background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: var(--s-2) 0; color: var(--ink-3); cursor: pointer; font-size: var(--text-ui); white-space: nowrap; }
.filter-tabs button:hover { color: var(--ink); }
.filter-tabs button[aria-pressed="true"] { color: var(--ink); font-weight: 500; border-bottom-color: var(--ink); }
.theory-list { columns: 2 420px; column-gap: var(--s-7); }
.entry { break-inside: avoid; margin-bottom: var(--space-cards); font-size: var(--text-ui); }
.entry.flash { outline: 2px solid var(--ink); outline-offset: 3px; }
.entry-meta { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); margin-bottom: var(--s-2); }
.entry-year { font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-3); }
.entry h2 { font-weight: 500; font-size: var(--text-heading); line-height: 1.2; letter-spacing: -.01em; margin: 0 0 var(--s-1); }
.entry .who { color: var(--ink-3); margin: 0 0 var(--s-3); }
.entry p { margin: 0 0 var(--s-3); color: var(--ink-2); max-width: 62ch; }
.entry .use { color: var(--ink); border-left: 2px solid var(--ink); padding-left: var(--s-3); margin: 0; }
```

Dialog titles: in `dialog .label` add `font-weight: 500;`. In `.info-page h2` change `font-weight: 600` to `500`. Nothing else in dialogs, toast, or info pages changes; they inherit Plex.

- [ ] **Step 3: Check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Theory: evidence meter, underlined filters, two columns

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Responsive pass, brief, and release

**Files:**
- Modify: `src/styles.css` (only if the screenshots show problems), `docs/project-brief.md` §6 and §9

- [ ] **Step 1: Screenshots**

Write this to the session scratchpad as `shots.mjs` (not in the repo), serve the build with `node scripts/serve.mjs 4190`, copy the script into the repo root temporarily to run it (it imports `@playwright/test` from `node_modules`), then delete it:

```js
import { chromium } from '@playwright/test'
const out = process.argv[2]
const b = await chromium.launch({ channel: 'chrome' })
for (const [name, vp] of [['desk', { width: 1440, height: 900 }], ['tablet', { width: 768, height: 1024 }], ['phone', { width: 390, height: 844 }]]) {
  const p = await b.newPage({ viewport: vp })
  for (const t of ['harmony', 'mood', 'image', 'preview/2F6FB0-E59A3A-7FA7D6', 'saved', 'theory']) {
    await p.goto('http://localhost:4190/#' + t)
    await p.waitForTimeout(700)
    await p.screenshot({ path: `${out}/${name}-${t.split('/')[0]}.png` })
  }
}
const d = await b.newPage({ viewport: { width: 1440, height: 900 } })
await d.goto('http://localhost:4190/')
await d.evaluate(() => document.querySelector('[data-ground="dark"]')?.click())
await d.waitForTimeout(500)
await d.screenshot({ path: `${out}/desk-harmony-dark.png` })
await b.close()
```

Look at every screenshot. Fix clipping, overflow, or misalignment in `src/styles.css`, then rerun.

- [ ] **Step 2: Brief**

In `docs/project-brief.md`:
- §6 "Colors and fonts": `achromatic interface, IBM Plex Sans and IBM Plex Mono (self-hosted).`
- §9 Palette: change "Neutral grounds N9 (default), white, N5, N2 and custom" to "Neutral grounds near-white #FAFAF9 (default since November 22, 2026), N9, N5, N2 and custom".
- §9 Type: `IBM Plex Sans for all interface text and IBM Plex Mono for values. Five sizes (30–40px for the title, 20, 16, 14 and 12px) and three weights (400, 500 and 600). No uppercase labels.`

- [ ] **Step 3: Final check and commit**

Run: `npm run check` → green.

```bash
git add -A
git commit -m "Responsive pass and brief update for the gallery redesign

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Merge to main and push (approved by the user on November 22, 2026)**

```bash
git checkout main
git pull --ff-only
git merge --no-ff gallery-redesign -m "Gallery redesign

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
npm run check
git push origin main
git push origin gallery-redesign
```

If `npm run check` fails on main after the merge, do not push; report the failure.

---

### Task 10: Motion from the Brigada kit (run after Task 8, before Task 9)

Added November 22, 2026 at the user's request: "add animations like in our animation kit" (`D:\YUI\Projects\Design-Guide\kits\brigada-clip-studio\MOTION.md`). Rules from the kit: one curve and three speeds; a loop runs only while work is happening or one action is waiting; reduced motion turns everything off (the global `prefers-reduced-motion` rule in `src/styles.css` already does this; keep it).

**Files:**
- Modify: `src/styles.css`, `src/tabs/ImageTab.tsx` (drop zone title and extracting state), `src/tabs/PreviewTab.tsx` (Fix all attention class)

- [ ] **Step 1: Motion tokens**

Add to `:root` after the radius tokens:

```css
  /* Motion (Brigada kit): one curve, three speeds; the pop overshoot only for a finished action. */
  --ease: cubic-bezier(.2, 0, 0, 1);
  --ease-pop: cubic-bezier(.34, 1.56, .64, 1);
  --dur-fast: 150ms;                  /* hover, press, color, segmented fill, popovers */
  --dur-base: 200ms;                  /* text swaps, fades, dialogs, the toast, ground cross-fade */
  --dur-slow: 400ms;                  /* bigger state changes */
```

Then replace every hard-coded duration and easing in interface rules (not the Preview sample site) with these tokens. Search `src/styles.css` for `ease`, `ms`, and `s ease`/`s,` in `transition` and `animation` declarations. Examples:
- `body { transition: background-color var(--dur-base) var(--ease), color var(--dur-base) var(--ease); }` (ground switch cross-fade)
- `.btn { transition: opacity var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease); }`
- `.btn.ghost` and `.link`: `transition: text-decoration-color var(--dur-fast) var(--ease);`
- `.tabs button`, `.filter-tabs button`: `transition: color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease);`
- `.seg button`, `.pill`, `.role`, `.mood-list .pill`: `transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease);`
- `.chip`: keep its flex-grow transition but use `var(--dur-base) var(--ease)`.
- `.card` rise: `animation: rise .32s var(--ease) both;` keep the 40ms stagger.
- `.count.bump`: `animation: bump var(--dur-slow) var(--ease-pop);`

- [ ] **Step 2: Tab changes are instant**

Remove `.panel { animation: fade .15s ease-out; }` (the kit doesn't animate page changes: a cross-fade blurs text mid-change).

- [ ] **Step 3: Press nudge on every button**

```css
.btn:active, .seg button:active, .pill:active, .chip-tool:active { transform: translateY(1px); }
```

- [ ] **Step 4: Floating layers**

```css
@keyframes pop-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@keyframes dialog-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes scrim-in { from { opacity: 0; } to { opacity: 1; } }
.menu-pop { animation: pop-in var(--dur-fast) var(--ease); }
dialog[open] { animation: dialog-in var(--dur-base) var(--ease); }
dialog[open]::backdrop { animation: scrim-in var(--dur-base) var(--ease); }
```

For the phone ground popover (`.ground[data-open="true"]` inside the ≤640px block): `animation: pop-in var(--dur-fast) var(--ease);`. The toast: replace its `transition: opacity .2s, transform .2s` with `transition: opacity var(--dur-base) var(--ease), transform var(--dur-base) var(--ease);` and its hidden transform `translate(-50%, 8px)`.

- [ ] **Step 5: Text swaps**

"Copied ✓" slides up from 35% below as it replaces the hex:

```css
@keyframes swap-in { from { opacity: 0; transform: translateY(35%); } to { opacity: 1; transform: none; } }
.chip.copied .chip-hex { animation: swap-in var(--dur-base) var(--ease); }
```

- [ ] **Step 6: Attention ring on the one waiting action**

In `PreviewTab.tsx` the Fix all button already renders only while a pair fails. Add the class: `className="btn tiny attention"`.

```css
/* Breathes out every 2s from the one action the screen is waiting for (Brigada kit). Never on two buttons. */
@keyframes ring { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ink) 35%, transparent); } to { box-shadow: 0 0 0 8px color-mix(in srgb, var(--ink) 0%, transparent); } }
.attention { animation: ring 2s var(--ease) infinite; }
```

- [ ] **Step 7: Loading pulse while extracting**

In `ImageTab.tsx`, replace `{image && !ready && <p className="hint">Extracting…</p>}` with:

```tsx
          {image && !ready && <div className="loading" role="status" aria-label="Extracting colors">
            <div className="ghost-strip" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</div>
            <p className="hint">Extracting…</p>
          </div>}
```

```css
/* One shared pulse per loading region, only while work is happening. */
@keyframes pulse { from { opacity: .45; } to { opacity: 1; } }
.loading .ghost-strip { animation: pulse 1.2s ease-in-out infinite alternate; }
```

Empty-state placeholders (Image before an image, Saved with nothing saved) stay still.

- [ ] **Step 8: Drop zone while dragging**

In `ImageTab.tsx` drop-empty, the title becomes `{over ? 'Drop it' : 'Drop an image here'}`. CSS:

```css
.drop { transition: background-color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease); }
.drop.over { border-style: solid; border-color: var(--ink); background: var(--panel-2); }
```

- [ ] **Step 9: Verify**

- `npm run check` passes (the e2e "Copied" test uses a controlled clock; animations must not change the text it reads).
- In a Playwright script with `page.emulateMedia({ reducedMotion: 'reduce' })`, confirm `getComputedStyle(document.querySelector('.attention')).animationName === 'none'` on `/#preview/F2C14E-F5E6A8-A8D5E2`.
- Screenshot the More menu open, a dialog open, and Preview with Fix all.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "Motion: one curve and three speeds, attention ring on Fix all, loading pulse, drop state

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
