# Nav: tools plus a Learn menu, bottom bar on phones

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the nine-tab header with six items (Color wheel, Mood, Image, Mockups, Saved, and a Learn menu holding Off-whites, Off-blacks, and Theory). On phones, move the sections to an app-style bottom bar (Wheel, Mood, Image, Mockups, More). Nothing in the nav hides off-screen.

**Why:** today's row mixes tools, your saved palettes, and reference pages. On a 360px phone it cuts off at "Mocku…", so Saved, Off-whites, Off-blacks, and Theory are hidden behind a sideways swipe. The background picker is an unlabeled circle.

**Architecture:** sections stay hash routes (`#harmony`, `#theory`, and so on), so links, Back, and share links keep working. The header nav changes from the ARIA tabs pattern (`role="tablist"`, arrow keys) to a plain site nav of links with `aria-current="page"`. That's the pattern for page navigation; tabs are meant for panels inside one page. The Learn menu is a disclosure (a button with `aria-expanded` that shows a list of links), not `role="menu"`. On phones (≤640px) the header nav is hidden and a fixed bottom nav takes over. Its More button opens a sheet with Saved, the Learn pages, and the background picker.

**Tech stack:** React 19, TypeScript, plain CSS, Playwright with axe.

**Decisions:**

| Question | Decision |
|---|---|
| Home | The logo, as now. No Home item in either nav. |
| Learn when you're on Theory | The Learn button gets the selected underline; the menu marks Theory with `aria-current`. |
| Breakpoint for the bottom bar | ≤640px, the breakpoint the CSS already uses for phones |
| Saved count on phones | Shown beside Saved in the More sheet, plus a dot on More while the count is above zero |
| Background picker on phones | Moves into the More sheet with a visible label ("Background behind the colors"). Desktop keeps it in the header and gains a text label from 900px up. |
| Keyboard | Normal Tab order through links. Arrow-key tab switching goes away (it belongs to the tabs pattern). Esc closes the Learn menu and the More sheet and returns focus to their button. |
| Fixed things near the bottom on phones | Scroll buttons, toasts, and the role picker sheet move up by the bar's height plus the iPhone safe area. |

**Out of scope:** renaming sections, icons in the desktop nav, and changes to the footer (it already lists every section).

**Testing note:** batch the edits and run the full `npm run check` once at the end (memory: batch-then-test). Targeted runs only when a step is risky.

---

## File map

| File | Change |
|---|---|
| `src/state/store.ts` | Add `NAV_TOOLS`, `NAV_LEARN` groups next to `TABS` |
| `src/components/Header.tsx` | Tabs become a nav of links plus the Learn disclosure; background picker hidden on phones |
| `src/components/BottomNav.tsx` | **Create.** Phone bar and More sheet |
| `src/components/icons.tsx` | Five bar icons: wheel, mood, image, mockups, more |
| `src/App.tsx:139` | Panels drop `role="tabpanel"` and `aria-labelledby`; render `<BottomNav />` |
| `src/styles.css` | Nav, Learn menu, bottom bar, sheet, bottom offsets, forced-colors rules |
| `index.html:5` | `viewport-fit=cover` so the safe-area inset works |
| `e2e/app.spec.ts` | `tab()` helper, the two `aria-selected` checks, the keyboard test, new nav tests |

---

### Task 1: Nav groups

**Files:** `src/state/store.ts` (next to `TABS`, line 23)

- [ ] **Step 1:** Add:

```ts
/** What the header shows: the tools and Saved as links, and the reference pages under Learn. Home is the logo. */
export const NAV_TOOLS: TabId[] = ['harmony', 'mood', 'image', 'preview', 'saved']
export const NAV_LEARN: TabId[] = ['whites', 'blacks', 'theory']
```

`TABS` stays as is: routing, the footer, and the panels still use it.

---

### Task 2: Header nav of links plus the Learn menu

**Files:** `src/components/Header.tsx:59-63` (tab focus effect and `onTabKey`), `:90-97` (the tablist)

- [ ] **Step 1: Remove the tabs pattern.** Delete `onTabKey`, the `tabRefs` scroll-into-view effect, and `tabRefs` itself.

- [ ] **Step 2: Replace the `<nav className="tabs" role="tablist" …>` block** with:

