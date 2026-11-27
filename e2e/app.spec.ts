import { test as base, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'

// Every test fails on uncaught errors, console errors or Content Security Policy violations.
// First-visit tips are off unless a test asks for them (test.use({ tips: true })): they move
// the page down, which tests about layout and position would otherwise have to allow for.
const test = base.extend<{ errors: string[]; tips: boolean }>({
  tips: [false, { option: true }],
  errors: async ({ page, tips, browserName }, use) => {
    if (!tips) await page.addInitScript(() => {
      // What's new counts as seen, too: it shows only to people returning after an update.
      if (!localStorage.getItem('swatchbench:v2')) localStorage.setItem('swatchbench:v2', JSON.stringify({ state: { tipsOn: false, seenNews: '9999-12-31' }, version: 1 }))
    })
    const errors: string[] = []
    page.on('pageerror', e => errors.push('pageerror: ' + e.message))
    page.on('console', m => {
      if (m.type() !== 'error') return
      // Playwright's WebKit styles each <select> menu with inline CSS of its own, which the site's
      // style-src rule then reports. The menus still work; nothing in the app causes it.
      if (browserName === 'webkit' && /^Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline'/.test(m.text())) return
      errors.push('console: ' + m.text())
    })
    await use(errors)
    expect(errors, 'no errors or CSP violations').toEqual([])
  },
})

// Sections are links: in the header on wide screens (reference pages under Learn), in the bottom bar on phones (Saved and the reference pages under More).
const tab = async (page: Page, name: string) => {
  if (name === 'Home') return page.locator('header .brand').click()
  const re = new RegExp('^' + name)
  const header = page.locator('header .tabs')
  if (await header.isVisible()) {
    const link = header.getByRole('link', { name: re })
    if (await link.count()) return link.click()
    await header.getByRole('button', { name: 'Learn' }).click()
    return page.locator('#learnMenu').getByRole('link', { name: re }).click()
  }
  const bar = page.locator('.bottom-nav')
  const link = bar.getByRole('link', { name: name === 'Color wheel' ? 'Wheel' : re })
  if (await link.count()) return link.click()
  await bar.getByRole('button', { name: 'More' }).click()
  return page.locator('#moreSheet').getByRole('link', { name: re }).click()
}
const cardHexes = (page: Page, scope: string) => page.locator(`${scope} .card`).first().locator('.chip-hex').allTextContents()
const undo = (page: Page) => page.keyboard.press('Control+z')
/** Records clipboard writes in window.copied, so copy tests run in every browser (Playwright can
    grant clipboard permission only in Chromium). Returns a reader for the last text written. */
const captureClipboard = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string[] }
    w.copied = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { w.copied.push(t) }, readText: async () => w.copied.at(-1) ?? '' } })
  })
  return () => page.evaluate(() => (window as unknown as { copied: string[] }).copied.at(-1) ?? '')
}
const copyCount = (page: Page) => page.evaluate(() => (window as unknown as { copied: string[] }).copied.length)

test('harmony schemes follow the base color', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await expect(page.locator('#schemeCards .card')).toHaveCount(8)
  const hex = page.getByLabel('Hex', { exact: true })
  await hex.fill('#C2272D')
  await expect(page.locator('#schemeCards .card').first().locator('.chip-hex').first()).toHaveText('#C2272D')
  void errors
})

test('the hex field waits for a full code and explains a wrong one', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const hex = page.getByLabel('Hex', { exact: true })
  const baseHex = page.locator('#schemeCards .card').first().locator('.chip-hex').first()
  await expect(baseHex).toHaveText('#2F6FB0')
  // #2F6 is on the way to a six-digit code: no jump to #22FF66 while typing.
  await hex.fill('#2F6')
  await expect(baseHex).toHaveText('#2F6FB0')
  // Pressing Enter accepts the shorthand on purpose.
  await hex.press('Enter')
  await expect(baseHex).toHaveText('#22FF66')
  // A wrong code stays visible with a hint instead of snapping back silently.
  await hex.fill('#2F6FG0')
  await hex.blur()
  await expect(hex).toHaveValue('#2F6FG0')
  await expect(hex).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Use 3 or 6 hex digits, like #2F6FB0.')).toBeVisible()
  await hex.fill('#C2272D')
  await expect(baseHex).toHaveText('#C2272D')
  await expect(hex).not.toHaveAttribute('aria-invalid', 'true')
  void errors
})

test('a copied swatch says so on the swatch itself', async ({ page, errors }) => {
  await captureClipboard(page)
  // Paused, so the "still confirmed" check below can't be pushed past by real time on a busy machine.
  await page.clock.install({ time: new Date('2026-11-22T09:00:00') })
  await page.clock.pauseAt(new Date('2026-11-22T09:01:00'))
  await page.goto('/#harmony')
  const chip = page.locator('#schemeCards .card').first().locator('.chip').first()
  const label = chip.locator('.chip-hex')
  await chip.click({ position: { x: 10, y: 40 } })
  await expect(label).toHaveText('Copied ✓')
  await page.clock.runFor(600)
  // A second copy restarts the timer: still confirmed 900ms after it, though 1500ms after the first.
  await chip.click({ position: { x: 10, y: 40 } })
  // The label already says Copied from the first click, so wait for the second write itself.
  await expect.poll(() => copyCount(page)).toBe(2)
  await expect(label).toHaveText('Copied ✓')
  await page.clock.runFor(900)
  await expect(label).toHaveText('Copied ✓')
  await page.clock.runFor(400)
  await expect(label).toHaveText('#2F6FB0')
  void errors
})

test('Home: the site opens on it, the logo returns to it, and its cards start each tool', async ({ page, errors }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Pick colors with reasons, not guesses.' })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect(page).toHaveTitle(/^Home · Swatchbench/)
  // Home is the logo, so no section link is current; the tools come first.
  await expect(page.locator('header .tabs [aria-current="page"]')).toHaveCount(0)
  await expect(page.locator('header .tabs a').first()).toHaveText('Color wheel')
  for (const [card, panel] of [['Start from a color', 'Color wheel'], ['Start from a feeling', 'Mood'], ['Start from a picture', 'Image']]) {
    await page.locator('.start-card').filter({ hasText: card }).click()
    await expect(page.getByRole('region', { name: panel })).toBeVisible()
    await page.getByRole('button', { name: 'Swatchbench, go to Home' }).click()
    await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  }
  // The Home tab leads there as well.
  await tab(page, 'Mood')
  await tab(page, 'Home')
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  // Saved palettes show up on Home and open in Mockups.
  await expect(page.locator('.home-recent')).toHaveCount(0)
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await page.getByRole('button', { name: 'Swatchbench, go to Home' }).click()
  await page.getByRole('button', { name: 'Open From preview in Mockups' }).click()
  await expect(page.getByRole('region', { name: 'Mockups' })).toBeVisible()
  void errors
})

