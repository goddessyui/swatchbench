// After the build: a page for each section, so search engines index them separately. Each is the
// app's own index.html with that section's title, description, and canonical address; the app
// itself then renders as usual. Also writes sitemap.xml. Run by `npm run build` (postbuild).
//
// Home, at /, also carries the Home screen as plain HTML (rendered by src/entry-home.tsx), so a
// first visit shows it while the script downloads. It sits between <!--home--> markers that the
// service worker strips, so returning visitors (whose saved palettes or background may differ) and
// every other address get the empty page, as before. dist/app.html is that empty page, for the
// addresses vercel.json sends to the app (/preview/..., old links).
//   SITE_URL=https://example.com npm run build   (for another domain; the default is the live site)
// With SITE_URL set, every address the build writes follows it: each page's canonical link and
// link-preview tags, sitemap.xml, robots.txt, and security.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// The address written into index.html, robots.txt, and security.txt in the repo.
const LIVE = 'https://swatchbench.vercel.app'
const SITE = (process.env.SITE_URL ?? LIVE).replace(/\/$/, '')
const SUFFIX = ' · Swatchbench: color palettes for artists and designers'

// path, title (as the app sets it), description. Saved isn't listed: it holds each visitor's own palettes.
const PAGES = [
  ['', null, null],
  ['harmony', 'Color wheel', 'Pick a base color and get eight color-wheel schemes (complementary, triadic, analogous, and more) on the artist’s, screen, or perceptual wheel, each scored for harmony.'],
  ['mood', 'Mood', 'Color palettes for 16 moods (calm, energetic, luxurious, natural, playful, and more), built from color research, with the reasons and sources for each.'],
  ['image', 'Image', 'Pull a color palette from any photo or artwork, pick colors with a magnifier, and study values and temperature. Your image never leaves your device.'],
  ['preview', 'Mockups', 'See a palette on a website, brand board, shop, phone app, social post, packaging, and poster, in light and dark, with WCAG contrast checks and one-click fixes.'],
  ['theory', 'Theory', 'The color theory and research behind the suggestions, from Newton and Itten to OKLCH, WCAG, and APCA, each rated for how strong the evidence is.'],
  ['whites', 'Off-whites', 'Alternatives to pure white for backgrounds and print, with sources, shown as posters in your own colors.'],
  ['blacks', 'Off-blacks', 'Alternatives to pure black for text and dark mode, with sources, shown as posters in your own colors.'],
  ['privacy', 'Privacy', 'Swatchbench doesn’t track you: no analytics, no cookies, no ads. Your images and palettes stay on your device.'],
  ['accessibility', 'Accessibility', 'How Swatchbench works with a keyboard, screen readers, zoom, and color-vision differences, and the standard it aims for (WCAG 2.2 AA).'],
  ['licenses', 'Credits and licenses', 'The open-source fonts, icons, and libraries Swatchbench uses, with their licenses.'],
]

// Every address in the page (canonical, link previews and their image, the search-engine data)
// follows SITE; the per-section values are then set below as before.
const page = readFileSync('dist/index.html', 'utf8').replaceAll(LIVE, SITE)
// So do the two plain-text files that name the site.
for (const file of ['dist/robots.txt', 'dist/.well-known/security.txt']) writeFileSync(file, readFileSync(file, 'utf8').replaceAll(LIVE, SITE))
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const set = (html, re, value) => {
  if (!re.test(html)) throw new Error('prerender: index.html has no ' + re)
  return html.replace(re, value)
}

for (const [path, name, description] of PAGES) {
  if (!path) continue
  const url = `${SITE}/${path}`
  const title = name + SUFFIX
  let html = page
  html = set(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  html = set(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`)
  html = set(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`)
  html = set(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`)
  html = set(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(title)}" />`)
  html = set(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(description)}" />`)
  writeFileSync(`dist/${path}.html`, html)
}

writeFileSync('dist/app.html', page)

// ---------- The Home screen ----------
process.env.NODE_ENV ??= 'production'
globalThis.location = new URL(SITE + '/')
const { renderHome } = await import('../dist-ssr/entry-home.js')
let home = renderHome()
// The security policy allows stylesheets from this site only, not style="" attributes, so each
// inline style moves into a small stylesheet, matched by a data-ss attribute.
const unescape = v => v.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const styles = new Map()
home = home.replace(/ style="([^"]*)"/g, (_, css) => {
  const rule = unescape(css)
  if (!styles.has(rule)) styles.set(rule, styles.size)
  return ` data-ss="${styles.get(rule)}"`
})
if (/ style=/.test(home)) throw new Error('prerender: an inline style was left in the Home screen')
const sheet = [...styles].map(([rule, n]) => `[data-ss="${n}"]{${rule}}`).join('\n') + '\n'
const sheetName = `assets/home-${createHash('sha256').update(sheet).digest('hex').slice(0, 8)}.css`
mkdirSync('dist/assets', { recursive: true })
writeFileSync('dist/' + sheetName, sheet)
writeFileSync('dist/index.html', set(page, /<div id="root"><\/div>/,
  `<div id="root"><!--home--><link rel="stylesheet" href="/${sheetName}">${home}<!--/home--></div>`))

const today = new Date().toISOString().slice(0, 10)
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(([path]) => `  <url><loc>${SITE}/${path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`)
console.log(`prerender: Home screen (${Math.round(home.length / 1024)} kB, ${styles.size} styles), ${PAGES.length - 1} section pages, and sitemap.xml for ${SITE}`)
