# Field test: portfolio palette (November 10, 2026)

Swatchbench's library code was run on a real job: picking a palette for the IT portfolio home page from Tzarina's illustrated self-portrait. Image extraction worked well. Two problems showed up in the harmony score and the UI palette.

## What worked

`extract()` on a 200 × 325 sample of the portrait (Balanced mood) found the parts of the picture a person would name, in under half a second:

| Hex | Share | What it is |
|---|---|---|
| #FEEFF2 | 51.0% | Blush background |
| #5C4138 | 26.1% | Hair |
| #DAC0B2 | 12.1% | Skin |
| #A35D67 | 0.5% | Glasses frames |

The palette built from these looked right on the page. Muted and Deep moods also behaved as expected.

## Finding 1: the harmony score doesn't separate good palettes from bad ones

**Fixed on November 14, 2026.** Tested against 10,743 palettes rated by people (O’Donovan, Agarwala & Hertzmann, 2011, used for evaluation only under its CC BY-NC-SA license; the data isn't in this repo). The pairwise mean ranked palettes like people at 0.38 (Spearman). The strongest single predictor was the most saturated color, not the number of hue families, so the score now subtracts saturation beyond an allowance (`paletteScore` in `src/lib/theory.ts`): 0.53 on palettes the settings were never chosen on. Bold moods allow the saturation they ask for. Label cutoffs moved to the 10/35/65/90% points of the new score, and the mean human rating rises at every label step. The hue-family penalty and the worst-pair idea were tested and added nothing.

`harmony()` rated every combination tried as "Harmonious," including one that clearly didn't work by eye.

| Palette | Score | Label | Verdict by eye |
|---|---|---|---|
| Cream, teal, coral, yellow, blush (mockup B) | 0.305 | Harmonious | Doesn't work |
| Portrait colors only (mockup C) | 0.267 | Harmonious | Works |
| Mockup B plus the portrait's brown and skin | 0.231 | Harmonious | Doesn't work |
| Portrait colors plus a sage green | 0.151–0.186 | Harmonious | Not judged |

The palette that failed scored *higher* than the one that worked.

Likely causes, in `src/lib/theory.ts`:

- `harmony()` averages Ou & Luo scores over every pair. Each pair can be fine on its own while the whole set has too many competing hues: three saturated hues (teal, coral, yellow) plus a pink that came from a different picture. A pairwise mean can't see that.
- `harmonyLabel()` calls anything from 0.15 to 0.5 "Harmonious." Every result above landed in that band, so the label told the user nothing.

Ideas to try:

- Penalize the number of distinct saturated hue families (for example, OKLCH C > 0.08, grouped by 30° of hue).
- Report the worst pair alongside the mean, so one clashing pair can't hide.
- Recalibrate the label cutoffs against palettes people have actually judged.

## Finding 2: `uiPalette()` can make the background color the primary

**Fixed on November 13, 2026** (commit `d3017d3`). The first color stays primary when it reaches 3:1 against `bg`; otherwise the most colorful color that does wins (here #A35D67, the glasses frames); otherwise the first color's lightness is nudged. Tests in `src/lib/theory.test.ts` use this portrait palette.

`uiPalette()` takes `hexes[0]` as `primary`. For an image palette, the first harmonious color is usually the dominant one, and that's often the background. Here it set `primary` to #FEEFF2, which has a contrast of 1.06:1 against the generated `bg`. That's unusable for buttons or links.

Fix idea: choose `primary` as the strongest color that can carry text or a button against `bg` (for example, at least 3:1), and fall back to `nudgeToPass()` when none does. Add a test with an image-style palette whose first color is near white.

## How to reproduce

Run from the Swatchbench folder with Vitest, pointing `--root` at a folder that holds this test and the pixel dump (raw RGBA, 200 × 325):

```ts
import { test } from 'vitest';
import { readFileSync } from 'node:fs';
import { extract } from '<swatchbench>/src/lib/image';
import { harmony, harmonyLabel, uiPalette } from '<swatchbench>/src/lib/theory';
import { contrast } from '<swatchbench>/src/lib/color';

test('portrait palette', () => {
  const raw = readFileSync(new URL('./portrait.rgba', import.meta.url));
  const e = extract({ data: new Uint8ClampedArray(raw), width: 200, height: 325 }, 10, 'balanced');
  const hexes = e.harmonious.map(c => c.hex);
  const roles = uiPalette(hexes);
  console.log(hexes, harmonyLabel(harmony(hexes)), roles.primary, contrast(roles.primary, roles.bg));
});
```

```
npx vitest run --root <folder> --silent=false --disableConsoleIntercept
```
