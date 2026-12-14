import { apiError, type ApiErrorCode } from '../shared/copy.ts'
import type { Db } from './db.ts'
import { getStatuses, listFacilities, listItems, NotFound } from './status.ts'

export interface AppDeps { db: Db; now?: () => Date }
export type App = (req: Request, ctx: { ip: string }) => Promise<Response>

const STATUS: Record<ApiErrorCode, number> = {
  unknown_facility: 404, unknown_item: 404, not_found: 404, method_not_allowed: 405, too_large: 413, server_error: 500,
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export const fail = (code: ApiErrorCode) => json({ error: { code, message: apiError[code] } }, STATUS[code])

export function createApp({ db, now = () => new Date() }: AppDeps): App {
  const routes: Record<string, (url: URL) => Promise<Response>> = {
    '/api/health': async () => json({ ok: true }),
    '/api/facilities': async () => {
      const [facilities, items] = await Promise.all([listFacilities(db), listItems(db)])
      return json({ generated_at: now().toISOString(), facilities, items })
    },
    '/api/status': async (url) => {
      const t = now()
      const q = { facility: url.searchParams.get('facility') || undefined, item: url.searchParams.get('item') || undefined }
      return json({ generated_at: t.toISOString(), statuses: await getStatuses(db, q, t) })
    },
  }

  return async (req) => {
    const url = new URL(req.url)
    const route = routes[url.pathname.replace(/\/+$/, '')]
    if (!route) return fail('not_found')
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail('method_not_allowed')
    try {
      return await route(url)
    } catch (e) {
      if (e instanceof NotFound) return fail(e.code)
      console.error(`${req.method} ${url.pathname} failed:`, e instanceof Error ? e.message : e)
      return fail('server_error')
    }
  }
}
