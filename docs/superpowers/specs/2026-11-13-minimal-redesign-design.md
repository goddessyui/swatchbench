# Minimal redesign

Date: November 13, 2026
Branch: `minimal-redesign`

## Goal

Make Swatchbench look modern, clean, and minimalist, with explicit rules for whitespace, spacing, type sizes, and the number of fonts. Features, wording, keyboard shortcuts, and contrast rules don't change.

This replaces the "sophisticated, editorial" lead feeling in `docs/project-brief.md` §3 (updated there too), for Swatchbench only. The new lead feeling is **a quiet, neutral instrument**: precise, uncluttered, and colorless so the user's colors carry the screen.

## Decisions (chosen with mockups)

| Question | Choice |
|---|---|
| Direction | C, neutral gray instrument: one light neutral gray, no boxes, hairline dividers |
| Fonts | Geist only, plus Geist Mono for values (2 families, down from 3) |
| Harmony layout | Two-column grid of schemes, base color and wheel in a 240px left column |

## Why, from the app's own Theory tab

- **Chevreul (simultaneous contrast):** colored chrome shifts how nearby colors look, so the interface stays achromatic.
- **Munsell and Albers:** a mid-light neutral is the honest surround for judging color. The default background is about Munsell N9, and the background switch (white, light, mid, dark, custom) stays.
- **60-30-10 and Itten's contrast of extension:** the neutral interface is the 60%; the user's swatches are the largest colored areas on screen; nothing in the chrome competes as an accent.
- **Gestalt proximity:** space inside a group is smaller than space between groups, so groups read without boxes or shadows.

## 1. Color and surfaces

Light ground (default):

| Token | Value | Use |
|---|---|---|
| `--ground` | `#E4E4E2` | Page background (about Munsell N9) |
| `--rule` | `#C9C9C6` | 1px decorative hairlines between groups (1.30:1, decorative only) |
| `--rule-strong` | `#828280` | Borders of inputs, selects, and segmented controls (3.02:1, meets WCAG 1.4.11) |
| `--panel` | `#EDEDEB` | Only for things that float: dialogs, toast, menus |
| `--ink` | `#141414` | Text, at least 7:1 on ground and panel |
| `--ink-2` | `#3E3E41` | Secondary text, at least 6:1 |
| `--ink-3` | `#5B5B5E` | Muted text, at least 4.5:1 |

- White, mid, and dark grounds keep their current ground and ink values. Their `--rule`, `--rule-strong`, and `--panel` values are re-checked (`--rule-strong` at least 3:1 against ground) against the same contrast rules.
- **No cards and no shadows.** `.card` loses its background, padding box, and shadow; a scheme is a hairline-topped group. `--shadow` is kept only for dialogs and the toast.
- Radius: 6px for inputs, buttons, and dialogs; 4px for swatch strips. No other radii.

## 2. Type

- **Families:** Geist (`--body`) for all interface text; Geist Mono (`--mono`) only for hex codes, ratios, Lc values, and other numbers. Remove Instrument Serif from the interface and from `main.tsx` imports, unless the Preview sample site still uses it (then it stays scoped to `.site`).
- **Sizes (5):**

| Token | Size | Use |
|---|---|---|
| `--text-title` | 32px (`clamp(26px, 2.2vw + 1rem, 32px)`) | Page title, one per page |
| `--text-heading` | 20px | Section headings: Theory entries, dialog titles, info pages |
| `--text-body` | 16px | Body text, scheme names, the brand |
| `--text-ui` | 14px | Controls, nav, descriptions, hints |
| `--text-mono` | 12px | Mono values only |

- **Weights (2):** 400 and 600. Labels that need emphasis use 600, not uppercase.
- Titles: line height 1.1, letter spacing −0.03em. Section headings: −0.015em. Text: line height 1.5.
- Remove uppercase labels with wide letter spacing (`--tracking-caps` and the six `text-transform: uppercase` rules), except inside the Preview sample site.
- Every `font-size` in `styles.css` outside `.site` uses one of the five tokens. No raw sizes.

## 3. Spacing and layout

The existing 8px scale (`--s-1` … `--s-9`) stays. The interface uses six values:

| Value | Job |
|---|---|
| 4px | A heading to its description; a label to its input |
| 8px | Swatches to their hex codes; controls in a row |
| 16px | Inside a group: title, swatches, actions; hairline to content |
| 32px | Page title to content; between columns of schemes |
| 48px | Between groups vertically; page edges on desktop |
| 64px | Between the sidebar and the main column |

