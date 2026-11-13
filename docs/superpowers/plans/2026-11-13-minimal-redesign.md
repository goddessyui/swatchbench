# Minimal redesign implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle Swatchbench as a quiet, neutral, minimal instrument (spec: `docs/superpowers/specs/2026-11-13-minimal-redesign-design.md`) without changing features, wording, or behavior.

**Architecture:** Nearly all of the work is in `src/styles.css`. Task 1 replaces the design tokens and migrates every font-size to the new type tokens, guarded by a new unit test that checks token contrast on all four grounds. Tasks 2–9 rewrite one stylesheet section each. Task 10 handles phones and extends `scripts/check-tokens.mjs` so raw font sizes fail the build. Task 11 takes screenshots for review. Markup changes are limited to removing four `<em>` tags from page titles.

**Tech Stack:** React 19, TypeScript, Vite 8, plain CSS with custom properties, Vitest 4, Playwright with axe.

---

## Before you start

- Work on branch `minimal-redesign` in the repo root.
- **Windows path quirk:** run Vitest and `npm run check` from PowerShell after `Set-Location` to the repo root using a capital drive letter (`D:\…`, not `d:\…`). From a lowercase `d:` path every test file fails with `Cannot read properties of undefined (reading 'config')`.
- `npm run check` runs lint plus the spacing token check, typecheck, unit tests, the production build, and 33 Playwright tests (including axe accessibility checks). It takes about a minute.
- **Never touch the Preview sample site** (`.site` and everything from `/* ========== Preview: the mock site` to `/* ========== Theory`, plus the `/* Mock site */` part of the 640px media query), except the font-token rename in Task 1.
- Spacing rules: gaps and margins use 4, 8, 16, 32, 48, or 64px tokens. Padding inside a control may also use 2px and 12px.
- Type rules: font sizes use only `--text-title`, `--text-heading`, `--text-body`, `--text-ui`, `--text-mono`. Weights are only 400 and 600.

## File map

| File | Change |
|---|---|
| `src/styles.css` | Tokens, every interface section restyled |
| `src/styles.test.ts` | New: token contrast test for all grounds |
| `src/tabs/HarmonyTab.tsx`, `MoodTab.tsx`, `ImageTab.tsx`, `PreviewTab.tsx` | Remove `<em>` from the page title |
| `scripts/check-tokens.mjs` | Fail on raw `font-size` outside the sample site |

---

### Task 1: Tokens and type migration

**Files:**
- Create: `src/styles.test.ts`
- Modify: `src/styles.css:1-90` (header comment and tokens), plus a font-size migration across the file

- [ ] **Step 1: Write the failing contrast test**

Create `src/styles.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, type Hex } from './lib/color'

// Reads the color tokens from styles.css and checks them on every ground, so a token edit
// can't quietly break the contrast rules in the spec (docs/superpowers/specs/2026-11-13-minimal-redesign-design.md).
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')

function tokens(selector: string): Record<string, Hex> {
  const start = css.indexOf(selector + ' {')
  if (start < 0) throw new Error('Missing block ' + selector)
  const block = css.slice(start, css.indexOf('\n}', start))
  const out: Record<string, Hex> = {}
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) out[m[1]] = m[2].toUpperCase() as Hex
  return out
}

const root = tokens(':root')
const grounds = {
  light: { ...root, ground: root['ground-light'] },
  white: { ...root, ...tokens(':root[data-ground="white"]'), ground: root['ground-white'] },
  mid: { ...root, ...tokens(':root[data-ground="mid"]'), ground: root['ground-mid'] },
  dark: { ...root, ...tokens(':root[data-ground="dark"]'), ground: root['ground-dark'] },
}

describe('interface tokens', () => {
  for (const [name, t] of Object.entries(grounds)) {
    // On N5 only near-black reaches 4.5:1, so the mid ground relies on size and weight instead.
    const min = name === 'mid' ? { ink: 4.5, 'ink-2': 4.5, 'ink-3': 4.5 } : { ink: 7, 'ink-2': 6, 'ink-3': 4.5 }
    it(`text passes on the ${name} ground`, () => {
      for (const surface of ['ground', 'panel', 'panel-2'] as const)
        for (const [ink, ratio] of Object.entries(min))
          expect(contrast(t[ink], t[surface]), `${ink} on ${surface}`).toBeGreaterThanOrEqual(ratio)
    })
    it(`control borders reach 3:1 on the ${name} ground`, () => {
      expect(t['rule-strong'], 'rule-strong is defined').toBeDefined()
      expect(contrast(t['rule-strong'], t.ground)).toBeGreaterThanOrEqual(3)
    })
  }
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run (PowerShell, from the repo root): `npx vitest run src/styles.test.ts`
Expected: the four `control borders reach 3:1` tests FAIL with `rule-strong is defined: expected undefined to be defined`. The `text passes` tests pass.

- [ ] **Step 3: Replace the header comment and tokens**

In `src/styles.css`, replace everything from line 1 through the closing `}` of `:root[data-ground="dark"] { … }` (just before `/* ========== Base ========== */`) with:

```css
/* Swatchbench: a quiet, neutral instrument. The interface has no hue of its own, so the only
   color on screen is the user's, and the neutral ground can be switched (white/light/mid/dark)
   because a color's appearance depends on its surround (Chevreul, Albers). Groups are separated
   by whitespace and hairlines, not boxes (docs/superpowers/specs/2026-11-13-minimal-redesign-design.md). */

