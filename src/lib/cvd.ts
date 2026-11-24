/* Colors in a palette that look alike to people with color-vision deficiency. A pair is flagged
   when it's clearly different with typical vision but close once simulated (Machado, Oliveira &
   Fernandes 2009, as Mockups uses). Distances are in OKLab, where about 0.02 is a just-noticeable
   difference; the thresholds below were chosen so red/green pairs flag and blue/orange don't. */
import { hexToRgb, rgbToOklab, simulateCvd, type Hex } from './color'
import { nudgeToPass } from './theory'

type CvdKind = 'red-green' | 'blue-yellow'
interface CvdClash { kind: CvdKind; a: Hex; b: Hex }

const TYPES: [CvdKind, 'protanopia' | 'deuteranopia' | 'tritanopia'][] = [
  ['red-green', 'protanopia'], ['red-green', 'deuteranopia'], ['blue-yellow', 'tritanopia'],
]
/** Clearly different with typical vision. */
const DISTINCT = 0.09
/** Hard to tell apart once simulated. */
const ALIKE = 0.045
/** What Fix aims for: comfortably apart under every simulation that flagged the pair. */
const SAFE = 0.08

const lab = (hex: Hex) => rgbToOklab(hexToRgb(hex)!)
function oklabDistance(a: Hex, b: Hex): number {
  const p = lab(a), q = lab(b)
  return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b)
}

/** Pairs that merge for red-green or blue-yellow color blindness, each pair listed once per kind. */
export function cvdClashes(colors: Hex[]): CvdClash[] {
  const list = [...new Set(colors)]
  const out: CvdClash[] = []
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      if (oklabDistance(a, b) < DISTINCT) continue
      for (const [kind, type] of TYPES) {
        if (out.some(c => c.kind === kind && c.a === a && c.b === b)) continue
        if (oklabDistance(simulateCvd(a, type), simulateCvd(b, type)) < ALIKE) out.push({ kind, a, b })
      }
    }
  }
  return out
}

/** The palette with each clashing pair pulled apart by lightness (hue and chroma kept): the second
    color of each pair moves the least it can. Pairs no lightness change can separate stay. */
export function fixCvdClashes(colors: Hex[], locked: boolean[] = []): Hex[] {
  const next = [...colors]
  for (const { kind, a, b } of cvdClashes(colors)) {
    const types = TYPES.filter(([k]) => k === kind).map(([, t]) => t)
    // Move the second color, or the first if the second is locked; never a locked one.
    const ib = next.indexOf(b), ia = next.indexOf(a)
    const [move, keep, i] = ib >= 0 && !locked[ib] ? [b, a, ib] : ia >= 0 && !locked[ia] ? [a, b, ia] : [null, null, -1]
    if (!move || !keep || i < 0) continue
    const fixed = nudgeToPass(move, c => types.every(t => oklabDistance(simulateCvd(keep, t), simulateCvd(c, t)) >= SAFE))
    if (fixed) next[i] = fixed
  }
  return next
}
