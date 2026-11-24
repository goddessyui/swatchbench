/* What's new, on Home: for people who used Swatchbench before the latest changes. Got it hides it
   until the next update; the footer's What's new link shows it again. New visitors don't see it
   (store.ts marks the note as seen on a first visit), since the tips introduce each tool. */
import { useStore } from '../state/store'
import { WHATS_NEW } from '../lib/whatsnew'

export function WhatsNew() {
  const show = useStore(s => s.newsOpen || (s.seenNews ?? '') < WHATS_NEW.date)
  if (!show) return null
  const dismiss = () => {
    useStore.getState().set({ seenNews: WHATS_NEW.date, newsOpen: false })
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  const date = new Date(WHATS_NEW.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  return (
    <aside className="news" id="whatsNew" aria-labelledby="newsTitle" tabIndex={-1}>
      <h2 className="label" id="newsTitle">New in Swatchbench <span className="news-date">{date}</span></h2>
      <ul>{WHATS_NEW.items.map(item => <li key={item}>{item}</li>)}</ul>
      <button type="button" className="btn tiny" onClick={dismiss}>Got it</button>
    </aside>
  )
}