/* ========== Tokens ========== */
:root {
  /* Grounds. Each is also the swatch color of its button in the header. */
  --ground-white: #FFFFFF;
  --ground-light: #E4E4E2;   /* N9 */
  --ground-mid: #777776;     /* N5 */
  --ground-dark: #29292A;    /* N2 */
  --hue-ring: conic-gradient(#f66, #fd5, #6d6, #5cf, #a6f, #f6c, #f66);

  --ground: var(--ground-light);
  --panel: #EDEDEB;          /* only for things that float: dialogs, the toast, menus */
  --panel-2: #D9D9D6;        /* tracks and quiet fills */
  --rule: #C9C9C6;           /* decorative hairlines between groups */
  --rule-strong: #828280;    /* borders that identify a control: at least 3:1 on the ground (WCAG 1.4.11) */
  /* Ink levels, checked by src/styles.test.ts on ground, panel and panel-2 on every ground:
     ink ≥ 7:1, ink-2 ≥ 6:1, ink-3 ≥ 4.5:1 (4.5:1 for all three on mid). */
  --ink: #141414;
  --ink-2: #3E3E41;
  --ink-3: #5B5B5E;
  --focus: #141414;

  /* Spacing, base steps: 8px scale with 4px half-steps. */
  --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px; --s-5: 24px; --s-6: 32px; --s-7: 48px; --s-8: 64px; --s-9: 96px;

  /* Spacing, semantic. Space inside a group is always smaller than space between groups
     (Gestalt proximity), so groups read without boxes. Between elements the interface uses
     4, 8, 16, 32, 48 and 64px; padding inside a control may also use 2 and 12px. */
  --space-hairline: 2px;              /* optical only: padding inside badges and pills */
  --space-label: var(--s-1);          /* a label to its input; a heading to its description */
  --space-inline: var(--s-2);         /* controls in a row; swatches to their hex codes */
  --space-stack: var(--s-4);          /* items inside a group */
  --space-card: var(--s-4);           /* padding inside dialogs and menus */
  --space-columns: var(--s-6);        /* between columns of groups */
  --space-field: var(--s-6);          /* page title to content; between control groups */
  --space-cards: var(--s-7);          /* between groups vertically */
  --space-group: var(--s-8);          /* between the sidebar and the main column */
  --space-gutter: clamp(var(--s-4), 4vw, var(--s-7)); /* page edges: 16px on phones to 48px on wide screens */
  --space-control-y: var(--s-2);      /* button padding, about 1:2 (8px / 16px) */
  --space-control-x: var(--s-4);
  --target-touch: 44px;               /* minimum touch target */
  --ground-dot: 28px;                 /* background swatch circle on touch screens and the phone toggle */
  --header-h: 65px;                   /* replaced at runtime with the header's real height (Header.tsx) */

  /* Type: five sizes and two weights (400, 600). The sample site in Preview keeps its own. */
  --text-title: clamp(1.625rem, 1rem + 2.2vw, 2rem); /* 26–32px: the page title, one per page */
  --text-heading: 1.25rem;            /* 20px: Theory entries, dialog titles, info-page subheads */
  --text-body: 1rem;                  /* 16px: reading text, scheme names, the brand */
  --text-ui: 0.875rem;                /* 14px: controls, nav, descriptions, hints */
  --text-mono: 0.75rem;               /* 12px: hex codes, ratios and other values (mono only) */
  --tracking-caps: .08em;             /* only the sample site's uppercase labels; removed from the interface */

  --body: 'Geist Variable', 'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: 'Geist Mono Variable', 'Geist Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace;
  --site-display: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; /* the Preview sample site only */

  --r: 6px;                           /* inputs, buttons, dialogs */
  --chip-r: 4px;                      /* swatch strips and small marks */
  --r-xs: var(--chip-r);
  --shadow: 0 20px 60px -20px rgba(0,0,0,.35); /* floating layers only: dialogs, the toast, menus */
  --swatch-edge: inset 0 0 0 1px rgba(0,0,0,.12); /* keeps a pale swatch visible on a pale ground */
}
:root[data-ground="white"] {
  --ground: var(--ground-white);
  --panel: #F3F3F2;
  --panel-2: #E9E9E8;
  --rule: #DEDEDC;
  --rule-strong: #8A8A88;
}
:root[data-ground="mid"] {
  /* Only near-black passes 4.5:1 on N5, so on this ground hierarchy comes from size and
     weight, not gray levels. Panels are lighter to give small text more room. */
  --ground: var(--ground-mid);
  --panel: #A2A2A1;
  --panel-2: #999998;
  --rule: #6A6A69;
  --rule-strong: #1E1E1E;
  --ink: #000000;
  --ink-2: #060608;
  --ink-3: #060608;
  --focus: #000000;
}
:root[data-ground="dark"] {
  --ground: var(--ground-dark);
  --panel: #333334;
  --panel-2: #3B3B3C;
  --rule: #3D3D3F;
  --rule-strong: #7A7A7C;
  --ink: #EDEDEC;
  --ink-2: #C4C4C2;
  --ink-3: #A5A5A3;
  --focus: #EDEDEC;
  --shadow: 0 20px 60px -20px rgba(0,0,0,.8);
}
```

- [ ] **Step 4: Migrate font sizes and the sample site's serif token**

Run (Git Bash) from the repo root. The range starts after the token block, so the new definitions aren't touched. Order matters: old `--text-title` (1.44rem) and old `--text-heading` (1.728rem) both become the new 20px heading.

```bash
sed -i '/^\/\* ========== Base/,$ {
  s/var(--text-title)/var(--text-heading)/g
  s/var(--text-small)/var(--text-ui)/g
  s/var(--text-lead)/var(--text-body)/g
  s/var(--display)/var(--site-display)/g
}' src/styles.css
grep -c "text-small\|text-lead\|var(--display)" src/styles.css
```

Expected: `0`. Interface rules that still use `--site-display` (`.display`, `.brand-name`, `.base-chip-name`, `.entry h2`) are rewritten in Tasks 2, 3, 4, and 8.

- [ ] **Step 5: Run the test to make sure it passes**

Run: `npx vitest run src/styles.test.ts`
Expected: 8 tests PASS.

- [ ] **Step 6: Run the full check**

Run: `npm run check`
Expected: everything passes (unit tests now 61, Playwright 33).

- [ ] **Step 7: Commit**

```bash
git add src/styles.css src/styles.test.ts
git commit -m "Redesign tokens: N9 ground, control borders, five type sizes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Base, header, and footer

**Files:**
- Modify: `src/styles.css` (Base, Header, and Footer sections)

- [ ] **Step 1: Base**

In the Base section, change the body font and the page padding:

```css
  font: var(--text-body)/1.5 var(--body);
```

```css
main { max-width: 1440px; margin: 0 auto; padding: var(--s-7) var(--space-gutter); }
```

- [ ] **Step 2: Header**

Replace the whole `/* ========== Header ========== */` section (through the `.ground button[aria-pressed="true"] …` rule) with:

