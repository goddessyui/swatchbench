import { useState } from 'react'
import { PuspinLogo, PuspinMark } from './PuspinMark'

/* The sample designs on the Mockups tab. They are colored only through the --s-* variables set
   on .site, so any palette applies to all of them. The brand is Puspin Creatives, a pretend UI, web,
   and brand design portfolio. Its nav switches between four short pages, so each page fits about
   one screen and every color role still shows somewhere: the asymmetric hero and the oversized
   quote (Home), accent tags (Work), the numbered list on the surface band (Services), and an
   input with an outline button (Contact). */
type SitePage = 'home' | 'work' | 'services' | 'contact'
const PAGES: [SitePage, string][] = [['home', 'Home'], ['work', 'Work'], ['services', 'Services'], ['contact', 'Contact']]

const Logo = () => <span className="site-logo"><PuspinLogo /></span>

function Website() {
  const [page, setPage] = useState<SitePage>('home')
  return (
    <div className="layout" data-for="website">
      <div className="site-nav">
        <Logo />
        <span className="site-links" role="group" aria-label="Sample site pages">
          {PAGES.map(([id, label]) => (
            <button key={id} type="button" className="site-navlink" data-page={id} aria-pressed={page === id} onClick={() => setPage(id)}>{label}</button>
          ))}
        </span>
        <span className="site-btn small">Start a project</span>
      </div>

      {page === 'home' && <>
        <div className="hero-split">
          <div className="hero-copy">
            <p className="site-eyebrow">UI, web &amp; brand design</p>
            <h2>Interfaces that feel like they were <em className="site-serif">made for you</em>.</h2>
            <p className="site-lede">We design apps, websites, and brand identities for small teams who care how things look and work. Lately: <span className="site-link">a banking app, a bakery brand, and a color tool</span>.</p>
            <div className="site-ctas">
              <button type="button" className="site-btn" onClick={() => setPage('work')}>See selected work</button>
              <button type="button" className="site-textlink" onClick={() => setPage('services')}>How we work →</button>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true"><i className="ha-arch" /><i className="ha-sun" /><i className="ha-tile" /><i className="ha-line" /></div>
        </div>
        <div className="site-band quote"><p>“Our customers keep telling us the app feels calm.”</p><span>Bea Santos, product lead at Pera</span></div>
      </>}

      {page === 'work' && (
        <div className="work">
          <h2 className="site-h">Selected <em className="site-serif">work</em></h2>
          <div className="work-grid">
            <div className="work-tile w1"><div className="work-img app" /><p><span className="site-tag accent">UI</span><b>Pera, a banking app</b><span>Onboarding to first transfer in 90 seconds.</span></p></div>
            <div className="work-tile w2"><div className="work-img identity"><span>Aa</span></div><p><span className="site-tag accent">Brand</span><b>Salt &amp; Crumb</b><span>Identity for a neighborhood bakery.</span></p></div>
            <div className="work-tile w3"><div className="work-img swatch" /><p><span className="site-tag accent">Web</span><b>Swatchbench</b><span>A color tool for artists and designers.</span></p></div>
            <div className="work-tile w4"><div className="work-img clinic" /><p><span className="site-tag accent">Web</span><b>Lumen Clinic</b><span>Booking in three taps.</span></p></div>
          </div>
        </div>
      )}

      {page === 'services' && <>
        <div className="svc">
          <h2 className="svc-title">What we do</h2>
          <ol className="svc-list">
            <li><em>01</em><b>UI design</b><span>Apps and dashboards, from flows to the last pixel.</span></li>
            <li><em>02</em><b>Websites</b><span>Fast, accessible pages built around one clear next step.</span></li>
            <li><em>03</em><b>Brand identity</b><span>Logo, type, and color, plus the rules that keep them consistent.</span></li>
            <li><em>04</em><b>Design systems</b><span>Tokens and components your developers will actually use.</span></li>
          </ol>
        </div>
        <div className="process">
          <div><b>1</b><strong>Listen</strong><p>A call, your goals, and what's not working today.</p></div>
          <div><b>2</b><strong>Shape</strong><p>Sketches, then one direction worked out in detail.</p></div>
          <div><b>3</b><strong>Ship</strong><p>Files, code-ready specs, and a handover you can follow.</p></div>
        </div>
      </>}

      {page === 'contact' && (
        <div className="contact">
          <div>
            <h2 className="site-h">Let's make <em className="site-serif">something</em>.</h2>
            <p className="site-lede">Tell us about your product or brand. We reply within two working days.</p>
            <span className="site-btn">Book a 20-minute call</span>
          </div>
          <div className="news">
            <h3>Notes on color and interface</h3>
            <p>One short letter a month. No spam, unsubscribe anytime.</p>
            <div className="news-form"><span className="site-input">you@example.com</span><span className="site-btn ghost">Subscribe</span></div>
          </div>
        </div>
      )}

      <div className="site-foot"><Logo /><span>Work</span><span>Services</span><span>Contact</span><span>@puspincreatives</span><span>© 2026 Puspin Creatives</span></div>
    </div>
  )
}