test('search finds colors, tools, and theory, by keyboard', async ({ page, errors }) => {
  await page.goto('/#home')
  const box = page.getByRole('combobox', { name: 'Search colors, tools, and theory' })
  // Ctrl+K opens it; a color word sets the base color. (Wait until the app has drawn its header,
  // which is when it starts listening for keys.)
  await expect(page.locator('header .tabs')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await box.fill('teal')
  await expect(page.getByRole('option', { name: /Start from teal/ })).toBeVisible()
  await box.press('Enter')
  await expect(page.getByRole('region', { name: 'Color wheel' })).toBeVisible()
  await expect(page.getByLabel('Hex', { exact: true })).toHaveValue('#007674')
  // A hex code works too.
  await page.getByRole('button', { name: 'Search (Ctrl+K)' }).click()
  await box.fill('#c2272d')
  await box.press('Enter')
  await expect(page.getByLabel('Hex', { exact: true })).toHaveValue('#C2272D')
  // Tools open the right place.
  await page.keyboard.press('ControlOrMeta+k')
  await box.fill('poster')
  await box.press('Enter')
  await expect(page.locator('button[data-layout="poster"]')).toHaveAttribute('aria-pressed', 'true')
  // Theory entries scroll into view; Esc closes and returns focus.
  await page.keyboard.press('ControlOrMeta+k')
  await box.fill('itten')
  await page.getByRole('option', { name: /seven contrasts/i }).click()
  await expect(page.locator('#entry-itten')).toBeInViewport()
  await page.keyboard.press('ControlOrMeta+k')
  await box.press('Escape')
  await expect(box).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Search (Ctrl+K)' })).toBeFocused()
  void errors
})

test('Mood builds around the base color by default', async ({ page, errors }) => {
  await page.goto('/#mood')
  const anchor = page.getByRole('checkbox', { name: 'Build around my color' })
  await expect(anchor).toBeChecked()
  // Every palette leads with the base color.
  await expect(page.locator('#moodCards .card')).toHaveCount(6)
  const leads = await page.locator('#moodCards .card').evaluateAll(cards => cards.map(c => c.querySelector('.chip-hex')?.textContent))
  expect(leads).toEqual(Array(6).fill('#2F6FB0'))
  await anchor.uncheck()
  await expect.poll(() => cardHexes(page, '#moodCards').then(h => h[0])).not.toBe('#2F6FB0')
  void errors
})

test('mood shuffle can be undone', async ({ page, errors }) => {
  await page.goto('/#mood')
  await expect(page.locator('#moodCards .card')).toHaveCount(6)
  const before = await cardHexes(page, '#moodCards')
  await page.locator('#shuffleMood').click()
  await expect.poll(() => cardHexes(page, '#moodCards')).not.toEqual(before)
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await undo(page)
  await expect.poll(() => cardHexes(page, '#moodCards')).toEqual(before)
  void errors
})

test('undo leaves alone mood palettes that replaced the edited ones', async ({ page, errors }) => {
  await page.goto('/#mood')
  const first = page.locator('#moodCards .card').first()
  await first.getByLabel(/^Change #/).first().fill('#ff00ff')
  await expect(first.locator('.chip-hex').first()).toHaveText('#FF00FF')
  // A new mood replaces the palettes; the edit's undo step no longer applies to anything shown.
  await page.getByRole('radio', { name: /^Energetic/ }).click()
  await expect(first.locator('.card-title')).toHaveText(/^Energetic/)
  const energetic = await cardHexes(page, '#moodCards')
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await undo(page)
  await expect(page.locator('.toast')).toContainText('Nothing to undo')
  expect(await cardHexes(page, '#moodCards')).toEqual(energetic)
  void errors
})

test('Space shuffles on the Mood tab, but not while a button has focus', async ({ page, errors }) => {
  await page.goto('/#mood')
  const before = await cardHexes(page, '#moodCards')
  await page.locator('#panel-mood h1').click()
  await page.keyboard.press('Space')
  await expect.poll(() => cardHexes(page, '#moodCards')).not.toEqual(before)
  const after = await cardHexes(page, '#moodCards')
  await page.locator('#moodCards .card').first().getByRole('button', { name: 'Save' }).focus()
  await page.keyboard.press('Space')            // activates Save, must not shuffle
  expect(await cardHexes(page, '#moodCards')).toEqual(after)
  void errors
})

test('image palette moods change the extracted set', async ({ page, errors }) => {
  await page.goto('/#image')
  await dropTestImage(page)
  // The test image has only three colors, so every mood falls back to them; the unit tests
  // cover real differences. Here: switching works and still yields a palette.
  await page.locator('[data-mood="dark"]').click()
  await expect(page.locator('#imageResults .card-title').first()).toHaveText(/Dark colors from this image/)
  await expect(page.locator('[data-mood="dark"]')).toHaveAttribute('aria-pressed', 'true')
  expect((await cardHexes(page, '#imageResults')).length).toBeGreaterThanOrEqual(2)
  void errors
})

test('locked colors survive a reroll', async ({ page, errors }) => {
  await page.goto('/#mood')
  const card = page.locator('#moodCards .card').first()
  const before = await card.locator('.chip-hex').allTextContents()
  // By keyboard: swatches widen under the pointer, which can move a button as it's clicked.
  const lock = async () => { await card.getByRole('button', { name: /^Lock / }).first().focus(); await page.keyboard.press('Enter') }
  await lock()
  await expect(card.getByRole('button', { name: /^Unlock / })).toHaveCount(1)
  await lock()
  await expect(card.getByRole('button', { name: /^Unlock / })).toHaveCount(2)
  await card.getByRole('button', { name: 'Reroll unlocked' }).click()
  const after = await card.locator('.chip-hex').allTextContents()
  expect(after.slice(0, 2)).toEqual(before.slice(0, 2))
  expect(after).not.toEqual(before)
  void errors
})

test('shared links open Preview, and Fix all repairs contrast', async ({ page, errors }) => {
  await page.goto('/#preview/F2C14E-F5E6A8-A8D5E2')
  await expect(page.locator('.pv-swatch')).toHaveCount(3)
  await expect(page.locator('#contrastTable .fix').first()).toBeVisible()
  // APCA (WCAG 3 draft) shown beside every WCAG ratio as a second opinion.
  await expect(page.locator('#contrastTable .lc')).toHaveCount(10)
  await expect(page.locator('#contrastTable .lc').first()).toHaveText(/^Lc \d+$/)
  await page.locator('#fixAll').click()
  await expect(page.locator('#contrastTable .fix')).toHaveCount(0)
  await undo(page)
  await expect(page.locator('#contrastTable .fix').first()).toBeVisible()
  void errors
})

const previewHexes = (page: Page) => page.locator('.pv-swatch').evaluateAll(els => els.map(e => e.getAttribute('title')!.slice(0, 7)))

test('the Preview tab shows the palette last worked on, once', async ({ page, errors }) => {
  await page.goto('/#harmony')
  // A new base color in Harmony: Preview shows the scheme the wheel shows (the first card).
  await page.getByLabel('Hex', { exact: true }).fill('#C2272D')
  const scheme = await cardHexes(page, '#schemeCards')
  await tab(page, 'Mockups')
  await expect.poll(() => previewHexes(page)).toEqual(scheme)
  // Replacing Preview's palette can be undone.
  await undo(page)
  await expect.poll(() => previewHexes(page)).toEqual(['#2F6FB0', '#C2711B', '#7FA7D6'])
  // Preview's own edits stay when nothing new was picked elsewhere.
  await page.getByRole('button', { name: 'Add a color' }).click()
  await tab(page, 'Color wheel')
  await tab(page, 'Mockups')
  await expect(page.locator('.pv-swatch')).toHaveCount(4)
  // A shuffle in Mood: Preview shows the first palette.
  await tab(page, 'Mood')
  await page.locator('#shuffleMood').click()
  const mood = await cardHexes(page, '#moodCards')
  await tab(page, 'Mockups')
  await expect.poll(() => previewHexes(page)).toEqual(mood)
  void errors
})

test('clicking a palette card picks it for Preview', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.getByLabel('Hex', { exact: true }).fill('#C2272D')
  // The base color change queued the first scheme; clicking another card replaces it.
  const triadic = page.locator('#schemeCards .card').filter({ has: page.getByRole('heading', { name: 'Triadic' }) })
  await triadic.locator('.card-title').click()
  const colors = await triadic.locator('.chip-hex').allTextContents()
  await tab(page, 'Mockups')
  await expect.poll(() => previewHexes(page)).toEqual(colors)
  // The card's own Preview button still opens exactly that card, and nothing is left queued.
  await tab(page, 'Color wheel')
  const square = page.locator('#schemeCards .card').filter({ has: page.getByRole('heading', { name: 'Square' }) })
  const squareColors = await square.locator('.chip-hex').allTextContents()
  await square.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect.poll(() => previewHexes(page)).toEqual(squareColors)
  await page.getByRole('button', { name: 'Add a color' }).click()
  const edited = await previewHexes(page)
  await tab(page, 'Color wheel')
  await tab(page, 'Mockups')
  await expect.poll(() => previewHexes(page)).toEqual(edited)
  void errors
})

test('the default Mockups palette passes every contrast check', async ({ page, errors }) => {
  await page.goto('/#preview')
  await expect(page.locator('#contrastTable')).toBeVisible()
  await expect(page.locator('#fixAll')).toHaveCount(0)
  void errors
})

test('Save and links keep the Mockups settings', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-CC7A22-7FA7D6')
  await page.locator('[data-theme="dark"]').click()
  await page.locator('#pvNeutrals').selectOption('warm')
  await page.locator('button[data-layout="branding"]').click()
  // The address bar carries the settings, so it can be shared as is.
  await expect(page).toHaveURL(/\/preview\/2F6FB0-CC7A22-7FA7D6\?theme=dark&neutrals=warm&layout=branding$/)
  await page.locator('#pvSave').click()
  // A fresh visit to a plain link, then the saved palette brings the settings back.
  await page.goto('/#preview/111111-EEEEEE')
  await tab(page, 'Saved')
  await page.locator('#savedCards .card').first().getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.locator('[data-theme="dark"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#pvNeutrals')).toHaveValue('warm')
  await expect(page.locator('button[data-layout="branding"]')).toHaveAttribute('aria-pressed', 'true')
  // A link with settings opens with them.
  await page.goto('/#preview/2F6FB0-CC7A22?layout=poster&bg=F0EEE9')
  await expect(page.locator('button[data-layout="poster"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.role[data-role="bg"] .role-pill')).toHaveAttribute('data-hex', '#F0EEE9')
  void errors
})

test('scroll buttons jump to the bottom and back to the top', async ({ page, errors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#theory')
  const top = page.getByRole('button', { name: 'Back to top' }), bottom = page.getByRole('button', { name: 'Jump to bottom' })
  await expect(top).toHaveCount(0)
  // Neither shows on the first screen, where it would cover content.
  await expect(bottom).toHaveCount(0)
  // Theory loads when first opened: wait for its entries before scrolling.
  await expect(page.locator('#panel-theory .entry').first()).toBeVisible()
  await page.mouse.wheel(0, 600)
  await bottom.click()
  await expect.poll(() => page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2)).toBe(true)
  await page.getByRole('button', { name: 'Back to top' }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  void errors
})

test('Export from Mockups carries the roles as tuned there', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-C2711B-7FA7D6')
  const pill = page.locator('.role[data-role="text"] .role-pill')
  await pill.click()
  await page.getByLabel('Hex for Text').fill('#3A1F5C')
  await page.getByLabel('Hex for Text').press('Enter')
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('#pvExport').click()
  const code = page.getByLabel('Exported code')
  await expect(code).toHaveValue(/--text: #3A1F5C;/)
  await expect(code).toHaveValue(/@media \(prefers-color-scheme: dark\)/)
  void errors
})

test('exports include dark-mode tokens', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.locator('#schemeCards .card').first().getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  const code = page.getByLabel('Exported code')
  await expect(code).toHaveValue(/@media \(prefers-color-scheme: dark\)/)
  await expect(code).toHaveValue(/\.dark \{/)
  void errors
})

test('the Off-whites and Off-blacks tabs show posters in the picked colors and try one in Mockups', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-C2711B-7FA7D6')
  await tab(page, 'Off-whites')
  await expect(page.getByRole('heading', { level: 1, name: 'Alternatives to white' })).toBeVisible()
  const whites = page.locator('#tab-whites .alt')
  await expect(whites).toHaveCount(10)
  // The poster shapes use the picked colors.
  await expect(whites.first().locator('.ap-1')).toHaveCSS('background-color', 'rgb(47, 111, 176)')
  await whites.filter({ hasText: 'Cloud Dancer' }).getByRole('button', { name: 'Try in Mockups' }).click()
  await expect(page.locator('.role[data-role="bg"] .role-pill')).toHaveAttribute('data-hex', '#F0EEE9')
  await undo(page)
  await expect(page.locator('.role[data-role="bg"] .role-pill')).not.toHaveAttribute('data-hex', '#F0EEE9')
  await tab(page, 'Off-blacks')
  await expect(page.locator('#tab-blacks .alt')).toHaveCount(7)
  // Old links to the page these tabs replaced still land somewhere sensible.
  await page.goto('/#alternatives')
  await expect(page.getByRole('heading', { level: 1, name: 'Alternatives to white' })).toBeVisible()
  void errors
})

test('the website generator builds around a brand color, steps, undoes, and keeps the brand in dark mode', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.getByLabel('Brand color hex').fill('#2F6FB0')
  await page.locator('#pvGenerate').click()
  await expect.poll(() => previewHexes(page).then(h => h[0])).toBe('#2F6FB0')
  await expect(page.locator('#fixAll')).toHaveCount(0)
  const first = await previewHexes(page)
  await page.locator('#pvGenerate').click()
  await expect.poll(() => previewHexes(page)).not.toEqual(first)
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await undo(page)
  await expect.poll(() => previewHexes(page)).toEqual(first)
  await page.locator('[data-theme="dark"]').click()
  await expect(page.locator('.role[data-role="primary"] .role-pill')).toHaveAttribute('data-hex', '#2F6FB0')
  void errors
})

test('a brand color that is too light gets a note, and Use my base color fills the field', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.getByLabel('Brand color hex').fill('#F2C14E')
  await expect(page.locator('.sf-notes')).toContainText('#F2C14E is hard to read as links')
  await page.locator('#pvGenerate').click()
  await expect(page.locator('.role[data-role="primary"] .role-flag')).toHaveText('Fails')
  await page.getByRole('button', { name: /^Use my base color/ }).click()
  await expect(page.getByLabel('Brand color hex')).toHaveValue('#2F6FB0')
  void errors
})

test('Neutrals swap the background, surface, and text, and can be undone', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  const pill = (role: string) => page.locator(`.role[data-role="${role}"] .role-pill`)
  const tintedBg = await pill('bg').getAttribute('data-hex')
  await page.locator('#pvNeutrals').selectOption('warm')
  await expect(pill('bg')).toHaveAttribute('data-hex', '#F0EEE9')
  await expect(pill('text')).toHaveAttribute('data-hex', '#292524')
  await expect(page.getByLabel('Color vision')).toHaveValue('none')
  // The dark theme uses the dark set of the same neutrals.
  await page.locator('[data-theme="dark"]').click()
  await expect(pill('bg')).toHaveAttribute('data-hex', '#0C0A09')
  await page.locator('[data-theme="light"]').click()
  await page.locator('#pvNeutrals').selectOption('pure')
  await expect(pill('bg')).toHaveAttribute('data-hex', '#FFFFFF')
  await undo(page)
  await expect(pill('bg')).toHaveAttribute('data-hex', '#F0EEE9')
  await page.locator('#pvNeutrals').selectOption('tinted')
  await expect(pill('bg')).toHaveAttribute('data-hex', tintedBg!)
  void errors
})