- These six govern space **between** elements (gaps and margins). Padding **inside** a control (buttons, inputs, pills, badges) may also use 2px and 12px, from the same scale, so controls keep a comfortable 1:2 or 2:3 shape.
- Page edges: `clamp(16px, 4vw, 48px)` (unchanged token `--space-gutter`).
- Semantic tokens are remapped to these values: `--space-card` becomes 16px inside a group, `--space-cards` becomes 48px between groups vertically and 32px between columns (new `--space-columns`), and `--space-group` becomes 64px.
- Harmony: left column 240px (base color, hex field, values, wheel), 64px gap, then a two-column scheme grid with 32px column gap and 48px row gap. One column below 900px.
- `scripts/check-tokens.mjs` keeps enforcing token-only spacing. Extend it to fail on raw `font-size` values outside `.site`.

## 4. Buttons and controls

- **One filled button per screen** for the main action (for example, Save palette on Preview). It uses `--ink` fill and the ground color for text.
- Everything else is a **text button**: no border or fill, weight 400 in `--ink`, underline on hover, focus ring as today. Card actions (Preview on a site, Save, Export, Tints & shades) become text buttons in one row with 16px gaps.
- Segmented controls (Website/Shop/…, Light/Dark) keep a 1px `--rule-strong` border, with the selected segment filled `--ink`.
- Inputs and selects: 1px `--rule-strong` border, 6px radius, transparent fill, 14px text.
- Touch targets stay at least 44px tall on touch screens (`--target-touch`).

## 5. Header

- Brand "Swatchbench" in Geist 600, 16px, with the current mark. No serif.
- Nav items in 14px; the current tab in 600 weight and `--ink`, others in `--ink-3`. No pill background on the current tab.
- The background switch keeps its swatch dots; the "BACKGROUND" label becomes sentence case "Background" in 14px.
- A 1px `--rule` line under the header instead of a shadow.
- **One left edge.** The header's contents line up with the page column: the brand mark starts exactly where the page title starts, at every window width. Today the logo, the footer line, and the content start at three different places.
- The footer's hairline is exactly as wide as the content, not the wider outer column.
- At 1280px, 1440px, and 1920px wide, nothing in the header is clipped (the background swatches were cut off at the right edge in a screenshot).

## 5a. Ad slot (designed now, built later)

Ads are planned after a custom domain and some traffic (`swatchbench-ads-plan`), so no ad code is written in this redesign. The placement is fixed now so ads drop in without a layout change:

- One banner, **above the footer**, after the page content, at the column's width. Never beside or between swatches, and never on the Preview tab (people judge contrast there, and an ad's colors would change how nearby colors look).
- Its height is reserved before the ad loads, so the page doesn't jump. Sizes: 728 × 90 on desktop, 320 × 100 on phones, or a contextual unit of about 330 × 125.
- Labeled "Ad" in 12px `--ink-3`, wrapped in `<aside aria-label="Advertisement">`, 48px above the footer hairline.
- Not sticky, no pop-ups, no autoplay, and never tinted or filtered (ad networks forbid altering ads).
- When it's built: add the network's domains to the CSP in `vercel.json`, add `public/ads.txt`, and rewrite the Privacy page's "no ads" and "no requests to other companies" lines.

## 6. Out of scope

- The Preview sample site (`.site` and its layouts): it demonstrates the user's palette and keeps its own fonts and sizes.
- Copy changes, new features, the logo, and the harmony score findings in `docs/field-test-2026-11-10.md`.

## 7. Build order

One commit per step, each passing `npm run check`:

1. Tokens: color, type, spacing tokens and fonts in `:root`; base styles.
2. Header and footer.
3. Shared pieces and controls: buttons, inputs, selects, segmented controls.
4. Harmony tab and palette cards.
5. Mood tab.
6. Image tab.
7. Preview tab controls and contrast report (not the sample site).
8. Theory and Saved tabs.
9. Dialogs, toast, info pages, crash screen.
10. Responsive pass at 390px and 768px; extend `check-tokens.mjs` for font sizes.

## 8. Testing

- `npm run check` after every step: lint and token check, typecheck, unit tests, build, and the Playwright and axe accessibility tests.
- Before and after screenshots of every tab at 1440 × 900 and 390 × 844 on the light ground, plus Harmony on the dark ground, saved outside the repo for review.
- Contrast: re-verify `--ink`, `--ink-2`, and `--ink-3` against `--ground` and `--panel` on all four grounds after step 1.
