// Fails the build when spacing or type drifts off the token scale (Design Guide ch. 6, "Back the
// tokens with a check that fails the build"). Spacing in src/styles.css must use the tokens
// defined in :root, and components must not set spacing in inline styles. Font sizes must use
// the --text-* tokens (also inside the font shorthand) everywhere except the Preview sample site.
// Allowed raw values: 0, 1px (border compensation inside calc()) and em (list indents that
// should follow the font size).
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const problems = []

const css = readFileSync('src/styles.css', 'utf8')
const SPACING = /^\s*(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:/
css.split('\n').forEach((line, i) => {
  for (const decl of line.split(/[;{}]/)) {
    if (!SPACING.test(decl)) continue
    const raw = decl.match(/(?<![\w.-])\d*\.?\d+(px|rem)\b/g)?.filter(v => v !== '1px')
    if (raw?.length) problems.push(`src/styles.css:${i + 1}  ${decl.trim()}  →  use a spacing token, not ${raw.join(', ')}`)
  }
})

// Type sizes (spec §2): every font-size outside the Preview sample site uses one of the five
// --text-* tokens (or --text-signature, which sizes the decorative footer wordmark and nothing else). The sample site stands in for someone else's brand and keeps its own sizes.
const TYPE_TOKEN = /^(var\(--text-(hero|title|heading|body|ui|mono|signature)\)|inherit)$/
let inSiteSection = false, inSiteMedia = false
css.split('\n').forEach((line, i) => {
  if (line.startsWith('/* ========== Preview: the mock site')) inSiteSection = true
  else if (line.startsWith('/* ==========')) { inSiteSection = false; inSiteMedia = false }
  // Exempt: from "/* Mock site" to the closing "}" of its @media block.
  if (line.includes('/* Mock site')) inSiteMedia = true
  else if (inSiteMedia && line.trimEnd() === '}') inSiteMedia = false
  if (inSiteSection || inSiteMedia) return
  for (const decl of line.split(/[;{}]/)) {
    const m = decl.match(/^\s*font-size\s*:\s*(.+?)\s*$/)
    if (m && !TYPE_TOKEN.test(m[1])) problems.push(`src/styles.css:${i + 1}  ${decl.trim()}  →  use a --text-* token`)
    const f = decl.match(/^\s*font\s*:\s*(.+?)\s*$/)
    if (f && f[1] !== 'inherit' && !/(^|\s)var\(--text-(title|heading|body|ui|mono)\)(\/\S+)?(\s|$)/.test(f[1]))
      problems.push(`src/styles.css:${i + 1}  ${decl.trim()}  →  font shorthand must use a --text-* size token`)
  }
})

const walk = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []
})
const INLINE = /style=\{\{[^}]*\b(margin|padding|gap|rowGap|columnGap)\w*\s*:/
for (const file of walk('src')) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (INLINE.test(line)) problems.push(`${file}:${i + 1}  inline spacing style  →  use a class with a spacing token`)
  })
}

if (problems.length) {
  console.error(`Token check failed (${problems.length}):\n` + problems.join('\n'))
  process.exit(1)
}
console.log('Token check passed: spacing and font sizes.')