```tsx
<nav className="tabs" aria-label="Sections">
  {NAV_TOOLS.map(t => (
    <a key={t} href={'#' + t} data-tab={t} aria-current={!info && tab === t ? 'page' : undefined}
      onClick={e => { e.preventDefault(); set({ tab: t }) }}>
      <span className="tab-label" data-text={TAB_LABELS[t]}>{TAB_LABELS[t]}</span>
      {t === 'saved' && <span key={savedCount} className={'count' + (bump ? ' bump' : '')} aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
    </a>
  ))}
  <LearnMenu current={!info && NAV_LEARN.includes(tab) ? tab : null} onPick={t => set({ tab: t })} />
</nav>
```

- [ ] **Step 3: Add `LearnMenu`** in the same file:

```tsx
function LearnMenu({ current, onPick }: { current: TabId | null; onPick: (t: TabId) => void }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  return (
    <div className="learn" ref={wrap}>
      <button ref={btn} type="button" className="learn-btn" aria-expanded={open} aria-controls="learnMenu"
        data-current={current ? 'true' : undefined} onClick={() => setOpen(o => !o)}>
        <span className="tab-label" data-text="Learn">Learn</span>
        <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="learn-menu" id="learnMenu">
          {NAV_LEARN.map(t => (
            <li key={t}>
              <a href={'#' + t} aria-current={current === t ? 'page' : undefined}
                onClick={e => { e.preventDefault(); setOpen(false); onPick(t) }}>{TAB_LABELS[t]}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
```

Imports: add `NAV_TOOLS, NAV_LEARN` from `../state/store`.

- [ ] **Step 4: CSS** (`src/styles.css`, replacing the `.tabs button` rules at lines 242-249 and 277-280 so they target `a` and `.learn-btn`):

```css
.tabs { display: flex; gap: var(--s-5); align-items: stretch; }
.tabs > a, .learn-btn { display: inline-flex; align-items: center; gap: var(--s-1); min-height: 44px; padding: 0; background: none; border: 0; border-bottom: 2px solid transparent; color: var(--ink-2); font: inherit; font-size: var(--text-ui); text-decoration: none; cursor: pointer; }
.tabs > a:hover, .learn-btn:hover { color: var(--ink); }
.tabs > a[aria-current="page"], .learn-btn[data-current="true"] { color: var(--ink); font-weight: 500; border-bottom-color: var(--ink); }
.learn { position: relative; display: flex; }
.learn-btn svg { width: 12px; height: 12px; transition: transform var(--dur-fast) var(--ease); }
.learn-btn[aria-expanded="true"] svg { transform: rotate(180deg); }
.learn-menu { position: absolute; z-index: 60; top: calc(100% + var(--s-1)); left: calc(-1 * var(--s-3)); min-width: 12rem; margin: 0; padding: var(--s-2); list-style: none; background: var(--panel); border-radius: var(--r); box-shadow: var(--shadow); animation: pop-in var(--dur-fast) var(--ease); }
.learn-menu a { display: block; padding: var(--s-2) var(--s-3); border-radius: var(--chip-r); color: var(--ink); text-decoration: none; font-size: var(--text-ui); }
.learn-menu a:hover, .learn-menu a:focus-visible { background: var(--hover); }
.learn-menu a[aria-current="page"] { font-weight: 600; }
@media (forced-colors: active) {
  .tabs > a[aria-current="page"], .learn-btn[data-current="true"] { forced-color-adjust: none; background: Highlight; color: HighlightText; border-bottom-color: Highlight; }
  .learn-menu { border: 1px solid CanvasText; }
}
```

If `--hover` doesn't exist, use the hover token the search list uses (`.search-opt[aria-selected="true"]` background). Keep the existing `.tab-label[data-text]` bold-width trick.

- [ ] **Step 5:** Delete the phone rule at line 1164 that makes `.tabs` a scrolling row; Task 4 hides `.tabs` on phones instead.

---

### Task 3: Panels lose tab roles

**Files:** `src/App.tsx:139`

- [ ] **Step 1:** Change

```tsx
<div key={t} id={'panel-' + t} role="tabpanel" aria-labelledby={'tabbtn-' + t} hidden={!!info || tab !== t}>
```

to

```tsx
<div key={t} id={'panel-' + t} hidden={!!info || tab !== t}>
```

Each panel already starts with its own `h1`, and focus moves to `#main` on section change, so screen readers still announce where they are.

