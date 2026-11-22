// Renders public/og.png, the 1200 × 630 link-preview image, from the app's own design tokens and
// fonts, so it can be regenerated whenever the design changes: node scripts/og.mjs
// It uses the installed Chrome (like the e2e tests do locally). Its alt text lives in index.html
// (og:image:alt): keep "three color palettes beside the words …" true if you change the layout.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Fonts are inlined: a page built with setContent can't load file:// fonts.
const font = p => 'data:font/woff2;base64,' + readFileSync(resolve('node_modules', p)).toString('base64')
const PLEX = font('@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2')
const MONO = font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')

// Same three palettes as the original preview, shown the way the app shows a scheme.
const PALETTES = [
  ['Complementary', ['#1E3A5F', '#2F6FB0', '#7FA7D6', '#E59A3A', '#F7F1E6']],
  ['Natural & organic', ['#3B2E28', '#A8532E', '#DAA142', '#8FA287', '#EFE5D0']],
  ['Luxurious & sophisticated', ['#2E0049', '#6B2D5C', '#C79A3A', '#E9C6BE', '#FBF6F0']],
]

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Plex; src: url('${PLEX}') format('woff2'); font-weight: 100 900; }
@font-face { font-family: PlexMono; src: url('${MONO}') format('woff2'); font-weight: 400; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #FAFAF9; color: #141414; font-family: Plex, sans-serif;
  display: grid; grid-template-columns: 500px 1fr; gap: 64px; padding: 72px; }
.left { display: flex; flex-direction: column; }
.mark { display: block; width: 72px; height: 66px; margin-bottom: 32px; }
h1 { font-size: 76px; font-weight: 500; letter-spacing: -.025em; line-height: 1; }
p { font-size: 30px; line-height: 1.35; color: #3E3E41; margin-top: 24px; }
.url { margin-top: auto; font: 400 22px PlexMono, monospace; color: #5B5B5E; }
.right { display: grid; gap: 24px; align-content: center; }
.scheme { border-top: 1px solid #E2E2DE; padding-top: 12px; }
.name { font-size: 17px; font-weight: 600; margin-bottom: 10px; }
.strip { display: flex; height: 76px; border-radius: 4px; overflow: hidden; }
.strip i { flex: 1; }
/* The app's --swatch-edge, drawn above the swatches so pale ones stay visible on the ground. */
.strip { position: relative; }
.strip::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
</style>
<div class="left">
  <svg class="mark" viewBox="0 0 24 22"><rect x="3" y="0" width="5" height="9" rx="1" fill="#C2272D"/><rect x="9.5" y="0" width="5" height="9" rx="1" fill="#E8B32E"/><rect x="16" y="0" width="5" height="9" rx="1" fill="#2F6FB0"/><g fill="#141414"><rect x="0" y="10" width="24" height="4" rx="1"/><rect x="3" y="14" width="3" height="8" rx="1"/><rect x="18" y="14" width="3" height="8" rx="1"/></g></svg>
  <h1>Swatchbench</h1>
  <p>Colors that work together,<br>for artists and designers.</p>
  <div class="url">swatchbench.vercel.app</div>
</div>
<div class="right">${PALETTES.map(([name, colors]) =>
  `<div class="scheme"><div class="name">${name}</div><div class="strip">${colors.map(c => `<i style="background:${c}"></i>`).join('')}</div></div>`).join('')}
</div>`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(html)
await page.evaluate(() => document.fonts.ready)
const loaded = await page.evaluate(() => ['Plex', 'PlexMono'].map(f => document.fonts.check(`16px ${f}`)))
if (loaded.includes(false)) throw new Error('Fonts did not load: ' + loaded)
await page.screenshot({ path: 'public/og.png' })
await browser.close()
console.log('Wrote public/og.png')
