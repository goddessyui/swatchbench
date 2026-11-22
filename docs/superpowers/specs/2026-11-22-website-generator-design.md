# Website palette generator

Date: November 22, 2026 (updated the same day, after the Mockups tab gained Neutrals, the role picker, and plain-language terms)
Branch: `website-generator`, on `main` at `f415d4f`
Research: chat summary of November 22, 2026 (Realtime Colors, Huemint, Colormind, Khroma, Radix, Adobe Leonardo, Material Color Utilities, Harmonizer, and others). Not committed.

## Goal

The Mockups tab answers "here's my palette; does it work on a website?" This feature adds the other half: "here's my brand color, or nothing; give me a website palette that works." It lives at the top of Mockups, so everything that tab already does works on generated palettes with no extra code:
- the six mockups
- the contrast table: WCAG 2, with APCA Lc as a second opinion
- Fix all
- the role picker
- Neutrals
- color-vision simulation
- Save, Export, and the share link

The method is the one Huemint uses as its baseline, without the trained model:
1. Build many candidates from harmony rules.
2. Assign each to website roles.
3. Drop the ones that fail any contrast check.
4. Rank the rest by harmony score.

It runs in the browser in a few milliseconds and needs no data or server.

## What already exists (not rebuilt)

- `currentRoles` in `src/state/helpers.ts` turns a Mockups state into the seven roles. It runs `Theory.uiPalette`, applies the chosen Neutrals (`applyNeutrals`), then any manual picks (`overrides`). The generator judges candidates with the same calculation (see §5), so what it promises matches what the tab shows.
- `contrastChecks` runs the eight pair checks in the contrast table. `roleCheck` and `roleGrade` give each role's grade against its partner color, as the role picker shows it.
- `Theory.paletteScore` and `harmonyLabel` score a palette.
- `Moods.generate` builds palettes for a mood, optionally around an anchor color.
- The role picker (`RolePicker.tsx`) flags a role that fails its check with "Fails" on its pill. "Back to auto" there drops a manual pick.
- Plain-language terms (`Term.tsx` and `lib/glossary.ts`) explain any word a non-designer may not know.
- The export dialog writes role tokens (`--bg`, `--primary`, and the rest) for CSS, SCSS, Tailwind, and JSON. It doesn't write dark-theme tokens yet (see §7).

## 1. Interface

A **Start from** row sits between the page title and the palette swatches on the Mockups tab.

| Control | What it does |
|---|---|
| **Brand color** (optional) | A swatch with a color picker and a hex field, built like the Color wheel tab's base color. Empty by default: a dashed swatch reading "No brand color". A × button clears it. A small "Use my base color (#2F6FB0)" link fills it with the Color wheel base color, the same color Mood builds around by default. |
| **Feel** | A select: "Any" (default) and the 16 moods by name, in Mood tab order. |
| **Generate** | Builds a palette from the brand color and feel, for the current Light or Dark theme and Neutrals, and puts it on the mockups. Pressing it again shows the next palette. |

- **Buttons:** Generate uses the outline button style. Save palette stays the one filled button on Mockups, per the one-filled-button rule. *(Review: if Generate becomes the main action of this tab, swap the two.)*
- **Theme and Neutrals:** the existing Light/Dark switch and Neutrals menu set what the generator checks against. Generation never happens on its own. Changing the brand color, feel, theme, or Neutrals only changes what the next Generate builds.
- **Plain language:** "Brand color" and "Feel" are terms with definitions, added to `lib/glossary.ts`:
  - **Brand color:** "The one color your brand must use, such as a logo color. The generator keeps it and builds the rest around it."
  - **Feel:** "The mood you want the site to have. Each one uses the hues, lightness, and intensity that research links to that mood."
- **Phones:** below 640px the row stacks. The brand swatch and hex field go on one line; Feel and Generate go on the next, each full width.
- **Accessibility:**
  - Each select and checkbox keeps its accessible name through `aria-label`, as Neutrals and Color vision do. The words beside it open the term's definition.
  - The toast after Generate is announced, as all toasts are.
  - The hex field uses the same draft and error rules as the Color wheel's (`typedHex`, "Use 3 or 6 hex digits, like #2F6FB0.").

