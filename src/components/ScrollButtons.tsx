/* Back to top and jump to bottom, floating at the bottom right. "Top" shows once the page has
   scrolled a screen's worth; "Bottom" shows once it has scrolled half a screen, until it nearly
   reaches the end, so neither covers the first screen. Phones don't get them (styles.css): they
   covered content there, and phones already scroll fast. They scroll smoothly, or jump when the
   system asks for reduced motion. */
import { useEffect, useState } from 'react'

const behavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

export function ScrollButtons() {
  const [state, setState] = useState({ top: false, bottom: false })
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight
      const next = { top: y > window.innerHeight * 0.8, bottom: y > window.innerHeight * 0.5 && y < max - 200 }
      setState(s => (s.top === next.top && s.bottom === next.bottom ? s : next))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    // Tabs change the page height without scrolling.
    const ro = new ResizeObserver(onScroll)
    ro.observe(document.body)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); ro.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  return (
    <div className="scroll-btns">
      <button type="button" className="scroll-btn" data-show={state.top} aria-hidden={!state.top} tabIndex={state.top ? 0 : -1}
        aria-label="Back to top" title="Back to top" onClick={() => { window.scrollTo({ top: 0, behavior: behavior() }); document.getElementById('main')?.focus({ preventScroll: true }) }}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 15V5M5 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <button type="button" className="scroll-btn" data-show={state.bottom} aria-hidden={!state.bottom} tabIndex={state.bottom ? 0 : -1}
        aria-label="Jump to bottom" title="Jump to bottom" onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: behavior() })}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 5v10M5 10l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
  )
}
