// Local entry point: serves the API with Node's own http server. Vercel uses api/index.ts instead.
import { createServer, type IncomingMessage } from 'node:http'
import { gzipSync } from 'node:zlib'
import { createApp, fail } from './app.ts'
import { openDb } from './db.ts'
import { whichDatabase } from './vercel.ts'

// --demo serves .data-demo/ (filled by scripts/demo.ts) and marks every screen as demo data.
if (process.argv.includes('--demo')) process.env.SALIF_DEMO = '1'
try { process.loadEnvFile('.env') } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
whichDatabase(process.env) // throws if demo mode would be served from the live database

const MAX_BODY = 10 * 1024
const port = Number(process.env.PORT ?? 3000)
const db = await openDb()
const app = createApp({ db, demo: process.env.SALIF_DEMO === '1' })

async function readBody(req: IncomingMessage): Promise<Buffer | 'too_large'> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > MAX_BODY) return 'too_large'
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks)
}

const server = createServer(async (req, res) => {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0]?.trim()
  const ip = forwarded || req.socket.remoteAddress || 'unknown'
  let response: Response
  const body = req.method === 'GET' || req.method === 'HEAD' ? null : await readBody(req)
  if (body === 'too_large') response = fail('too_large')
  else {
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
    response = await app(new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers, body: body ? new Uint8Array(body) : null }), { ip })
  }

  let out = Buffer.from(await response.arrayBuffer())
  const head: Record<string, string> = Object.fromEntries(response.headers)
  if (out.length > 1024 && /gzip/.test(String(req.headers['accept-encoding'])) && /json/.test(head['content-type'] ?? '')) {
    out = gzipSync(out)
    head['content-encoding'] = 'gzip'
    head['vary'] = 'accept-encoding'
  }
  head['content-length'] = String(out.length)
  res.writeHead(response.status, head).end(req.method === 'HEAD' ? undefined : out)
})

server.listen(port, () => console.log(`Salif API on http://localhost:${port}`))
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => server.close(() => db.close().then(() => process.exit(0))))
