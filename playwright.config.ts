import { defineConfig, devices } from '@playwright/test'

// Tests run against the production build, served with the live site's security headers.
// Locally they use the installed Chrome; in CI, Playwright's own Chromium.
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
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }) } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) }, grep: /@phone/ },
  ],
  webServer: live ? undefined : {
    command: 'node scripts/serve.mjs 4174',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
  },
})