---

### Task 4: Phone bottom bar and More sheet

**Files:** create `src/components/BottomNav.tsx`; `src/components/icons.tsx`; `src/App.tsx` (render it after `<footer>`); `src/components/Header.tsx` (export the background picker as `GroundPicker` so both can use it); `src/styles.css`; `index.html:5`

- [ ] **Step 1: Icons** (append to `src/components/icons.tsx`; 24px grid, 1.6 stroke like the existing icons):

```tsx
const I = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const WheelIcon = () => <I d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 3v9l6.4 6.4M12 12L3.5 9.3" />
export const MoodIcon = () => <I d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM8.5 14.5c1.9 2 5.1 2 7 0M9 9.5h.01M15 9.5h.01" />
export const ImageIcon = () => <I d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />
export const MockupsIcon = () => <I d="M3.5 4.5h17v15h-17zM3.5 9h17M9 9v10.5" />
export const MoreIcon = () => <I d="M5 12h.01M12 12h.01M19 12h.01" />
```

- [ ] **Step 2: `BottomNav.tsx`:**

```tsx
import { useEffect, useRef, useState } from 'react'
import { useStore, NAV_LEARN, TAB_LABELS, type TabId } from '../state/store'
import { WheelIcon, MoodIcon, ImageIcon, MockupsIcon, MoreIcon } from './icons'
import { GroundPicker } from './Header'

const BAR: [TabId, string, () => React.JSX.Element][] = [
  ['harmony', 'Wheel', WheelIcon], ['mood', 'Mood', MoodIcon], ['image', 'Image', ImageIcon], ['preview', 'Mockups', MockupsIcon],
]
const IN_MORE: TabId[] = ['saved', ...NAV_LEARN]

/* Phones only (CSS hides it above 640px): the four tools, and More for Saved, the Learn pages,
   and the background picker. */
export function BottomNav() {
  const tab = useStore(s => s.tab)
  const info = useStore(s => s.info)
  const savedCount = useStore(s => s.saved.length)
  const set = useStore(s => s.set)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const go = (t: TabId) => { setOpen(false); set({ tab: t }) }
  useEffect(() => {
    if (!open) return
    sheet.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onDown = (e: PointerEvent) => { if (!sheet.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  const moreCurrent = !info && IN_MORE.includes(tab)
  return (
    <nav className="bottom-nav" aria-label="Sections">
      {BAR.map(([t, label, Icon]) => (
        <a key={t} href={'#' + t} aria-current={!info && tab === t ? 'page' : undefined}
          onClick={e => { e.preventDefault(); go(t) }}><Icon /><span>{label}</span></a>
      ))}
      <button ref={btn} type="button" aria-expanded={open} aria-controls="moreSheet" data-current={moreCurrent ? 'true' : undefined}
        onClick={() => setOpen(o => !o)}>
        <MoreIcon /><span>More</span>{savedCount > 0 && <i className="more-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="more-sheet" id="moreSheet" ref={sheet}>
          <ul>
            {IN_MORE.map(t => (
              <li key={t}><a href={'#' + t} aria-current={!info && tab === t ? 'page' : undefined}
                onClick={e => { e.preventDefault(); go(t) }}>
                {TAB_LABELS[t]}{t === 'saved' && <span className="count" aria-label={`, ${savedCount} saved`}>{savedCount}</span>}
              </a></li>
            ))}
          </ul>
          <div className="more-ground"><span>Background behind the colors</span><GroundPicker /></div>
        </div>
      )}
    </nav>
  )
}
```

- [ ] **Step 3: `GroundPicker`.** In `Header.tsx`, move the five ground buttons and the custom color input (the `.ground` group, lines ~107-118) into an exported `GroundPicker` component that reads the store itself. The header uses it inside `.ground-wrap` as before; on phones `.ground-wrap` is hidden (Step 5) and the More sheet shows it instead. The `id="groundOptions"` stays only on the header copy (pass an `id` prop) so IDs stay unique.

- [ ] **Step 4: `index.html:5`:**

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

- [ ] **Step 5: CSS:**

