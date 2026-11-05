// Fails the build when spacing drifts off the token scale (Design Guide ch. 6, "Back the
// tokens with a check that fails the build"). Spacing in src/styles.css must use the tokens
// defined in :root, and components must not set spacing in inline styles.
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
  console.error(`Spacing token check failed (${problems.length}):\n` + problems.join('\n'))
  process.exit(1)
}
console.log('Spacing token check passed.')
