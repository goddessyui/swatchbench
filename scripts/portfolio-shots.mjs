// Takes the four screenshots the IT portfolio uses in the Swatchbench case study, from the live
// site by default, and saves them as WebP. The portfolio's `npm run sync:swatchbench` runs this.
//
//   node scripts/portfolio-shots.mjs --out <folder> --image <picture for the Image tab>
//   BASE_URL=http://localhost:4174 node scripts/portfolio-shots.mjs ...   (a local build instead)
//
// Files: swatchbench-image.webp, swatchbench-values.webp, swatchbench-preview.webp,
// swatchbench-export.webp, swatchbench-generator.webp, swatchbench-offwhites.webp, each 1508 x 1136 (1131 x 852 at 4/3 scale, the size the portfolio expects).
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined }
const out = resolve(arg('--out') ?? 'portfolio-shots')
const image = arg('--image')
const base = (process.env.BASE_URL ?? 'https://swatchbench.vercel.app').replace(/\/$/, '')
if (!image) { console.error('Give the Image tab a picture: --image <path>'); process.exit(1) }
mkdirSync(out, { recursive: true })

const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' })
const context = await browser.newContext({ viewport: { width: 1131, height: 852 }, deviceScaleFactor: 4 / 3, reducedMotion: 'reduce', colorScheme: 'light' })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

// Chrome encodes the WebP, so this script needs nothing beyond Playwright.
async function save(name) {
  const png = (await page.screenshot()).toString('base64')
  const enc = await context.newPage()
  const webp = await enc.evaluate(async (src) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    c.getContext('2d').drawImage(img, 0, 0)
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86))
    return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))
  }, png)
  await enc.close()
  const file = join(out, `swatchbench-${name}.webp`)
  writeFileSync(file, Buffer.from(webp, 'base64'))
  console.log('saved', file)
}
const settle = () => page.waitForTimeout(400)
// Scroll so `sel` starts just below the top edge, keeping the header out of the way.
const scrollTo = (sel) => page.locator(sel).first().evaluate((el) => {
  const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0 // it sticks to the top
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - header - 24)
})

// 1. Image tab with the picture loaded, and its palette.
await page.goto(base + '/#image')
await page.locator('#drop input[type=file]').setInputFiles(image)
await page.locator('#imageResults .card').first().waitFor({ timeout: 15_000 })
await scrollTo('#drop'); await settle(); await save('image')

// 2. The same picture as a five-value study.
await page.locator('[data-view="notan5"]').click()
await scrollTo('#drop'); await settle(); await save('values')

// 3. Preview tab: a blue and orange palette on the sample website, with the contrast check.
await page.goto(base + '/#preview/2F6FB0-E59A3A-7FA7D6')
await page.locator('#contrastTable').waitFor()
await scrollTo('#contrastTable'); await settle(); await save('preview')

// 4. The export dialog, opened from the first harmony card.
await page.goto(base + '/#harmony')
await page.locator('#schemeCards .card').first().getByRole('button', { name: 'More' }).click()
await page.getByRole('menuitem', { name: 'Export' }).click()
await page.getByRole('dialog').waitFor()
await settle(); await save('export')

await page.keyboard.press('Escape')

// 5. The website generator: a brand color, Generate, and the role picker open on Text.
await page.goto(base + '/#preview/2F6FB0-C2711B-7FA7D6')
await page.getByLabel('Brand color hex').fill('#2F6FB0')
await page.locator('#pvGenerate').click()
await page.locator('.toast').waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {})
await page.locator('.role[data-role="text"] .role-pill').click()
await scrollTo('.start-from'); await settle(); await save('generator')
await page.keyboard.press('Escape')

// 6. Off-whites: posters in the picked colors on each white.
await page.goto(base + '/#whites')
await page.locator('#tab-whites .alt').first().waitFor()
await scrollTo('#tab-whites .alt-grid'); await settle(); await save('offwhites')

await browser.close()
if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1) }