## 2. Generation

A new pure module, `src/lib/sitegen.ts`, with one entry point:

```ts
generateSite(opts: {
  brand: Hex | null
  feel: MoodId | 'any'
  dark: boolean
  neutrals: NeutralsId
  seed: number
}): SiteResult

interface SiteResult {
  colors: Hex[]          // brand first when there is one
  passed: boolean        // every required check passes
  failing: string[]      // labels of checks that still fail
  brandNotes: string[]   // checks the brand color fails that the generator can't fix
  scheme: string         // e.g. "Split-complementary" or the mood name
}
```

### Candidates

- **Feel is "Any":** for each base color, every scheme in `Theory.SCHEMES`, built with `buildScheme` in both the RYB and OKLCH models, with lightness variation on and off. That's 8 × 2 × 2 = 32 candidates per base color.
  - With a brand color, the base is the brand, which gives 32 candidates.
  - Without one, 30 base colors come from a seeded random generator (OKLCH lightness 0.45–0.8, chroma 0.06–0.2, any hue). That gives up to 960 candidates.
- **Feel is a mood:** `Moods.generate(mood, { seed, count: 12, anchor: brand })`. Mood palettes already follow the mood's hue, lightness, and chroma ranges.
- Candidates with more than six colors are cut to six, the Mockups limit. Repeats are dropped.

### Filter

For each candidate:

1. Build the roles with `rolesFor(colors, theme, neutrals, overrides)` (see §5), the same calculation the tab uses. When there's a brand color, `overrides` is `{ primary: brand }` (see §3); otherwise it's empty.
2. Run `contrastChecks(roles)`.
3. A candidate **passes** when every check passes, except checks whose `role` is `primary` while a brand color is set. The brand color can't change, so those checks don't rule a candidate out. They're reported as `brandNotes` instead.

### Rank and step

- **Ranking:** passing candidates are ranked by `paletteScore`. When a mood is chosen, the mood's chroma allowance applies, as on Mood cards.
- **Near-duplicates:** a candidate is skipped when its primary and secondary are both within OKLab distance 0.06 of an already-ranked candidate's.
- **Stepping:** `seed` picks the result. Generate shows the 1st-ranked palette, then the 2nd, and so on.
- **When the list runs out:** the next press starts a new pool with the next random seed. With a brand color and "Any", the pool is the same 32 candidates every time, so it starts over at the top and says so: "That's every palette for this brand color. Starting over."

### When nothing passes

The result is the candidate with the fewest failing checks, with ties broken by score, and `passed: false`. The toast says: "No palette passed every check. This is the closest; the contrast table shows what still fails." Fix all then works as usual.

## 3. Brand color handling

- **The brand stays primary:** the brand color is always `colors[0]` and is set as `overrides.primary`, so `uiPalette` can't move it to another role. This applies even when it doesn't reach 3:1 on the background.
- **Theme switches keep the brand:** today a theme switch clears `overrides`. With a brand color set, the switch keeps `overrides.primary`. A Neutrals change already keeps it, since it clears only background, surface, text, and muted text.
- **Role picker:** the Primary pill shows the brand like any manual pick. "Back to auto" on Primary drops the brand override for this palette but leaves the Start from field as it is. The next Generate applies the brand again.
- **Brand notes:** under the brand field, one line per check the brand fails, with numbers. For example: "#F2C14E is too light for links on this background: 1.6:1, needs 4.5:1." The numbers come from `roleCheck` and the contrast checks, and the lines go away when the brand passes or is cleared. The Primary pill already says "Fails" in that case. Changing how the mockups use a brand color that's too light is a follow-up (§7).
- **Share links:** the link holds colors only, so a reloaded link loses the primary override. The brand still loads as the first color, and `uiPalette` keeps the first color as primary whenever it reaches 3:1. Links don't record the generator inputs.

## 4. State

The generator inputs live in the store, kept for the session only (not added to `partialize`):

```ts
gen: { brand: Hex | null; feel: MoodId | 'any'; seed: number }
```

