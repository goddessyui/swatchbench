# Swatchbench

A free color tool for artists and designers. Find colors that work together by harmony, by mood, or from your own images, see them on real mockups, check that they're readable, and take them straight into your drawing app or website.

Everything runs in the browser. There are no accounts and no uploads, and nothing is tracked. The Privacy page shows, live, everything the app keeps on your device and can delete it all; `src/privacy.test.ts` fails the build if another company's address, an analytics package, or tracking code ever gets in.

## What it does

**Start anywhere**
- **Home:** what the app does, three ways to start (a color, a feeling, a picture), and your recent palettes.
- **Search:** Ctrl+K or `/` from any page. Type a hex code or a color word ("teal", "espresso") to use it as your base color, or a tool, mood, or theory term to jump straight to it.
- **Tips:** each tool shows a one-line tip with a small looping picture the first time it opens. **Got it** hides it for good; the **Show tips** switch (under Learn, or More on a phone) turns them all off or brings them back.
- **Plain language:** design words (split-complementary, chroma, contrast ratio, surface) have short definitions where they appear, and Theory ends with a glossary.

**For artists**
- **Color wheel:** eight classic schemes on the painter's wheel (RYB), a perceptual wheel (OKLCH), or the screen wheel (HSL). Every scheme gets a light and a dark color so it's usable for text.
- **Mood:** 16 moods, each with the research behind it, built around your base color by default. Lock the colors you like and reroll the rest.
- **Image:** pick colors from any image with a magnifier, or drag a box to get the palette of just one area. Study views: grayscale value, 3- and 5-value bands (notan), and a warm/cool map.
- **Swatch files:** palettes export as Procreate (`.swatches`), Adobe / Affinity / Clip Studio (`.ase`), and Krita / GIMP / Aseprite (`.gpl`) files, and Saved imports the same three.
- **Color-blind check:** any palette whose colors look alike to color-blind viewers says so, with a Fix that adjusts lightness.
- **Gradients:** a smooth blend through any palette, mixed in OKLab, with CSS to copy.
- **For print:** Export flags colors likely to print duller in CMYK (an estimate for coated paper) and suggests the nearest printable color; approximate CMYK values appear in Export, the Color wheel values, and the brand sheet; Export also writes CMYK swatches (`.ase`) for InDesign and Illustrator; Mockups has an As printed view; and Mood and the website generator have a Print-safe option.
- **Sharing:** on phones, Share opens the device's share sheet, and pictures shared to the installed app from other apps open in Image.

**For brands and websites**
- **Mockups:** see a palette on a website (a pretend studio, Puspin Creatives, with four pages), a brand board, a shop, a phone app, a social post, packaging, and a poster.
- **Website generator:** start from a brand color, or none, and a feel. Each press of Generate shows the next palette that passes every contrast check for the current theme.
- **Role picker:** choose the background, surface, text, and brand colors from swatches or any color, with readability shown before you pick.
- **Neutrals:** tinted, warm, neutral, cool, or pure white and black backgrounds and text.
- **Contrast check:** ten WCAG 2 checks, including borders and focus rings on cards, with APCA Lc as a second opinion. **Fix** nudges a color's lightness just enough to pass. Color-vision simulation shows how the palette looks with color blindness.
- **Off-whites and Off-blacks:** 2026 alternatives to pure white and black, with sources, shown as posters in your colors.
- **Export:** CSS, SCSS, Tailwind, JSON, and W3C design tokens, with light and dark themes. Exporting from Mockups carries the roles exactly as you tuned them.
- **Tints & shades** (50–950 scales) and a one-page **brand sheet** (PNG or PDF).

**Everywhere**
- **Undo and redo:** Ctrl+Z undoes edits, rerolls, shuffles, fixes, generated palettes, and deletions; Ctrl+Shift+Z or Ctrl+Y redoes them. The message after each offers the other, so phones can redo too, and it stays while the pointer or focus is on it.
- **Keyboard shortcuts:** press ? (or open Learn) for the list.
- **Copy colors as:** HEX, RGB, HSL, or OKLCH, in CSS syntax (under Learn, or More on a phone). The Color wheel's RGB, HSL, and OKLCH values copy on a click.
- **Light and dark:** the background follows the system's light or dark mode until you pick one.
- **Saved palettes:** names, tags, and search, with backup to a file and restore. Palettes saved from Mockups keep their theme, neutrals, layout, and role picks.
- **Sharing:** links carry the palette and its Mockups settings.
- **Install:** an Install app button (Learn menu, More on phones, and Home) opens the browser's prompt in Chrome and Edge, or shows the steps in Safari; it's hidden where installing isn't possible. It installs as an app (with screenshots, an icon for Android's shapes, and shortcuts to each tool) and works offline. Theory, the Off-whites and Off-blacks pages, and the search index load when first opened; the service worker caches them up front.

## How it decides what "works"

Suggestions come from published color research. The **Theory** tab explains each source in plain words, with a picture, a rating of how strong the evidence is, and a link to the original. Its sources were checked in November 2026.

