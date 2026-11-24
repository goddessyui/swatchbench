// Fails lint when code is left unused: exports no other file imports, source files nothing
// imports, packages nothing uses, and CSS classes, keyframes, or custom properties the app never
// uses. TypeScript already rejects unused variables and parameters (tsconfig.app.json).
// Run by `npm run lint`. Reads only Git-tracked files, so commit a new file before checking it.
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

const tracked = execSync('git ls-files src e2e scripts index.html vite.config.ts playwright.config.ts', { encoding: 'utf8' })
  .split('\n').filter(f => /\.(tsx?|mjs|js|html)$/.test(f))
const text = Object.fromEntries(tracked.map(f => [f, readFileSync(f, 'utf8')]))
const problems = []
const isSource = f => f.startsWith('src/') && /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f) && !f.includes('/generated/')

// Exports: each must be used by another file (tests count). One used only in its own file
// shouldn't be exported.
for (const f of tracked.filter(isSource)) {
  const src = text[f]
  const names = new Set()
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class|interface|type|enum)\s+(\w+)/g)) names.add(m[1])
  for (const m of src.matchAll(/export\s*(?:type\s*)?\{([^}]+)\}/g)) for (const n of m[1].split(',')) { const k = n.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop(); if (k) names.add(k) }
  for (const n of names) {
    const re = new RegExp('\\b' + n + '\\b')
    if (!tracked.some(o => o !== f && re.test(text[o]))) problems.push(`${f}: "${n}" is exported but no other file uses it (drop the export, or delete it if unused)`)
  }
}

// Files: every source file except the entry point is imported somewhere.
// Entry points: main.tsx (the app) and entry-home.tsx (the build-time Home screen, package.json postbuild).
for (const f of tracked.filter(isSource).filter(f => f !== 'src/main.tsx' && f !== 'src/entry-home.tsx')) {
  const base = f.split('/').pop().replace(/\.tsx?$/, '')
  if (!tracked.some(o => o !== f && new RegExp(`['"][./\\w-]*/${base}['"]`).test(text[o]))) problems.push(`${f}: nothing imports this file`)
}

// Packages: each is referenced somewhere. TypeScript and type packages are used by the compiler.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const everywhere = Object.values(text).join('\n') + JSON.stringify(pkg.scripts)
for (const p of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
  if (p === 'typescript' || p.startsWith('@types/')) continue
  if (!everywhere.includes(p)) problems.push(`package.json: "${p}" is installed but nothing uses it`)
}

// CSS: classes, keyframes, and custom properties the app uses.
const css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const appCode = tracked.filter(f => (isSource(f) || f === 'index.html')).map(f => text[f]).join('\n')
const words = new Set(appCode.match(/[A-Za-z][\w-]*/g))
for (const c of new Set([...css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map(m => m[1]))) {
  if (!words.has(c)) problems.push(`src/styles.css: class ".${c}" isn't used by the app`)
}
for (const k of [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1])) {
  if (!new RegExp(`animation(?:-name)?:[^;]*\\b${k}\\b`).test(css)) problems.push(`src/styles.css: @keyframes ${k} isn't used`)
}
const read = new Set([...(css + appCode).matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))
for (const v of new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))) {
  if (!read.has(v) && !appCode.includes(`'${v}'`) && !appCode.includes(`"${v}"`)) problems.push(`src/styles.css: ${v} is set but never read`)
}

if (problems.length) {
  console.error(`Unused code (${problems.length}):\n` + problems.join('\n'))
  process.exit(1)
}
console.log('Unused-code check passed: exports, files, packages, and CSS.')
