# Gallery redesign

Date: November 22, 2026
Branch: `gallery-redesign` (from `review-bug-fixes`)
Mockups: `.superpowers/brainstorm/1093-1795276938/content/design-v1.html` and `design-v2-other-tabs.html` (local only, not committed)

## Goal

The November 13 minimal redesign made the app quiet but left it flat and cluttered: every card stacked eight rows of text and links around the swatches, nearly all text was the same size and gray, and mono values read like debug output. This redesign makes **the user's colors the largest thing on every screen** and gives the interface a clear hierarchy, using a new type family.

Kept from the brief and earlier specs: no interface hue, the switchable neutral grounds, no shadows except on floating layers, WCAG 2.2 AA, the ink contrast rules in `src/styles.test.ts`, the ad slot plan (§5a of the November 13 spec), all features, keyboard shortcuts, and wording except where this spec says otherwise.

## 1. Type

- **IBM Plex Sans** for all interface text and **IBM Plex Mono** for values (hex, ratios, OKLCH, counts). Both are SIL Open Font License, self-hosted through Fontsource like today.
  - `@fontsource-variable/ibm-plex-sans` (latin, `wght` axis)
  - `@fontsource/ibm-plex-mono` latin 400 and 500
- Remove `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`. **Keep** `@fontsource/instrument-serif`: the Preview sample site and the brand sheet (`src/lib/brandsheet.ts`) still use it.
- Brand sheet sans and mono switch to Plex. `scripts/og.mjs` switches to Plex and `public/og.png` is regenerated.
- Sizes (replacing the five in `:root`):

  | Token | Size | Use |
  |---|---|---|
  | `--text-title` | clamp 30–40px, weight 500, tracking -0.025em, line height 1.05 | page title, one per page |
  | `--text-heading` | 20px, weight 500, tracking -0.01em | Theory entries, dialog titles, info-page subheads |
  | `--text-body` | 16px | reading text, scheme names (weight 600) |
  | `--text-ui` | 14px | controls, nav, descriptions |
  | `--text-mono` | 12px | values (mono only) |

- Weights: 400 for text, 500 for titles, buttons, and the current tab, 600 for scheme names and section headings. This replaces the brief's "400 and 600 only."
- Tabular figures (`font-variant-numeric: tabular-nums`) on every number that changes: the Saved count, ratios, percentages.

## 2. Ground and color tokens

- **The default ground becomes White**, and White's value changes from `#FFFFFF` to `#FAFAF9`. Light gray (N9), mid (N5), dark (N2), and custom stay, in that order after White.
  - Only the initial `ground` in `src/state/store.ts` changes (`'light'` to `'white'`). The store persists `ground` for every returning visitor, so they keep the light gray until they switch; new visitors start on White. No migration.
  - Reason: the light gray read as dull and muddy next to saturated palettes. White distorts light palettes more, so the other grounds stay one click away in the header.
- Re-derive the White ground's `--panel`, `--panel-2`, `--rule`, `--rule-strong`, and `--signature` for `#FAFAF9`, and re-run `src/styles.test.ts` on all grounds.
- `--raised` and `--raised-shadow` are removed with the raised tab (§4).

## 3. Scheme cards (Harmony, Mood, Image, Saved)

One shared card used on every tab that lists palettes (`src/components/PaletteCard.tsx`).

- **Swatch strip first.** One joined strip, 4px radius, 168px tall on desktop and 132px below 600px wide. Pale swatches keep `--swatch-edge`.
- **Area by width.** Where a palette has suggested areas (Harmony), each swatch's width is its share. This replaces the separate proportion bar and the "Suggested area: 61% · 39%" sentence. Where there are no areas, swatches are equal.
- **Values inside the color.** Each swatch always prints its hex (with `#`, replacing the separate hex row under the strip) and, when present, its % at the bottom left, in Plex Mono 12px. Text is black or white, whichever has the higher contrast against that swatch (`bestText` in `src/lib/color.ts`).
- **One line under the strip:** scheme name (16px, 600), harmony word in `--ink-3` 14px ("Harmonious", "Neutral", "Very harmonious"), then the actions right-aligned.
- **Description** (Harmony only): one paragraph under that line, 14px, `--ink-2`, max 520px wide. Kept because "explains why" is half of the brief's purpose.
- **Actions:** text buttons **Save**, **Preview**, any card-specific action (Reroll on Mood, Use first color as base, Delete on Saved, Extract again on Image), and **More**, 14px weight 500, 16px apart, underlined only on hover. More opens a menu with Export and Tints & shades, and shows the numeric harmony score under them ("Harmony score +0.10"). The menu is a floating layer: `--panel`, `--shadow`, full keyboard (arrows, Enter, Esc), focus returns to More on close.
- Harmony and Image use two columns (48px row gap, 40px column gap); Mood and Saved use three. One column below 900px.

