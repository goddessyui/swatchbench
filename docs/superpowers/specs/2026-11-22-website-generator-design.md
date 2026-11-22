# Website palette generator

Date: November 22, 2026
Branch: `website-generator` (from `gallery-redesign`, which matches `main` at `152193d`)
Research: chat summary of November 22, 2026 (Realtime Colors, Huemint, Colormind, Khroma, Radix, Adobe Leonardo, Material Color Utilities, Harmonizer, and others). Not committed.

## Goal

Preview answers "here's my palette; does it work on a website?" This feature adds the other half: "here's my brand color, or nothing; give me a website palette that works." It lives at the top of Preview, so everything Preview already does (the sample layouts, the contrast table with WCAG 2 and APCA, Fix all, color-vision simulation, Save, Export, and the share link) works on generated palettes with no extra code.

The method is the one Huemint uses as its baseline, without the trained model: build many candidates from harmony rules, assign each to website roles, drop the ones that fail any contrast check, and rank the rest by harmony score. It runs in the browser in a few milliseconds and needs no data or server.

## What already exists (not rebuilt)

- `Theory.uiPalette` assigns 2–6 colors to background, surface, text, muted text, primary, secondary, and accent. Background, surface, text, and muted text already use fixed OKLCH lightness levels tinted with the primary hue, so contrast doesn't depend on the hue.
- `contrastChecks` in `src/state/helpers.ts` runs the eight pair checks Preview's table shows, each with a pass test.
- `Theory.paletteScore` and `harmonyLabel` score a palette.
- `Moods.generate` builds palettes for a mood, optionally around an anchor color.
- The export dialog already writes role tokens (`--bg`, `--primary`, and the rest) for CSS, SCSS, Tailwind, and JSON.

## 1. Interface

A **Start from** row sits between the page title and the current palette swatches on the Preview tab.

| Control | What it does |
|---|---|
| **Brand color** (optional) | A swatch with a color picker and a hex field, built like Harmony's base color strip. Empty by default: a dashed swatch reading "No brand color". A × button clears it. |
| **Feel** | A select: "Any" (default) and the 16 moods by name, in Mood tab order. |
| **Generate** | Builds a palette from the brand color and feel for the current Light or Dark theme, and puts it in Preview. Pressing it again shows the next palette. |

- **Buttons:** Generate uses the outline button style. Save palette stays the one filled button on Preview, per the one-filled-button rule. *(Review: if Generate becomes the main action of this tab, swap the two.)*
- **Theme:** the existing Light/Dark switch sets the theme the generator checks against. Generation never happens on its own. Changing the brand color, feel, or theme only changes what the next Generate builds.
- **Phones:** below 640px the row stacks: brand swatch and hex field on one line, Feel and Generate on the next, each full width.
- **Accessibility:** every control has a visible label. The toast after Generate is announced, as all toasts are. The hex field uses the same draft and error rules as Harmony's (`typedHex`, "Use 3 or 6 hex digits, like #2F6FB0.").

## 2. Generation

A new pure module, `src/lib/sitegen.ts`, with one entry point:

```ts
generateSite(opts: { brand: Hex | null; feel: MoodId | 'any'; dark: boolean; seed: number }): SiteResult
interface SiteResult {
  colors: Hex[]                     // brand first when there is one
  passed: boolean                   // every required check passes
  failing: string[]                 // labels of checks that still fail
  brandNotes: string[]              // checks the brand color fails that the generator can't fix
  scheme: string                    // e.g. "Split complementary" or the mood name
}
```

### Candidates

- **Feel is "Any":** for each base color, every scheme in `Theory.SCHEMES`, built with `buildScheme` in both the RYB and OKLCH models, with lightness variation on and off (8 × 2 × 2 = 32 per base color).
  - With a brand color, the base is the brand. That gives 32 candidates.
  - Without one, 30 base colors are drawn from a seeded random generator (OKLCH lightness 0.45–0.8, chroma 0.06–0.2, any hue). That gives up to 960 candidates.