```css
/* ========== Header ========== */
.skip-link { position: absolute; left: var(--s-4); top: -100px; z-index: 100; background: var(--ink); color: var(--ground); padding: var(--s-3) var(--s-4); border-radius: var(--r); font-weight: 600; text-decoration: none; }
.skip-link:focus { top: var(--s-3); }
.bar {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: center; gap: var(--s-6);
  /* Inline padding matches main's column, so the brand starts where the page title starts
     (main is 1440px wide, centered, with the gutter inside it). */
  padding: var(--s-4) max(var(--space-gutter), calc((100% - 1440px) / 2 + var(--space-gutter)));
  background: color-mix(in srgb, var(--ground) 92%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--rule);
}
.brand { display: flex; align-items: center; gap: var(--s-2); background: none; border: 0; padding: 0; cursor: pointer; color: inherit; }
.brand-name { font-size: var(--text-body); font-weight: 600; letter-spacing: -.01em; line-height: 1; }
.brand-mark { display: inline-grid; grid-template-columns: repeat(3, 5px); gap: var(--space-hairline); }
.brand-mark i { height: 14px; border-radius: 1px; background: var(--ink); }
.brand-mark i:nth-child(2) { opacity: .55; }
.brand-mark i:nth-child(3) { opacity: .25; }

/* Tabs: the current one is ink and 600; the rest are muted. No pill or underline. */
.tabs { display: flex; gap: var(--s-1); overflow-x: auto; scrollbar-width: none; flex: 1; }
.tabs button {
  background: none; border: 0; padding: var(--s-2) var(--s-3); border-radius: var(--r);
  color: var(--ink-3); cursor: pointer; white-space: nowrap; font-size: var(--text-ui);
}
.tabs button:hover { color: var(--ink); }
.tabs button[aria-selected="true"] { color: var(--ink); font-weight: 600; }
.count { font-family: var(--mono); font-size: var(--text-mono); font-weight: 400; color: var(--ink-3); margin-left: var(--s-1); }

/* Ground switcher. Wide screens show the five swatches inline; phones put them behind a toggle. */
.ground { display: flex; align-items: center; gap: var(--s-2); }
.ground-label { font-size: var(--text-ui); color: var(--ink-3); margin-right: var(--s-1); }
.ground-wrap { display: contents; }
.ground-toggle { display: none; }
[data-ground="white"] { --swatch: var(--ground-white); }
[data-ground="light"] { --swatch: var(--ground-light); }
[data-ground="mid"] { --swatch: var(--ground-mid); }
[data-ground="dark"] { --swatch: var(--ground-dark); }
/* Custom: a hue ring until a color is chosen, then that color (--custom-swatch, set in Header.tsx). */
[data-ground="custom"] { --swatch: var(--custom-swatch, var(--hue-ring)); }
.ground button, .ground-custom, .ground-toggle i {
  position: relative; display: block; width: 20px; height: 20px; padding: 0; cursor: pointer;
  border-radius: 50%; border: 1px solid var(--rule-strong); background: var(--swatch);
}
.ground-custom:focus-within { outline: 2px solid var(--focus); outline-offset: 2px; }
.ground button[aria-pressed="true"], .ground-custom[data-active="true"], .ground-toggle[aria-expanded="true"] i {
  box-shadow: 0 0 0 2px var(--ground), 0 0 0 3.5px var(--ink);
}
```

- [ ] **Step 3: Remove `.ground-label` from the shared uppercase-label rule**

In the Shared pieces section, change:

```css
.label, .field, .ground-label {
```

to:

```css
.label, .field {
```

- [ ] **Step 4: Footer**

Replace the five footer rules (`.site-footer` through `.footer-links a`) with:

```css
/* The hairline is drawn as a background, inset by the gutter, so it's exactly as wide as the content. */
.site-footer {
  max-width: 1440px; margin: var(--s-8) auto 0; padding: var(--s-6) var(--space-gutter) var(--s-7);
  background: linear-gradient(var(--rule), var(--rule)) top center / calc(100% - 2 * var(--space-gutter)) 1px no-repeat;
}
.site-footer p { margin: 0; font-size: var(--text-ui); color: var(--ink-3); max-width: 75ch; }
.site-footer a { color: var(--ink); }
.footer-links { display: flex; flex-wrap: wrap; gap: var(--s-2) var(--s-6); margin-top: var(--s-4); font-size: var(--text-ui); }
.footer-links a { color: var(--ink-2); }
```

- [ ] **Step 5: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 6: Commit**

```bash
git add src/styles.css
git commit -m "Redesign header and footer: Geist brand, quiet tabs, hairlines

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Shared pieces and controls

**Files:**
- Modify: `src/styles.css` (Shared pieces and Controls sections)

- [ ] **Step 1: Titles, labels, and surfaces**

Replace the Shared pieces section from `.display {` down to and including the `/* Selected or primary: ink fill */` rule's closing `}` with:

```css
/* ========== Shared pieces ========== */
.display { font-weight: 600; font-size: var(--text-title); line-height: 1.1; letter-spacing: -.03em; margin: 0; }
.display.small { font-size: var(--text-heading); letter-spacing: -.015em; margin: 0 0 var(--s-2); }
.lede { color: var(--ink-2); max-width: 62ch; }
.hint { color: var(--ink-3); font-size: var(--text-ui); margin: var(--s-2) 0 0; }

/* Labels are sentence case. Field labels are muted; section labels (.label) are ink and 600. */
.field { font-size: var(--text-ui); color: var(--ink-3); }
.label { font-size: var(--text-body); font-weight: 600; color: var(--ink); margin: 0 0 var(--s-4); }

/* Page head: the same on every page. A heading with an optional line that belongs to it
   (.page-title, 8px apart), then any controls 16px apart; content starts --space-field below. */
.page-head { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-4); margin-bottom: var(--space-field); }
.page-title { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-2); }
.page-head :is(.lede, .hint) { margin: 0; }
.page-head > .seg { justify-self: start; }
.page-head-row { display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s-4); flex-wrap: wrap; }

/* Groups: no boxes or shadows. A hairline on top and whitespace separate them. */
.card, .report, .entry { border-top: 1px solid var(--rule); padding-top: var(--space-stack); }