## 4. Header and footer

- Brand mark and "Swatchbench" in Plex 600, 16px.
- **Tabs:** plain text, 14px. The current tab is `--ink` weight 500 with a 2px `--ink` underline at the header's bottom edge. Others are `--ink-3`. The tab track and raised current tab are removed. The Saved count stays, in Plex Mono with tabular figures.
- Ground switch: the row of 16px dots stays on desktop, after a hairline divider. On phones it is one 24px dot at the top right showing the current ground, which opens the same options.
- Below 900px the tabs move to a second row under the brand and scroll sideways, as today.
- Footer: same structure (site map, "Made by", the wordmark sign-off), set in Plex. Wordmark weight 600, tracking -0.05em.
- Every existing header behavior stays: forced-colors focus rings and current-tab visibility, roving tab focus, the Saved count bump.

## 5. Harmony

- Title row: "Schemes for {name}" on the left, Sort select on the right.
- **Base color strip** under the title, replacing the left column. One row: base swatch (64px square), hex field, Random, a value grid (RGB, HSL, OKLCH, On white, On black in two rows), and the hue wheel (128px; 96px below 640px wide) at the right end. The wheel is redrawn with thicker ring and handles for its smaller size. A second row holds the Wheel select, Vary lightness, and the wheel's one-line hint; then a hairline and the schemes.
- The wheel keeps dragging, arrow keys, and its label. Its caption ("Complementary · Artist wheel (RYB). Drag the ring…") becomes visually hidden `aria-describedby` text plus a `title` tooltip. The Vary lightness explanation moves into that checkbox's `title`.
- Below 600px the strip wraps: swatch, hex, Random, and wheel on the first row; OKLCH and On white on the second; the other values behind a "More values" disclosure. The first scheme's strip must start within the first 844px of a 390px-wide screen.

## 6. Mood

- Mood chips are borderless pills: a 3-color mini strip and the name. The selected mood is filled `--ink` with ground-colored text. Unselected chips get a `--panel-2` fill on hover.
- Tool row: **Shuffle** (the filled button), "or press Space", then "Build around my color" with its swatch. Hairline under it.
- Palettes in three columns using the shared card (§3).
- The mood's explanation and its sources move **below** the palettes, under a heading "Why these colors feel {mood}" with sources as underlined links instead of bordered buttons.

## 7. Image

- "Nothing is uploaded" becomes the page subtitle directly under the title.
- Two columns: the drop zone (1.5px dashed `--rule-strong`, 8px radius) and, before an image loads, a placeholder strip of five `--panel-2` blocks with "Its palette will appear here." The placeholder has the same height as the real strip, so nothing moves when the palette arrives.
- The screenshot hint shortens to "Or paste a screenshot with Ctrl+V" (⌘V on Apple devices, as today); the Win+Shift+S part goes.

## 8. Preview

