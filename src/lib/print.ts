/* Will a screen color print? An estimate of the coated-paper CMYK gamut (FOGRA39) in OKLCH, without
   an ICC profile: for each hue, the most colorful printable color (the cusp) is interpolated
   between the six ink primaries and secondaries, and chroma falls off in straight lines from the
   cusp toward paper white and rich black. It errs toward flagging; a printer's proof is the real
   test, and the app says so. */
import { hexToOklch, oklchToHex, type Hex } from './color'

// The inks and their overprints as sRGB, the usual published conversions of FOGRA39 coated.
const INKS: Hex[] = ['#009FE3', '#E5007E', '#FFED00', '#E30613', '#009640', '#312783']
const CUSPS = INKS.map(hexToOklch).sort((p, q) => p.H - q.H)
/** Lightness of rich black on coated paper; nothing prints darker. */
const BLACK_L = 0.2

/** The most chroma a print can carry at this lightness and hue. */
export function maxPrintChroma(L: number, H: number): number {
  // Neighboring cusps around the hue circle.
  let i = CUSPS.findIndex(c => c.H > H)
  if (i < 0) i = 0
  const hi = CUSPS[i], lo = CUSPS[(i - 1 + CUSPS.length) % CUSPS.length]
  const span = ((hi.H - lo.H) + 360) % 360 || 360
  const t = (((H - lo.H) + 360) % 360) / span
  const cuspL = lo.L + t * (hi.L - lo.L), cuspC = lo.C + t * (hi.C - lo.C)
  if (L >= cuspL) return cuspC * Math.max(0, (1 - L) / (1 - cuspL))
  return cuspC * Math.max(0, (L - BLACK_L) / (cuspL - BLACK_L))
}

interface PrintCheck { hex: Hex; printable: boolean; closest: Hex }
/** Whether each color is likely to print as it looks, and if not, the nearest printable color of
    the same hue. Nearest overall, not at the same lightness: a bright screen green is closer to a
    slightly darker, still-saturated printable green than to the pale one at its own lightness.
    A little slack keeps near-misses from flagging. */
export function printCheck(hex: Hex): PrintCheck {
  const { L, C, H } = hexToOklch(hex)
  if (C < 0.03) return { hex, printable: true, closest: hex }
  if (C <= maxPrintChroma(L, H) + 0.015) return { hex, printable: true, closest: hex }
  let best = { L, C: maxPrintChroma(L, H), d: Infinity }
  for (let l = BLACK_L; l <= 0.99; l += 0.01) {
    const c = Math.min(C, maxPrintChroma(l, H)), d = Math.hypot(l - L, c - C)
    if (d < best.d) best = { L: l, C: c, d }
  }
  return { hex, printable: false, closest: oklchToHex(best.L, best.C, H) }
}