/* Selected or primary: ink fill */
.btn, .seg button[aria-pressed="true"], .pill[aria-pressed="true"], .pill[aria-checked="true"], .ev.standard {
  background: var(--ink); color: var(--ground); border-color: var(--ink);
}
```

- [ ] **Step 2: Keyboard hints in mono size**

Change the `kbd` rule's `font-size: var(--text-ui)` to `font-size: var(--text-mono)`:

```css
kbd { font-family: var(--mono); font-size: var(--text-mono); border: 1px solid var(--rule-strong); border-bottom-width: 2px; border-radius: var(--chip-r); padding: 0 var(--s-1); background: var(--panel); color: var(--ink); }
```

- [ ] **Step 3: Controls**

Replace the Controls section from `.btn {` through the `.check input` rule with:

```css
/* ========== Controls ========== */
/* .btn is the one main action on a screen: an ink fill. Every other action is .btn.ghost,
   a text button with no border or fill. */
.btn {
  display: inline-flex; align-items: center; gap: var(--s-2);
  border: 1px solid var(--ink); border-radius: var(--r);
  padding: var(--space-control-y) var(--space-control-x); cursor: pointer; font-weight: 600; font-size: var(--text-ui);
  white-space: nowrap;
  transition: opacity .12s ease, transform .08s ease;
}
.btn:hover { opacity: .88; }
.btn:active { transform: translateY(1px); }
.btn.ghost { background: transparent; color: var(--ink); border-color: transparent; font-weight: 400; padding-inline: 0; }
.btn.ghost:hover { opacity: 1; text-decoration: underline; text-underline-offset: 3px; }
/* Tiny buttons only where there's room; on phones they keep the full touch-friendly size. */
@media (min-width: 641px) {
  .btn.tiny { padding-block: var(--s-1); }
  .btn.tiny:not(.ghost) { padding-inline: var(--s-2); }
}

.field { display: grid; gap: var(--space-label); }
.field.inline { display: flex; align-items: center; gap: var(--s-2); }
.field input, .field select {
  font-size: var(--text-ui); color: var(--ink);
  background: transparent; border: 1px solid var(--rule-strong); border-radius: var(--r); padding: var(--s-2) var(--s-3); min-width: 0;
}
.field input:focus, .field select:focus, .title-input:focus, .tags-row input:focus { border-color: var(--ink); outline: none; }
.field-row { display: flex; gap: var(--s-2); align-items: end; }
.field-row .field { flex: 1; min-width: 0; }

.seg { display: inline-flex; border: 1px solid var(--rule-strong); border-radius: var(--r); overflow: hidden; flex-wrap: wrap; }
.seg button { background: transparent; border: 0; padding: var(--s-2) var(--s-3); cursor: pointer; font-size: var(--text-ui); color: var(--ink-2); }
.seg button + button { border-left: 1px solid var(--rule-strong); }

/* Pills: mood choices, source links and tag filters. */
.pill {
  display: inline-flex; align-items: center; gap: var(--s-2);
  border: 1px solid var(--rule-strong); border-radius: var(--r); background: transparent; cursor: pointer;
  font-size: var(--text-ui); color: var(--ink-2); padding: var(--s-1) var(--s-3);
}
.pill:hover { border-color: var(--ink); color: var(--ink); }

.check { display: inline-flex; align-items: center; gap: var(--s-2); cursor: pointer; font-size: var(--text-ui); }
.check input { width: 16px; height: 16px; accent-color: var(--ink); }
```

Note: the first `.field` rule (font-size and color) and the second (grid and gap) are both kept; they set different properties.

- [ ] **Step 4: Run the full check**

Run: `npm run check`
Expected: everything passes. If an axe test fails on contrast, the message names the element; compare its colors against `src/styles.test.ts` rules before changing anything.

- [ ] **Step 5: Commit**

```bash
git add src/styles.css
git commit -m "Redesign shared pieces: Geist titles, sentence-case labels, text buttons

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Harmony tab, palette cards, and page titles

**Files:**
- Modify: `src/styles.css` (Harmony and Palette cards sections)
- Modify: `src/tabs/HarmonyTab.tsx:122`, `src/tabs/MoodTab.tsx:82`, `src/tabs/ImageTab.tsx:193`, `src/tabs/PreviewTab.tsx:67`

- [ ] **Step 1: Remove the italic word from the four page titles**

```tsx
// src/tabs/HarmonyTab.tsx:122
          <h1 className="display">Schemes for {name}</h1>
// src/tabs/MoodTab.tsx:82
        <h1 className="display">What should it feel like?</h1>
// src/tabs/ImageTab.tsx:193
        <h1 className="display">Colors from an image</h1>
// src/tabs/PreviewTab.tsx:67
        <h1 className="display">See it on a layout</h1>
```

Then confirm none are left: `grep -rn "<em>" src/tabs` should print nothing.

- [ ] **Step 2: Harmony section**

Replace the Harmony section (`.harmony-grid` through `.wheel-caption`) with:

```css
/* ========== Harmony ========== */
.harmony-grid { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: var(--space-group); align-items: start; }
.base { position: sticky; top: calc(var(--header-h) + var(--s-6)); display: grid; gap: var(--s-4); }
.base-chip {
  position: relative; display: block; height: 120px; border-radius: var(--r); cursor: pointer;
  box-shadow: var(--swatch-edge); overflow: hidden;
}
.base-chip-name { position: absolute; left: var(--s-3); bottom: var(--s-2); font-size: var(--text-ui); font-weight: 600; pointer-events: none; }
.readout { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--s-1) var(--s-4); margin: 0; font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-2); }
.readout dt { color: var(--ink-3); }
.readout dd { margin: 0; overflow-wrap: anywhere; }
.wheel-wrap { display: grid; justify-items: center; gap: var(--s-2); margin-top: var(--s-4); }
#wheel { width: 220px; height: 220px; cursor: grab; touch-action: none; }
#wheel:active { cursor: grabbing; }
#wheel:focus-visible { outline-offset: 4px; border-radius: 50%; }
.wheel-caption { font-size: var(--text-ui); color: var(--ink-3); text-align: center; margin: 0; min-height: 3em; }
```

- [ ] **Step 3: Palette cards section**

In the Palette cards section, replace the first five rules (`.cards` through `.card-blurb`) with:

```css
/* ========== Palette cards ========== */
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr)); gap: var(--space-cards) var(--space-columns); }
.card { display: grid; gap: var(--space-stack); grid-template-columns: minmax(0, 1fr); min-width: 0; align-content: start; }
.card-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s-1) var(--s-4); flex-wrap: wrap; }
.card-title { font-weight: 600; font-size: var(--text-body); margin: 0; }
/* The description belongs to the title: 4px under it, not the card's 16px. */
.card-blurb { font-size: var(--text-ui); color: var(--ink-2); margin: 0; }
.card-head + .card-blurb { margin-top: calc(var(--space-label) - var(--space-stack)); }
```

Then change these rules in the same section:

```css
.chip-hex { font-family: var(--mono); font-size: var(--text-mono); padding: var(--s-2); opacity: 0; transition: opacity .15s; white-space: nowrap; overflow: hidden; }
```

```css
.hexes { display: flex; font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-2); margin-top: calc(var(--space-inline) - var(--space-stack)); }
```

```css
.score { font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-2); white-space: nowrap; }
.score b { font-weight: 600; color: var(--ink); }
.actions { display: flex; gap: var(--s-2) var(--s-4); flex-wrap: wrap; }
```

- [ ] **Step 4: Check that `.hexes` follows the strip**

Run: `grep -n "className=\"strip\"\|className=\"hexes\"" src/components/PaletteCard.tsx`
Expected: the `hexes` line comes right after the `strip` block. If something else sits between them, remove the `margin-top` from `.hexes` instead.

- [ ] **Step 5: Run the full check**

Run: `npm run check`
Expected: everything passes. The e2e tests find titles by text, and "Schemes for blue" is unchanged as text.

- [ ] **Step 6: Commit**

```bash
git add src/styles.css src/tabs/HarmonyTab.tsx src/tabs/MoodTab.tsx src/tabs/ImageTab.tsx src/tabs/PreviewTab.tsx
git commit -m "Redesign Harmony and palette cards: 240px sidebar, unboxed two-column grid

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Mood tab

**Files:**
- Modify: `src/styles.css` (Mood section)

- [ ] **Step 1: Replace the `.why` rule**

```css
/* The research note: a quiet aside with a hairline on the left, not a box. */
.why { margin-bottom: var(--space-cards); max-width: 65ch; font-size: var(--text-ui); color: var(--ink-2); padding-left: var(--s-4); border-left: 2px solid var(--rule); }
```

- [ ] **Step 2: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 3: Commit**

```bash
git add src/styles.css
git commit -m "Redesign Mood: research note as an aside

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Image tab

**Files:**
- Modify: `src/styles.css` (Image section)

- [ ] **Step 1: Replace these rules in the Image section**

```css
.image-grid { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--space-group); align-items: start; }
.image-tools { display: flex; justify-content: space-between; align-items: center; gap: var(--s-4); flex-wrap: wrap; margin-bottom: var(--s-4); }
.view-note { font-size: var(--text-ui); color: var(--ink-2); margin: 0 0 var(--s-4); display: flex; align-items: center; gap: var(--s-4); flex-wrap: wrap; }
```

```css
.drop {
  position: relative; min-height: 360px; border: 1px dashed var(--rule-strong); border-radius: var(--r);
  display: grid; place-items: center; background: transparent; overflow: hidden;
}
.drop.over { border-color: var(--ink); }
.drop.has-image { border: 0; background: transparent; min-height: 0; }
.drop-empty { text-align: center; padding: var(--s-7) var(--s-6); color: var(--ink-2); }
```

```css
.loupe span { font-family: var(--mono); font-size: var(--text-mono); background: #111; color: #fff; padding: var(--space-hairline) var(--s-2); border-radius: var(--r-xs); }
.picked { display: flex; flex-wrap: wrap; gap: var(--s-2); margin-top: var(--s-4); }
```

```css
.picked-item .mono { font-size: var(--text-mono); color: var(--ink-2); }
```

```css
.picked-preview { margin-top: var(--s-4); }
.image-results { display: grid; gap: var(--space-cards); }
.palette-group { display: grid; gap: var(--s-4); }
.palette-moods { display: flex; align-items: center; gap: var(--s-4); flex-wrap: wrap; }
.palette-moods .label { margin: 0; }
.share-list { display: grid; gap: var(--s-2); }
.share-row { display: grid; grid-template-columns: 28px 74px 1fr auto; gap: var(--s-4); align-items: center; font-size: var(--text-ui); }
```

- [ ] **Step 2: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 3: Commit**

```bash
git add src/styles.css
git commit -m "Redesign Image: open drop zone, mono values, consistent gaps

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Preview controls and contrast report

**Files:**
- Modify: `src/styles.css` (Preview: controls and report section only)

- [ ] **Step 1: Replace these rules**

```css
.preview-controls { display: flex; justify-content: space-between; gap: var(--s-4); flex-wrap: wrap; align-items: center; margin-bottom: var(--s-6); }
```

```css
.pv-swatch button { position: absolute; top: 0; right: 0; width: 24px; height: 24px; border-radius: 0 0 0 var(--chip-r); border: 0; font-size: var(--text-body); line-height: 24px; padding: 0; cursor: pointer; background: rgba(0,0,0,.6); color: #fff; opacity: 0; }
```

```css
.pv-add { width: 52px; height: 52px; border-radius: var(--chip-r); border: 1px dashed var(--rule-strong); background: transparent; cursor: pointer; font-size: var(--text-heading); color: var(--ink-3); }
.pv-opts { display: flex; gap: var(--s-4); align-items: center; flex-wrap: wrap; }
.roles { display: flex; flex-wrap: wrap; gap: var(--s-2) var(--s-4); margin-bottom: var(--s-6); }
.role { display: flex; align-items: center; gap: var(--s-2); font-size: var(--text-ui); color: var(--ink-3); }
.role select { font-family: var(--mono); font-size: var(--text-mono); color: var(--ink); background: transparent; border: 1px solid var(--rule-strong); border-radius: var(--r); padding: var(--s-1) var(--s-2); }
```

```css
.report .label + * { margin-bottom: var(--s-4); }
.report-head { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); }
.report-head .label { margin: 0; }
.report-head + * { margin-top: var(--s-4); }
.contrast { width: 100%; border-collapse: collapse; font-size: var(--text-ui); }
.contrast td { padding: var(--s-2) var(--s-1); border-bottom: 1px solid var(--rule); vertical-align: middle; }
.contrast td:first-child { font-family: var(--body); color: var(--ink-2); }
.contrast .lc { display: block; color: var(--ink-3); }
.pair { display: inline-grid; place-items: center; width: 34px; height: 22px; border-radius: var(--r-xs); font-weight: 600; font-family: var(--body); }
.badge { display: inline-block; padding: var(--space-hairline) var(--s-2); border-radius: var(--r-xs); border: 1px solid var(--rule-strong); }
```

- [ ] **Step 2: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 3: Commit**

```bash
git add src/styles.css
git commit -m "Redesign Preview controls and contrast report

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Theory and Saved tabs

**Files:**
- Modify: `src/styles.css` (Theory and Saved sections)

- [ ] **Step 1: Theory**

Replace the Theory section from `.ev {` through `.entry .who` with:

```css
.ev { font-size: var(--text-ui); padding: 0 var(--s-2); border-radius: var(--chip-r); border: 1px solid var(--ink-2); color: var(--ink); }
.ev.empirical { background: var(--panel-2); }
.ev.mixed { border-style: dashed; }
.ev.heuristic { border-style: dotted; color: var(--ink-2); }
.theory-list { columns: 3 320px; column-gap: var(--space-columns); }
.entry { break-inside: avoid; margin-bottom: var(--space-cards); font-size: var(--text-ui); }
.entry.flash { outline: 2px solid var(--ink); outline-offset: 3px; }
.entry-meta { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); margin-bottom: var(--s-2); }
.entry-year { font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-3); }
.entry h2 { font-weight: 600; font-size: var(--text-heading); line-height: 1.2; letter-spacing: -.015em; margin: 0 0 var(--s-1); }
.entry .who { color: var(--ink-3); margin: 0 0 var(--s-4); }
```

Also change the legend's gap: `.legend { … gap: var(--s-2) var(--s-6); … }` (keep the other properties).

- [ ] **Step 2: Saved**

Replace these rules in the Saved section:

```css
.tag-filter { display: flex; flex-wrap: wrap; gap: var(--s-2); margin-bottom: var(--s-6); }
```

```css
.title-input { font: 600 var(--text-body)/1.5 var(--body); color: var(--ink); background: transparent; border: 1px solid transparent; border-radius: var(--chip-r); padding: var(--space-hairline) var(--s-1); margin: calc(-1px - var(--space-hairline)) calc(-1px - var(--s-1)); min-width: 0; flex: 1; }
.title-input:hover { border-color: var(--rule-strong); }
.title-input:focus { background: transparent; }
.tags-row { display: flex; align-items: center; gap: var(--s-2); font-size: var(--text-ui); color: var(--ink-3); }
.tags-row input { flex: 1; min-width: 0; font-family: var(--body); color: var(--ink); background: transparent; border: 1px solid var(--rule-strong); border-radius: var(--chip-r); padding: var(--s-1) var(--s-2); }
.empty { color: var(--ink-3); padding: var(--s-6) 0; grid-column: 1 / -1; }
```

- [ ] **Step 3: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 4: Commit**

```bash
git add src/styles.css
git commit -m "Redesign Theory and Saved: Geist entry headings, open entries

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Dialogs, toast, info pages

**Files:**
- Modify: `src/styles.css` (Dialogs and toast; Footer, info pages, crash screen)

- [ ] **Step 1: Dialogs**

Replace the dialog rules from `dialog {` through `.art-exports .btn span` with:

```css
dialog { border: 0; border-radius: var(--r); padding: 0; background: var(--panel); color: var(--ink); box-shadow: var(--shadow); width: min(620px, calc(100vw - 32px)); }
dialog.wide { width: min(980px, calc(100vw - 32px)); }
dialog::backdrop { background: rgba(20,20,20,.45); }
dialog .label { font-size: var(--text-heading); letter-spacing: -.015em; margin: 0; }
.export { padding: var(--s-6); display: grid; gap: var(--space-stack); }
.export textarea { width: 100%; resize: vertical; background: transparent; border: 1px solid var(--rule-strong); border-radius: var(--r); padding: var(--s-3); font-family: var(--mono); font-size: var(--text-mono); }
.export-actions { display: flex; gap: var(--s-4); justify-content: flex-end; align-items: center; }
/* Art-app downloads read as a list: one row per format, hairlines between. */
.art-exports { display: grid; }
.art-exports .btn { justify-content: space-between; border-radius: 0; border-bottom: 1px solid var(--rule); padding-block: var(--s-3); }
.art-exports .btn span { font-family: var(--mono); font-size: var(--text-mono); color: var(--ink-3); }
```

Change the two tints-and-shades rules' sizes:

```css
.scale-row > b { font-size: var(--text-ui); font-weight: 600; align-self: center; overflow: hidden; text-overflow: ellipsis; }
```

In `.scale-step { … }`, change `font-size: var(--text-ui)` to `font-size: var(--text-mono)`.

- [ ] **Step 2: Toast**

In `.toast { … }`, change `font-size: var(--text-ui)` (it already is after Task 1; confirm) and add `box-shadow: var(--shadow);` at the end of the rule.

- [ ] **Step 3: Info pages**

Replace the info-page rules from `.info-page .lede` through `.license-list pre` with:

```css
.info-page .lede { font-size: var(--text-body); color: var(--ink); margin: 0 0 var(--s-2); }
.info-page h2 { font-size: var(--text-heading); font-weight: 600; letter-spacing: -.015em; margin: var(--s-7) 0 var(--s-2); }
.info-page p, .info-page li { color: var(--ink-2); line-height: 1.65; }
.info-page ul { padding-left: 1.25em; margin: var(--s-2) 0; }
.info-page li + li { margin-top: var(--s-2); }
.info-page a { color: var(--ink); }
.info-page .license-list { list-style: none; padding: 0; border-top: 1px solid var(--rule); }
.info-page .license-list li { border-bottom: 1px solid var(--rule); margin: 0; }
.license-list summary { cursor: pointer; padding: var(--s-3) 0; color: var(--ink); }
.license-list pre { white-space: pre-wrap; font-family: var(--mono); font-size: var(--text-mono); background: var(--panel); padding: var(--s-4); border-radius: var(--r); max-height: 24rem; overflow: auto; }
```

- [ ] **Step 4: Run the full check**

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 5: Commit**

```bash
git add src/styles.css
git commit -m "Redesign dialogs, toast and info pages

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Phones, cleanup, and the font-size check

**Files:**
- Modify: `scripts/check-tokens.mjs`
- Modify: `src/styles.css` (Responsive section, token cleanup)

- [ ] **Step 1: Add the font-size check**

In `scripts/check-tokens.mjs`, after the existing `css.split('\n').forEach(…)` block for spacing, add:

```js
// Type sizes (spec §2): every font-size outside the Preview sample site uses one of the five
// --text-* tokens. The sample site stands in for someone else's brand and keeps its own sizes.
const TYPE_TOKEN = /^(var\(--text-(title|heading|body|ui|mono)\)|inherit)$/
let inSiteSection = false, inSiteMedia = false
css.split('\n').forEach((line, i) => {
  if (line.startsWith('/* ========== Preview: the mock site')) inSiteSection = true
  else if (line.startsWith('/* ==========')) inSiteSection = false
  if (line.includes('/* Mock site */')) inSiteMedia = true
  else if (inSiteMedia && line === '}') inSiteMedia = false
  if (inSiteSection || inSiteMedia) return
  for (const decl of line.split(/[;{}]/)) {
    const m = decl.match(/^\s*font-size\s*:\s*(.+?)\s*$/)
    if (m && !TYPE_TOKEN.test(m[1])) problems.push(`src/styles.css:${i + 1}  ${decl.trim()}  →  use a --text-* token`)
  }
})
```

Also update the comment at the top of the file to mention font sizes.

- [ ] **Step 2: Run it to see what's left**

Run: `node scripts/check-tokens.mjs`
Expected: FAIL listing the touch-screen rule `font-size: 1rem` in the `@media (hover: none) and (pointer: coarse)` block. (If it lists anything else, it was missed in Tasks 2–9: fix it with the matching token.)

- [ ] **Step 3: Fix the remaining raw sizes and the phone rules**

In the 640px media query, delete the line `.brand-name { font-size: var(--text-heading); }` (the brand is already 16px everywhere), and change:

```css
  .base-chip { height: 96px; }
```

In the touch media query, change the iOS zoom rule to:

```css
  input, select, textarea, .field input, .field select, .role select, .tags-row input, .title-input { font-size: var(--text-body); }
```

In the 900px media query, change the two `gap: var(--s-6)` values on `.harmony-grid` and `.image-grid` to `gap: var(--space-field)` (same 32px, named).

- [ ] **Step 4: Remove interface leftovers**

```bash
grep -n "font-weight: 500\|text-transform: uppercase\|tracking-caps\|site-display" src/styles.css
```

Expected: matches only inside the sample site section (`.site-eyebrow`, `.post-kicker`, `.pf-tile`, `.site :is(...)`, `.site-logo`, `.site-band p`) and the two token definitions. Fix any other match: 500 becomes 600, and uppercase or tracking is removed. Then change the `--tracking-caps` comment in `:root` to `/* the Preview sample site only */` if the sample site uses it, or delete the token if `grep` shows no uses.

- [ ] **Step 5: Run the check script, then the full check**

Run: `node scripts/check-tokens.mjs`
Expected: `Spacing token check passed.`

Run: `npm run check`
Expected: everything passes.

- [ ] **Step 6: Commit**

```bash
git add src/styles.css scripts/check-tokens.mjs
git commit -m "Phones and cleanup; the token check now covers font sizes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Motion

Chosen by the user from a live demo on November 13, 2026: colors blend instead of snapping, palettes cascade in, "Copied" shows on the swatch, and the Saved count bumps; plus a short tab crossfade and softer swatch hover. Rules: 120–250ms, ease-out, only `opacity`, `transform`, and colors animate, and everything is off under `prefers-reduced-motion: reduce`.

**Files:**
- Modify: `src/state/helpers.ts` (`copy` returns whether it worked)
- Modify: `src/state/helpers.test.ts`
- Modify: `src/components/PaletteCard.tsx` (`Chip`: copied state)
- Modify: `src/components/Header.tsx` (count bump)
- Modify: `src/tabs/MoodTab.tsx` (cards remount on shuffle)
- Modify: `src/styles.css`
- Modify: `e2e/app.spec.ts`

- [ ] **Step 1: Write the failing unit test for `copy`'s result**

Add to `src/state/helpers.test.ts` (and add `copy` to its import from `./helpers`):

```ts
describe('copy', () => {
  // Node has no clipboard, so this is the "blocked by the browser" path.
  it('reports failure when the clipboard is unavailable, so nothing claims "Copied"', async () => {
    await expect(copy('#2F6FB0')).resolves.toBe(false)
  })
})
```

Run (PowerShell, repo root, capital D): `npx vitest run src/state/helpers.test.ts`
Expected: FAIL, `expected undefined to be false`.

- [ ] **Step 2: Make `copy` return a boolean**

In `src/state/helpers.ts`:

```ts
/** Copies text and shows a toast. Resolves true only if the clipboard accepted it. */
export async function copy(text: string, hex?: Hex): Promise<boolean> {
  const { showToast } = useStore.getState()
  try {
    await navigator.clipboard.writeText(text)
    showToast('Copied ' + (text.length > 24 ? 'to clipboard' : text), hex)
    return true
  } catch {
    showToast('Copy blocked by the browser. Select the text and copy it manually.')
    return false
  }
}
```

Run the test again. Expected: PASS.

- [ ] **Step 3: Write the failing e2e test for the swatch confirmation**

Add to `e2e/app.spec.ts` after the hex field test:

```ts
test('a copied swatch says so on the swatch itself', async ({ page, context, errors }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  const chip = page.locator('#schemeCards .card').first().locator('.chip').first()
  await chip.click({ position: { x: 10, y: 40 } })
  await expect(chip.locator('.chip-hex')).toHaveText('Copied ✓')
  await expect(chip.locator('.chip-hex')).toHaveText('#2F6FB0', { timeout: 3000 })
  void errors
})
```

Run: `npm run build`, then `npx playwright test -g "copied swatch" --project desktop`
Expected: FAIL, the hex text never becomes `Copied ✓`.

- [ ] **Step 4: Show "Copied ✓" on the chip**

In `src/components/PaletteCard.tsx`, inside `Chip`, add state and a handler, and use it for both the swatch click and the Copy tool button:

```tsx
  // "Copied ✓" replaces the hex for a moment, right where the click happened. Only after the
  // clipboard accepted it: a blocked copy keeps the hex and the toast explains.
  const [copied, setCopied] = useState(false)
  const copyHex = async () => {
    if (await copy(hex, hex)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    }
  }
```

Change the chip's `className` to `'chip' + (locked ? ' locked' : '') + (copied ? ' copied' : '')`, its `onClick` to `copyHex`, the Copy tool's `onClick` to `e => { e.stopPropagation(); copyHex() }`, and the hex span to:

```tsx
      <span className="chip-hex" style={{ color: ink }}>{copied ? 'Copied ✓' : shown}</span>
```

Run the e2e test again. Expected: PASS.

- [ ] **Step 5: Saved count bump**

In `src/components/Header.tsx` (add `useEffect, useRef` to the React import if missing):

```tsx
  // The count pops only when it goes up (a new save), not on page load or a delete.
  const prevCount = useRef(savedCount)
  const bump = savedCount > prevCount.current
  useEffect(() => { prevCount.current = savedCount })
```

Then give the count span `key={savedCount}` and `className={'count' + (bump ? ' bump' : '')}`, keeping its `aria-label`. The `key` remounts it so the animation replays.

- [ ] **Step 6: Mood cards replay their entrance on Shuffle**

In `src/tabs/MoodTab.tsx`, change the `PaletteCard` key from `key={i}` to ``key={`${mood}-${seed}-${i}`}``. Cards are controlled (their palettes live in the store), so remounting loses nothing; undo still restores the previous palettes. Check that `mood` and `seed` are in scope there.

- [ ] **Step 7: The motion CSS**

In `src/styles.css`, Base section, replace the three lines from `.panel, .card { animation: rise .35s ease both; }` through the `@media (prefers-reduced-motion: reduce)` line with:

```css
/* Motion (chosen from a demo). Short, ease-out, and only opacity, transform and colors.
   Panels crossfade when a tab opens; cards rise in, 40ms apart. */
.panel { animation: fade .15s ease-out both; }
.card { animation: rise .32s ease-out both; }
.cards > .card:nth-child(2) { animation-delay: 40ms; }
.cards > .card:nth-child(3) { animation-delay: 80ms; }
.cards > .card:nth-child(4) { animation-delay: 120ms; }
.cards > .card:nth-child(5) { animation-delay: 160ms; }
.cards > .card:nth-child(6) { animation-delay: 200ms; }
.cards > .card:nth-child(n + 7) { animation-delay: 240ms; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes bump { 40% { transform: scale(1.5); color: var(--ink); } }
/* Anyone who asks the system for less motion gets none: changes become instant. */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

In the Header section, add `display: inline-block;` to `.count { … }` and add after it:

```css
.count.bump { animation: bump .3s ease-out; }
```

In the Palette cards section, change the `.chip` rule's transition so colors blend and the hover is softer:

```css
  transition: flex-grow .25s cubic-bezier(.2, .7, .2, 1), background-color .2s ease-out, color .2s ease-out;
```

and add after the `.chip:hover .chip-hex, …` rule:

```css
.chip.copied .chip-hex { opacity: 1; animation: fade .18s ease-out; }
```

In the Harmony section, add `transition: background-color .2s ease-out;` to `.base-chip`.

- [ ] **Step 8: Run the full check**

Run: `npm run check`
Expected: everything passes, with one more unit test and one more e2e test than before.

- [ ] **Step 9: Check reduced motion**

With a throwaway Playwright script (`chromium.launch({ channel: 'chrome' })`, `page.emulateMedia({ reducedMotion: 'reduce' })`), load `#mood` and confirm `getComputedStyle(document.querySelector('.card')).animationName` is `none`; without emulation it is `rise`. Delete the script.

- [ ] **Step 10: Commit**

Commit from Git Bash with the message "Motion: colors blend, palettes cascade in, Copied on the swatch, Saved count bump" and the Co-Authored-By line.

---

### Task 12: Screenshots for review

**Files:** none in the repo. Screenshots go to the scratchpad.

- [ ] **Step 1: Build and serve**

Run: `npm run build`, then start the test server in the background: `node scripts/serve.mjs 4174`.

- [ ] **Step 2: Take screenshots**

Use the screenshot script from the brainstorming session , kept outside the repo in the session scratchpad. It launches installed Chrome with `channel: 'chrome'`. Copy it into the repo root as `.shots.tmp.mjs` so it can import `@playwright/test`, change its file prefix from `now-` to `new-`, add `'image', 'saved'` to its tab list, and add a dark-ground Harmony shot:

```js
await p.goto('http://localhost:4174/#harmony'); await p.getByRole('button', { name: /dark/i }).first().click(); await p.waitForTimeout(500)
await p.screenshot({ path: `${out}/new-harmony-dark.png` })
```

Run: `node ./.shots.tmp.mjs "<output folder outside the repo>"`, then delete `.shots.tmp.mjs`.

- [ ] **Step 3: Compare and report**

Also take the Harmony page at 1280 × 800 and 1920 × 1080 (`new-harmony-1280.png`, `new-harmony-1920.png`) and confirm: the brand mark's left edge, the page title's left edge, and the footer hairline's left end are the same x position (measure with `locator.boundingBox()`; they must match within 1px), and the custom-background swatch in the header is fully visible.

Open each `new-*.png` beside its `now-*.png`. Check against the spec: no boxes or shadows on the page, one filled button per screen, Geist only outside the sample site, the 240px Harmony sidebar, and the two-column scheme grid. Report anything that doesn't match before calling the redesign done.
