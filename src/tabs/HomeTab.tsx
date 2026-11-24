import { useMemo, useState } from 'react'
import * as Color from '../lib/color'
import * as Moods from '../lib/moods'
import * as Theory from '../lib/theory'
import { rolesFor } from '../lib/roles'
import { LIBRARY_COUNT } from '../lib/glossary'
import { useStore } from '../state/store'
import { focusWhenReady } from '../state/helpers'
import { InstallButton } from '../components/InstallDialog'
import { WhatsNew } from '../components/WhatsNew'
import { STARTERS, STARTER_GROUPS, type StarterGroup } from '../lib/starters'

/* Home: a hero that says what Swatchbench does and why to trust it, with a picture built live
   from the base color (a palette, and a small website card using it with its real contrast);
   then three ways to start, the other sections, and the newest saved palettes. The hero's
   "Start from a color" is the page's one filled button. */
const MOOD_SAMPLES: Moods.MoodId[] = ['calm', 'energetic', 'luxury', 'natural', 'playful']

export function HomeTab() {
  const base = useStore(s => s.base)
  const saved = useStore(s => s.saved)
  const { set, openPreview } = useStore.getState()
  const moodDots = useMemo(() => MOOD_SAMPLES.map(id => Moods.generate(id, { seed: 3, count: 1 })[0].colors.slice(0, 3)), [])
  const recent = saved.slice(0, 3)
  // Starter palettes, filtered by what they're for.
  const [group, setGroup] = useState<StarterGroup | 'All'>('All')
  // The hero picture: a split-complementary palette from the base color, and the roles a
  // website would give it.
  const hero = useMemo(() => {
    const colors = Theory.buildScheme(base, 'split', 'ryb', { vary: true })
    const r = rolesFor(colors, 'light', 'tinted', {})
    return { colors, r, ratio: Color.contrast(r.text, r.bg) }
  }, [base])

  return (
    <section className="panel" id="tab-home">
      <WhatsNew />
      <header className="hero">
        <div className="hero-text">
          <p className="hero-eyebrow">Free color palettes for artists and designers</p>
          <h1 className="hero-title">Pick colors with reasons, not guesses.</h1>
          <p className="hero-lede">Start from one color, a feeling, or a photo. Swatchbench builds palettes from color research, shows them on real mockups, and checks that every pair is easy to read.</p>
          <div className="hero-ctas">
            <button type="button" className="btn" onClick={() => set({ tab: 'harmony' })}>Start from a color</button>
            <button type="button" className="btn ghost" onClick={() => { set({ tab: 'preview' }); focusWhenReady('pvGenerate') }}>Make a website palette</button>
          </div>
          <ul className="hero-proof">
            <li><b>{LIBRARY_COUNT}</b> studies and theories, each with sources</li>
            <li><b>10</b> readability checks on every palette</li>
            <li><b>Free</b>, no sign-up, nothing leaves your browser</li>
          </ul>
          {/* The slot keeps its height whether or not the browser can install, so the link appearing
              (Safari at once, Chrome when it offers) doesn't move the page. */}
          <div className="install-slot"><InstallButton variant="link" /></div>
        </div>
        <div className="home-art" aria-hidden="true">
          <div className="hero-strip">{hero.colors.map(c => <i key={c} style={{ background: c, color: Color.bestText(c) }}><span>{c}</span></i>)}</div>
          <div className="hero-site" style={{ background: hero.r.bg, color: hero.r.text }}>
            <span className="hero-site-nav" style={{ color: hero.r.primary }}>Your brand</span>
            <b>Colors that belong together.</b>
            <span style={{ color: hero.r.muted }}>Checked for contrast, ready for your site.</span>
            <span className="hero-site-row">
              <i style={{ background: hero.r.primary, color: Theory.onColor(hero.r.primary, hero.r) }}>Get started</i>
              <em className="mono">{hero.ratio >= 7 ? 'AAA' : hero.ratio >= 4.5 ? 'AA' : 'Fails'} {Color.formatRatio(hero.ratio, 1)}:1</em>
            </span>
          </div>
        </div>
      </header>

      <h2 className="label">Three ways to start</h2>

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

      <section className="starters" aria-labelledby="startersTitle">
        <div className="starters-head">
          <h2 className="label" id="startersTitle">Or start from a palette</h2>
          <div className="filter-tabs" role="group" aria-label="Kind of palette">
            {(['All', ...STARTER_GROUPS] as const).map(g => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{g}</button>)}
          </div>
        </div>
        <ul className="starter-grid">
          {STARTERS.filter(st => group === 'All' || st.group === group).map(st => (
            <li key={st.name}>
              {/* The visible text is the name; "Open in Mockups" is added for screen readers only, so
                  what voice control hears matches what's on screen (WCAG 2.5.3). */}
              <button type="button" className="starter" onClick={() => openPreview(st.colors)}>
                <span className="starter-strip" aria-hidden="true">{st.colors.map(c => <i key={c} style={{ background: c }} />)}</span>
                <span className="starter-name">{st.name}{group === 'All' && <span className="starter-group">{st.group}</span>}</span>
                <span className="starter-note">{st.note}</span>
                <span className="sr-only"> Open in Mockups</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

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
