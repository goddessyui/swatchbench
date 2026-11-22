/* Puspin Creatives' logo, drawn in SVG so the palette colors it: a rounded "P" whose bowl is a
   cat's head (two ears, two eyes). This is a stand-in; to use the real logo, replace the
   shapes inside <svg> (keep fill="currentColor" so it follows the palette) or swap the whole
   component for an <img>. Everything that shows the logo goes through this file. */
export function PuspinMark({ className = 'pm-mark', eye = 'var(--s-bg)' }: { className?: string; eye?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round">
        <path d="M31 33 L37 12 L51 26 Z" />
        <path d="M63 26 L77 11 L82 35 Z" />
      </g>
      <ellipse cx="57" cy="50" rx="31" ry="27" fill="currentColor" />
      <rect x="14" y="30" width="26" height="62" rx="13" fill="currentColor" />
      <circle cx="50" cy="53" r="4.5" fill={eye} />
      <circle cx="67" cy="53" r="4.5" fill={eye} />
    </svg>
  )
}

/** Mark plus the words, as one logo. `stacked` puts the words under the mark. */
export function PuspinLogo({ stacked = false, eye }: { stacked?: boolean; eye?: string }) {
  return (
    <span className={'pm-logo' + (stacked ? ' stacked' : '')}>
      <PuspinMark eye={eye} />
      <span className="pm-word">Puspin <em>Creatives</em></span>
    </span>
  )
}
