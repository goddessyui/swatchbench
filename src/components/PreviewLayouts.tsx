/* The five sample designs in Preview. They are colored only through the --s-* variables set
   on .site, so any palette applies to all of them. The website layout follows
   web-design-guide.md: asymmetric hero, a list instead of three cards, one oversized quote. */
export function PreviewLayouts() {
  return (
    <>
        <div className="layout" data-for="website">
          <div className="site-nav">
            <span className="site-logo">Northfield</span>
            <span className="site-links"><span>Work</span><span>Studio</span><span>Journal</span></span>
            <span className="site-btn small">Book a call</span>
          </div>
          <div className="hero-split">
            <div className="hero-copy">
              <p className="site-eyebrow">Branding &amp; web · Cebu</p>
              <h2>Brands people remember after the tab closes.</h2>
              <p className="site-lede">We design identities and websites for small teams. Last year that meant <span className="site-link">a bakery, two clinics, and a surf school</span>.</p>
              <div className="site-ctas"><span className="site-btn">See our work</span><span className="site-textlink">How we price →</span></div>
            </div>
            <div className="hero-art" aria-hidden="true"><i className="ha-block" /><i className="ha-sun" /><i className="ha-bar" /></div>
          </div>
          <div className="svc">
            <h3 className="svc-title">What we do</h3>
            <ol className="svc-list">
              <li><b>Identity</b><span>Logo, type, and color, plus the rules that keep them consistent.</span></li>
              <li><b>Websites</b><span>Fast, accessible pages built around one clear next step.</span></li>
              <li><b>Refresh</b><span>Keep what works, fix what doesn't. Four weeks, fixed price.</span></li>
            </ol>
          </div>
          <div className="site-band quote"><p>“Our sign-ups doubled after the redesign.”</p><span>Mara Lin, founder of Salt &amp; Crumb</span></div>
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

          {/* Portfolio */}
          <div className="layout" data-for="portfolio">
            <div className="pf-head">
              <h2>Ana Reyes</h2>
              <p className="site-lede">Illustrator &amp; painter. Picture books, editorial, and the occasional mural.</p>
              <span className="site-links"><span>Work</span><span>About</span><span>Shop prints</span><span>Contact</span></span>
            </div>
            <div className="pf-grid">
              <div className="pf-tile t1"><span>Tide Pools, book cover</span></div>
              <div className="pf-tile t2"><span>Night market</span></div>
              <div className="pf-tile t3"><span>Self-portrait study</span></div>
              <div className="pf-tile t4"><span>Mural, Cebu</span></div>
            </div>
            <div className="site-band"><p>Open for commissions.</p><span className="site-btn">Get in touch</span></div>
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
              <p className="post-kicker">Workshop · Sat, June 14</p>
              <h2>Paint what you see, not what you know.</h2>
              <div className="post-foot"><span className="site-tag accent">Free</span><span>@northfield.studio</span></div>
            </div>
          </div>
    </>
  )
}
