/* Holds the Privacy page's promise in place: no tracking and no other companies. Fails the build
   if the site's security rules let in another address, if the page loads anything from
   elsewhere, or if an analytics or ads package is added. Changing any of this means changing
   the Privacy page first (src/components/InfoPages.tsx). */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
const header = (key: string) => vercel.headers.flatMap((r: { headers: { key: string; value: string }[] }) => r.headers).find((h: { key: string }) => h.key === key)?.value as string

describe('the no-tracking promise', () => {
  it('the security rules allow this site only', () => {
    const csp = header('Content-Security-Policy')
    expect(csp).toBeTruthy()
    for (const directive of csp.split(';').map(d => d.trim()).filter(Boolean)) {
      const [, ...sources] = directive.split(/\s+/)
      for (const src of sources) expect(["'self'", "'none'", 'data:', 'blob:'], `${directive}`).toContain(src)
    }
  })

  it('the browser is told the site never asks for camera, microphone, or location', () => {
    const policy = header('Permissions-Policy')
    for (const p of ['camera=()', 'microphone=()', 'geolocation=()']) expect(policy).toContain(p)
  })

  it('the page loads nothing from other sites', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).not.toMatch(/<script[^>]+src=["']https?:/i)
    expect(html).not.toMatch(/<link[^>]+rel=["'](?:stylesheet|preload|preconnect|dns-prefetch|modulepreload)["'][^>]+href=["']https?:/i)
  })

  it('no analytics, tracking, or ads packages', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    const banned = /analytics|speed-insights|gtag|google-tag|tagmanager|segment|mixpanel|amplitude|posthog|hotjar|sentry|datadog|plausible|umami|fathom|matomo|adsense|ads?-|-ads?$|clarity|facebook|meta-pixel|tiktok/i
    expect(names.filter(n => banned.test(n))).toEqual([])
  })

  it("no tracking code in the app's own source", () => {
    const files = execSync('git ls-files src public index.html', { encoding: 'utf8' }).split('\n').filter(f => /\.(tsx?|js|mjs|html)$/.test(f) && !f.endsWith('privacy.test.ts'))
    const tracker = /googletagmanager|google-analytics|gtag\(|_vercel\/insights|_vercel\/speed-insights|plausible\.io|doubleclick|adsbygoogle|navigator\.sendBeacon|document\.cookie\s*=/
    expect(files.filter(f => tracker.test(readFileSync(f, 'utf8')))).toEqual([])
  })
})
