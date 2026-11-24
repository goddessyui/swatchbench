import { defineConfig, devices } from '@playwright/test'

// Tests run against the production build, served with the live site's security headers.
// The Chrome projects use the installed Chrome locally and Playwright's own Chromium in CI;
// the WebKit (Safari's engine) and Firefox projects use Playwright's builds everywhere.
// BASE_URL=https://swatchbench.vercel.app npm run test:e2e runs the same tests against the live site.
const live = process.env.BASE_URL
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: live || 'http://localhost:4174',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }) } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) }, grep: /@phone/ },
    // Safari's engine (every iPhone and iPad browser, and Safari on Mac) and Firefox. Opt-in while
    // features are still being built: ALL_BROWSERS=1 npm run test:e2e (they run about four times longer).
    ...(process.env.ALL_BROWSERS ? [
      { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /@phone/ },
    ] : []),
  ],
  webServer: live ? undefined : {
    command: 'node scripts/serve.mjs 4174',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
  },
})
