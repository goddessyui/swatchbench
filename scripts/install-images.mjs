// Renders the images the install prompt uses (manifest.webmanifest): the maskable icon, from
// public/icons/icon-maskable.svg, and two screenshots of the app, wide and narrow, from the
// production build. Run after `npm run build`: node scripts/install-images.mjs
// Uses the installed Chrome, like the e2e tests do locally.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const PORT = 4176
const server = spawn(process.execPath, ['scripts/serve.mjs', String(PORT)], { stdio: 'ignore' })
await new Promise(r => setTimeout(r, 800))
const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' })
try {
  // The maskable icon, 512 × 512.
  const icon = await browser.newPage({ viewport: { width: 512, height: 512 } })
  const svg = readFileSync('public/icons/icon-maskable.svg', 'utf8')
  await icon.setContent(`<style>*{margin:0}</style>${svg.replace('<svg ', '<svg width="512" height="512" ')}`)
  writeFileSync('public/icons/icon-maskable-512.png', await icon.screenshot())
  console.log('saved public/icons/icon-maskable-512.png')

  // Screenshots: the Color wheel on a wide screen, Mockups on a phone. Tips off, white background.
  mkdirSync('public/screenshots', { recursive: true })
  const shots = [
    { name: 'wide', hash: 'harmony', viewport: { width: 1280, height: 800 }, scale: 1, mobile: false },
    { name: 'narrow', hash: 'preview', viewport: { width: 412, height: 732 }, scale: 2, mobile: true },
  ]
  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.scale, isMobile: s.mobile, hasTouch: s.mobile, reducedMotion: 'reduce', colorScheme: 'light' })
    await ctx.addInitScript(() => localStorage.setItem('swatchbench:v2', JSON.stringify({ state: { tipsOn: false, ground: 'white', groundPicked: true }, version: 1 })))
    const page = await ctx.newPage()
    await page.goto(`http://localhost:${PORT}/#${s.hash}`)
    await page.waitForTimeout(800)
    // Chrome encodes the WebP, so this script needs nothing beyond Playwright.
    const png = (await page.screenshot()).toString('base64')
    const webp = await page.evaluate(async src => {
      const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      c.getContext('2d').drawImage(img, 0, 0)
      const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.82))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let out = ''; for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(out)
    }, png)
    writeFileSync(`public/screenshots/${s.name}.webp`, Buffer.from(webp, 'base64'))
    console.log(`saved public/screenshots/${s.name}.webp (${s.viewport.width * s.scale} × ${s.viewport.height * s.scale})`)
    await ctx.close()
  }
} finally {
  await browser.close()
  server.kill()
}
