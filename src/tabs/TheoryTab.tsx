import { LIBRARY, SHORT, SOURCES, type Evidence } from '../lib/library'
import { TheoryFigure } from '../components/TheoryFigure'
import { GLOSSARY } from '../lib/glossary'
import { TRY_IT, type TryIt } from '../lib/tryit'
import { useStore } from '../state/store'

/** Opens the tool with the entry's setting, then brings the part that shows it into view. */
function runTryIt(t: TryIt) {
  const { set, setPreview, showToast } = useStore.getState()
  set({ tab: t.tab, ...(t.model ? { model: t.model } : {}), ...(t.sort ? { sort: t.sort } : {}), ...(t.vary !== undefined ? { vary: t.vary } : {}) })
  if (t.cvd) {
    setPreview({ cvd: t.cvd })
    showToast('Simulating red-green color blindness (deuteranopia). Set it back under Color vision.')
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const started = performance.now()
  // The tool may still be loading or showing: look for the part for up to two seconds.
  const find = () => {
    const el = t.focus ? document.getElementById(t.focus) : null
    if (!el || !el.offsetParent) {
      if (t.focus && performance.now() - started < 2000) { requestAnimationFrame(find); return }
      window.scrollTo(0, 0); document.getElementById('main')?.focus(); return
    }
    if (!el.matches('a, button, input, select, textarea, [tabindex]')) el.setAttribute('tabindex', '-1')
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }
  requestAnimationFrame(find)
}

const CATS = ['All', 'Models', 'Harmony', 'Emotion', 'Branding', 'Practice'] as const
export type TheoryCat = typeof CATS[number]
const EV_LABEL: Record<Evidence, string> = { standard: 'Standard', empirical: 'Empirical', mixed: 'Mixed', heuristic: 'Heuristic' }
const EV_STEPS: Record<Evidence, number> = { standard: 4, empirical: 3, mixed: 2, heuristic: 1 }
const Ev = ({ ev }: { ev: Evidence }) => (
  <span className="ev">
    <span className="ev-meter" aria-hidden="true">{[1, 2, 3, 4].map(n => <i key={n} data-on={n <= EV_STEPS[ev]} />)}</span>
    {EV_LABEL[ev]}
  </span>
)
const EV_DESC: Record<Evidence, string> = {
  standard: 'physics, measurement, or a formal standard',
  empirical: 'peer-reviewed and held up reasonably well',
  mixed: 'published, but shaky in replication or context',
  heuristic: 'practitioner rule of thumb',
}

export function TheoryTab({ filter, onFilter }: { filter: TheoryCat; onFilter: (c: TheoryCat) => void }) {
  const list = LIBRARY.filter(e => filter === 'All' || e.cat === filter)
  return (
    <section className="panel" id="tab-theory">
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">The theory behind the suggestions</h1>
          <p className="lede">The color models, harmony theories, and studies this app uses, each labeled with how much weight the evidence can bear.</p>
        </hgroup>
        <div className="legend">
          {(Object.keys(EV_LABEL) as Evidence[]).map(ev => (
            <span className="legend-item" key={ev}><Ev ev={ev} /> {EV_DESC[ev]}</span>
          ))}
        </div>
        <div className="filter-tabs" role="group" aria-label="Filter">
          {CATS.map(c => <button key={c} aria-pressed={c === filter} onClick={() => onFilter(c)}>{c}</button>)}
        </div>
      </header>
      <div className="theory-list">
        {list.map(e => (
          <article className="entry" id={'entry-' + e.id} key={e.id}>
            <div className="entry-meta">
              <Ev ev={e.evidence} />
              <span className="entry-year">{[e.cat, e.year].filter(Boolean).join(' · ')}</span>
            </div>
            <h2>{e.title}</h2>
            <p className="who">{e.who}</p>
            {SHORT[e.id] && <p className="short"><b>In short: </b>{SHORT[e.id]}</p>}
            <TheoryFigure id={e.id} />
            <details className="more"><summary>Read more</summary><p>{e.body}</p></details>
            <p className="use"><span className="sr-only">In this app: </span>{e.use}</p>
            {TRY_IT[e.id] && <p className="try-it"><button type="button" className="link" onClick={() => runTryIt(TRY_IT[e.id])}>Try it: {TRY_IT[e.id].label}</button></p>}
            {SOURCES[e.id] && (
              <p className="sources">Source: {SOURCES[e.id].map(s => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.label}</a>)}</p>
            )}
          </article>
        ))}
      </div>
      <section className="glossary" id="glossary" aria-labelledby="glossaryTitle">
        <h2 className="display small" id="glossaryTitle">Glossary</h2>
        <p className="lede">The words this app uses, in plain language.</p>
        <dl>
          {Object.entries(GLOSSARY).sort(([, a], [, b]) => a.term.localeCompare(b.term)).map(([id, g]) => (
            <div key={id} id={'glossary-' + id}><dt>{g.term}</dt><dd>{g.plain}</dd></div>
          ))}
        </dl>
      </section>
    </section>
  )
}
