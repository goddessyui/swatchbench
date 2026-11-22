import { LIBRARY, SHORT, SOURCES, type Evidence } from '../lib/library'
import { TheoryFigure } from '../components/TheoryFigure'
import { GLOSSARY } from '../lib/glossary'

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