```css
/* Phone bottom nav (BottomNav.tsx) */
.bottom-nav { display: none; }
@media (max-width: 640px) {
  :root { --bottom-nav-h: calc(60px + env(safe-area-inset-bottom)); }
  .bar .tabs, .bar .ground-wrap { display: none; }
  .bottom-nav { position: fixed; z-index: 50; left: 0; right: 0; bottom: 0; display: grid; grid-template-columns: repeat(5, 1fr); padding-bottom: env(safe-area-inset-bottom); background: var(--panel); border-top: 1px solid var(--rule); }
  .bottom-nav > a, .bottom-nav > button { position: relative; display: grid; justify-items: center; align-content: center; gap: var(--space-hairline); min-height: 60px; background: none; border: 0; color: var(--ink-3); font: inherit; font-size: var(--text-mono); text-decoration: none; cursor: pointer; }
  .bottom-nav svg { width: 24px; height: 24px; }
  .bottom-nav [aria-current="page"], .bottom-nav [data-current="true"] { color: var(--ink); font-weight: 600; }
  .more-dot { position: absolute; top: var(--s-2); right: calc(50% - 16px); width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
  .more-sheet { position: fixed; left: 0; right: 0; bottom: var(--bottom-nav-h); max-height: 70vh; overflow-y: auto; padding: var(--s-3); background: var(--panel); border-radius: var(--r) var(--r) 0 0; box-shadow: var(--shadow); animation: pop-in var(--dur-fast) var(--ease); }
  .more-sheet ul { list-style: none; margin: 0; padding: 0; }
  .more-sheet a { display: flex; justify-content: space-between; align-items: center; min-height: 48px; padding: 0 var(--s-3); border-radius: var(--chip-r); color: var(--ink); text-decoration: none; font-size: var(--text-body); }
  .more-sheet a[aria-current="page"] { font-weight: 600; background: var(--hover); }
  .more-ground { display: grid; gap: var(--s-2); margin-top: var(--s-3); padding: var(--s-3); border-top: 1px solid var(--rule); font-size: var(--text-ui); color: var(--ink-2); }
  /* Keep fixed things clear of the bar. */
  body { padding-bottom: var(--bottom-nav-h); }
  .scroll-btns { bottom: calc(var(--bottom-nav-h) + var(--s-3)); }
  .toast { bottom: calc(var(--bottom-nav-h) + var(--s-3)); }
  .rp, .rp[data-align="right"] { bottom: var(--bottom-nav-h); }
}
@media (forced-colors: active) { .bottom-nav { border-top: 1px solid CanvasText; } .bottom-nav [aria-current="page"] { text-decoration: underline; } }
```

Check the existing `.toast` bottom rule name before editing (search `.toast {`). If `scripts/check-tokens.mjs` rejects `60px`, `8px`, or `16px` in spacing declarations, use the nearest tokens (`--target-touch` exists) or move the numbers into `width`/`height`, which the check doesn't cover.

- [ ] **Step 6:** In `src/App.tsx`, render `<BottomNav />` once, after the footer.

---

### Task 5: Tests

**Files:** `e2e/app.spec.ts`

- [ ] **Step 1: Helper (line 16).** Sections are links now. On phones the header nav is hidden, so the helper uses whichever nav is visible:

```ts
const tab = async (page: Page, name: string) => {
  const re = new RegExp('^' + name)
  const header = page.locator('header .tabs')
  if (await header.isVisible()) {
    const link = header.getByRole('link', { name: re })
    if (await link.count()) return link.click()
    await header.getByRole('button', { name: 'Learn' }).click()
    return page.locator('#learnMenu').getByRole('link', { name: re }).click()
  }
  const bar = page.locator('.bottom-nav')
  const link = bar.getByRole('link', { name: re })
  if (await link.count()) return link.click()
  await bar.getByRole('button', { name: 'More' }).click()
  return page.locator('#moreSheet').getByRole('link', { name: re }).click()
}
```

Bar labels differ from tab labels in one place ("Wheel" against "Color wheel"). Calls that pass `'Color wheel'` on phones match nothing; if a phone test calls it, pass `'Wheel'` there or add a lookup.

- [ ] **Step 2: The two `aria-selected` checks** become `aria-current`, for example:

```ts
await expect(page.locator('header .tabs').getByRole('link', { name: 'Mood' })).toHaveAttribute('aria-current', 'page')
```

Other `getByRole('tab', …)` uses outside the helper: replace each with the header link (desktop) as above. Search the file for `getByRole('tab'` after the edit; there should be none.

