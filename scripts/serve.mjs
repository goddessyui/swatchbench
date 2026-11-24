// Serves dist/ with the same response headers vercel.json gives the live site, so end-to-end
// tests run under the real Content Security Policy. Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const port = Number(process.argv[2] || 4173)
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain',
}
// Vercel source patterns here are simple "/prefix/(.*)" globs.
const matches = (source, path) => new RegExp('^' + source.replace(/\(\.\*\)/g, '.*') + '$').test(path)

// This server speaks plain HTTP on localhost. "upgrade-insecure-requests" would send every file
// request to https://localhost, which nothing serves: Chrome exempts localhost, WebKit doesn't.
// The live site is HTTPS-only, so there the directive changes nothing; it's dropped here alone.
const localValue = h => h.key === 'Content-Security-Policy' ? h.value.replace(/;\s*upgrade-insecure-requests/, '') : h.value

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  for (const rule of vercel.headers) if (matches(rule.source, path)) for (const h of rule.headers) res.setHeader(h.key, localValue(h))
  let file = normalize(join(root, path))
  if (!file.startsWith(root)) { res.writeHead(403).end(); return }
  // As Vercel does: the file if there is one, else the first rewrite that matches (vercel.json).
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html') }
  catch {
    const rw = (vercel.rewrites ?? []).find(r => new RegExp('^' + r.source + '$').test(path))
    file = join(root, rw ? rw.destination : 'index.html')
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end('Not found') }
}).listen(port, () => console.log(`serving dist on http://localhost:${port}`))
