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

export const clientIp = (req: Request): string =>
  (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown'