- **Toolbar, one row:** layout segmented control, Light/Dark, Simulate select, then right-aligned **Save palette** (the filled button) and **More** (Tints & shades, Brand sheet, Copy link).
- **Palette swatches** (add, edit, remove the palette's own colors) stay at the start of the toolbar row, 40px instead of 52px.
- **Roles row:** the seven role selects become pills (swatch, role name, hex in mono). The native select is stretched invisibly over each pill, so clicking it opens the same list as today.
- **Contrast check:** title with Fix all on the right, a one-line subtitle "WCAG ratio and APCA Lc for each pairing", then rows of: pairing name, Aa sample, "16.69:1 · Lc 101" in mono, grade. Passing grades are plain text, no boxes. A failing row keeps its Fix button, so a fail never depends on color.
- The sample site (`.site` and `PreviewLayouts.tsx`) does not change.

## 9. Saved

- Title, the "this browser only" sentence as subtitle, and search, Back up all, and Restore on the right.
- Empty state: three placeholder strips of `--panel-2` blocks, then "Nothing saved yet. Press **Save** on any palette in Harmony, Mood, Image, or Preview."
- Saved palettes use the shared card (§3) in three columns. "Restore from backup" keeps its wording.

## 10. Theory

- Evidence labels become a four-step meter plus the word: Standard 4, Empirical 3, Mixed 2, Heuristic 1. Filled steps `--ink`, empty steps `--panel-2`. The legend under the subtitle uses the same marks.
- Category filters become underlined text tabs, the same style as the header.
- Two columns instead of three. Entry title 20px weight 500.
- "In this app:" loses its bold label and gets a 2px `--ink` rule on the left.

## 11. Dialogs, toast, info pages

Plex throughout, titles at `--text-heading`. No layout changes. Buttons follow §12.

## 12. Buttons and controls

Unchanged from the November 13 spec except: buttons and text buttons use weight 500, and the **one filled button per screen** rule now names Harmony (none), Mood (Shuffle), Image (none), Preview (Save palette), Saved (none).

## 13. Files

- `index.html`: `data-ground="white"` and `theme-color` `#FAFAF9`.
- `src/main.tsx`: font imports.
- `src/components/MoreMenu.tsx` (new): the card and Preview More menu.
- `src/styles.css`: tokens, base, header, cards, every tab.
- `src/components/Header.tsx`: tab markup without the track; phone ground dot.
- `src/components/PaletteCard.tsx`: strip with values inside, area by width, More menu.
- `src/tabs/HarmonyTab.tsx`, `MoodTab.tsx`, `ImageTab.tsx`, `PreviewTab.tsx`, `SavedTab.tsx`, `TheoryTab.tsx`.
- `src/state/store.ts`: initial ground.
- `src/lib/brandsheet.ts`, `scripts/og.mjs`, `public/og.png`.
- `src/generated/licenses.ts` (regenerated by `npm run licenses`), and the Credits page test in `e2e/app.spec.ts` that names font packages.
- `docs/project-brief.md` §6 and §9: fonts, weights, and default ground.

## 14. Testing

- `npm run check` after every step (lint and token check, typecheck, unit tests, build, Playwright and axe).
- Update e2e tests that read `.hexes span` to read `.chip-hex`, and tests that click Export, Tints & shades, or Brand sheet so they open More first.
- New e2e: the More menu opens with Enter, moves with arrow keys, closes with Esc, and returns focus.
- New e2e (phone project, `@phone`): the first scheme strip on Harmony is within the first viewport at 390 × 844.
- Contrast: `src/styles.test.ts` passes on all grounds after the White ground change. Hex labels inside swatches use `bestText`, as the hover labels do today; mid-tone swatches can't reach 4.5:1 with either black or white, which is a property of the color, not the interface.
- Before and after screenshots of every tab at 1440 × 900 and 390 × 844 on the White ground, plus Harmony on the dark ground, saved in the scratchpad for review.

## 15. Build order

One commit per step, each passing `npm run check`:

1. Fonts and tokens: Plex in, Geist out, type scale, White ground default and values. Brand sheet, OG image, licenses.
2. Header and footer.
3. Shared palette card and the More menu.
4. Harmony, including the base color strip.
5. Mood.
6. Image and Saved.
7. Preview controls and contrast check.
8. Theory, dialogs, toast, info pages.
9. Phone pass at 390px and tablet at 768px; brief update.

After step 9 and a passing `npm run check`, merge to `main` and push (the user asked for this on November 22, 2026).

## 16. Out of scope

- The Preview sample site, copy changes beyond those named here, the logo, new features, and ads.