test('the role picker previews, keeps, cancels, takes any hex, and goes back to auto', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  const pill = page.locator('.role[data-role="text"] .role-pill')
  const site = page.locator('#site')
  const siteText = () => site.evaluate(el => getComputedStyle(el).getPropertyValue('--s-text').trim().toUpperCase())
  const auto = await pill.getAttribute('data-hex')
  await pill.click()
  const panel = page.getByRole('dialog', { name: 'Text color' })
  await expect(panel).toBeVisible()
  // Each swatch names its color and says how it reads against the partner color.
  await expect(panel.getByRole('radio', { name: /^#000000, Black\. AAA, [\d.]+ to 1 against your background, for body text$/ })).toBeVisible()
  await expect(panel.getByText("Auto is your primary's hue at a set lightness.", { exact: false })).toBeVisible()
  // The grades are explained in plain words, with their source.
  await panel.getByText('What do AAA, AA, and Fails mean?').click()
  await expect(panel.getByText('Readable for most people. The usual minimum for websites.')).toBeVisible()
  await expect(panel.getByText(/come from WCAG 2\.2/)).toBeVisible()
  // Hover previews on the mockup without keeping it; Esc cancels.
  await panel.getByRole('radio', { name: /^#000000,/ }).hover()
  await expect.poll(siteText).toBe('#000000')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect.poll(siteText).toBe(auto)
  await expect(pill).toBeFocused()
  // A click keeps it, as one undo step.
  await pill.click()
  await panel.getByRole('radio', { name: /^#000000,/ }).click()
  await expect(pill).toHaveAttribute('data-hex', '#000000')
  await undo(page)
  await expect(pill).toHaveAttribute('data-hex', auto!)
  // Any hex can be typed.
  await pill.click()
  await panel.getByLabel('Hex for Text').fill('#3A1F5C')
  await panel.getByLabel('Hex for Text').press('Enter')
  await expect(pill).toHaveAttribute('data-hex', '#3A1F5C')
  // Back to auto drops the manual pick.
  await pill.click()
  await panel.getByRole('button', { name: 'Back to auto' }).click()
  await expect(pill).toHaveAttribute('data-hex', auto!)
  void errors
})

test('a shared link wins over a palette waiting for Preview', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.getByLabel('Hex', { exact: true }).fill('#C2272D')
  await page.evaluate(() => { location.hash = '#preview/F2C14E-F5E6A8-A8D5E2' })
  await expect(page.locator('.pv-swatch')).toHaveCount(3)
  await expect.poll(() => previewHexes(page)).toEqual(['#F2C14E', '#F5E6A8', '#A8D5E2'])
  await tab(page, 'Color wheel')
  await tab(page, 'Mockups')
  await expect.poll(() => previewHexes(page)).toEqual(['#F2C14E', '#F5E6A8', '#A8D5E2'])
  void errors
})

test('every preview layout renders', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  for (const layout of ['branding', 'shop', 'app', 'social', 'packaging', 'poster', 'website']) {
    await page.locator(`[data-layout="${layout}"]`).click()
    await expect(page.locator(`#site .layout[data-for="${layout}"]`)).toBeVisible()
  }
  // The sample website's own nav switches between its four pages.
  const site = page.locator('#site')
  await expect(site.getByRole('heading', { name: 'Interfaces that feel like they were made for you.' })).toBeVisible()
  for (const [pg, heading] of [['work', 'Selected work'], ['services', 'What we do'], ['contact', "Let's make something."], ['home', 'Interfaces that feel like they were made for you.']]) {
    await site.locator(`[data-page="${pg}"]`).click()
    await expect(site.locator(`[data-page="${pg}"]`)).toHaveAttribute('aria-pressed', 'true')
    await expect(site.getByRole('heading', { name: heading })).toBeVisible()
  }
  // The hero's buttons lead to the Work and Services pages.
  await site.getByRole('button', { name: 'See selected work' }).click()
  await expect(site.getByRole('heading', { name: 'Selected work' })).toBeVisible()
  void errors
})

test('the Learn menu holds the reference pages and marks the current one', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const learn = page.locator('header').getByRole('button', { name: 'Learn' })
  await learn.click()
  await expect(learn).toHaveAttribute('aria-expanded', 'true')
  await page.locator('#learnMenu').getByRole('link', { name: 'Theory' }).click()
  await expect(page.locator('#panel-theory')).toBeVisible()
  await expect(page.locator('#learnMenu')).toHaveCount(0)
  await expect(learn).toHaveAttribute('data-current', 'true')
  await learn.click()
  await expect(page.locator('#learnMenu').getByRole('link', { name: 'Theory' })).toHaveAttribute('aria-current', 'page')
  await page.mouse.click(5, 500) // a click outside closes it
  await expect(page.locator('#learnMenu')).toHaveCount(0)
  void errors
})

test('the backgrounds open from one labeled button in the header', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const toggle = page.locator('header').getByRole('button', { name: /^Background: White/ })
  await expect(toggle).toContainText('Background')
  await expect(page.locator('#groundOptions')).toBeHidden()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await page.locator('#groundOptions').getByRole('button', { name: /^Dark background/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-ground', 'dark')
  await page.keyboard.press('Escape')
  await expect(page.locator('#groundOptions')).toBeHidden()
  await expect(page.locator('header').getByRole('button', { name: /^Background: Dark/ })).toBeFocused()
  void errors
})

test('phones get a bottom bar with every section in reach @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/#harmony')
  await expect(page.locator('header .tabs')).toBeHidden()
  const bar = page.locator('.bottom-nav')
  await expect(bar).toBeVisible()
  for (const name of ['Wheel', 'Mood', 'Image', 'Mockups']) await expect(bar.getByRole('link', { name })).toBeInViewport()
  await bar.getByRole('button', { name: 'More' }).click()
  const sheet = page.locator('#moreSheet')
  for (const name of ['Saved', 'Off-whites', 'Off-blacks', 'Theory']) await expect(sheet.getByRole('link', { name: new RegExp('^' + name) })).toBeInViewport()
  await expect(sheet.getByText('Background behind the colors')).toBeVisible()
  await sheet.getByRole('link', { name: 'Theory' }).click()
  await expect(page.locator('#panel-theory')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(bar.getByRole('button', { name: 'More' })).toHaveAttribute('data-current', 'true')
  // Phones get no floating scroll buttons: they covered content there.
  await page.evaluate(() => window.scrollBy(0, 3000))
  await expect(page.locator('.scroll-btns')).toBeHidden()
  void errors
})

test('tints & shades and the brand sheet', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('#pvScales').click()
  await expect(page.locator('#scalesDialog .scale-step')).toHaveCount(33)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('#pvSheet').click()
  const img = page.locator('#sheetImg')
  await expect(img).toBeVisible({ timeout: 10_000 })
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1600)
  void errors
})

test('the brand sheet offers no download until the sheet for the current colors is ready', async ({ page, errors }) => {
  // The sheet redraws 250ms after its colors change. A plain install() keeps fake time running,
  // so on a busy machine the redraw could finish before the check below: pause the clock before
  // the page loads, and time moves only when the test calls runFor.
  await page.clock.install({ time: new Date('2026-11-22T09:00:00') })
  await page.clock.pauseAt(new Date('2026-11-22T09:01:00'))
  await page.goto('/#preview/F2C14E-F5E6A8-A8D5E2')
  // Mockups loads on demand, and React reveals it on a short timer: move the paused clock until it shows.
  await expect(async () => {
    await page.clock.runFor(100)
    await expect(page.locator('#pvSave')).toBeVisible({ timeout: 100 })
  }).toPass()
  const openSheet = async () => {
    await page.getByRole('button', { name: 'More' }).click()
    await page.locator('#pvSheet').click()
  }
  const download = page.getByRole('button', { name: 'Download PNG' })
  await openSheet()
  await page.clock.runFor(300)
  await expect(download).toBeEnabled({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Close' }).click()
  await page.locator('#fixAll').click()
  await openSheet()
  // The sheet for the old colors must not be the one downloaded.
  await expect(download).toBeDisabled()
  await page.clock.runFor(300)
  await expect(download).toBeEnabled({ timeout: 10_000 })
  void errors
})

test('art-app swatch files download with valid contents', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const card = page.locator('#schemeCards .card').first()
  await card.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  const files: Record<string, Buffer> = {}
  for (const [label, ext] of [['Procreate', '.swatches'], ['Adobe', '.ase'], ['Krita', '.gpl']] as const) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: new RegExp(label) }).click()])
    expect(download.suggestedFilename()).toMatch(new RegExp(ext.replace('.', '\\.') + '$'))
    files[ext] = await readFile(await download.path())
  }
  expect(files['.swatches'].readUInt32LE(0)).toBe(0x04034b50)
  expect(files['.swatches'].includes(Buffer.from('Swatches.json'))).toBe(true)
  expect(files['.ase'].subarray(0, 4).toString()).toBe('ASEF')
  expect(files['.gpl'].toString()).toMatch(/^GIMP Palette/)
  void errors
})

test('the More menu works by keyboard', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const more = page.locator('#schemeCards .card').first().getByRole('button', { name: 'More' })
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Export' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Gradient' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Export' })).toBeFocused()
  // Up from the first item wraps to the last.
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Tints & shades' })).toBeFocused()
  await expect(page.getByText(/^Harmony score [+-]\d\.\d\d$/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(more).toBeFocused()
  void errors
})

test('saved palettes: tags, search, delete with undo, backup and restore', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await tab(page, 'Saved')
  const tags = page.getByLabel('Tags, separated by commas')
  await tags.fill('client, Warm')
  await tags.press('Enter')
  await expect(page.locator('#tagFilter .pill')).toHaveText(['All', '#client', '#warm'])
  await page.locator('#savedSearch').fill('zzz')
  await expect(page.locator('#savedCards .empty')).toBeVisible()
  await page.locator('#savedSearch').fill('warm')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await page.locator('#savedSearch').fill('')

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up all' }).click()])
  const backupPath = await download.path()

  await page.locator('#savedCards .card').getByRole('button', { name: 'Delete' }).click()
  await expect(page.locator('#savedCards .card')).toHaveCount(0)
  await undo(page)
  await expect(page.locator('#savedCards .card')).toHaveCount(1)

  await page.locator('#savedCards .card').getByRole('button', { name: 'Delete' }).click()
  await page.getByLabel('Backup file').setInputFiles(backupPath)
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await expect(page.locator('#savedCards .card .chip-hex')).toHaveText(['#2F6FB0', '#E59A3A', '#7FA7D6'])
  void errors
})

test('a palette saved in another tab survives activity in this one', async ({ page, context, errors }) => {
  await page.goto('/#harmony')
  const other = await context.newPage()
  await other.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await other.locator('#pvSave').click()
  await expect(other.locator('.toast')).toContainText('Saved to Saved palettes')
  // Any change here writes preferences to storage; it must not write over the other tab's palette.
  await tab(page, 'Mood')
  await page.getByRole('radio', { name: /^Energetic/ }).click()
  await tab(page, 'Saved')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await page.reload()
  await tab(page, 'Saved')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await other.close()
  void errors
})