- [ ] **Step 3: Keyboard test (line ~931).** Replace the arrow-key part with Tab order: from the skip link, Tab reaches the logo, then Color wheel, Mood, Image, Mockups, Saved, and Learn. Enter on Learn opens the menu; Esc closes it and focus returns to Learn. Keep the skip-link, wheel, and per-section title checks.

- [ ] **Step 4: New tests.**

```ts
test('the Learn menu holds the reference pages and marks the current one', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const learn = page.locator('header').getByRole('button', { name: 'Learn' })
  await learn.click()
  await expect(learn).toHaveAttribute('aria-expanded', 'true')
  await page.locator('#learnMenu').getByRole('link', { name: 'Theory' }).click()
  await expect(page.locator('#panel-theory')).toBeVisible()
  await expect(learn).toHaveAttribute('data-current', 'true')
  await learn.click()
  await expect(page.locator('#learnMenu').getByRole('link', { name: 'Theory' })).toHaveAttribute('aria-current', 'page')
  await page.mouse.click(5, 400) // outside closes it
  await expect(page.locator('#learnMenu')).toHaveCount(0)
  void errors
})

test('phones get a bottom bar with every section in reach @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/#harmony')
  await expect(page.locator('header .tabs')).toBeHidden()
  const bar = page.locator('.bottom-nav')
  await expect(bar).toBeVisible()
  for (const name of ['Wheel', 'Mood', 'Image', 'Mockups']) await expect(bar.getByRole('link', { name })).toBeInViewport()
  await bar.getByRole('button', { name: 'More' }).click()
  const sheet = page.locator('#moreSheet')
  for (const name of ['Saved', 'Off-whites', 'Off-blacks', 'Theory']) await expect(sheet.getByRole('link', { name: new RegExp('^' + name) })).toBeInViewport()
  await expect(sheet.getByText('Background behind the colors')).toBeVisible()
  await sheet.getByRole('link', { name: 'Theory' }).click()
  await expect(page.locator('#panel-theory')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(bar.getByRole('button', { name: 'More' })).toHaveAttribute('data-current', 'true')
  // The scroll buttons sit above the bar, not under it.
  await page.mouse.wheel(0, 3000)
  const btn = await page.locator('.scroll-btn[data-show="true"]').first().boundingBox()
  const barBox = await bar.boundingBox()
  expect(btn!.y + btn!.height).toBeLessThanOrEqual(barBox!.y)
  void errors
})
```

- [ ] **Step 5:** The existing axe and 320px tests already cover every page on phones; they now check the bar and sheet too. Add one axe run with the More sheet open:

```ts
  test('more sheet open @phone', async ({ page, errors }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto('/#harmony')
    await page.locator('.bottom-nav').getByRole('button', { name: 'More' }).click()
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map(v => v.id)).toEqual([])
    void errors
  })
```

Put it inside the existing `accessibility` describe block. Copy the exact `AxeBuilder` call from the loop above it if its tags differ.

---

### Task 6: Full check and a look

- [ ] **Step 1:** `npm run check`. Fix what fails, then run it once more.
- [ ] **Step 2:** Screenshots at 360px (Home, Mockups with the role picker open, the More sheet, a toast showing) and at 1280px and 800px (header, Learn menu open, Theory selected). Check that:
  - nothing in either nav is cut off
  - the bar doesn't cover the last content, the toast, the scroll buttons, or the role picker
  - the header on phones is just logo, search, and Back
- [ ] **Step 3:** Commit, push `nav-learn-menu`, and ask the user before merging into main (pushing main deploys).

---

## Self-review

- **Coverage:** six desktop items with Learn (Tasks 1 and 2); bottom bar with More holding Saved, Learn, and background (Task 4); nothing off-screen (Task 5 phone test plus the existing 320px test); background picker labeled (Task 4 sheet, header label above 900px in Task 4 Step 3); a11y semantics (Tasks 2 and 3, axe in Task 5).
- **Gap fixed:** the header text label for the background toggle above 900px needs a rule: `@media (min-width: 900px) { .ground-toggle-name { display: inline; } }`. Check whether it already shows (it has a `.ground-toggle-name` span) before adding.
- **Names:** `NAV_TOOLS`, `NAV_LEARN`, `GroundPicker`, `BottomNav`, `#learnMenu`, `#moreSheet`, `.bottom-nav`, and `data-current` match across tasks and tests.