- **Generate:** goes through the Mockups tab's existing `edit()`, so it's one undo step ("Undid generated palette"). It sets `colors` and `overrides` (`{ primary: brand }` or `{}`), which clears earlier manual picks from the role picker, then increments `seed`. Theme and Neutrals stay as they are.
- **Resets:** changing the brand, feel, theme, or Neutrals resets `seed` to 0, so the next Generate starts from the best palette for the new inputs.
- **Palettes from other tabs:** generating counts as the Mockups tab's own edit, so it doesn't interact with `previewNext`. A palette picked on another tab (a card click, a base color change, an Image pick) still replaces a generated one the next time Mockups opens. That replacement can be undone.

## 5. Code changes

- `src/lib/sitegen.ts` (new): `generateSite` as above.
- `src/lib/contrast.ts` (new): move `ContrastCheck`, `contrastChecks`, `checkFails`, `RoleCheck`, `roleCheck`, and `roleGrade` here from `src/state/helpers.ts`, typed with `Theory.RoleId`. A `lib` module shouldn't import from `state`. `helpers.ts` re-exports them so existing imports keep working.
- `src/lib/roles.ts` (new): `rolesFor(colors, theme, neutrals, overrides)`, the body of today's `currentRoles` (the chromatic filter, `uiPalette`, `applyNeutrals`, then overrides). `currentRoles(p)` in `helpers.ts` becomes a one-line call to it, so there's one definition of "the roles for these colors," and `sitegen.ts` uses it too.
- `src/lib/moods.ts`: export `rng` so `sitegen.ts` uses the same seeded generator.
- `src/lib/glossary.ts`: add `brand` and `feel`.
- `src/state/store.ts`: the `gen` field and its setters.
- `src/tabs/PreviewTab.tsx`: the Start from row, brand notes, and Generate. Theme switches keep the brand override.
- `src/styles.css`: the Start from row and its phone layout, using existing tokens only (`scripts/check-tokens.mjs` must pass).

## 6. Testing

**Unit (`src/lib/sitegen.test.ts`):**
- For the brands #2F6FB0, #E59A3A, #F2C14E, #C2272D, and #111111, and no brand, in both themes, with feel "Any" and Neutrals "Tinted":
  - a passing result
  - every required check passes on `rolesFor` of the result
  - the brand is `colors[0]`
- The same for one Neutrals preset (Warm), since it changes the background every check depends on.
- For #F2C14E on Light: a brand note for links, and the result still passes.
- The same inputs give the same result. Seeds 0 and 1 give different palettes.
- Each of the 16 moods with no brand, Light: a result, plus a list of any moods that never pass. These are reported, not hidden.
- The moved contrast code: existing helper tests pass unchanged.

**End to end (`e2e/app.spec.ts`):**
- On Mockups, enter brand #2F6FB0 and press Generate. The first swatch is #2F6FB0, and the table shows no Fix all button.
- Press Generate again: the palette changes. Ctrl+Z restores the previous one.
- With a brand set, switch to Dark: the first swatch and the Primary pill are still the brand.
- Brand #F2C14E: the brand note is visible, and the Primary pill says "Fails."
- "Use my base color" fills the brand field with the Color wheel's base color.
- The existing accessibility audits cover the new row on the Mockups page, desktop and phone.

**Done when:** `npm run check` passes and the generator is checked by eye at 1440px and 360px on the White and Dark grounds.

## 7. Follow-ups (each gets its own spec)

1. **Border and focus contrast:** add a border role and check borders, input outlines, and focus rings at 3:1 against background and surface (WCAG 1.4.11). No other tool checks these.
2. **Light and dark together:** show both themes side by side, and check that each keeps the same order of emphasis (text over muted text over borders).
3. **Dark tokens in exports:** CSS and Tailwind exports get a dark block (`@media (prefers-color-scheme: dark)` and a `.dark` class).
4. **A brand color that's too light:** when the brand fails as link or text color, the mockups use a darker step of its scale for links, keep the brand for fills, and say so.

## Out of scope

- A separate Website tab
- Machine learning, trained models, or scraped datasets
- Material Color Utilities (HCT)
- Saving generator inputs between visits, or putting them in share links
- Locking colors other than the brand color