test('a rename in another tab shows here and is not written over', async ({ page, context, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await tab(page, 'Saved')
  const name = page.getByLabel('Palette name')
  const before = await name.inputValue()
  const other = await context.newPage()
  await other.goto('/#saved')
  await other.getByLabel('Palette name').fill('Renamed elsewhere')
  await other.getByLabel('Palette name').press('Enter')
  await expect(name).toHaveValue('Renamed elsewhere')
  // Visiting the field and leaving it without typing must not save the old name.
  await name.focus()
  await name.blur()
  await page.reload()
  await tab(page, 'Saved')
  await expect(page.getByLabel('Palette name')).toHaveValue('Renamed elsewhere')
  expect(before).not.toBe('Renamed elsewhere')
  await other.close()
  void errors
})

test("another tab's base color doesn't move this tab's", async ({ page, context, errors }) => {
  await page.goto('/#harmony')
  const baseHex = page.locator('#schemeCards .card').first().locator('.chip-hex').first()
  await expect(baseHex).toHaveText('#2F6FB0')
  const other = await context.newPage()
  await other.goto('/#harmony')
  await other.getByLabel('Hex', { exact: true }).fill('#C2272D')
  await expect(other.locator('#schemeCards .card').first().locator('.chip-hex').first()).toHaveText('#C2272D')
  // Give this tab's storage event time to arrive, then check nothing moved.
  await page.waitForTimeout(300)
  await expect(baseHex).toHaveText('#2F6FB0')
  await other.close()
  void errors
})

test('offline: the service worker keeps one copy of the page and serves it for any URL', async ({ page, context, errors, browserName }) => {
  // The background pruning this checks doesn't finish within the test in Playwright's WebKit and
  // Firefox builds; it runs in Chrome until it's checked in real Safari and Firefox.
  test.skip(browserName !== 'chromium', 'background cache pruning: checked in Chrome only for now')
  test.skip(!!process.env.BASE_URL, 'changes the network state of the live site test run')
  await page.goto('/#harmony')
  await page.evaluate(() => navigator.serviceWorker.ready)
  // A second load runs through the now-active worker.
  const viaWorker = await page.goto('/?from=link')
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  // The worker hands out the page without the first-visit Home screen, and keeps it that way.
  expect(await viaWorker!.text()).not.toContain('<!--home-->')
  const keys = async () => page.evaluate(async () => {
    const all: string[] = []
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) all.push(new URL(r.url).pathname + new URL(r.url).search)
    return all
  })
  await expect.poll(keys).toContain('/index.html')
  expect((await keys()).filter(k => k.includes('?'))).toEqual([])
  const kept = await page.evaluate(async () => (await (await caches.match('/index.html'))!.text()))
  expect(kept).toContain('<div id="root">')
  expect(kept).not.toContain('<!--home-->')
  // A file left from an earlier deploy is pruned on the next page load; the current ones stay.
  await page.evaluate(async () => (await caches.open((await caches.keys())[0])).put('./assets/index-OldDeploy.js', new Response('old')))
  await page.reload()
  await expect.poll(keys).not.toContain('/assets/index-OldDeploy.js')
  expect((await keys()).some(k => /^\/assets\/index-.*\.js$/.test(k))).toBe(true)
  await context.setOffline(true)
  await page.goto('/?another=query#mood')
  await expect(page.locator('#moodCards .card').first()).toBeVisible()
  await context.setOffline(false)
  void errors
})

test('a hidden toast leaves nothing to tab to', async ({ page, errors }) => {
  await page.clock.install()
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await tab(page, 'Saved')
  await page.locator('#savedCards .card').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.clock.runFor(9000)
  await expect(page.locator('.toast')).not.toHaveClass(/show/)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  expect(await page.locator('.toast').evaluate(el => el.querySelectorAll('button, a, input, [tabindex]').length)).toBe(0)
  void errors
})

test('the toast stays while Undo has focus or the pointer is on it, and Undo hands focus to the content', async ({ page, errors }) => {
  await page.clock.install()
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await tab(page, 'Saved')
  const deleteCard = () => page.locator('#savedCards .card').getByRole('button', { name: 'Delete' }).click()
  await deleteCard()
  await page.getByRole('button', { name: 'Undo' }).focus()
  await page.clock.runFor(20000)
  await expect(page.locator('.toast')).toHaveClass(/show/)
  await page.locator('#main').focus()
  await page.clock.runFor(9000)
  await expect(page.locator('.toast')).not.toHaveClass(/show/)
  await undo(page)
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await deleteCard()
  await page.locator('.toast').hover()
  await page.clock.runFor(20000)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await expect(page.locator('#main')).toBeFocused()
  void errors
})

test('bad stored settings are ignored, and stored palettes kept', async ({ page, errors }) => {
  await page.addInitScript(() => localStorage.setItem('swatchbench:v2', JSON.stringify({
    state: { base: 'not a color', ground: 'custom', groundCustom: 7, model: 'nope', saved: [{ id: 1, name: 'Kept', tags: [], colors: ['#2F6FB0', '#E59A3A'], at: '2026-11-13T00:00:00.000Z' }, 'junk'] },
    version: 0,
  })))
  await page.goto('/#harmony')
  await expect(page.locator('#schemeCards .card')).toHaveCount(8)
  await tab(page, 'Saved')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await expect(page.locator('#savedCards .card .chip-hex')).toHaveText(['#2F6FB0', '#E59A3A'])
  void errors
})

test('a dialog stays open when a text selection ends on the backdrop, and closes on a backdrop click', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.locator('#schemeCards .card').first().getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  const dialog = page.locator('#exportDialog')
  await expect(dialog).toBeVisible()
  const box = (await page.getByLabel('Exported code').boundingBox())!
  await page.mouse.move(box.x + 20, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(5, 5, { steps: 5 })
  await page.mouse.up()
  await expect(dialog).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(dialog).toBeHidden()
  void errors
})

test('service worker: installs the app files up front and refreshes files without hashed names', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'background cache refresh: checked in Chrome only for now')
  test.skip(!!process.env.BASE_URL, 'changes the cache of the live site test run')
  await page.goto('/#harmony')
  await page.evaluate(() => navigator.serviceWorker.ready)
  const cached = async (path: string) => page.evaluate(async p => {
    const res = await caches.match(p)
    return res ? await res.text() : null
  }, path)
  const keys = async () => page.evaluate(async () => {
    const all: string[] = []
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) all.push(new URL(r.url).pathname)
    return all
  })
  // Offline works right after install: the page's script and stylesheet are cached with it,
  // though this first load fetched them before the worker was running.
  await expect.poll(keys).toContain('/index.html')
  const files = await keys()
  expect(files.some(k => /^\/assets\/index-.*\.js$/.test(k))).toBe(true)
  expect(files.some(k => /^\/assets\/index-.*\.css$/.test(k))).toBe(true)
  // And the parts that load later, so Theory and the search work offline too.
  expect(files.some(k => /^\/assets\/TheoryTab-.*\.js$/.test(k))).toBe(true)
  expect(files.some(k => /^\/assets\/search-.*\.js$/.test(k))).toBe(true)
  // A file without a hashed name is served from the cache but refreshed behind it.
  await page.evaluate(async () => (await caches.open((await caches.keys())[0])).put('/robots.txt', new Response('stale copy')))
  await page.goto('/?controlled')
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  expect(await page.evaluate(() => fetch('/robots.txt').then(r => r.text()))).toBe('stale copy')
  await expect.poll(() => cached('/robots.txt')).not.toBe('stale copy')
  void errors
})

// A synthetic image: sky-blue top, ochre bottom, a red square at (200–260, 120–180).
async function dropTestImage(page: Page) {
  // Image loads just after the first paint; wait for its drop area.
  await page.locator('#drop').waitFor({ state: 'attached' })
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 200
    const x = c.getContext('2d')!
    x.fillStyle = '#7FB3E6'; x.fillRect(0, 0, 300, 100)
    x.fillStyle = '#E8B04A'; x.fillRect(0, 100, 300, 100)
    x.fillStyle = '#C2272D'; x.fillRect(200, 120, 60, 60)
    const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!)))
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'test.png', { type: 'image/png' }))
    document.getElementById('drop')!.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
  await expect(page.locator('#imageResults .card').first()).toBeVisible({ timeout: 10_000 })
}

test('a fully transparent image says it has no colors instead of an empty palette', async ({ page, errors }) => {
  await page.goto('/#image')
  await page.locator('#drop').waitFor({ state: 'attached' })
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40
    const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!)))
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'clear.png', { type: 'image/png' }))
    document.getElementById('drop')!.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
  await expect(page.locator('#imageResults')).toContainText('no visible colors', { timeout: 10_000 })
  await expect(page.locator('#imageResults .card')).toHaveCount(0)
  void errors
})

test('a very long, thin image still loads', async ({ page, errors }) => {
  await page.goto('/#image')
  await page.locator('#drop').waitFor({ state: 'attached' })
  await page.evaluate(async () => {
    // Scaled to fit 1400px, a 3000×1 image rounds to 0px tall.
    const c = document.createElement('canvas'); c.width = 3000; c.height = 1
    const x = c.getContext('2d')!
    x.fillStyle = '#C2272D'; x.fillRect(0, 0, 1500, 1)
    x.fillStyle = '#7FB3E6'; x.fillRect(1500, 0, 1500, 1)
    const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!)))
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'line.png', { type: 'image/png' }))
    document.getElementById('drop')!.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
  await expect(page.locator('#imageResults .card').first()).toBeVisible({ timeout: 10_000 })
  void errors
})

test('image: study views, area palette and true-color picking', async ({ page, errors }) => {
  await page.goto('/#image')
  await dropTestImage(page)
  await page.locator('[data-view="temp"]').click()
  await expect(page.locator('#viewNote')).toContainText('Warm 50%')
  await expect(page.locator('#viewNote')).toContainText('Cool 50%')

  const canvas = page.locator('#imgCanvas')
  const box = (await canvas.boundingBox())!
  const at = (px: number, py: number) => ({ x: box.x + px * box.width / 300, y: box.y + py * box.height / 200 })
  // Drag a box inside the red square.
  await page.mouse.move(at(205, 125).x, at(205, 125).y)
  await page.mouse.down()
  await page.mouse.move(at(230, 150).x, at(230, 150).y, { steps: 5 })
  await page.mouse.move(at(255, 175).x, at(255, 175).y, { steps: 5 })
  await page.mouse.up()
  await expect(page.locator('#imageResults .card-title').first()).toHaveText(/selected area/)
  await expect(page.locator('#imageResults .card').first().locator('.chip-hex')).toHaveText(['#C2272D'])

  // Picking while the warm/cool view is showing still reads the original pixel.
  await page.mouse.click(at(50, 50).x, at(50, 50).y)
  await expect(page.locator('#picked .mono').first()).toHaveText('#7FB3E6')
  void errors
})

// WCAG 1.4.10 Reflow: works at 320px wide; 640px is a 1280px screen at 200% zoom.
test('Back returns to the previous tab, on screen and with the browser @phone', async ({ page, errors }) => {
  // The on-screen Back shows on phones and tablets only; desktop browsers have their own.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#home')
  const back = page.getByRole('button', { name: 'Back', exact: true })
  await expect(back).toHaveCount(0)
  await page.locator('.bottom-nav').getByRole('link', { name: 'Mood' }).click()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  await page.locator('.bottom-nav').getByRole('link', { name: 'Image' }).click()
  // The on-screen Back steps back one tab.
  await back.click()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  // So does the browser's (the phone's back gesture), and the button goes once there's nowhere to go.
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  await expect(back).toHaveCount(0)
  void errors
})

test('Back is still there after going back and forward @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const back = page.getByRole('button', { name: 'Back', exact: true })
  await page.locator('.bottom-nav').getByRole('link', { name: 'Mood' }).click()
  await page.locator('.bottom-nav').getByRole('link', { name: 'Image' }).click()
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('region', { name: 'Image' })).toBeVisible()
  // Two pages lie behind this one, so Back shows and steps through both.
  await expect(back).toHaveCount(1)
  await back.click()
  await expect(page.getByRole('region', { name: 'Mood' })).toBeVisible()
  await back.click()
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  await expect(back).toHaveCount(0)
  void errors
})