export function PreviewLayouts() {
  return (
    <>
      <Website />

      {/* Branding: a brand board for Puspin Creatives */}
      <div className="layout" data-for="branding">
        <div className="bb">
          <div className="bb-head"><span>Brand identity</span><span>Puspin Creatives · 2026</span></div>
          <div className="bb-hero"><PuspinLogo /></div>
          <div className="bb-grid">
            <div className="bb-tile on-primary"><PuspinLogo eye="var(--s-primary)" /><span>On primary</span></div>
            <div className="bb-tile on-secondary"><PuspinMark className="pm-mark big" eye="var(--s-secondary)" /><span>Mark</span></div>
            <div className="bb-tile on-surface"><PuspinLogo stacked eye="var(--s-surface)" /><span>Stacked</span></div>
            <div className="bb-tile on-accent"><span className="bb-avatar"><PuspinMark /></span><span>Profile picture</span></div>
          </div>
          <div className="bb-colors" aria-hidden="true">
            {(['bg', 'surface', 'text', 'primary', 'secondary', 'accent'] as const).map(r => (
              <div key={r}><i style={{ background: `var(--s-${r})` }} /><span>{({ bg: 'Background', surface: 'Surface', text: 'Text', primary: 'Primary', secondary: 'Secondary', accent: 'Accent' })[r]}</span></div>
            ))}
          </div>
          <div className="bb-type">
            <div><b className="bb-sans">Aa</b><span>Inter Tight · headings and text</span></div>
            <div><b className="bb-serif">Aa</b><span>Instrument Serif italic · accents</span></div>
          </div>
          <div className="bb-cards">
            <div className="bb-card front"><PuspinMark className="pm-mark big" eye="var(--s-primary)" /></div>
            <div className="bb-card back"><PuspinLogo /><span>Brand, web &amp; UI design</span><span>@puspincreatives</span></div>
          </div>
        </div>
      </div>

      {/* Online shop */}
      <div className="layout" data-for="shop">
        <div className="site-nav">
          <span className="site-logo">Field &amp; Fern</span>
          <span className="site-links"><span>Shop</span><span>New in</span><span>Gifts</span></span>
          <span className="site-btn small ghost">Cart · 2</span>
        </div>
        <div className="shop-banner"><span className="site-tag accent">Sale</span> 20% off ceramics this week</div>
        <div className="shop-grid">
          <div className="product"><div className="product-img"><i className="blob p" /><i className="blob s" /></div><h3>Stoneware mug</h3><p className="price">$28 <s>$35</s></p><span className="site-btn small">Add to cart</span></div>
          <div className="product"><div className="product-img"><i className="blob s" /><i className="blob a" /></div><h3>Linen napkins</h3><p className="price">$22</p><span className="site-btn small">Add to cart</span></div>
          <div className="product"><div className="product-img"><i className="blob a" /><i className="blob p" /></div><h3>Bud vase</h3><p className="price">$18</p><span className="site-btn small">Add to cart</span></div>
        </div>
        <div className="shop-foot"><span>Free shipping over $50</span><span className="site-btn small ghost">Track an order</span></div>
      </div>

      {/* Phone app */}
      <div className="layout" data-for="app">
        <div className="phone">
          <div className="phone-status"><span>9:41</span><span>●●● ▮</span></div>
          <div className="phone-head"><span className="muted">Good morning</span><h3>Your plants</h3></div>
          <div className="phone-card"><span className="muted-on">Next watering</span><strong>Monstera · today</strong><span className="site-btn small inverse">Mark as done</span></div>
          <div className="phone-list">
            <div className="phone-row"><i className="dot p" /><span>Fiddle leaf fig</span><em>in 2 days</em></div>
            <div className="phone-row"><i className="dot s" /><span>Snake plant</span><em>in 5 days</em></div>
            <div className="phone-row"><i className="dot a" /><span>Pothos</span><em className="alert">overdue</em></div>
          </div>
          <div className="phone-nav"><span className="on">Home</span><span>Plants</span><span>Shop</span><span>Me</span></div>
        </div>
      </div>

      {/* Social post */}
      <div className="layout" data-for="social">
        <div className="post">
          <div className="post-art"><i className="ring" /><i className="sun" /></div>
          <p className="post-kicker">Commissions open · January 2027</p>
          <h2>Now booking <em className="site-serif">brand and UI</em> projects.</h2>
          <div className="post-foot"><span className="site-tag accent">2 spots</span><span>@puspincreatives</span></div>
        </div>
      </div>

      {/* Packaging: a boxed print set from the Puspin Creatives shop */}
      <div className="layout" data-for="packaging">
        <div className="pack-stage">
          <div className="pack-box">
            <div className="pack-front">
              <i className="pack-lid" />
              <Logo />
              <span className="pack-sticker">Limited run of 200</span>
              <h2>Color <em className="site-serif">Study</em></h2>
              <p>Six risograph prints · A5 · Set no. 03</p>
              <div className="pack-band" aria-hidden="true"><i className="p" /><i className="s" /><i className="a" /><i className="t" /></div>
            </div>
            <div className="pack-side">
              <b>Color Study 03</b>
              <span>Printed by hand on recycled paper. Colors vary a little from print to print; that's the point.</span>
              <span>Designed in the Philippines.</span>
              <i className="pack-barcode" aria-hidden="true" />
            </div>
          </div>
          <div className="pack-print" aria-hidden="true"><span>No. 03</span></div>
        </div>
      </div>

      {/* Poster: a talk, at A-paper proportions */}
      <div className="layout" data-for="poster">
        <div className="poster-stage">
          <div className="poster">
            <div className="poster-art" aria-hidden="true"><i className="pa-1" /><i className="pa-2" /><i className="pa-3" /></div>
            <div className="poster-top"><span>Puspin Creatives</span><span>Talk · 2027</span></div>
            <h2>Color is a <em className="site-serif">system</em>.</h2>
            <div className="poster-info">
              <p><b>Sat, January 23</b>4:00 PM</p>
              <p><b>Design Week</b>Main hall, free entry</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
