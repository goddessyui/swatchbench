/* Plain-language definitions for the words this app uses that non-designers may not know.
   Each is written once and shown wherever the word appears (Term.tsx), and listed A–Z at the end
   of the Theory tab. Keep them short, concrete, and free of other jargon. */
interface GlossaryEntry { term: string; plain: string }

export const GLOSSARY = {
  // Schemes
  complementary: { term: 'Complementary', plain: 'Colors opposite each other on the color wheel, like blue and orange. High contrast: good for making one thing stand out.' },
  split: { term: 'Split-complementary', plain: 'One color plus the two colors on either side of its opposite. Lively like complementary, but less harsh.' },
  analogous: { term: 'Analogous', plain: 'Colors next to each other on the color wheel, like blue, teal, and green. Calm and unified.' },
  accented: { term: 'Accented analogous', plain: 'A family of neighboring colors plus one opposite color, used sparingly for the thing you want people to notice.' },
  triadic: { term: 'Triadic', plain: 'Three colors evenly spaced around the color wheel, like red, yellow, and blue. Bright and balanced; let one of them lead.' },
  tetradic: { term: 'Tetradic', plain: 'Two pairs of opposite colors, making a rectangle on the wheel. Rich but hard to balance; let one color lead.' },
  square: { term: 'Square', plain: 'Four colors evenly spaced around the wheel. Very colorful; works best with one main color and small touches of the others.' },
  mono: { term: 'Monochromatic', plain: 'One color in several lighter and darker versions. Always looks coherent.' },
  harmony: { term: 'Harmony', plain: 'How well colors seem to go together. The words on each palette (Harmonious, Neutral, Tense…) are estimates from studies where people rated thousands of color combinations: a guide, not a rule.' },

  // Color basics
  hue: { term: 'Hue', plain: 'The color family: red, orange, yellow, green, blue, or purple.' },
  saturation: { term: 'Saturation (chroma)', plain: 'How intense a color is, from gray and dull to strong and vivid.' },
  lightness: { term: 'Lightness (value)', plain: 'How light or dark a color is, from black to white.' },
  tints: { term: 'Tints and shades', plain: 'Lighter versions of a color (tints, as if mixed with white) and darker ones (shades, as if mixed with black). Design tools number them from 50, the lightest, to 950, the darkest.' },
  neutral: { term: 'Neutrals', plain: 'Colors with little or no hue: white, gray, black, and near-whites like cream or charcoal. They make up backgrounds and text, and let the colorful colors stand out.' },
  wheel: { term: 'Color wheel', plain: 'A circle of colors where neighbors look alike and opposites contrast. The painter\'s wheel and the screen wheel put some colors in different places, so what counts as "opposite" changes.' },
  vary: { term: 'Vary lightness', plain: 'Makes the scheme\'s colors range from light to dark instead of all being equally light. Easier to read, and usually more pleasing.' },

  // Ways to write a color
  hex: { term: 'Hex code', plain: 'A color written as # and six letters or numbers, like #2F6FB0. It\'s how websites and design tools name an exact color.' },
  rgb: { term: 'RGB', plain: 'How screens make color: an amount of red, green, and blue light, each from 0 to 255.' },
  hsl: { term: 'HSL', plain: 'Hue, saturation, and lightness: a common way apps describe color. Easy to use, but equal numbers don\'t always look equal.' },
  oklch: { term: 'OKLCH', plain: 'Lightness, chroma (intensity), and hue in a newer system built so equal numbers look equal. Good for even-looking palettes.' },

  // Readability
  contrast: { term: 'Contrast ratio', plain: 'How different two colors are in lightness. Text needs enough contrast with its background to be easy to read. 1:1 means no difference; 21:1 is black on white.' },
  wcag: { term: 'WCAG, AA, and AAA', plain: 'WCAG is the international guideline for websites everyone can use, including people with weaker eyesight. AA is the usual minimum (4.5:1 for normal text, 3:1 for big text, borders, and icons). AAA is stricter (7:1).' },
  lc: { term: 'Lc (APCA)', plain: 'A newer contrast score that also weighs text size and dark mode. About 75 or more suits body text. Shown as a second opinion; pass and fail follow WCAG.' },
  cvd: { term: 'Color vision', plain: 'About 1 in 12 men of Northern European descent see some colors differently ("color blindness"), most often reds and greens. This shows your colors the way they see them.' },
  pad: { term: 'Pleasure, arousal, dominance', plain: 'Three ways a color can affect mood, from a 1994 study: how pleasant it feels, how calm or exciting, and how gentle or powerful.' },

  // Website generator
  brand: { term: 'Brand color', plain: 'The one color your brand must use, such as a logo color. The generator keeps it and builds the rest around it.' },
  feel: { term: 'Feel', plain: 'The mood you want the site to have. Each one uses the hues, lightness, and intensity that research links to that mood.' },

  // Website roles (the Mockups tab)
  bg: { term: 'Background', plain: 'The main color behind everything on the page, usually the biggest area.' },
  surface: { term: 'Surface', plain: 'The color of cards, panels, and boxes that sit on the background.' },
  text: { term: 'Text', plain: 'The main color for words.' },
  muted: { term: 'Muted text', plain: 'A softer text color for less important words: captions, dates, and hints.' },
  primary: { term: 'Primary', plain: 'Your main brand color: buttons, links, and the logo.' },
  secondary: { term: 'Secondary', plain: 'A supporting color for bands, borders, and outline buttons.' },
  accent: { term: 'Accent', plain: 'A small pop of color for tags, badges, and highlights.' },
  cmyk: { term: 'CMYK', plain: 'The four inks most printing uses: cyan, magenta, yellow, and black. Screens mix light instead, so some bright screen colors can\'t be printed. The CMYK numbers here are estimates; your printer\'s profile gives the exact ones.' },
  gamut: { term: 'Print gamut', plain: 'The range of colors a printer can make with its inks and paper. It\'s smaller than a screen\'s, especially for bright greens, blues, and oranges.' },
  tokens: { term: 'Design tokens', plain: 'Named colors (and other values) saved in a standard file that design tools and code can both read, so a palette stays the same everywhere.' },
} satisfies Record<string, GlossaryEntry>

export type TermId = keyof typeof GLOSSARY

/** Scheme ids (lib/theory) to their glossary entry. */
export const SCHEME_TERM: Record<string, TermId> = {
  complementary: 'complementary', split: 'split', analogous: 'analogous', accented: 'accented',
  triadic: 'triadic', tetradic: 'tetradic', square: 'square', monochrome: 'mono',
}

/** How many entries Theory has (lib/library.ts), for Home. Kept here so Home doesn't load the
    whole library; a test checks it matches. */
export const LIBRARY_COUNT = 31
