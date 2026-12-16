import { apiError, type ApiErrorCode } from '../shared/copy.ts'
import type { Db } from './db.ts'
import { ApiFail, forgetOldAttempts, submitReport } from './reports.ts'
import { getStatuses, listFacilities, listItems, NotFound } from './status.ts'
import { ussdReply } from './ussd.ts'
import { ussdText } from '../shared/copy.ts'

export interface AppDeps { db: Db; now?: () => Date; demo?: boolean }
export type App = (req: Request, ctx: { ip: string }) => Promise<Response>

const MAX_BODY = 10 * 1024
const STATUS: Record<ApiErrorCode, number> = {
  unknown_facility: 404, unknown_item: 404, not_found: 404, method_not_allowed: 405, too_large: 413,
  invalid_report: 400, bad_code: 401, too_many: 429, server_error: 500,
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export const fail = (code: ApiErrorCode) => json({ error: { code, message: apiError[code] } }, STATUS[code])

async function readText(req: Request): Promise<string> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) throw new ApiFail('too_large')
  const text = await req.text()
  if (text.length > MAX_BODY) throw new ApiFail('too_large')
  return text
}

async function readJson(req: Request): Promise<unknown> {
  const text = await readText(req)
  try { return JSON.parse(text) } catch { throw new ApiFail('invalid_report') }
}

type Handler = (req: Request, url: URL, ctx: { ip: string }) => Promise<Response>

export function createApp({ db, now = () => new Date(), demo = false }: AppDeps): App {
  // Old code checks are also cleared on reads (at most every 10 minutes), so addresses don't outlive 24 hours on a quiet site.
  let lastSweep = -Infinity
  const sweep = async (t: Date) => {
    if (t.getTime() - lastSweep < 10 * 60_000) return
    lastSweep = t.getTime()
    await forgetOldAttempts(db, t)
  }
  const routes: Record<string, { GET?: Handler; POST?: Handler }> = {
    '/api/health': { GET: async () => json({ ok: true }) },
    '/api/facilities': {
      GET: async () => {
        const [facilities, items] = await Promise.all([listFacilities(db), listItems(db)])
        return json({ generated_at: now().toISOString(), facilities, items, ...(demo ? { demo: true } : {}) })
      },
    },
    '/api/status': {
      GET: async (_req, url) => {
        const t = now()
        await sweep(t)
        const q = { facility: url.searchParams.get('facility') || undefined, item: url.searchParams.get('item') || undefined }
        return json({ generated_at: t.toISOString(), statuses: await getStatuses(db, q, t) })
      },
    },
    '/api/ussd': {
      // Africa's Talking posts sessionId, serviceCode, phoneNumber and text. Only text is read; nothing is stored.
      POST: async (req) => {
        let reply: string
        try {
          const text = new URLSearchParams(await readText(req)).get('text') ?? ''
          reply = await ussdReply(db, text.slice(0, 200), now())
        } catch (e) {
          if (e instanceof ApiFail) return fail(e.code)
          console.error('USSD failed:', e instanceof Error ? e.message : e)
          reply = `END ${ussdText.failed}`
        }
        return new Response(reply, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
      },
    },
    '/api/reports': {
      POST: async (req, _url, ctx) => json(await submitReport(db, await readJson(req), { ip: ctx.ip, now: now() }), 201),
    },
  }

  return async (req, ctx) => {
    const url = new URL(req.url)
    const route = routes[url.pathname.replace(/\/+$/, '')]
    if (!route) return fail('not_found')
    const handler = req.method === 'HEAD' ? route.GET : route[req.method as 'GET' | 'POST']
    if (!handler) return fail('method_not_allowed')
    try {
      return await handler(req, url, ctx)
    } catch (e) {
      if (e instanceof NotFound || e instanceof ApiFail) return fail(e.code)
      console.error(`${req.method} ${url.pathname} failed:`, e instanceof Error ? e.message : e)
      return fail('server_error')
    }
  }
}
