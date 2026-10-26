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

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  for (const rule of vercel.headers) if (matches(rule.source, path)) for (const h of rule.headers) res.setHeader(h.key, h.value)
  let file = normalize(join(root, path))
  if (!file.startsWith(root)) { res.writeHead(403).end(); return }
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html') } catch { file = join(root, 'index.html') }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end('Not found') }
}).listen(port, () => console.log(`serving dist on http://localhost:${port}`))