test('a link straight to a section has no Back until you move @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#harmony')
  await expect(page.getByRole('region', { name: 'Color wheel' })).toBeVisible()
  const back = page.getByRole('button', { name: 'Back', exact: true })
  await expect(back).toHaveCount(0)
  // The old #harmony link is tidied to the section's path.
  expect(page.url()).toMatch(/\/harmony$/)
  await page.locator('.bottom-nav').getByRole('link', { name: 'Mood' }).click()
  await back.click()
  await expect(page.getByRole('region', { name: 'Color wheel' })).toBeVisible()
  await expect(back).toHaveCount(0)
  void errors
})

test('the wheel says it can be dragged, and is big enough to drag on a phone @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/#harmony')
  await expect(page.getByText('Drag the ring to change the color')).toBeVisible()
  const box = await page.locator('#wheel').boundingBox()
  expect(box!.width).toBeGreaterThanOrEqual(160)
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(360)
  // Dragging the ring still turns the base color.
  const before = await page.locator('.base-hex input').inputValue()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + 8)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width - 8, box!.y + box!.height / 2, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('.base-hex input')).not.toHaveValue(before)
  void errors
})

test('the More menu stays on screen at 360px @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#mood')
  await page.locator('#moodCards .card').first().getByRole('button', { name: 'More' }).click()
  const box = await page.locator('.menu-pop').boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(360)
  void errors
})

test('search and its results stay on screen at 360px @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#home')
  await page.getByRole('button', { name: /^Search/ }).click()
  await page.getByRole('combobox', { name: /Search colors/ }).fill('contrast')
  await expect(page.getByRole('option').first()).toBeVisible()
  for (const sel of ['.search-pop', '.search-input', '.search-list']) {
    const box = await page.locator(sel).boundingBox()
    expect(box!.x, sel).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width, sel).toBeLessThanOrEqual(360)
  }
  // It opens below the header, not over it.
  const header = await page.locator('header').first().boundingBox()
  const pop = await page.locator('.search-pop').boundingBox()
  expect(pop!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1)
  void errors
})

test('the Preview More menu opens beside its button at 360px @phone', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  const more = page.locator('.pv-actions').getByRole('button', { name: 'More' })
  await more.click()
  const box = await page.locator('.menu-pop').boundingBox()
  const btn = await more.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(360)
  expect(box!.y).toBeGreaterThanOrEqual(btn!.y + btn!.height)
  expect(box!.y - (btn!.y + btn!.height)).toBeLessThanOrEqual(60)
  void errors
})

