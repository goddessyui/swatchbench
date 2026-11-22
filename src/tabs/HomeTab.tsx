import { useMemo } from 'react'
import * as Color from '../lib/color'
import * as Moods from '../lib/moods'
import { useStore } from '../state/store'

/* Home: what Swatchbench does and three ways to start (a color, a feeling, a picture), then the
   other sections, and the newest saved palettes when there are any. The start cards are the
   actions, so the page has no filled button. It's the first tab, and the logo leads here too. */
const MOOD_SAMPLES: Moods.MoodId[] = ['calm', 'energetic', 'luxury', 'natural', 'playful']

export function HomeTab() {
  const base = useStore(s => s.base)
  const saved = useStore(s => s.saved)
  const { set, openPreview } = useStore.getState()
  const moodDots = useMemo(() => MOOD_SAMPLES.map(id => Moods.generate(id, { seed: 3, count: 1 })[0].colors.slice(0, 3)), [])
  const recent = saved.slice(0, 3)

  return (
    <section className="panel" id="tab-home">
      <header className="page-head home-head">
        <div className="page-title">
          <h1 className="display">Find colors that work together.</h1>
          <p className="lede">Start from a color, a feeling, or a picture. Then see it on real mockups and check that it's readable.</p>
        </div>
      </header>

      <div className="start-cards">
        <button type="button" className="start-card" data-start="harmony" onClick={() => set({ tab: 'harmony' })}>
          <span className="start-art start-color" style={{ background: base }} aria-hidden="true" />
          <span className="start-title">Start from a color</span>
          <span className="start-text">Pick one color and get schemes that go with it, from the color wheel. Now: {Color.describe(base)}, <span className="mono">{base}</span>.</span>
        </button>
        <button type="button" className="start-card" data-start="mood" onClick={() => set({ tab: 'mood' })}>
          <span className="start-art start-mood" aria-hidden="true">
            {moodDots.map((dots, i) => <span key={i}>{dots.map((c, k) => <i key={k} style={{ background: c }} />)}</span>)}
          </span>
          <span className="start-title">Start from a feeling</span>
          <span className="start-text">Calm, energetic, luxurious, natural: palettes built on color research, with the reasons shown.</span>
        </button>
        <button type="button" className="start-card" data-start="image" onClick={() => set({ tab: 'image' })}>
          <span className="start-art start-image" aria-hidden="true"><span>Drop, paste, or choose</span></span>
          <span className="start-title">Start from a picture</span>
          <span className="start-text">Pull a palette from a photo or artwork, or pick colors right off it. It never leaves your device.</span>
        </button>
      </div>

      <ul className="home-next">
        <li><button type="button" className="link" onClick={() => set({ tab: 'preview' })}>Mockups</button><span>See it on a website, packaging, or poster</span></li>
        <li><button type="button" className="link" onClick={() => set({ tab: 'saved' })}>Saved</button><span>{saved.length ? `${saved.length} palette${saved.length > 1 ? 's' : ''}` : 'Nothing yet'}</span></li>
        <li><button type="button" className="link" onClick={() => set({ tab: 'theory' })}>Theory</button><span>Why these colors work</span></li>
      </ul>

      {recent.length > 0 && (
        <section className="home-recent" aria-labelledby="recentTitle">
          <h2 className="label" id="recentTitle">Your recent palettes</h2>
          <div className="recent-list">
            {recent.map(p => (
              <button type="button" key={p.id} className="recent" onClick={() => openPreview(p.colors, p.mockup)} aria-label={`Open ${p.name} in Mockups`}>
                <span className="recent-strip" aria-hidden="true">{p.colors.map((c, i) => <i key={i} style={{ background: c }} />)}</span>
                <span className="recent-name">{p.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </section>
  )
}
