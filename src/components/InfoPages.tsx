/* Privacy (with terms of use), accessibility statement, and third-party licenses.
   Reached from the footer at #privacy, #accessibility and #licenses. */
import type { ReactNode } from 'react'
import { LICENSES } from '../generated/licenses'
import type { InfoId } from '../state/store'
import { AlternativesPage } from './AlternativesPage'

const UPDATED = 'October 27, 2026'
const PORTFOLIO = 'https://tzarinapaula-it.vercel.app'
const EMAIL = 'tzarinapaula.s@gmail.com'

const Contact = () => (
  <>email <a href={`mailto:${EMAIL}`}>{EMAIL}</a> or use the contact form on <a href={`${PORTFOLIO}/contact`} target="_blank" rel="noreferrer">my portfolio</a></>
)

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="info-page">
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">{title}</h1>
          <p className="hint">Last updated {UPDATED}</p>
        </hgroup>
      </header>
      {children}
    </article>
  )
}

function Privacy() {
  return (
    <Page title="Privacy">
      <p className="lede">The short version: everything you make in Swatchbench stays on your device. There are no accounts, no cookies, no analytics, and no ads.</p>

      <h2>What stays on your device</h2>
      <ul>
        <li><strong>Saved palettes</strong> (colors, names, tags, and the date you saved them) and your <strong>settings</strong> (base color, color wheel, lightness option, background). They're kept in your browser's local storage so they're there next time.</li>
        <li><strong>Images you open.</strong> They're analyzed inside your browser and never uploaded. They aren't stored: close the tab and they're gone.</li>
        <li><strong>An offline copy of the app</strong> (its own code, styles, and fonts), so it loads quickly and works without a connection.</li>
      </ul>
      <p>To delete all of it, clear this site's data in your browser settings or delete palettes one by one on the Saved tab. Backup files are ordinary files you download, so they're yours to keep or delete.</p>

      <h2>What leaves your device</h2>
      <p>Nothing you create. Swatchbench doesn't send your images, palettes, or settings anywhere, and it makes no requests to other companies: the fonts are part of the app.</p>
      <p>If you share a palette link, the colors are written into the link itself. Anyone you give the link to can see those colors; nothing is stored on a server.</p>

      <h2>Hosting</h2>
      <p>
        The site is hosted by Vercel. Like any web host, Vercel's servers process technical details of each request, such as your IP address and browser type, to deliver the site and protect it from abuse.
        I don't use this for analytics or to identify visitors. See <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel's privacy policy</a>.
      </p>

      <h2>Terms of use</h2>
      <ul>
        <li>Swatchbench is free to use for personal and commercial work. The palettes you make are yours.</li>
        <li>It's provided as is, without warranty. Check important colors yourself, especially for print and accessibility.</li>
        <li>Color and mood suggestions are based on published research about associations, not guarantees of how people will react. The Theory tab shows how strong each source is.</li>
      </ul>

      <h2>Questions</h2>
      <p>This page will change if Swatchbench ever starts handling data differently. To ask about privacy, <Contact />.</p>
    </Page>
  )
}

function Accessibility() {
  return (
    <Page title="Accessibility">
      <p className="lede">I want Swatchbench to work for everyone, including people who use a keyboard, a screen reader, zoom, or who see color differently.</p>

      <h2>Standard</h2>
      <p>The target is WCAG 2.2 level AA.</p>

      <h2>What's in place</h2>
      <ul>
        <li>Every section works with a keyboard: Tab, arrow keys between tabs, arrow keys to turn the color wheel, Esc to close dialogs, and a “Skip to content” link.</li>
        <li>Text meets AA contrast on every background option, including the custom one.</li>
        <li>The layout works from 320px wide and at 200% zoom without scrolling sideways, and respects reduced-motion settings.</li>
        <li>The Mockups tab checks your own palettes against WCAG contrast and can simulate four kinds of color-vision deficiency.</li>
        <li>An automated accessibility audit of every section runs on every change, alongside keyboard and layout tests.</li>
      </ul>

      <h2>Known limitations</h2>
      <ul>
        <li>Picking a single pixel from an image needs a mouse, pen, or touch. The automatic palette extraction from an image works without one.</li>
        <li>Swatchbench is visual by nature: palettes are described by name and hex code, but judging how colors look together still relies on sight.</li>
        <li>It hasn't yet been tested with a screen reader by a person; that's next.</li>
      </ul>

      <h2>Problems or suggestions</h2>
      <p>If something gets in your way, please tell me: <Contact />. Mention what you were trying to do and which browser or assistive technology you use.</p>
    </Page>
  )
}

function Licenses() {
  return (
    <Page title="Credits and licenses">
      <p className="lede">Swatchbench is built on these open-source projects. Their licenses ask that the text below go wherever the software goes.</p>
      <ul className="license-list">
        {LICENSES.map(p => (
          <li key={p.name}>
            <details>
              <summary><strong>{p.name}</strong> {p.version} · {p.license}</summary>
              <p><a href={p.url} target="_blank" rel="noreferrer">Project page</a></p>
              <pre>{p.text}</pre>
            </details>
          </li>
        ))}
      </ul>
      <p>Color science sources are listed, with how strong their evidence is, on the Theory tab.</p>
    </Page>
  )
}

export function InfoPage({ id }: { id: InfoId }) {
  return id === 'privacy' ? <Privacy /> : id === 'accessibility' ? <Accessibility /> : id === 'alternatives' ? <AlternativesPage /> : <Licenses />
}
