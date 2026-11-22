// Writes dist/facts.json after each build, so the live site publishes its own numbers at
// https://swatchbench.vercel.app/facts.json. The IT portfolio's `npm run sync:swatchbench`
// reads it to keep the Swatchbench case study current (version, test counts, size).
// Counting tests only lists them, it doesn't run them, so it's quick and needs no browser.
// If a count fails, it's written as null and the build still succeeds.
import { execSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

const run = (cmd) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })

function count(label, cmd, pick) {
  try { return pick(JSON.parse(run(cmd))) } catch { console.warn(`facts: couldn't count ${label}`); return null }
}

const unitTests = count('unit tests', 'npx vitest list --json', (list) => list.length)
const browserTests = count('browser tests', 'npx playwright test --list --reporter=json', (report) => {
  let n = 0
  const walk = (suite) => { (suite.suites ?? []).forEach(walk); (suite.specs ?? []).forEach((spec) => { n += spec.tests.length }) }
  report.suites.forEach(walk)
  return n
})

// Compressed JavaScript the browser downloads (gzip, the way the portfolio has always quoted it).
const assets = join('dist', 'assets')
const jsBytes = readdirSync(assets).filter((f) => f.endsWith('.js'))
  .reduce((sum, f) => sum + gzipSync(readFileSync(join(assets, f))).length, 0)

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const facts = { version, updated: new Date().toISOString().slice(0, 10), unitTests, browserTests, jsKB: Math.round(jsBytes / 1024) }
writeFileSync(join('dist', 'facts.json'), JSON.stringify(facts, null, 2) + '\n')
console.log('facts:', JSON.stringify(facts))
