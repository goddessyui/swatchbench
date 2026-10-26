# Swatchbench

Find colors that work together for a brand or website: by harmony, by mood, or from an image.

Open `index.html` in a browser. There's no build step and no server, and nothing is uploaded.

## What it does

- **Harmony**: pick a color and get eight classic schemes (complementary, split-complementary, analogous, accented analogous, triadic, tetradic, square, monochromatic). Schemes can be built on the artist wheel (RYB), the perceptual wheel (OKLCH) or the screen wheel (HSL).
- **Mood**: choose one of 16 moods and get ranked palettes, each with the reasoning and studies behind it. You can also build a mood palette around your own color.
- **Image**: drop, choose or paste an image. Click to pick pixels with a magnifier, and get the image's most common colors plus a set of clearly distinct colors from it that score well together.
- **Preview**: see a palette on a mock website, reassign color roles, switch light/dark, check WCAG contrast, and simulate color-vision deficiencies.
- **Edit, lock and reroll**: every palette color can be copied or changed in place. On mood palettes you can lock the colors you like; **Reroll** and **Shuffle** then replace only the unlocked ones.
- **Saved / Export**: palettes are kept in your browser. Export as CSS, SCSS, Tailwind, JSON or a hex list.
- **Theory**: the models, harmony theories and studies the app uses, each labeled with how strong its evidence is.

## How palettes are scored

- **Harmony index**: the Ou & Luo (2006) two-color harmony model, averaged over every pair. Above 0 tends to read as harmonious. The model favors lighter colors, so compare scores within a mood, not across moods.
- **Pleasure / arousal / dominance**: estimated from lightness and saturation using Valdez & Mehrabian (1994). Treat it as a direction, not a measurement.
- **Suggested area**: Itten's contrast of extension. Lighter and more saturated colors get less area.

## Files

| File | Contents |
| --- | --- |
| `js/color.js` | sRGB, HSL, OKLab/OKLCH, CIELAB, WCAG contrast, CVD simulation |
| `js/theory.js` | schemes, RYB mapping, Ou & Luo model, proportions, UI roles |
| `js/moods.js` | mood definitions and the palette generator |
| `js/image.js` | k-means extraction in OKLab and harmonious-subset selection |
| `js/library.js` | Theory tab content |
| `js/app.js` | UI |
