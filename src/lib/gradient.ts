/* Gradients through a palette, mixed in OKLab so the middle doesn't go gray or muddy the way plain
   sRGB mixing does (blue to yellow passes through gray in sRGB, through green in OKLab). */
import { hexToRgb, rgbToOklab, oklchToHex, type Hex } from './color'

/** A color between a and b, mixed in OKLab. */
function mix(a: Hex, b: Hex, t: number): Hex {
  const p = rgbToOklab(hexToRgb(a)!), q = rgbToOklab(hexToRgb(b)!)
  const L = p.L + (q.L - p.L) * t, A = p.a + (q.a - p.a) * t, B = p.b + (q.b - p.b) * t
  return oklchToHex(L, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI)
}

/** Evenly spaced stops through the colors, `perSegment` between each pair (for CSS that can't
    interpolate in OKLab itself, and for design tools). */
export function gradientStops(colors: Hex[], perSegment = 4): Hex[] {
  if (colors.length < 2) return [...colors]
  const out: Hex[] = []
  for (let i = 0; i < colors.length - 1; i++) {
    for (let k = 0; k < perSegment; k++) out.push(mix(colors[i], colors[i + 1], k / perSegment))
  }
  out.push(colors[colors.length - 1])
  return out
}

export type GradientDirection = 'to right' | 'to bottom' | '135deg'

/** CSS for the gradient: OKLab where browsers support it, with precomputed stops before it as the
    fallback older browsers use. */
export function gradientCss(colors: Hex[], direction: GradientDirection): string {
  return `background: linear-gradient(${direction}, ${gradientStops(colors).join(', ')});\n` +
    `background: linear-gradient(${direction} in oklab, ${colors.join(', ')});`
}