- **Feel is a mood:** `Moods.generate(mood, { seed, count: 12, anchor: brand })`. Mood palettes already follow the mood's hue, lightness, and chroma ranges.
- Candidates with more than six colors are cut to six (Preview's limit). Repeats are dropped.

### Filter

For each candidate:

1. Assign roles with `uiPalette(colors, { dark })`. When there's a brand color, the brand is the primary (see §3).
2. Run `contrastChecks(roles)`.
3. A candidate **passes** when every check passes, except checks whose `role` is `primary` while a brand color is set. The brand color can't change, so those checks don't rule a candidate out. They're reported as `brandNotes` instead.

### Rank and step

- Passing candidates are ranked by `paletteScore` (with the mood's chroma allowance when a mood is chosen, as Mood cards do). Near-duplicates are skipped: a candidate whose primary and secondary are both within OKLab distance 0.06 of an already-ranked candidate's.
- `seed` picks the result: Generate shows the 1st-ranked palette, then the 2nd, and so on.
- When the list runs out, the next press starts a new pool with the next random seed. With a brand color and "Any", the pool is the same 32 candidates every time, so it starts over at the top and says so: "That's every palette for this brand color. Starting over."

### When nothing passes

The result is the candidate with the fewest failing checks (ties broken by score), with `passed: false`. The toast says: "No palette passed every check. This is the closest; the contrast table shows what still fails." Fix all then works as usual.

## 3. Brand color handling

- The brand color is always `colors[0]` and is set as `overrides.primary`, so `uiPalette` can't move it to another role. This applies even when it doesn't reach 3:1 on the background.
- **Theme switches keep the brand:** today a theme switch clears `overrides`. With a brand color set, the switch keeps `overrides.primary`.
- **Brand notes:** under the brand field, one line per check the brand fails, with numbers. For example: "#F2C14E is too light for links on this background: 1.6:1, needs 4.5:1." These lines go away when the brand passes or is cleared. Changing how the sample site uses a brand color that's too light is a follow-up (§6).
- **Share links:** the link holds colors only, so a reloaded link loses the primary override. The brand still loads as the first color, and `uiPalette` keeps the first color as primary whenever it reaches 3:1. Links don't record the generator inputs.

## 4. State

The generator inputs live in the store, kept for the session only (not added to `partialize`):

```ts
gen: { brand: Hex | null; feel: MoodId | 'any'; seed: number }
```

- **Generate:** goes through Preview's existing `edit()`, so it's one undo step ("Undid generated palette"). It sets `colors` and `overrides` (`{ primary: brand }` or `{}`), then increments `seed`.
- **Resets:** changing the brand, feel, or theme resets `seed` to 0, so the next Generate starts from the best palette for the new inputs.
- **Palettes from other tabs:** generating counts as Preview's own edit, so it doesn't interact with `previewNext`. A palette picked on another tab still replaces a generated one the next time Preview opens. That replacement can be undone.

## 5. Code changes

- `src/lib/sitegen.ts` (new): `generateSite` as above.
- `src/lib/contrast.ts` (new): move `ContrastCheck`, `contrastChecks`, and `checkFails` here from `src/state/helpers.ts`, typed with `Theory.RoleId`. A `lib` module shouldn't import from `state`. `helpers.ts` re-exports them so existing imports keep working.
- `src/lib/moods.ts`: export `rng` so `sitegen.ts` uses the same seeded generator.
- `src/state/store.ts`: the `gen` field and its setters.
- `src/tabs/PreviewTab.tsx`: the Start from row, brand notes, and Generate. Theme switches keep the brand override.
- `src/styles.css`: the Start from row and its phone layout, using existing tokens only (`scripts/check-tokens.mjs` must pass).

## 6. Follow-ups (each gets its own spec)

1. **Border and focus contrast:** add a border role and check borders, input outlines, and focus rings at 3:1 against background and surface (WCAG 1.4.11). No other tool checks these.
2. **Light and dark together:** show both themes side by side. Check that each keeps the same order of emphasis (text over muted text over borders).
3. **Dark tokens in exports:** CSS and Tailwind exports get a dark block (`@media (prefers-color-scheme: dark)` and a `.dark` class).
4. **A brand color that's too light:** when the brand fails as link or text color, the sample site uses a darker step of its scale for links and keeps the brand for fills, and says so.

## 7. Testing

**Unit (`src/lib/sitegen.test.ts`):**
- For the brands #2F6FB0, #E59A3A, #F2C14E, #C2272D, and #111111, and no brand, in both themes with feel "Any":
  - a passing result
  - every required check passes on `uiPalette` of the result
  - the brand is `colors[0]`
- For #F2C14E on Light: a brand note for links, and the result still passes.
- The same inputs give the same result. Seeds 0 and 1 give different palettes.
- Each of the 16 moods with no brand, Light: a result, plus a list of any moods that never pass. These are reported, not hidden.
- `contrast.ts` is moved as is: existing helper tests pass unchanged.

**End to end (`e2e/app.spec.ts`):**
- On Preview, enter brand #2F6FB0 and press Generate. The first swatch is #2F6FB0, and the table shows no Fix all button.
- Press Generate again: the palette changes. Ctrl+Z restores the previous one.
- With a brand set, switch to Dark: the first swatch is still the brand.
- Brand #F2C14E: the brand note is visible.
- The existing axe checks cover the new row on the Preview page, desktop and phone.

**Done when:** `npm run check` passes and the generator is checked by eye at 1440px and 360px on the White and Dark grounds.

## Out of scope

- A separate Website tab
- Machine learning, trained models, or scraped datasets
- Material Color Utilities (HCT)
- Saving generator inputs between visits, or putting them in share links
- Locking colors other than the brand color
