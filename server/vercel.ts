// Helpers for the single Vercel Function (api/index.ts). vercel.json rewrites /api/<path> to /api?__path=<path>,
// so the function can always recover the route, whether or not the platform keeps the original URL.

export function restorePath(req: Request): Request {
  const url = new URL(req.url)
  const path = url.searchParams.get('__path')
  if (path === null) return req
  url.searchParams.delete('__path')
  const clean = path.split('/').filter((s) => s && s !== '.' && s !== '..').join('/')
  url.pathname = `/api/${clean}`
  return new Request(url, req)
}

/**
 * Which database the function may use. Live needs SALIF_LIVE=1 and DATABASE_URL; the demo site
 * (SALIF_DEMO=1) builds its own in memory and refuses to run anywhere a live database is configured.
 */
export function whichDatabase(env: Record<string, string | undefined>): 'live' | 'demo' | 'local' {
  if (env.SALIF_DEMO === '1') {
    if (env.SALIF_LIVE || env.DATABASE_URL) throw new Error('The demo site must not have SALIF_LIVE or DATABASE_URL set: demo data never goes near the live database.')
    return 'demo'
  }
  if (env.SALIF_LIVE === '1' && env.DATABASE_URL) return 'live'
  if (env.VERCEL) throw new Error('SALIF_LIVE=1 and DATABASE_URL are not set in the Vercel project')
  return 'local'
}

export const clientIp = (req: Request): string =>
  (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown'