| Measure | Source |
| --- | --- |
| Harmony score | Ou & Luo (2006) two-color harmony model, averaged over every pair, minus a penalty for saturation beyond what the palette calls for; calibrated against 10,743 palettes rated by people (O'Donovan, Agarwala & Hertzmann, 2011) |
| Mood palettes | Valdez & Mehrabian (1994), Labrecque & Milne (2012), Palmer & Schloss (2010), Jonauskaite et al. (2020), Kobayashi's Color Image Scale |
| Suggested areas | Itten's contrast of extension (light values from Schopenhauer) |
| Contrast | WCAG 2.2: 4.5:1 body text, 3:1 large text, UI, borders, and focus rings |
| Color blindness | Machado, Oliveira & Fernandes (2009) simulation |
| Lightness math | OKLab / OKLCH (Ottosson, 2020) |

## Tech

- **React 19 + TypeScript** (strict) with **Vite**
- **zustand** for app state, persisted to `localStorage`; undo is a stack of restore closures
- **Vitest** unit tests for the color logic, generator, roles, links, and backups; **oxlint** for linting
- **Playwright** end-to-end tests in Chrome, WebKit (Safari's engine, which every iPhone and iPad browser uses), and Firefox, on desktop and phone sizes (including an iPhone), run against the production build under the live site's Content Security Policy, plus **axe-core** accessibility audits (WCAG 2.2 A/AA) of every tab
- A token check (`scripts/check-tokens.mjs`) fails the build when spacing or type sizes drift off the design scale
- An unused-code check (`scripts/check-unused.mjs`) fails lint on exports no other file uses, files nothing imports, packages nothing uses, and CSS the app never uses
- **GitHub Actions** runs lint, type-check, unit tests, build, and end-to-end tests on every push
- Runtime dependencies are React, zustand, and self-hosted fonts. Color science, k-means image extraction, the website generator, ZIP/ASE file writing, and the brand sheet renderer are written from scratch.

```
src/
  lib/          Pure logic, framework-free and unit-tested
    color.ts        sRGB, HSL, OKLab/OKLCH, CIELAB, WCAG contrast, APCA, CVD simulation
    theory.ts       schemes, RYB wheel, Ou & Luo model, website roles, scales, contrast fixing
    roles.ts        the seven website roles for a palette, as Mockups shows them
    contrast.ts     the contrast checks and each role's readability grade
    sitegen.ts      the website palette generator
    neutrals.ts     white and black presets for backgrounds and text
    alternatives.ts the Off-whites and Off-blacks lists, with sources
    moods.ts        mood rules and the seeded palette generator
    image.ts        k-means in OKLab, harmonious subset, study views
    swatchfiles.ts  .ase / .swatches / .gpl writers (incl. a tiny ZIP writer)
    brandsheet.ts   canvas-rendered color guide
    library.ts      Theory content, plain summaries, and sources
    glossary.ts     plain-language definitions
    search.ts       what the header search can find
  state/        zustand store, links, backups, Mockups helpers
  components/   palette card, role picker, mockups, search, dialogs, header
  tabs/         one component per tab
```

## Security

- **Response headers** (`vercel.json`): a Content Security Policy that allows this site only, with no inline or eval'd code; Trusted Types, so the browser refuses HTML built from strings (one named policy allows only the service worker's address); HTTPS enforced (HSTS); no framing; no MIME sniffing; no referrer sent to other sites; and a Permissions Policy that turns off the camera, microphone, location, and the browser's ad-interest features.
- **Checks that fail the build** (`src/privacy.test.ts`, plus e2e tests run under the real headers): the headers above, no other company's address, no analytics or ads packages, no tracking code, no HTML built from strings, and no new-tab link that can reach back into the app.
- **Input limits:** images up to 50 megapixels, backup files checked for size and shape before anything is restored, and stored settings validated field by field.
- **CI:** read-only permissions, Actions pinned to exact commits, and `npm audit` on the shipped packages. Dependabot proposes updates weekly.
- **Reporting a problem:** see `/.well-known/security.txt`.

## Run it

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run lint       # oxlint + token check
npm run build      # type-check + production build into dist/
npm run test:e2e   # end-to-end + accessibility tests against the build
npm run check      # everything CI runs
npm run preview    # serve the production build
node scripts/install-images.mjs   # after a build: the maskable icon and install screenshots
```

`BASE_URL=https://swatchbench.vercel.app npm run test:e2e` runs the end-to-end tests against the live site.

Each section has its own address (`/theory`, `/mood`, and `/preview/2F6FB0-E59A3A` for a shared Mockups view); older `/#theory` links still work and are tidied to the path. After the build, `scripts/prerender.mjs` writes a page per section with its own title, description, and canonical address, plus `sitemap.xml`, so search engines index each section. The site belongs at a domain root: set `SITE_URL=https://your.domain` when building for another domain.

It's deployed on Vercel, which builds every push to `main`. `vercel.json` sets the security headers (strict CSP, no framing, no tracking) and sends each section's address to its page; `scripts/serve.mjs` does the same locally for the end-to-end tests.
