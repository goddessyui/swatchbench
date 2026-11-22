# Swatchbench

A free color tool for artists and designers. Find colors that work together by harmony, by mood, or from your own images, then take them straight into your drawing app or website.

Everything runs in the browser. There are no accounts and no uploads, and nothing is tracked.

## What it does

**For artists**
- **Pick from images:** pick colors from any image with a magnifier, or drag a box to get the palette of just one area.
- **Study views:** grayscale value, 3- and 5-value bands (notan), and a warm/cool map.
- **Export swatches:** palettes save as Procreate (`.swatches`), Adobe / Affinity / Clip Studio (`.ase`), and Krita / GIMP / Aseprite (`.gpl`) files.

**For brands and websites**
- **Harmony:** eight classic schemes on the painter's wheel (RYB), a perceptual wheel (OKLCH) or the screen wheel (HSL). Every scheme gets a light and a dark color so it's usable for text.
- **Mood:** 16 moods, each with the research behind it. Lock the colors you like and reroll the rest.
- **Mockups:** see a palette on a website (a pretend designer portfolio with four pages), shop, phone app, social post, packaging, or poster, with tinted, warm, neutral, cool, or pure white and black neutrals. Every text/background pair is checked against WCAG contrast, and **Fix** nudges a color's lightness just enough to pass.
- **Tints & shades:** 50–950 scales for any color, as CSS or Tailwind.
- **Brand sheet:** a one-page color guide as a PNG or PDF.

**Everywhere**
- **Undo:** Ctrl+Z undoes edits, rerolls, shuffles, fixes and deletions.
- **Saved palettes:** names, tags and search, with backup to a file and restore.
- **Sharing:** shareable palette links.
- **Install:** installs as an app and works offline.

## How it decides what "works"

Suggestions come from published color research, and the app's **Theory** tab labels how strong each piece of evidence is.

| Measure | Source |
| --- | --- |
| Harmony score | Ou & Luo (2006) two-color harmony model, averaged over every pair, minus a penalty for saturation beyond what the palette calls for; calibrated against 10,743 palettes rated by people (O’Donovan, Agarwala & Hertzmann, 2011) |
| Mood palettes | Valdez & Mehrabian (1994), Labrecque & Milne (2012), Palmer & Schloss (2010), Jonauskaite et al. (2020), Kobayashi's Color Image Scale |
| Suggested areas | Itten's contrast of extension |
| Contrast | WCAG 2.2 (4.5:1 body text, 3:1 large text and UI) |
| Color blindness | Machado, Oliveira & Fernandes (2009) simulation |
| Lightness math | OKLab / OKLCH (Ottosson, 2020) |

## Tech

- **React 19 + TypeScript** (strict) with **Vite**
- **zustand** for app state, persisted to `localStorage`; undo is a stack of restore closures
- **Vitest** unit tests for the color logic and backups; **oxlint** for linting
- **Playwright** end-to-end tests on desktop and phone sizes, run against the production build under the live site's Content Security Policy, plus **axe-core** accessibility audits (WCAG 2.2 A/AA) of every tab
- **GitHub Actions** runs lint, type-check, unit tests, build and end-to-end tests on every push
- No runtime dependencies beyond React and zustand. Color science, k-means image extraction, ZIP/ASE file writing and the brand sheet renderer are written from scratch.

```
src/
  lib/          Pure logic, framework-free and unit-tested
    color.ts        sRGB, HSL, OKLab/OKLCH, CIELAB, WCAG contrast, CVD simulation
    theory.ts       schemes, RYB wheel, Ou & Luo model, scales, contrast fixing
    moods.ts        mood rules and the seeded palette generator
    image.ts        k-means in OKLab, harmonious subset, study views
    swatchfiles.ts  .ase / .swatches / .gpl writers (incl. a tiny ZIP writer)
    brandsheet.ts   canvas-rendered color guide
    library.ts      Theory tab content
  state/        zustand store, preview/contrast helpers
  components/   palette card, dialogs, header, preview layouts
  tabs/         one component per tab
```

## Run it

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run lint       # oxlint
npm run build      # type-check + production build into dist/
npm run test:e2e   # end-to-end + accessibility tests against the build
npm run check      # everything CI runs
npm run preview    # serve the production build
```

`BASE_URL=https://swatchbench.vercel.app npm run test:e2e` runs the end-to-end tests against the live site.

The build uses relative paths, so `dist/` can be hosted at a domain root or under a subpath. It's deployed on Vercel, which builds every push to `main`; `vercel.json` sets the security headers (strict CSP, no framing, no tracking).
