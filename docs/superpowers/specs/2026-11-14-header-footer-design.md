# Header and footer

Date: November 14, 2026
Branch: `minimal-redesign`
Builds on: `docs/superpowers/specs/2026-11-13-minimal-redesign-design.md`

## Goal

Make the header and footer feel finished and beautiful while keeping the interface colorless. Chosen with mockups: header direction A, and a footer that combines A's site map with B's large wordmark. The phone version was revised after review (the first mockup clipped the wordmark and the tab track).

## Header

### Desktop (above 900px)

- One row: brand on the left, the **tab track** in the middle, the **background capsule** on the right (`justify-content: space-between`; the tabs no longer stretch).
- **Tab track:** a capsule (`border-radius: 999px`) filled with `--panel-2`, 3px inner padding, 2px between tabs. Each tab is a capsule with `var(--s-2) var(--s-3)` padding, 14px text, `--ink-3`.
- **Current tab:** raised: background `--raised`, `--ink`, weight 600, `box-shadow: 0 1px 2px rgba(0,0,0,.08)`. The bold-width reservation (`.tab-label`) stays, so tabs never shift.
- **Background capsule:** the five background dots inside a capsule with a 1px `--rule` border and `var(--s-1) var(--s-2)` padding. The visible "Background" label is removed on every width; each dot keeps its accessible name.
- Focus rings on tabs use `outline-offset: -2px` so they sit inside the capsule and are never clipped.

### Tablet and phone (900px and below)

- The tabs keep their own row (as now). The track becomes a **complete capsule inside the page margins**, and the tabs **scroll inside it**: a wrapper (`.tabs-track`) holds the capsule fill, `overflow: hidden`, and a fade on its right end (`::after`, `--panel-2` to transparent, 40px, pointer-events none). The inner `.tabs` scrolls horizontally with no scrollbar and enough end padding that the last tab scrolls clear of the fade. The current tab still scrolls into view on selection.
- The fade appears only at 900px and below. On desktop the track doesn't scroll.

### Phone (640px and below)

- First row: brand left, background toggle right. The toggle becomes a **bordered capsule** (1px `--rule-strong`) with the current background's dot and its name as the app already labels it ("White", "Light gray", "Mid gray", "Dark", or "Custom"), in 14px text. Touch target stays at least 44px tall. The popover with the five backgrounds is unchanged.

### New token

`--raised`: the current tab's fill, lighter than `--panel-2` on every ground.

| Ground | `--panel-2` (track) | `--raised` (current tab) |
|---|---|---|
| Light | `#D9D9D6` | `#F4F4F2` |
| White | `#E9E9E8` | `#FFFFFF` |
| Mid | `#999998` | `#B8B8B7` |
| Dark | `#3B3B3C` | `#4A4A4C` |

`src/styles.test.ts` checks the ink levels on `--raised` like the other surfaces, and the custom ground sets `--raised` too (lighter than its `--panel-2`; covered by a unit test).

## Footer

### Desktop

- Inside the content column, after the existing hairline:
  1. **Site map**, four columns (`1.4fr 1fr 1fr 1fr`, 32px gap):
     - **About:** the brand (mark and name) and the mission line: "Colors that work together, for artists and designers. It runs in your browser: images and palettes never leave your device."
     - **Tools:** links to Harmony, Mood, Image, Preview, Saved (`#harmony` … `#saved`).
     - **Learn:** Theory, Privacy and terms, Accessibility, Credits and licenses (`#theory`, `#privacy`, `#accessibility`, `#licenses`).
     - **Made by:** "Tzarina Paula" linking to the portfolio (as now), then "Illustrator and IT graduate".
  2. **Wordmark sign-off:** "Swatchbench" in Geist 600, letter spacing −0.05em, line height 0.85, 48px below the site map, sized to the column: `--text-signature: min(16.5cqi, 10rem)` with the footer as an inline-size container. Color `--signature` (faint, decorative). It bleeds slightly off the bottom of the page (`margin-bottom: -0.09em`; the footer clips overflow). `aria-hidden="true"`; it isn't a heading or a link.
- Column headings ("Tools", "Learn", "Made by") are `h2` elements styled at 14px, 600, `--ink`. Links are `--ink-2`, line height 2, underlined on hover only (the site map is a list of navigation, like a menu). The two navigation columns are `nav` elements with labels "Tools" and "Learn".
- Link text stays identical to today's footer links, so tests and muscle memory keep working.

### Phone

- About on its own row, Tools and Learn side by side (two columns, 20px gap), Made by as one line ("Made by Tzarina Paula, illustrator and IT graduate."), then the wordmark. It fits exactly at 320–430px because of the container units.

### New tokens

`--text-signature` (decorative wordmark only; the token check allows it in addition to the five text sizes) and `--signature` per ground: Light `#D2D2CF`, White `#ECECEA`, Mid `#848483`, Dark `#333335`; custom grounds derive it from their `--rule`.

## Out of scope

The header's logo mark itself (to be hand-drawn later), motion, and the Preview sample site.

## Testing

- `npm run check` green (lint and token check, typecheck, unit tests, build, Playwright with axe).
- Measurements at 320, 360, 390, 768, 900, 901, 1280, and 1440px: no horizontal page scroll; the footer wordmark's `scrollWidth` equals its `clientWidth`; the tab track's right edge is inside the page margin; every tab can be reached (keyboard and scroll); brand, page title, and footer content share one left edge (as now).
- Screenshots of the header and footer on all four grounds at 1440px and on light at 390px.
