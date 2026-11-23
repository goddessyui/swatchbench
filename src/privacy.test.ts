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
      for (const src of sources) expect(["'self'", "'none'", "'script'", 'swatchbench', 'data:', 'blob:'], `${directive}`).toContain(src)
    }
  })

  it('the browser is told the site never asks for camera, microphone, or location, and joins no ad-interest programs', () => {
    const policy = header('Permissions-Policy')
    for (const p of ['camera=()', 'microphone=()', 'geolocation=()', 'browsing-topics=()', 'interest-cohort=()']) expect(policy).toContain(p)
  })

  it('links to other sites say nothing about where the visitor came from', () => {
    expect(header('Referrer-Policy')).toBe('no-referrer')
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

describe('security headers', () => {
  it('scripts, styles, and everything else come from this site only, with no inline code', () => {
    const csp = header('Content-Security-Policy')
    for (const d of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'none'"]) expect(csp).toContain(d)
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|unsafe-hashes|wasm-unsafe-eval/)
  })

  it('HTML built from strings is refused (Trusted Types), so injected markup cannot run', () => {
    const csp = header('Content-Security-Policy')
    expect(csp).toContain("require-trusted-types-for 'script'")
    // One policy, which allows only the service worker's address (src/main.tsx).
    expect(csp).toMatch(/trusted-types swatchbench(;|$)/)
  })

  it('HTTPS always, no framing, no sniffing, and no use by other sites', () => {
    expect(header('Strict-Transport-Security')).toMatch(/max-age=(\d+)/)
    expect(Number(/max-age=(\d+)/.exec(header('Strict-Transport-Security'))![1])).toBeGreaterThanOrEqual(31536000)
    expect(header('X-Frame-Options')).toBe('DENY')
    expect(header('X-Content-Type-Options')).toBe('nosniff')
    expect(header('Cross-Origin-Opener-Policy')).toBe('same-origin')
    expect(header('Cross-Origin-Resource-Policy')).toBe('same-origin')
  })

  it("the app never builds HTML from strings or runs strings as code", () => {
    const files = execSync('git ls-files src', { encoding: 'utf8' }).split('\n').filter(f => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f))
    const risky = /\.innerHTML\s*=|outerHTML\s*=|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write|\beval\(|new Function\(/
    expect(files.filter(f => risky.test(readFileSync(f, 'utf8')))).toEqual([])
  })

  it('links that open a new tab cannot reach back into this one', () => {
    const files = execSync('git ls-files src', { encoding: 'utf8' }).split('\n').filter(f => f.endsWith('.tsx'))
    const unsafe = files.filter(f => readFileSync(f, 'utf8').split('\n').some(l => /target="_blank"/.test(l) && !/rel="[^"]*no(?:referrer|opener)/.test(l)))
    expect(unsafe).toEqual([])
  })

  it('security.txt says how to report a problem and has not expired', () => {
    const txt = readFileSync('public/.well-known/security.txt', 'utf8')
    expect(txt).toMatch(/^Contact: https:\/\//m)
    const expires = new Date(/^Expires: (.+)$/m.exec(txt)![1])
    expect(expires.getTime(), 'renew public/.well-known/security.txt').toBeGreaterThan(Date.now() + 30 * 864e5)
  })
})
