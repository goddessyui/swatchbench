/* The Swatchbench logo: a bench whose backrest is three swatches in the painter's primaries (red,
   yellow, blue, the wheel the Color wheel tab starts on), with the seat and legs in the text
   color, so they follow the light and dark backgrounds. public/icons/icon.svg and scripts/og.mjs
   draw the same shapes. */
export const BRAND_COLORS = ['#C2272D', '#E8B32E', '#2F6FB0'] as const

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 22" aria-hidden="true" focusable="false">
      <rect x="3" y="0" width="5" height="9" rx="1" fill={BRAND_COLORS[0]} />
      <rect x="9.5" y="0" width="5" height="9" rx="1" fill={BRAND_COLORS[1]} />
      <rect x="16" y="0" width="5" height="9" rx="1" fill={BRAND_COLORS[2]} />
      <g fill="currentColor">
        <rect x="0" y="10" width="24" height="4" rx="1" />
        <rect x="3" y="14" width="3" height="8" rx="1" />
        <rect x="18" y="14" width="3" height="8" rx="1" />
      </g>
    </svg>
  )
}