test('no horizontal scrolling at 320px, phone width and 200% zoom @phone', async ({ page, errors }) => {
  for (const width of [320, page.viewportSize()!.width, 640]) {
    await page.setViewportSize({ width, height: 800 })
    for (const t of ['home', 'harmony', 'mood', 'image', 'preview/2F6FB0-E59A3A-7FA7D6', 'saved', 'whites', 'blacks', 'theory']) {
      await page.goto('/#' + t)
      await page.waitForTimeout(150)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${t} scrolls sideways at ${width}px`).toBeLessThanOrEqual(0)
    }
  }
  void errors
})

test('keyboard: skip link, arrow-key tabs, wheel, per-tab titles', async ({ page, errors, browserName }) => {
  // Safari's Tab skips links unless its "press Tab to highlight each item" setting is on (Option+Tab
  // reaches them in real Safari); Playwright's WebKit can't turn that on, so the link steps run elsewhere.
  const tabKey = 'Tab'
  await page.goto('/#harmony')
  if (browserName !== 'webkit') {
    await page.keyboard.press(tabKey)
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main')).toBeFocused()
  }

  // The sections are links in Tab order; Learn opens with Enter and closes with Escape.
  const nav = page.locator('header .tabs')
  if (browserName === 'webkit') await nav.getByRole('link', { name: 'Mood' }).focus()
  else {
    await nav.getByRole('link', { name: 'Color wheel' }).focus()
    await page.keyboard.press(tabKey)
  }
  await expect(nav.getByRole('link', { name: 'Mood' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(nav.getByRole('link', { name: 'Mood' })).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveTitle(/^Mood · Swatchbench/)
  const learn = nav.getByRole('button', { name: 'Learn' })
  await learn.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#learnMenu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#learnMenu')).toHaveCount(0)
  await expect(learn).toBeFocused()
  await tab(page, 'Color wheel')
  await expect(page.getByRole('region', { name: 'Color wheel' })).toBeVisible()

  const wheel = page.getByRole('slider', { name: 'Hue of the base color' })
  const before = await wheel.getAttribute('aria-valuenow')
  await wheel.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(wheel).not.toHaveAttribute('aria-valuenow', before!)
  void errors
})

test('Theory: every entry has a plain summary and a picture; the full text and sources are there too', async ({ page, errors }) => {
  await page.goto('/#theory')
  const entries = page.locator('.entry')
  await expect(entries).toHaveCount(31)
  await expect(page.locator('.entry .tf')).toHaveCount(31)
  await expect(page.locator('.entry .short')).toHaveCount(31)
  const chevreul = page.locator('#entry-chevreul')
  await expect(chevreul.locator('figcaption')).toContainText('exactly the same gray')
  await chevreul.getByText('Read more').click()
  await expect(chevreul.getByText(/Gobelins tapestry works/)).toBeVisible()
  await expect(page.locator('#entry-wcag .sources a').first()).toHaveAttribute('href', 'https://www.w3.org/TR/WCAG22/')
  // Pictures marked "Your colors" follow the Mockups palette.
  await expect(page.locator('#entry-cvd figcaption')).toContainText('Your colors.')
  void errors
})

test('plain-language terms open a definition, close with Esc, and are listed in the glossary', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const term = page.locator('#schemeCards .card').first().getByRole('button', { name: 'Complementary' })
  await term.click()
  await expect(page.getByRole('note')).toContainText('Colors opposite each other on the color wheel')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('note')).toHaveCount(0)
  await expect(term).toBeFocused()
  // The checkbox keeps its name while its words open the definition.
  await expect(page.getByRole('checkbox', { name: 'Vary lightness' })).toBeVisible()
  // Role panels say what each role is for.
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('.role[data-role="surface"] .role-pill').click()
  await expect(page.getByRole('dialog', { name: 'Surface color' })).toContainText('cards, panels, and boxes')
  await page.keyboard.press('Escape')
  await page.goto('/#theory')
  await expect(page.locator('#glossary dt')).toHaveCount(37)
  void errors
})

test('footer pages: privacy, accessibility, licenses', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.getByRole('link', { name: 'Privacy and terms' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
  await expect(page).toHaveTitle(/^Privacy · Swatchbench/)
  await page.getByRole('link', { name: 'Credits and licenses' }).click()
  for (const pkg of ['react', 'zustand', '@fontsource/instrument-serif']) await expect(page.getByText(pkg, { exact: true })).toBeVisible()
  await page.getByText('@fontsource/instrument-serif', { exact: true }).click()
  await expect(page.locator('pre').filter({ hasText: 'Instrument Serif Project Authors' })).toBeVisible()
  await page.locator('header .tabs').getByRole('link', { name: 'Mood' }).click()
  await expect(page.locator('#moodCards .card').first()).toBeVisible()
  void errors
})

test('a footer tool link opens its tab at the top, with focus on the content', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.locator('.site-footer').scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.locator('.site-footer').getByRole('link', { name: 'Mood', exact: true }).click()
  await expect(page.locator('header .tabs').getByRole('link', { name: 'Mood' })).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.locator('#main')).toBeFocused()

  // The link for the tab that is already open does nothing in the browser (no hashchange); it still goes to the top.
  await page.locator('.site-footer').scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.locator('.site-footer').getByRole('link', { name: 'Mood', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.locator('#main')).toBeFocused()
  void errors
})

test.describe('accessibility (axe, WCAG 2.2 A/AA)', () => {
  // axe injects its own styles while auditing; the CSP is checked by every other test.
  test.use({ bypassCSP: true })
  // Cards fade in over 320 ms. Axe measures contrast against whatever opacity it catches mid-fade,
  // which made this audit fail now and then. Reduced motion turns every animation off in the app's CSS.
  test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }) })
  // A first visit, so each tool's tip is audited too.
  test.use({ tips: true })
  test('more sheet and learn menu open @phone', async ({ page, errors }) => {
    const bar = page.locator('.bottom-nav')
    await page.goto('/#harmony')
    // Phones open More; wider screens open Learn.
    if (await bar.isVisible()) await bar.getByRole('button', { name: 'More' }).click()
    else await page.locator('header').getByRole('button', { name: 'Learn' }).click()
    await page.waitForTimeout(200)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.length}× e.g. ${v.nodes[0].target.join(' ')}`)).toEqual([])
    void errors
  })
  for (const t of ['home', 'harmony', 'mood', 'image', 'preview/2F6FB0-E59A3A-7FA7D6', 'saved', 'theory', 'privacy', 'accessibility', 'licenses', 'whites', 'blacks']) {
    test(`${t.split('/')[0]} page @phone`, async ({ page, errors, browserName }) => {
      if (browserName !== 'chromium') test.slow()
      await page.goto('/#' + t)
      await page.waitForTimeout(200)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        // The Preview mock site's colors come from the user's palette; their contrast is what
        // the tool's own contrast checker reports on, so it is excluded here.
        .exclude('#site')
        // The WCAG picture on the Theory page shows a failing contrast on purpose, as the example
        // of what fails. It's hidden from screen readers and described in its caption.
        .exclude('#entry-wcag .tf-lines')
        // The "Aa" samples beside each contrast result show the pair being checked, failing
        // pairs included; the ratio and AA/AAA label next to them carry the information.
        .exclude('#contrastTable .pair')
        .analyze()
      const summary = results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.length}× e.g. ${v.nodes[0].target.join(' ')}`)
      expect(summary).toEqual([])
      void errors
    })
  }
})

test('the first scheme shows on the first screen of a phone @phone', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const box = await page.locator('#schemeCards .card .strip').first().boundingBox()
  // Phones have a bottom bar over the screen's last 60px; wider screens don't.
  const bar = await page.locator('.bottom-nav').boundingBox()
  const visibleBottom = bar && bar.height > 0 ? bar.y : page.viewportSize()!.height
  expect(box!.y + 40, 'at least 40px of the first strip shows above the bottom bar').toBeLessThan(visibleBottom)
  void errors
})

test('Mockups on a phone: the mockup is on the first screen, after the colors, theme, and layout @phone', async ({ page, errors, isMobile }) => {
  test.skip(!isMobile, 'a touch phone (the phone project) only')
  await page.goto('/#preview')
  const site = await page.locator('#site').boundingBox()
  expect(site!.y + 120, 'the mockup starts on the first screen').toBeLessThan(page.viewportSize()!.height)
  // The page order matches the screen order, for keyboards and screen readers.
  const order = await page.locator('#tab-preview').evaluate(el => ['.pv-palette', '#layoutSeg', '#site', '#pvSave', '.start-from', '#pvCvd', '#contrastTable']
    .map(sel => el.querySelector(sel)!).map((n, i, all) => i === 0 || !!(all[i - 1].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)))
  expect(order).toEqual(Array(7).fill(true))
  // Everything still works from there.
  await page.locator('#layoutSeg [data-layout="poster"]').click()
  await expect(page.locator('#site')).toHaveAttribute('data-layout', 'poster')
  void errors
})

test('a tap opens a swatch on touch screens; closed, it shows its code @phone', async ({ page, errors, isMobile }) => {
  test.skip(!isMobile, 'a touch phone (the phone project) only')
  await page.goto('/#mood')
  const chip = page.locator('#moodCards .card').first().locator('.chip').first()
  const hex = chip.locator('.chip-hex')
  await expect(hex).toBeInViewport()
  await expect(chip.locator('.chip-tools')).toHaveCSS('opacity', '0')
  // Closed, a tap where a tool would be opens the swatch instead of pressing the hidden tool.
  await chip.click({ position: { x: 12, y: 12 } })
  await expect(chip).toHaveClass(/\bopen\b/)
  await expect(chip.locator('.chip-tools')).toHaveCSS('opacity', '1')
  await chip.getByRole('button', { name: /^Lock / }).click()
  await expect(chip.getByRole('button', { name: /^Unlock / })).toHaveAttribute('aria-pressed', 'true')
  // All three tools fit beside each other, above the code.
  const tops = await chip.locator('.chip-tool').evaluateAll(ts => ts.map(t => Math.round(t.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  const tools = await chip.locator('.chip-tools').boundingBox(), label = await hex.boundingBox()
  expect(tools!.y + tools!.height).toBeLessThanOrEqual(label!.y)
  // A tap anywhere else closes it.
  await page.locator('#tab-mood h1').click()
  await expect(chip).not.toHaveClass(/\bopen\b/)
  await expect(chip.locator('.chip-lock')).toBeVisible()
  void errors
})

test.describe('first-visit tips', () => {
  test.use({ tips: true })
  test('each tool shows its tip once; Got it and Turn off tips hide them, and Learn turns them on again', async ({ page, errors }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#harmony')
    const tip = (id: string) => page.locator(`.tip[data-tip="${id}"]`)
    await expect(tip('harmony')).toBeVisible()
    await expect(tip('harmony')).toContainText('Drag the ring')
    await tip('harmony').getByRole('button', { name: 'Got it' }).click()
    await expect(tip('harmony')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('#schemeCards .card').first()).toBeVisible()
    await expect(tip('harmony'), 'a dismissed tip stays dismissed').toHaveCount(0)
    await tab(page, 'Mood')
    await expect(tip('mood')).toBeVisible()
    await tip('mood').getByRole('button', { name: 'Turn off tips' }).click()
    await expect(page.locator('.toast')).toContainText('Tips are off')
    await expect(tip('mood')).toHaveCount(0)
    await tab(page, 'Image')
    await expect(tip('image')).toHaveCount(0)
    // The Learn menu's switch shows every tip again, the dismissed ones included.
    await page.locator('header').getByRole('button', { name: 'Learn' }).click()
    const sw = page.locator('#learnMenu').getByRole('switch', { name: 'Show tips' })
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await expect(tip('image')).toBeVisible()
    await tab(page, 'Color wheel')
    await expect(tip('harmony')).toBeVisible()
    void errors
  })

  test('the Show tips switch is in the More sheet on phones @phone', async ({ page, errors, isMobile }) => {
    test.skip(!isMobile, 'a touch phone (the phone project) only')
    await page.goto('/#preview')
    await expect(page.locator('.tip[data-tip="preview"]')).toBeVisible()
    await page.locator('.bottom-nav').getByRole('button', { name: 'More' }).click()
    const sw = page.locator('#moreSheet').getByRole('switch', { name: 'Show tips' })
    await expect(sw).toBeInViewport()
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(page.locator('.tip')).toHaveCount(0)
    void errors
  })
})

test('redo: Ctrl+Shift+Z, Ctrl+Y, and the Redo button bring back what Undo took', async ({ page, errors }) => {
  await page.goto('/#mood')
  await expect(page.locator('#moodCards .card').first()).toBeVisible()
  const first = () => cardHexes(page, '#moodCards')
  const before = await first()
  await page.locator('#shuffleMood').click()
  const after = await first()
  expect(after).not.toEqual(before)
  await page.locator('#tab-mood h1').click()
  await undo(page)
  await expect.poll(first).toEqual(before)
  await page.keyboard.press('Control+Shift+Z')
  await expect.poll(first).toEqual(after)
  await undo(page)
  await expect.poll(first).toEqual(before)
  await page.keyboard.press('Control+y')
  await expect.poll(first).toEqual(after)
  // The toast after an undo offers Redo.
  await undo(page)
  await page.locator('.toast').getByRole('button', { name: 'Redo' }).click()
  await expect.poll(first).toEqual(after)
  // A new action clears what's left to redo.
  await undo(page)
  await page.locator('#shuffleMood').click()
  await page.locator('#tab-mood h1').click()
  await page.keyboard.press('Control+Shift+Z')
  await expect(page.locator('.toast')).toContainText('Nothing to redo')
  void errors
})

test('redo restores an edit on a Color wheel card', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const hex = page.locator('#schemeCards .card').first().locator('.chip-hex').nth(1)
  const before = await hex.textContent()
  await page.locator('#schemeCards .card').first().getByLabel(/^Change #/).nth(1).fill('#ff00ff')
  await expect(hex).toHaveText('#FF00FF')
  await page.locator('#tab-harmony h1').click()
  await undo(page)
  await expect(hex).toHaveText(before!)
  await page.keyboard.press('Control+Shift+Z')
  await expect(hex).toHaveText('#FF00FF')
  void errors
})

test('"?" and the Learn menu open the keyboard shortcuts', async ({ page, errors }) => {
  await page.goto('/#harmony')
  await page.locator('#tab-harmony h1').click()
  await page.keyboard.press('Shift+?')
  const dialog = page.locator('#shortcutsDialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Redo')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.locator('header').getByRole('button', { name: 'Learn' }).click()
  await page.locator('#learnMenu').getByRole('button', { name: /Keyboard shortcuts/ }).click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
  void errors
})

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' })
  test('the background follows the system until one is picked', async ({ page, errors, browserName }) => {
    await page.goto('/#harmony')
    // Playwright's Firefox ignores a color scheme set before the page opens; switching works.
    if (browserName === 'firefox') await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveAttribute('data-ground', 'dark')
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', /^#29292a$/i)
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).toHaveAttribute('data-ground', 'white')
    // A picked background stays, whatever the system says, also after a reload.
    await page.locator('.ground-toggle').click()
    await page.locator('#groundOptions [data-ground="mid"]').click()
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ground', 'mid')
    void errors
  })
})

test('Copy colors as: swatches and the Color wheel values copy in CSS syntax', async ({ page, errors }) => {
  const clip = await captureClipboard(page)
  await page.goto('/#harmony')
  await page.locator('#baseValues').getByRole('button', { name: /copy oklch\(/ }).click()
  await expect.poll(clip).toMatch(/^oklch\(53\.\d% 0\.12\d 25\d\)$/)
  await page.locator('header').getByRole('button', { name: 'Learn' }).click()
  await page.locator('#learnMenu').getByRole('button', { name: 'RGB' }).click()
  await expect(page.locator('#learnMenu').getByRole('button', { name: 'RGB' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await page.locator('#schemeCards .card').first().getByRole('button', { name: 'Copy rgb(47 111 176)' }).click()
  await expect.poll(clip).toBe('rgb(47 111 176)')
  await page.reload()
  await page.locator('#schemeCards .card').first().getByRole('button', { name: 'Copy rgb(47 111 176)' }).click()
  await expect.poll(clip).toBe('rgb(47 111 176)')
  void errors
})

test('on a phone, Sort sits with the wheel settings, below the wheel and above the schemes @phone', async ({ page, errors, isMobile }) => {
  test.skip(!isMobile, 'a touch phone (the phone project) only')
  await page.goto('/#harmony')
  const sort = await page.getByLabel('Sort').boundingBox(), wheel = await page.locator('#wheel').boundingBox()
  const firstCard = await page.locator('#schemeCards .card').first().boundingBox()
  expect(sort!.y).toBeGreaterThan(wheel!.y + wheel!.height)
  expect(sort!.y).toBeLessThan(firstCard!.y)
  void errors
})

test.describe('loading on demand', () => {
  // Without the service worker, whose install fetches every part up front for offline use.
  test.use({ serviceWorkers: 'block' })
  test('a section whose file is gone reloads once, then says so and leaves the rest working', async ({ page, errors }) => {
    // As after a deploy: the old build's Theory file no longer exists.
    await page.route(/assets\/TheoryTab-[\w-]+\.js$/, r => r.abort())
    let loads = 0
    page.on('load', () => { loads++ })
    await page.goto('/harmony')
    await expect(page.locator('#schemeCards .card').first()).toBeVisible()
    await tab(page, 'Theory')
    const alert = page.locator('#panel-theory').getByRole('alert')
    await expect(alert).toContainText('Theory hit an error')
    // One load for the visit, one for the automatic reload, and no more.
    expect(loads).toBe(2)
    // The header and the other sections still work.
    await tab(page, 'Color wheel')
    await expect(page.locator('#schemeCards .card').first()).toBeVisible()
    // The failed download and the caught error are logged, as they should be: expected here.
    errors.length = 0
  })
  test('Theory and the Off-whites page load when first opened', async ({ page, errors }) => {
  const loaded: string[] = []
  page.on('request', r => { const m = /assets\/(\w+)-[\w-]{8}\.js$/.exec(r.url()); if (m) loaded.push(m[1]) })
  await page.goto('/#harmony')
  await expect(page.locator('#schemeCards .card').first()).toBeVisible()
  expect(loaded).not.toContain('TheoryTab')
  await tab(page, 'Theory')
  await expect(page.locator('#panel-theory .entry').first()).toBeVisible()
  await tab(page, 'Off-whites')
  await expect(page.locator('#panel-whites .alt').first()).toBeVisible()
  void errors
})
})

test.describe('Install app', () => {
  test('Chrome and Edge: the button opens the browser prompt, and shows only while installing is offered', async ({ page, errors, browserName }) => {
    test.skip(browserName === 'webkit', "Safari has no install prompt: its Install app button shows the steps (tested in 'Install app on an iPhone')")
    await page.goto('/#home')
    const learn = page.locator('header').getByRole('button', { name: 'Learn' })
    await learn.click()
    await expect(page.locator('#learnMenu').getByRole('button', { name: 'Install app' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    // Browsers don't offer installing to a test run, so stand in for the browser's event.
    await page.evaluate(() => {
      const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => { (window as unknown as { prompted: boolean }).prompted = true },
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      })
      window.dispatchEvent(e)
    })
    await expect(page.getByRole('button', { name: /Install the app/ })).toBeVisible()
    await learn.click()
    await page.locator('#learnMenu').getByRole('button', { name: 'Install app' }).click()
    expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true)
    // One prompt per offer: the button goes until the browser offers again.
    await expect(page.getByRole('button', { name: /Install the app/ })).toHaveCount(0)
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await expect(page.locator('.toast')).toContainText('Installed')
    void errors
  })
})

test.describe('Install app on an iPhone', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  })
  test('Safari has no prompt, so the button shows the steps', async ({ page, errors }) => {
    await page.goto('/#home')
    await page.getByRole('button', { name: /Install the app/ }).click()
    const dialog = page.locator('#installDialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Add to Home Screen')
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
    await page.locator('.bottom-nav').getByRole('button', { name: 'More' }).click()
    await expect(page.locator('#moreSheet').getByRole('button', { name: 'Install app' })).toBeVisible()
    void errors
  })
})

test('Privacy shows what this device has stored, and deletes all of it', async ({ page, errors }) => {
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await page.goto('/#privacy')
  const stored = page.locator('.stored')
  await expect(stored).toContainText('Saved palettes')
  await expect(stored.locator('.stored-list')).toContainText('1 (names, tags')
  await stored.getByText("Show exactly what's stored").click()
  await expect(stored.locator('pre')).toContainText('"saved"')
  await stored.getByRole('button', { name: 'Delete everything on this device' }).click()
  await expect(stored).toContainText('Back up your palettes')
  await stored.getByRole('button', { name: 'Cancel' }).click()
  await stored.getByRole('button', { name: 'Delete everything on this device' }).click()
  // The page reloads once the storage and offline copy are cleared: wait for that load.
  const reloaded = page.waitForEvent('load')
  await stored.getByRole('button', { name: 'Yes, delete everything' }).click()
  await reloaded
  await expect(page.locator('.stored')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('swatchbench:v2') ?? '{"state":{}}').state.saved ?? [])).toEqual([])
  // The page has just reloaded: go to Saved by its address rather than racing the header.
  await page.goto('/saved')
  await expect(page.locator('#savedCards .card')).toHaveCount(0)
  void errors
})

// Not using the errors fixture: the blocked attempt below logs a violation on purpose.
test('the browser refuses HTML built from strings (Trusted Types)', async ({ page }) => {
  await page.goto('/#harmony')
  const result = await page.evaluate(() => {
    try { document.body.insertAdjacentHTML('beforeend', '<b id="injected">x</b>'); return 'allowed' } catch { return 'blocked' }
  })
  expect(result).toBe('blocked')
  await expect(page.locator('#injected')).toHaveCount(0)
})

test('security.txt says how to report a problem', async ({ page, errors }) => {
  const res = await page.request.get('/.well-known/security.txt')
  expect(res.ok()).toBe(true)
  expect(await res.text()).toMatch(/^Contact: https:\/\//m)
  void errors
})

test('Saved reminds you to back up from three palettes on, until you do', async ({ page, errors }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return
    localStorage.setItem('seeded', '1')
    const p = (id: number, c: string) => ({ id, name: 'P' + id, tags: [], colors: [c, '#E59A3A'], at: '2026-11-20T00:00:00.000Z' })
    localStorage.setItem('swatchbench:v2', JSON.stringify({ state: { tipsOn: false, saved: [p(1, '#2F6FB0'), p(2, '#7FA7D6'), p(3, '#1E3A5F')] }, version: 1 }))
  })
  await page.goto('/#saved')
  const note = page.locator('.backup-note')
  await expect(note).toContainText('None of your 3 palettes are in a backup yet.')
  const download = page.waitForEvent('download')
  await note.getByRole('button', { name: 'Back up all' }).click()
  await download
  await expect(note).toHaveCount(0)
  await page.reload()
  await expect(page.locator('#savedCards .card')).toHaveCount(3)
  await expect(page.locator('.backup-note'), 'the backup time is remembered').toHaveCount(0)
  void errors
})

test('the first save asks the browser to keep this storage, once', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { persistCalls: number }
    w.persistCalls = 0
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: async () => false, persist: async () => { w.persistCalls++; return true } } })
  })
  await page.goto('/#preview/2F6FB0-E59A3A-7FA7D6')
  await page.locator('#pvSave').click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { persistCalls: number }).persistCalls)).toBe(1)
  // A second, different palette on the same page: no second request.
  await page.locator('#pvGenerate').click()
  await page.locator('#pvSave').click()
  await expect(page.locator('.toast')).toContainText('Saved to Saved palettes')
  expect(await page.evaluate(() => (window as unknown as { persistCalls: number }).persistCalls)).toBe(1)
  void errors
})

test('Send feedback opens the contact form, from the footer and the Learn menu', async ({ page, errors }) => {
  await page.goto('/#harmony')
  const footer = page.locator('.site-footer').getByRole('link', { name: 'Send feedback' })
  await expect(footer).toHaveAttribute('href', /\/contact$/)
  await expect(footer).toHaveAttribute('target', '_blank')
  await page.locator('header').getByRole('button', { name: 'Learn' }).click()
  await expect(page.locator('#learnMenu').getByRole('link', { name: 'Send feedback' })).toHaveAttribute('href', /\/contact$/)
  void errors
})

test('Theory "Try it" opens the tool with the setting that shows the idea', async ({ page, errors }) => {
  await page.goto('/#theory')
  await page.locator('#entry-hsl').getByRole('button', { name: /^Try it: Use the screen wheel/ }).click()
  await expect(page.locator('#panel-harmony')).toBeVisible()
  await expect(page.getByLabel('Wheel', { exact: true })).toHaveValue('hsl')
  await expect(page.locator('#wheel')).toBeFocused()
  await page.goto('/#theory')
  await page.locator('#entry-cvd').getByRole('button', { name: /^Try it/ }).click()
  await expect(page.locator('#pvCvd')).toHaveValue('deuteranopia')
  await expect(page.locator('#pvCvd')).toBeFocused()
  void errors
})

test('"Why?" links in the tools open their Theory entry', async ({ page, errors }) => {
  // Headless WebKit doesn't play smooth scrolling; with reduced motion the jump is instant everywhere.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#preview')
  await page.getByRole('button', { name: 'Why these numbers?' }).click()
  await expect(page.locator('#panel-theory')).toBeVisible()
  await expect(page.locator('#entry-wcag')).toBeInViewport()
  await page.goto('/#harmony')
  await page.getByRole('button', { name: 'About this wheel' }).click()
  await expect(page.locator('#entry-ryb')).toBeInViewport()
  void errors
})

test('Mockups shows light and dark side by side with Both, and goes back to one', async ({ page, errors }) => {
  await page.goto('/#preview')
  const seg = page.getByRole('group', { name: 'Theme' })
  await seg.getByRole('button', { name: 'Both' }).click()
  await expect(seg.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.site-pair .site')).toHaveCount(2)
  await expect(page.locator('.site-pair figcaption').first()).toContainText("Light, the one you're editing")
  // The dark version has its own, darker background.
  const bg = (sel: string) => page.locator(sel).evaluate(el => getComputedStyle(el).getPropertyValue('--s-bg').trim())
  expect(await bg('#site')).not.toBe(await bg('#siteOther'))
  await seg.getByRole('button', { name: 'Dark' }).click()
  await expect(page.locator('.site-pair')).toHaveCount(0)
  await expect(seg.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
  void errors
})

test('Pick from screen sets the base color, where the browser can pick', async ({ page, errors }) => {
  // Stand in for the browser's screen picker, which needs a person to click.
  await page.addInitScript(() => {
    (window as unknown as { EyeDropper: unknown }).EyeDropper = class { open() { return Promise.resolve({ sRGBHex: '#c2272d' }) } }
  })
  await page.goto('/#harmony')
  await page.getByRole('button', { name: 'Pick from screen' }).click()
  await expect(page.getByLabel('Hex', { exact: true })).toHaveValue('#C2272D')
  void errors
})

test('Privacy explains what the feedback form collects and who handles it', async ({ page, errors }) => {
  await page.goto('/#privacy')
  const section = page.getByRole('heading', { name: 'If you send feedback' })
  await expect(section).toBeVisible()
  await expect(page.locator('.info-page')).toContainText('Formspree')
  await expect(page.locator('.info-page').getByRole('link', { name: 'privacy policy', exact: true })).toHaveAttribute('href', /\/privacy$/)
  void errors
})

test("What's new shows once to returning visitors, never on a first visit, and the footer brings it back", async ({ page, errors }) => {
  // Someone who used Swatchbench before the latest note.
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return
    localStorage.setItem('seeded', '1')
    localStorage.setItem('swatchbench:v2', JSON.stringify({ state: { tipsOn: false, seenNews: '2026-01-01' }, version: 1 }))
  })
  await page.goto('/#home')
  const news = page.locator('#whatsNew')
  await expect(news).toContainText('New in Swatchbench')
  await news.getByRole('button', { name: 'Got it' }).click()
  await expect(news).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('#whatsNew')).toHaveCount(0)
  await page.locator('.site-footer').getByRole('button', { name: "What's new" }).click()
  await expect(page.locator('#whatsNew')).toBeVisible()
  void errors
})

test.describe("What's new on a first visit", () => {
  test.use({ tips: true })
  test('is not shown: there is nothing to catch up on', async ({ page, errors }) => {
    await page.goto('/#home')
    await expect(page.locator('.hero')).toBeVisible()
    await expect(page.locator('#whatsNew')).toHaveCount(0)
    void errors
  })
})

test('a first visit to / shows Home before the script runs, matching the app, and other addresses never show it', async ({ page, browser, errors }, info) => {
  // The page itself carries the Home screen; section pages and shared links don't.
  expect(await (await page.request.get('/')).text()).toContain('<!--home-->')
  for (const path of ['/harmony', '/preview/2F6FB0-E59A3A', '/theory']) expect(await (await page.request.get(path)).text(), path).not.toContain('<!--home-->')
  // With no script at all, Home is there, styled by the site's own stylesheet (no blocked inline styles).
  const bare = await browser.newContext({ baseURL: info.project.use.baseURL, javaScriptEnabled: false, viewport: { width: 1280, height: 900 } })
  const still = await bare.newPage()
  const problems: string[] = []
  still.on('console', m => { if (m.type() === 'error') problems.push(m.text()) })
  await still.goto('/')
  await expect(still.getByRole('heading', { level: 1, name: /Pick colors with reasons/ })).toBeVisible()
  await expect(still.locator('.hero-strip i').first()).toHaveCSS('background-color', 'rgb(47, 111, 176)')
  await expect(still.locator('#whatsNew')).toHaveCount(0)
  expect(problems).toEqual([])
  const before = await still.locator('#main').boundingBox()
  await bare.close()
  // The app then draws the same screen in its place.
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(page.locator('[data-ss]')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: /Pick colors with reasons/ })).toBeVisible()
  expect(await page.locator('#main').boundingBox()).toEqual(before)
  void errors
})

test('each section has its own address and page: paths, old # links, Back, and in-app links', async ({ page, errors }) => {
  // A section's own page, as search engines see it before the app runs.
  const res = await page.request.get('/theory')
  const html = await res.text()
  expect(html).toContain('<title>Theory · Swatchbench')
  expect(html).toContain('<link rel="canonical" href="https://swatchbench.vercel.app/theory" />')
  // The app opens it.
  await page.goto('/theory')
  await expect(page.locator('#panel-theory .entry').first()).toBeVisible()
  await expect(page).toHaveTitle(/^Theory · Swatchbench/)
  // An in-app link changes the path without loading the page again.
  await page.evaluate(() => { (window as unknown as { stayed: boolean }).stayed = true })
  await page.locator('.site-footer').getByRole('link', { name: 'Off-whites' }).click()
  await expect(page).toHaveURL(/\/whites$/)
  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true)
  // Back returns to Theory.
  await page.goBack()
  await expect(page).toHaveURL(/\/theory$/)
  await expect(page.locator('#panel-theory')).toBeVisible()
  // A shared Mockups link by path.
  await page.goto('/preview/C2272D-F2C14E')
  await expect(page.locator('.pv-swatch')).toHaveCount(2)
  void errors
})

test('the sitemap lists every public section, and robots.txt points to it', async ({ page, errors }) => {
  const sitemap = await (await page.request.get('/sitemap.xml')).text()
  for (const path of ['', 'harmony', 'mood', 'image', 'preview', 'theory', 'whites', 'blacks', 'privacy', 'accessibility', 'licenses'])
    expect(sitemap).toContain(`<loc>https://swatchbench.vercel.app/${path}</loc>`)
  expect(sitemap).not.toContain('/saved<')
  expect(await (await page.request.get('/robots.txt')).text()).toContain('Sitemap: https://swatchbench.vercel.app/sitemap.xml')
  void errors
})

