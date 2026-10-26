import { LIBRARY, type Evidence } from '../lib/library'

const CATS = ['All', 'Models', 'Harmony', 'Emotion', 'Branding', 'Practice'] as const
export type TheoryCat = typeof CATS[number]
const EV_LABEL: Record<Evidence, string> = { standard: 'Standard', empirical: 'Empirical', mixed: 'Mixed', heuristic: 'Heuristic' }

export function TheoryTab({ filter, onFilter }: { filter: TheoryCat; onFilter: (c: TheoryCat) => void }) {
  const list = LIBRARY.filter(e => filter === 'All' || e.cat === filter)
  return (
    <section className="panel" id="tab-theory" role="tabpanel">
      <div className="theory-head">
        <h1 className="display">The theory behind the suggestions</h1>
        <p className="lede">The color models, harmony theories and studies this app uses, each labeled with how much weight the evidence can bear.</p>
        <div className="legend">
          <span className="ev standard">Standard</span> physics, measurement or a formal standard
          <span className="ev empirical">Empirical</span> peer-reviewed and held up reasonably well
          <span className="ev mixed">Mixed</span> published, but shaky in replication or context
          <span className="ev heuristic">Heuristic</span> practitioner rule of thumb
        </div>
        <div className="seg" role="group" aria-label="Filter">
          {CATS.map(c => <button key={c} aria-pressed={c === filter} onClick={() => onFilter(c)}>{c}</button>)}
        </div>
      </div>
      <div className="theory-list">
        {list.map(e => (
          <article className="entry" id={'entry-' + e.id} key={e.id}>
            <div className="entry-meta">
              <span className={'ev ' + e.evidence}>{EV_LABEL[e.evidence]}</span>
              <span className="entry-year">{[e.cat, e.year].filter(Boolean).join(' · ')}</span>
            </div>
            <h3>{e.title}</h3>
            <p className="who">{e.who}</p>
            <p>{e.body}</p>
            <p className="use"><b>In this app: </b>{e.use}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
