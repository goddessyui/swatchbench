/* Privacy (with terms of use), accessibility statement, and third-party licenses.
   Reached from the footer at #privacy, #accessibility and #licenses. */
import type { ReactNode } from 'react'
import { LICENSES } from '../generated/licenses'
import type { InfoId } from '../state/store'
import { StoredData } from './StoredData'
import { CONTACT_URL, CONTACT_PRIVACY_URL } from '../lib/links'

const UPDATED = 'October 27, 2026'
/** The Privacy page has its own date: it lists its changes at the end. */
const PRIVACY_UPDATED = 'November 24, 2026'

const Contact = () => (
  <>use the <a href={CONTACT_URL} target="_blank" rel="noreferrer">contact form</a></>
)

function Page({ title, updated = UPDATED, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <article className="info-page">
      <header className="page-head">
        <hgroup className="page-title">
          <h1 className="display">{title}</h1>
          <p className="hint">Last updated {updated}</p>
        </hgroup>
      </header>
      {children}
    </article>
  )
}

function Privacy() {
  return (
    <Page title="Privacy" updated={PRIVACY_UPDATED}>
      <p className="lede">Swatchbench doesn't track you. Everything you make stays on your device, and the only company that sees your visit at all is the web host, because a page can't reach you any other way.</p>

      <h2>The promise</h2>
      <ul>
        <li><strong>No tracking.</strong> No analytics, no cookies, no fingerprinting, no ads, and no profiles. Nothing counts or follows visitors.</li>
        <li><strong>No other companies.</strong> No outside scripts, fonts, or services: everything loads from this site. The site also tells your browser to block anything else, so even a mistake couldn't send your data elsewhere.</li>
        <li><strong>No personal information.</strong> No accounts, names, email addresses, or location. The site tells your browser it will never ask for your camera, microphone, or location.</li>
        <li><strong>Your work stays yours.</strong> Images, palettes, and settings never leave your device unless you share or download them yourself.</li>
        <li><strong>Changes come first to this page.</strong> If Swatchbench ever handles data differently, this page will say so, with the date, before the change goes live.</li>
      </ul>

      <h2>What stays on your device</h2>
      <ul>
        <li><strong>Saved palettes:</strong> their colors, names, tags, and the date you saved them, and for palettes saved from Mockups, their theme, neutrals, layout, and role picks.</li>
        <li><strong>Settings:</strong> your base color, color wheel, lightness option, background (and whether you picked it or it follows your device), the format colors copy in, whether tips are on and which ones you've dismissed, and when you last backed up your palettes.</li>
        <li><strong>Images you open.</strong> They're analyzed inside your browser and never uploaded. They aren't stored: close the tab and they're gone. An image you share to the installed app from another app waits in the browser's storage on your device only until the Image tab opens it, then it's deleted.</li>
        <li><strong>Swatch files you import</strong> are read on your device and kept as saved palettes, like any other.</li>
        <li><strong>An offline copy of the app</strong> (its own code, styles, and fonts), so it loads quickly and works without a connection.</li>
      </ul>
      <p>Palettes and settings are kept in your browser's local storage, which only this site can read. When you first save a palette, Swatchbench asks your browser to keep this storage rather than clear it to free space. Safari, which every browser on iPhone and iPad uses, still removes it after about seven days of use without a visit, unless Swatchbench is on your Home Screen, so back up palettes you want to keep. Here's what's stored, read live:</p>
      <StoredData />
      <p>You can also delete palettes one by one on <a href="/saved">Saved</a>, or clear this site's data in your browser's settings. Backup files are ordinary files you download, so they're yours to keep or delete.</p>
      <p>An installed copy of Swatchbench on an iPhone, an iPad, or a Mac (through Safari) keeps its own separate storage, so the steps above apply to it on its own.</p>

      <h2>What leaves your device</h2>
      <p>Nothing you create. Swatchbench doesn't send your images, palettes, or settings anywhere.</p>
      <p>If you share a palette link, the colors are written into the link itself, after the <code>#</code>. Browsers never send that part of a link to a server, so the colors go only to the people you give the link to.</p>

      <h2>Who sees your visit</h2>
      <p>
        The site is hosted by Vercel. Like every web host, Vercel's servers receive technical details of each request, such as your IP address and browser type, to deliver the pages and protect the site from abuse.
        Swatchbench doesn't use these details to count, track, or identify visitors. See <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel's privacy policy</a> for what Vercel keeps and for how long.
      </p>
      <h2>If you send feedback</h2>
      <p>
        Send feedback opens a contact form on another site, the portfolio of the person who runs Swatchbench. It's the one place you share anything about yourself, and only if you choose to.
        The form sends your name, email address, topic, and message through Formspree, a form service in the United States, to an inbox, where they're used only to reply.
        Formspree, like any web service, also receives your IP address. Messages are deleted within 12 months; the details are in that site's <a href={CONTACT_PRIVACY_URL} target="_blank" rel="noreferrer">privacy policy</a>.
        Swatchbench itself keeps nothing about it.
      </p>
      <p>Other links (the portfolio in the footer, Vercel's policy, and the sources on Theory) open those sites, which have their own privacy policies.</p>

      <h2>Terms of use</h2>
      <ul>
        <li>Swatchbench is free to use for personal and commercial work. The palettes you make are yours.</li>
        <li>It's provided as is, without warranty. Check important colors yourself, especially for print and accessibility.</li>
        <li>Color and mood suggestions are based on published research about associations, not guarantees of how people will react. The Theory tab shows how strong each source is.</li>
      </ul>

      <h2>Changes to this page</h2>
      <ul>
        <li><strong>November 24, 2026 (night):</strong> covered swatch files you import and images shared to the installed app from other apps.</li>
        <li><strong>November 24, 2026 (evening):</strong> explained what the feedback form collects, who handles it, and how long messages are kept.</li>
        <li><strong>November 24, 2026 (later):</strong> noted Safari's seven-day rule, the request to keep storage, and the last-backup time.</li>
        <li><strong>November 24, 2026:</strong> wrote down the no-tracking promise, listed every setting kept on your device, added the live view of stored data and the button to delete it, explained who sees a visit, and replaced the email address with a contact form.</li>
        <li><strong>October 27, 2026:</strong> first version.</li>
      </ul>

      <h2>Questions</h2>
      <p>To ask about privacy, <Contact />.</p>
    </Page>
  )
}

function Accessibility() {
  return (
    <Page title="Accessibility" updated="November 24, 2026">
      <p className="lede">Swatchbench should work for everyone, including people who use a keyboard, a screen reader, zoom, or who see color differently.</p>

      <h2>Standard</h2>
      <p>The target is WCAG 2.2 level AA.</p>

      <h2>Keyboard</h2>
      <ul>
        <li>Every section works with a keyboard: Tab, arrow keys between tabs, arrow keys to turn the color wheel (Shift for bigger steps), Esc to close menus and dialogs, and a “Skip to content” link.</li>
        <li>Search finds any color, tool, or Theory entry: press Ctrl+K or / (Cmd+K on a Mac).</li>
        <li>Undo and redo work everywhere with Ctrl+Z and Ctrl+Shift+Z (Ctrl+Y also redoes), and every toast that offers Undo can be reached by keyboard.</li>
        <li>Press ? for the full list of shortcuts, also linked in the footer.</li>
      </ul>

      <h2>Seeing color differently</h2>
      <ul>
        <li>Every palette is checked for colors that look alike with red-blind, green-blind, or blue-blind vision. The card says so and offers a Fix that changes only lightness. Theory explains how the check decides.</li>
        <li>Mockups shows your palette as four kinds of color-vision deficiency see it.</li>
        <li>Colors are always named and given a hex code, so nothing depends on telling hues apart.</li>
      </ul>

      <h2>Reading and contrast</h2>
      <ul>
        <li>Text meets AA contrast on every background option, including the custom one.</li>
        <li>Mockups checks your palette against WCAG contrast, shows the APCA score beside each ratio, and can show the light and dark versions side by side.</li>
        <li>The layout works from 320px wide and at 200% zoom without scrolling sideways.</li>
      </ul>

      <h2>Touch, motion, and help</h2>
      <ul>
        <li>Buttons and links are at least 44px tall on touch screens.</li>
        <li>Animations stop when your device asks for reduced motion.</li>
        <li>One-time tips explain each tool the first time you open it. Turn them off or back on from the Learn menu (More, on a phone).</li>
      </ul>

      <h2>How it's checked</h2>
      <p>An automated accessibility audit of every section runs on every change, in Chrome, Safari's engine, and Firefox, alongside keyboard, phone, and layout tests.</p>

      <h2>Known limitations</h2>
      <ul>
        <li>Picking a single pixel from an image needs a mouse, pen, or touch. The automatic palette extraction from an image works without one.</li>
        <li>Swatchbench is visual by nature: palettes are described by name and hex code, but judging how colors look together still relies on sight.</li>
        <li>It hasn't yet been tested with a screen reader by a person; that's next.</li>
      </ul>

      <h2>Problems or suggestions</h2>
      <p>If something gets in your way, please say so: <Contact />. Mention what you were trying to do and which browser or assistive technology you use.</p>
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
  return id === 'privacy' ? <Privacy /> : id === 'accessibility' ? <Accessibility /> : <Licenses />
}