/** Saved palettes to start a test with (tips off and What's new seen, as the fixture does). */
const seedSaved = (page: Page, palettes: { name: string; colors: string[] }[]) => page.addInitScript(list => {
  if (localStorage.getItem('seeded')) return
  localStorage.setItem('seeded', '1')
  localStorage.setItem('swatchbench:v2', JSON.stringify({ state: { tipsOn: false, seenNews: '9999-12-31', saved: list.map((p, i) => ({ id: i + 1, tags: [], at: '2026-11-20T00:00:00.000Z', ...p })) }, version: 1 }))
}, palettes)

test('a palette whose colors merge for color-blind viewers says so, and Fix pulls them apart', async ({ page, errors }) => {
  await seedSaved(page, [{ name: 'Christmas', colors: ['#D62728', '#2CA02C'] }])
  await page.goto('/saved')
  const card = page.locator('#savedCards .card').first()
  await expect(card.locator('.cvd-note')).toContainText('red-green color blindness')
  await card.locator('.cvd-note').getByRole('button', { name: 'Fix' }).click()
  await expect(card.locator('.cvd-note')).toHaveCount(0)
  await expect(card.locator('.chip-hex').first()).toHaveText('#D62728')
  // Undo brings the clash back.
  await page.locator('#tab-saved h1').click()
  await undo(page)
  await expect(card.locator('.cvd-note')).toBeVisible()
  void errors
})

