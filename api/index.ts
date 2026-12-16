// The whole API as one Vercel Function. Locally, server/index.ts serves the same app with Node.
import { createApp, fail, type App } from '../server/app.ts'
import { inMemoryDb, openDb } from '../server/db.ts'
import { seedDemo } from '../server/demo.ts'
import { clientIp, restorePath, whichDatabase } from '../server/vercel.ts'

let app: Promise<App> | undefined

function getApp(): Promise<App> {
  // Live: Neon. Demo site: a fresh in-memory database with the test clinics, rebuilt whenever the function starts.
  return (app ??= (async () => {
    if (whichDatabase(process.env) === 'demo') {
      const db = await inMemoryDb()
      await seedDemo(db, new Date())
      return createApp({ db, demo: true })
    }
    return createApp({ db: await openDb() })
  })())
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
