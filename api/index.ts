// The whole API as one Vercel Function. Locally, server/index.ts serves the same app with Node.
import { createApp, fail, type App } from '../server/app.ts'
import { openDb } from '../server/db.ts'
import { clientIp, restorePath } from '../server/vercel.ts'

let app: Promise<App> | undefined

function getApp(): Promise<App> {
  // On Vercel the only database is the live one; without SALIF_LIVE=1 the local file database would be used.
  if (process.env.VERCEL && process.env.SALIF_LIVE !== '1') return Promise.reject(new Error('SALIF_LIVE=1 is not set in the Vercel project'))
  return (app ??= openDb().then((db) => createApp({ db })))
}

export default {
  async fetch(req: Request): Promise<Response> {
    try {
      return await (await getApp())(restorePath(req), { ip: clientIp(req) })
    } catch (e) {
      app = undefined
      console.error('API start-up failed:', e instanceof Error ? e.message : e)
      return fail('server_error')
    }
  },
}
