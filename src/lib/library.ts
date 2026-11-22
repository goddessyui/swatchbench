/* The theory library: color models, harmony theories, empirical studies, and practical rules.
   `evidence` is a plain read on how much weight each item can bear:
   standard   — physics, measurement, or a formal accessibility standard
   empirical  — peer-reviewed findings that have held up reasonably well
   mixed      — published, but replications or context effects make it shaky
   heuristic  — practitioner rule of thumb; useful, not tested as a law */

export type Evidence = 'standard' | 'empirical' | 'mixed' | 'heuristic';
export type LibraryCategory = 'Models' | 'Harmony' | 'Emotion' | 'Branding' | 'Practice';
export interface LibraryEntry {
  id: string;
  cat: LibraryCategory;
  year: number | null;
  title: string;
  who: string;
  evidence: Evidence;
  body: string;
  use: string;
}

export const LIBRARY: LibraryEntry[] = [
  // ---------- Models of color ----------
  { id: 'newton', cat: 'Models', year: 1704, title: 'Newton\'s color circle', who: 'Isaac Newton, Opticks',
    evidence: 'standard',
    body: 'Newton split white light with a prism and bent the spectrum into a circle, joining red to violet. That move created the idea of a hue wheel, and with it the idea that colors opposite each other are related.',
    use: 'Every “wheel” scheme in this app descends from this.' },
  { id: 'goethe', cat: 'Models', year: 1810, title: 'Goethe\'s Theory of Colours', who: 'J. W. von Goethe',
    evidence: 'heuristic',
    body: 'Goethe studied color as experienced rather than as physics: afterimages, colored shadows, and the emotional character of hues. He also assigned each hue a “light value” (yellow 9, orange 8, red 6, green 6, blue 4, violet 3) that Itten later used for proportion.',
    use: 'The swatch widths in each scheme use this idea.' },
  { id: 'ryb', cat: 'Models', year: 1700, title: 'The artist\'s wheel (RYB)', who: 'Painting tradition; Le Blon, Harris, Itten',
    evidence: 'heuristic',
    body: 'Painters treated red, yellow, and blue as primaries because those pigments mix most other colors. On this wheel red sits opposite green, blue opposite orange, and yellow opposite violet. Those are the complements most people find “right,” which is why designers still use it for harmony work even though screens are RGB.',
    use: 'Choose “Artist wheel (RYB)” on the Harmony tab. It is the default.' },
  { id: 'hsl', cat: 'Models', year: 1978, title: 'HSL / HSV (the screen wheel)', who: 'Alvy Ray Smith; Joblove & Greenberg',
    evidence: 'standard',
    body: 'A cylinder reshaping of RGB built for convenience, not perception. On this wheel the complement of blue is yellow, and equal steps in hue or lightness don\'t look equal. HSL yellow at 50% lightness looks far brighter than HSL blue at 50%.',
    use: 'Choose “Screen wheel (HSL)” to match what most color-picker tools and CSS hsl() do.' },
  { id: 'munsell', cat: 'Models', year: 1905, title: 'Munsell color system', who: 'Albert H. Munsell',
    evidence: 'empirical',
    body: 'The first system built on human judgments: hue, value (lightness), and chroma (colorfulness) spaced so equal steps look equal. Munsell argued harmony comes from balance around a neutral gray. Much later harmony research, including Moon & Spencer\'s, is written in Munsell terms.',
    use: 'The idea of separating lightness from colorfulness runs through every score in this app.' },
  { id: 'cielab', cat: 'Models', year: 1976, title: 'CIELAB and CIELCh', who: 'International Commission on Illumination (CIE)',
    evidence: 'standard',
    body: 'A standardized, approximately perceptual color space: L* for lightness, a*/b* for green–red and blue–yellow. Most color-science research, including the Ou & Luo harmony model, reports results in CIELAB.',
    use: 'The harmony index is computed in CIELAB.' },
  { id: 'oklch', cat: 'Models', year: 2020, title: 'OKLab / OKLCH', who: 'Björn Ottosson',
    evidence: 'standard',
    body: 'A modern perceptual space that fixes CIELAB\'s weak spots, especially hue drift in blues. Rotating hue in OKLCH keeps perceived lightness constant, so every color in a scheme carries the same visual weight. It is supported natively in CSS as oklch().',
    use: 'Choose “Perceptual (OKLCH)” for schemes, and it powers mood palettes, image extraction, and UI neutrals.' },

  // ---------- Harmony theory ----------
  { id: 'chevreul', cat: 'Harmony', year: 1839, title: 'Law of simultaneous contrast', who: 'Michel Eugène Chevreul',
    evidence: 'empirical',
    body: 'Working on dye quality at the Gobelins tapestry works, Chevreul showed that adjacent colors change each other: each pushes its neighbor toward its own complement, and light next to dark makes both more extreme. He also classified harmonies as analogous (similar) and contrasting.',
    use: 'Why you should always judge a palette in place, using the Mockups tab, not as isolated chips.' },
  { id: 'itten', cat: 'Harmony', year: 1961, title: 'Itten\'s seven contrasts', who: 'Johannes Itten, The Art of Color',
    evidence: 'heuristic',
    body: 'Itten, a Bauhaus teacher, named seven contrasts: hue; light–dark; cold–warm; complementary; simultaneous; saturation; and extension (proportion). He formalized the dyad, triad, and tetrad schemes on a 12-hue RYB wheel. The schemes are the basis of nearly every palette tool.',
    use: 'All eight schemes on the Harmony tab. The swatch widths follow his contrast of extension.' },
  { id: 'extension', cat: 'Harmony', year: 1961, title: 'Contrast of extension (proportion)', who: 'Itten, after Goethe',
    evidence: 'heuristic',
    body: 'Bright colors should cover less area than dark ones to feel balanced. With Goethe\'s light values, harmonious areas are yellow 3 : orange 4 : red 6 : green 6 : blue 8 : violet 9, so yellow beside violet wants about a 1 : 3 split.',
    use: 'Each scheme’s swatch widths estimate these areas from OKLCH lightness and chroma, and print the share on each swatch.' },
  { id: 'moon', cat: 'Harmony', year: 1944, title: 'Geometric harmony', who: 'Parry Moon & Domina Spencer',
    evidence: 'mixed',
    body: 'Moon & Spencer proposed that pairs are harmonious when their Munsell differences are identity, small and clear similarity, or clear contrast. Ambiguous “almost the same” differences read as mistakes. Later tests supported the ambiguity idea more than the exact geometry.',
    use: 'Avoid two colors that are nearly but not quite the same. Make them identical or clearly different.' },
  { id: 'albers', cat: 'Harmony', year: 1963, title: 'Interaction of Color', who: 'Josef Albers',
    evidence: 'empirical',
    body: 'Albers\' exercises show color is relative: one color looks like two on different grounds, and two different colors can be made to look identical. His practical lesson was to train the eye by comparison, not by rules.',
    use: 'Try your palette on light and dark backgrounds in Mockups before committing.' },
  { id: 'ouluo', cat: 'Harmony', year: 2006, title: 'Ou & Luo two-color harmony model', who: 'Li-Chen Ou & M. Ronnier Luo, Color Research & Application',
    evidence: 'empirical',
    body: 'Built from observers rating hundreds of color pairs, this model predicts harmony from three parts. Chromatic difference: pairs with similar hue and chroma score higher. Lightness: higher total lightness and a clear lightness difference score higher. Hue: blues score well and dark yellows poorly. Positive scores tend to be judged harmonious.',
    use: 'The score on every palette starts from the average Ou & Luo score across all color pairs, then subtracts for very saturated colors (see “Rating whole palettes”). The model favors lighter combinations, so dark moods (luxurious, dramatic) score lower by design. Compare scores within a mood, not across moods.' },
  { id: 'odonovan', cat: 'Harmony', year: 2011, title: 'Rating whole palettes', who: 'Peter O’Donovan, Aseem Agarwala & Aaron Hertzmann, ACM Transactions on Graphics',
    evidence: 'empirical',
    body: 'People rated over 10,000 five-color palettes in a controlled online study. On that data, the average pair harmony of Ou & Luo ranks palettes only moderately like people do (a rank correlation of 0.38). How saturated the strongest color is predicts ratings better on its own: very saturated colors pull a palette’s rating down.',
    use: 'Every score subtracts for saturation beyond what the palette’s style calls for. That raised agreement with these ratings to 0.53, on palettes the settings were never tuned on. Bold moods allow the saturation they ask for, and the score labels are set from where palettes fall in this data.' },
  { id: 'schloss', cat: 'Harmony', year: 2011, title: 'Preference vs. harmony in pairs', who: 'Karen Schloss & Stephen Palmer',
    evidence: 'empirical',
    body: 'People judge pairs with similar hues as more harmonious and generally prefer them. Lightness contrast between figure and ground raises preference. People also like a pair more when they like its individual colors. Harmony and preference overlap but are not the same thing.',
    use: 'Analogous schemes with strong light–dark contrast are a safe default for brand work.' },

  // ---------- Color & emotion ----------
  { id: 'valdez', cat: 'Emotion', year: 1994, title: 'Effects of color on emotions', who: 'Patricia Valdez & Albert Mehrabian, J. Exp. Psychology: General',
    evidence: 'empirical',
    body: 'Brightness and saturation predicted emotional response more reliably than hue. Their equations: Pleasure = .69 brightness + .22 saturation; Arousal = −.31 brightness + .60 saturation; Dominance = −.76 brightness + .32 saturation. In plain terms, lighter colors feel more pleasant and calmer, more saturated colors feel more exciting, and darker colors feel more powerful.',
    use: 'The pleasure / arousal / dominance bars on mood palettes approximate these equations.' },
  { id: 'jonauskaite', cat: 'Emotion', year: 2020, title: 'Universal color–emotion associations', who: 'Domicele Jonauskaite et al., Psychological Science',
    evidence: 'empirical',
    body: 'Across 4,598 people in 30 nations, color–emotion associations were highly similar worldwide. Red was linked to love and anger, yellow to joy, black to sadness and fear, and pink to love. Associations were slightly stronger in countries geographically and linguistically closer together.',
    use: 'Mood rationales cite these where they apply. Note that associations are not causes.' },
  { id: 'kobayashi', cat: 'Emotion', year: 1981, title: 'Color Image Scale', who: 'Shigenobu Kobayashi, Nippon Color & Design Research Institute',
    evidence: 'mixed',
    body: 'Kobayashi mapped colors and color combinations onto two axes, warm–cool and soft–hard, and labeled regions with image words like romantic, elegant, dynamic, and classic. It was built on Japanese survey data and is widely used in fashion and product design.',
    use: 'Mood definitions for playful, warm, tech, retro, and luxurious lean on its regions.' },
  { id: 'palmer', cat: 'Emotion', year: 2010, title: 'Ecological valence theory', who: 'Stephen Palmer & Karen Schloss, PNAS',
    evidence: 'empirical',
    body: 'People like a color to the degree they like the things associated with it. Clear blue suggests sky and water, so it is widely liked. Dark yellow-green suggests mold and waste, so it is widely disliked. The theory explained about 80% of the variance in average color preference in their data.',
    use: 'Natural and fresh moods borrow colors from the objects they should evoke.' },
  { id: 'elliot', cat: 'Emotion', year: 2014, title: 'Color-in-context theory', who: 'Andrew Elliot & Markus Maier, Annual Review of Psychology',
    evidence: 'mixed',
    body: 'Color meaning depends on context. Red signals danger in a test and attraction in a dating context. Early findings (red impairs exam performance, red increases attractiveness) were influential, but several large replications found smaller or null effects.',
    use: 'Treat red as context-dependent: urgency in a sale banner, warmth in a restaurant, alarm in a form error.' },
  { id: 'hurlbert', cat: 'Emotion', year: 2007, title: 'Sex differences in hue preference', who: 'Anya Hurlbert & Yazhu Ling, Current Biology',
    evidence: 'mixed',
    body: 'This study reported that everyone tends to prefer blue, and that women shift slightly toward reddish-purple. Later studies found the difference small and culturally variable.',
    use: 'Don\'t gender a palette from this. The shared blue preference is the part that holds up.' },

  // ---------- Branding ----------
  { id: 'labrecque', cat: 'Branding', year: 2012, title: 'Exciting red and competent blue', who: 'Lauren Labrecque & George Milne, J. Academy of Marketing Science',
    evidence: 'empirical',
    body: 'Across four studies, hue affected perceived brand personality on Aaker\'s dimensions. Blue went with competence, red with excitement, white and pink with sincerity, black and purple with sophistication, and brown with ruggedness. Saturation and value also mattered, not just hue.',
    use: 'The trustworthy, energetic, luxurious, romantic, and rugged moods follow this mapping.' },
  { id: 'myths', cat: 'Branding', year: 2006, title: 'Myth check: “90% of judgments are based on color”', who: 'Often attributed to Satyendra Singh, Management Decision',
    evidence: 'mixed',
    body: 'This widely repeated figure comes from a review paper that said 62–90% of snap judgments may be based on color alone. It was not a controlled measurement of purchase decisions. The same goes for claims that a specific hue “raises conversions” by a fixed percent; those come from single A/B tests in one context.',
    use: 'Use color to support a brand\'s meaning and to direct attention. Don\'t expect it to do the selling.' },
  { id: 'culture', cat: 'Branding', year: null, title: 'Cultural meanings differ', who: 'Cross-cultural marketing literature (e.g., Aslam 2006)',
    evidence: 'empirical',
    body: 'Some meanings flip by region. White is tied to purity in much of the West and to mourning in parts of East Asia. Red means luck and celebration in China and danger in many Western interfaces. Green ties to Islam in many Muslim-majority countries.',
    use: 'Check your audience\'s market before finalizing a brand color.' },

  // ---------- Practical rules ----------
  { id: 'sixty', cat: 'Practice', year: null, title: 'The 60-30-10 rule', who: 'Interior-design convention',
    evidence: 'heuristic',
    body: 'One dominant color covers about 60% of the space (backgrounds, large surfaces). A secondary covers about 30% (cards, sections, headers). An accent covers about 10% (buttons, links, highlights). It applies Itten\'s contrast of extension to rooms and screens.',
    use: 'The Mockups tab assigns roles in this spirit: neutral background, primary surfaces, accent actions.' },
  { id: 'wcag', cat: 'Practice', year: 2008, title: 'WCAG contrast ratios', who: 'W3C Web Content Accessibility Guidelines 2.x',
    evidence: 'standard',
    body: 'Contrast is the ratio (L1 + 0.05) / (L2 + 0.05) of relative luminances. Level AA requires 4.5:1 for body text and 3:1 for large text (24px, or 18.66px bold) and UI components. AAA requires 7:1 for body text. APCA, a newer perceptual method, is under consideration for WCAG 3.',
    use: 'Every pairing in the Mockups tab is checked and labeled AA / AAA / Fail.' },
  { id: 'apca', cat: 'Practice', year: null, title: 'APCA: contrast for WCAG 3 (draft)', who: 'Andrew Somers, Accessible Perceptual Contrast Algorithm',
    evidence: 'mixed',
    body: 'APCA measures contrast as Lc, which accounts for which color is the text and which the background, and for how thin or small the text is. The WCAG 2 ratio ignores both, so it overrates some pairs, like white on orange, and underrates many dark-mode pairs. Draft guidance: about Lc 75 for body text, 60 for large or bold text, 45 for large headlines and UI. It is still a draft and may change before WCAG 3 is final.',
    use: 'Mockups shows the Lc of every pair under its WCAG ratio, as a second opinion. Pass, fail, and Fix still follow WCAG 2.2, the current standard.' },
  { id: 'cvd', cat: 'Practice', year: 2009, title: 'Color-vision deficiency', who: 'Machado, Oliveira & Fernandes (simulation model)',
    evidence: 'standard',
    body: 'About 8% of men and 0.5% of women of Northern European descent have red–green color-vision deficiency. Protan and deutan types confuse reds and greens; the rare tritan type confuses blues and yellows. Never use hue as the only signal for meaning.',
    use: 'The Mockups tab simulates protanopia, deuteranopia, tritanopia, and achromatopsia.' },
  { id: 'neutral', cat: 'Practice', year: null, title: 'Tinted neutrals', who: 'Common UI design practice',
    evidence: 'heuristic',
    body: 'Pure grays beside a strong brand color can look dead or slightly off-hue by simultaneous contrast. Backgrounds and text tinted a few percent toward the primary hue look intentional and cohesive.',
    use: 'By default, backgrounds, surfaces, and text in Mockups are tinted with your primary hue. The Neutrals menu swaps in warm, neutral, cool, or pure white and black instead.' },
];
