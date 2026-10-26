# Swatchbench

Find colors that work together for a brand or website: by harmony, by mood, or from an image.

Open `index.html` in a browser. There's no build step and no server, and nothing is uploaded.

## What it does

- **Harmony**: pick a color and get eight classic schemes (complementary, split-complementary, analogous, accented analogous, triadic, tetradic, square, monochromatic). Schemes can be built on the artist wheel (RYB), the perceptual wheel (OKLCH) or the screen wheel (HSL).
- **Mood**: choose one of 16 moods and get ranked palettes, each with the reasoning and studies behind it. You can also build a mood palette around your own color.
- **Image**: drop, choose or paste an image. Click to pick pixels with a magnifier, or drag a box to get the palette of just that area. Study views: grayscale value, 3- and 5-value bands (notan), and a warm/cool map.
- **Preview**: see a palette on a website, online shop, portfolio, phone app or social post. Reassign color roles, switch light/dark, check WCAG contrast with one-click fixes, and simulate color-vision deficiencies.
- **Tints & shades**: 50–950 scales for any color, with the contrast of each step, as CSS or Tailwind.
- **Brand sheet**: a one-page color guide as PNG or PDF.
- **Edit, lock and reroll**: every palette color can be copied or changed in place. On mood palettes you can lock the colors you like; **Reroll** and **Shuffle** then replace only the unlocked ones.
- **Saved / Export**: palettes are kept in your browser, with names, tags and search. Export as CSS, SCSS, Tailwind (with full scales), JSON or a hex list, or as swatch files for Procreate (.swatches), Adobe/Affinity/Clip Studio (.ase) and Krita/GIMP/Aseprite (.gpl).
- **Undo**: Ctrl+Z undoes color edits, rerolls, shuffles, contrast fixes and deletions.
- **Share links**: a palette link opens straight into Preview.
- **Install**: when served over http(s) (e.g. on Vercel), it installs as an app and works offline.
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