test('Saved imports swatch files from Procreate, Adobe, and GIMP', async ({ page, errors }) => {
  await page.goto('/saved')
  const gpl = 'GIMP Palette\nName: Forest\n#\n 34 139  34\tforest\n210 180 140\ttan\n 47 111 176\tblue\n'
  await page.getByLabel('Swatch file').setInputFiles({ name: 'forest.gpl', mimeType: 'text/plain', buffer: Buffer.from(gpl) })
  await expect(page.locator('.toast')).toContainText('Imported 1 palette from forest.gpl')
  const card = page.locator('#savedCards .card').first()
  await expect(card.locator('.chip-hex')).toHaveText(['#228B22', '#D2B48C', '#2F6FB0'])
  await expect(card.getByLabel('Palette name')).toHaveValue('Forest')
  await page.getByLabel('Swatch file').setInputFiles({ name: 'notes.gpl', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await expect(page.locator('.toast')).toContainText("isn't a GIMP palette")
  void errors
})

test('Gradient, design tokens, and the print check', async ({ page, errors }) => {
  await seedSaved(page, [{ name: 'Neon', colors: ['#00FF00', '#2F6FB0', '#9C8B6E'] }])
  await page.goto('/saved')
  const card = page.locator('#savedCards .card').first()
  await card.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Gradient' }).click()
  const grad = page.locator('#gradientDialog')
  await expect(grad.getByLabel('Gradient CSS')).toHaveValue(/linear-gradient\(to right in oklab, #00FF00, #2F6FB0, #9C8B6E\)/)
  await grad.getByRole('button', { name: 'Top to bottom' }).click()
  await expect(grad.getByLabel('Gradient CSS')).toHaveValue(/to bottom in oklab/)
  await grad.getByRole('button', { name: 'Close' }).click()
  await card.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  const exp = page.locator('#exportDialog')
  await exp.getByRole('button', { name: 'Design tokens' }).click()
  const tokens = JSON.parse(await exp.getByLabel('Exported code').inputValue())
  expect(tokens.palette['color-1'].$value.hex).toBe('#00ff00')
  expect(tokens.dark.bg.$type).toBe('color')
  // Screen green can't print as bright; the muted tan can.
  await expect(exp.locator('#printFlagged li')).toHaveCount(1)
  await expect(exp.locator('#printFlagged')).toContainText('#00FF00')
  // Every color has approximate CMYK values, and a CMYK swatch file for InDesign and Illustrator.
  await exp.getByText('Approximate CMYK values').click()
  await expect(exp.locator('.cmyk-values')).toContainText('C 100 M 0 Y 100 K 0')
  const file = page.waitForEvent('download')
  await exp.getByRole('button', { name: 'download CMYK swatches (.ase)' }).click()
  expect((await file).suggestedFilename()).toMatch(/-cmyk\.ase$/)
  void errors
})

test('Share opens the device share sheet with the Mockups link, where there is one', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shared: { url?: string }[] }
    w.shared = []
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { url?: string }) => { w.shared.push(d) } })
  })
  await page.goto('/preview/2F6FB0-E59A3A')
  await page.locator('.pv-actions').getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Share' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: { url?: string }[] }).shared[0]?.url)).toMatch(/\/preview\/2F6FB0-E59A3A$/)
  void errors
})

test('an image shared to the installed app opens in Image', async ({ page, errors, browserName }) => {
  test.skip(!!process.env.BASE_URL, 'changes the cache of the live site test run')
  test.skip(browserName !== 'chromium', 'sharing to an installed web app (Web Share Target) exists only in Chrome on Android')
  await page.goto('/harmony')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  // Another app shares a picture: the system posts it to the share target, as Android does.
  const status = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#C2272D'; ctx.fillRect(0, 0, 40, 40)
    const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/png'))
    const form = new FormData(); form.append('image', new File([blob], 'red.png', { type: 'image/png' }))
    return (await fetch('/share-target', { method: 'POST', body: form })).url
  })
  expect(status).toMatch(/\/image$/)
  await page.goto('/image')
  await expect(page.locator('#imageResults .card').first()).toBeVisible()
  await expect(page.locator('#imageResults .card').first().locator('.chip-hex').first()).toHaveText('#C2272D')
  expect(await page.evaluate(async () => !!(await (await caches.open('swatchbench-share')).match('/shared-image')))).toBe(false)
  void errors
})

test('Export gives the same roles from a palette card as from Mockups', async ({ page, errors }) => {
  // The first color is near-white. Both places keep it out of the brand roles.
  await page.goto('/preview/F7F1E6-2F6FB0-E59A3A')
  await page.locator('#pvSave').click()
  await page.locator('.pv-actions').getByRole('button', { name: 'More' }).click()
  await page.locator('#pvExport').click()
  const fromMockups = await page.locator('#exportDialog textarea').inputValue()
  expect(fromMockups).toContain('--secondary: #E59A3A;')
  await page.locator('#exportDialog').getByRole('button', { name: 'Close' }).click()
  await tab(page, 'Saved')
  await page.locator('#savedCards .card').first().getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Export' }).click()
  await expect(page.locator('#exportDialog textarea')).toHaveValue(fromMockups)
  void errors
})

test('the share target keeps images only', async ({ page, errors, browserName }) => {
  test.skip(!!process.env.BASE_URL, 'changes the cache of the live site test run')
  test.skip(browserName !== 'chromium', 'sharing to an installed web app (Web Share Target) exists only in Chrome on Android')
  await page.goto('/harmony')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const kept = await page.evaluate(async () => {
    const form = new FormData(); form.append('image', new File(['hello'], 'note.txt', { type: 'text/plain' }))
    await fetch('/share-target', { method: 'POST', body: form })
    return !!(await (await caches.open('swatchbench-share')).match('/shared-image'))
  })
  expect(kept).toBe(false)
  void errors
})

test('an address that names no page opens Home and says so', async ({ page, errors }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('region', { name: 'Home' })).toBeVisible()
  await expect(page.locator('.toast')).toContainText("There's no page at that address")
  expect(new URL(page.url()).pathname).toBe('/')
  void errors
})

test('for print: CMYK values, As printed in Mockups, and print-safe Mood palettes', async ({ page, errors }) => {
  await page.goto('/harmony')
  await expect(page.locator('#baseValues')).toContainText('C 73 M 37 Y 0 K 31')
  // As printed: the mockup's background turns to paper tone; the contrast check stays on screen colors.
  await page.goto('/preview/00FF00-2F6FB0')
  const bg = () => page.locator('#site').evaluate(el => getComputedStyle(el).getPropertyValue('--s-bg').trim())
  const before = await bg()
  await page.getByLabel('As printed').check()
  expect(await bg()).not.toBe(before)
  // Print-safe Mood palettes only use printable colors.
  await page.goto('/mood')
  await page.getByRole('radio', { name: /Energetic/ }).click()
  const chips = page.locator('#moodCards .card .chip-hex')
  await expect(chips.first()).toBeVisible()
  const screen = await chips.allTextContents()
  await page.getByLabel('Print-safe colors').check()
  // Energetic's bright colors don't all print: some palettes change, toward duller versions.
  await expect.poll(async () => (await chips.allTextContents()).join()).not.toBe(screen.join())
  void errors
})

test('Home: starter palettes filter by kind and open in Mockups', async ({ page, errors }) => {
  await page.goto('/')
  const grid = page.locator('.starter-grid')
  await expect(grid.locator('.starter')).toHaveCount(14)
  await page.getByRole('group', { name: 'Kind of palette' }).getByRole('button', { name: 'Print' }).click()
  await expect(grid.locator('.starter')).toHaveCount(3)
  await grid.getByRole('button', { name: /^Kraft/ }).click()
  await expect(page.locator('#panel-preview')).toBeVisible()
  await expect(page).toHaveURL(/\/preview\/A23E2B-2E4E5E-D9C5A0-8C6A4F/)
  // Starters pass every contrast check: no Fix all to press.
  await expect(page.locator('#contrastTable')).toBeVisible()
  await expect(page.locator('#fixAll')).toHaveCount(0)
  void errors
})

test('search reaches the newer tools, starter palettes, and pages, even in tabs still loading', async ({ page, errors }) => {
  await page.goto('/')
  const open = async (q: string) => {
    await page.locator('header').getByRole('button', { name: /Search/ }).click()
    await page.getByRole('combobox', { name: 'Search colors, tools, and theory' }).fill(q)
  }
  // Mockups hasn't loaded yet on this visit: search still lands on the checkbox.
  await open('as printed')
  await page.getByRole('option', { name: /^As printed/ }).click()
  await expect(page.locator('#pvAsPrinted')).toBeFocused()
  await open('kraft')
  await page.getByRole('option', { name: /Palette: Kraft/ }).click()
  await expect(page).toHaveURL(/\/preview\/A23E2B-2E4E5E-D9C5A0-8C6A4F/)
  await open('gradient')
  await expect(page.getByRole('option', { name: /^Gradient/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await open('privacy')
  await page.getByRole('option', { name: /^Privacy/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
  void errors
})

test('importing a swatch file can be undone', async ({ page, errors }) => {
  await page.goto('/saved')
  const gpl = 'GIMP Palette\nName: Undo me\n#\n 34 139  34\tforest\n210 180 140\ttan\n'
  await page.getByLabel('Swatch file').setInputFiles({ name: 'undo.gpl', mimeType: 'text/plain', buffer: Buffer.from(gpl) })
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('#savedCards .card')).toHaveCount(0)
  await page.locator('#tab-saved h1').click()
  await page.keyboard.press('Control+Shift+Z')
  await expect(page.locator('#savedCards .card')).toHaveCount(1)
  void errors
})
