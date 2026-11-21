# Project brief: Swatchbench

Date: 26 October 2026 (written after v1 shipped, from the decisions actually made)
Designer and developer: Tzarina Paula

Template: web-design-guide.md §0.

## 1. Purpose
- **What it's for:** a free color tool that finds colors that work together, by harmony, by mood, or from an image, and explains why.
- **The one action:** get a palette you trust out of the tool and into your work (a drawing app or a website).
- **Secondary actions:** save palettes for later; share a palette by link.
- **How we'll know it worked:** artists export swatches and come back; it stands as a working, tested project on the portfolio.

## 2. Audience
- **Who:** digital artists and illustrators (Procreate, Photoshop, Krita, Clip Studio), and people choosing colors for a small brand or website. Mixed tech comfort.
- **What they need before they act:** that the colors work together, that text will be readable, and that the palette will open in their app.
- **Worries:** "Is this another AI toy?", "Will it upload my art?", "Is the color psychology real?"
- **Where they arrive from:** the portfolio's IT and Art pages, shared palette links, other projects that link to it.
- **Device:** both. Artists often work on an iPad; web work happens on desktop.

## 3. Feel
- **Lead feeling:** modern, clean and minimal: a quiet, neutral instrument. (Changed from "sophisticated, editorial" on November 13, 2026; see `docs/superpowers/specs/2026-11-13-minimal-redesign-design.md`.)
- **Supporting feeling:** trustworthy.
- **But-not statements:**
  - Precise but not clinical.
  - Research-backed but not academic.
  - Neutral but not bland.
- **In the first 5 seconds visitors should think:** "This takes color seriously, and it isn't trying to sell me anything."

## 4. References
| Site | What we like | What we don't |
|---|---|---|
| Coolors | Speed, locking colors, many export formats | 10-palette limit on the free tier, no explanation of why colors work |
| Adobe Color | Harmony rules, accessibility tools, mood options when extracting from images | Needs an Adobe account |
| Realtime Colors | Palettes shown on a realistic page | Little help choosing the colors in the first place |
| Leonardo (Adobe) | Colors built from target contrast ratios | Built for design systems, not artists |
| ArtistAssistApp | Value studies, limited palettes | Narrow scope |

## 5. Avoid
- **Visual:** colored interface chrome (it changes how colors look), purple gradients, three-card rows, emoji badges, glow effects.
- **Words:** "unlock your creativity", "AI-powered", "elevate", "seamless", unsupported color-psychology claims.
- **Must not look like:** generic AI palette generators.

## 6. Existing assets
- **Logo:** placeholder three-bar mark. To be hand-drawn by me in Inkscape (SVG, one color, readable at 16px).
- **Colors and fonts:** achromatic interface, IBM Plex Sans and IBM Plex Mono (self-hosted).
- **Photos:** my own illustrations for case-study screenshots.
- **Proof:** the Theory tab's cited sources; automated tests.

## 7. Content and pages
- **Sections:** Harmony, Mood, Image, Preview, Saved, Theory.
- **Must-have info:** where palettes are stored (this browser only), and that images never leave the device.

## 8. Constraints
- **Budget and timeline:** personal project, free hosting (Vercel).
- **Platform:** React, TypeScript and Vite, deployed as a standalone app so other projects can link to it.
- **Maintained by:** me.
- **Legal and accessibility:** WCAG 2.2 AA. No personal data collected, so no privacy policy is required; no cookies, no tracking, no third-party requests (fonts are bundled).

## 9. Decisions
- **Palette:** no interface hue. Neutral grounds near-white #FAFAF9 (default since November 22, 2026), N9, N5, N2 and custom, so the user's colors are the only color on screen (Albers, Chevreul). No cards or shadows; groups are separated by hairlines and whitespace.
- **Type:** IBM Plex Sans for all interface text and IBM Plex Mono for values. Five sizes (30–40px for the title, 20, 16, 14 and 12px) and three weights (400, 500 and 600). No uppercase labels.
- **Spacing, radius and motion:** 8px scale, using six values (4, 8, 16, 32, 48 and 64px); space inside a group is always smaller than space between groups. 4 to 6px radius; transitions of 150–250ms and entrance animations of 300ms or less with up to 240ms of stagger, all off under reduced motion.
