import { closeSync, mkdirSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs'
import { join, resolve } from 'node:path'
import pg from 'pg'

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
  exec(sql: string): Promise<void>
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>
  close(): Promise<void>
}

// int8 (count, bigserial) arrives as a string from pg and as a bigint from PGlite: make both numbers.
pg.types.setTypeParser(20, Number)
const normalise = <T>(rows: Record<string, unknown>[]): T[] => {
  for (const row of rows) for (const k in row) if (typeof row[k] === 'bigint') row[k] = Number(row[k])
  return rows as T[]
}

export interface OpenOptions { remote?: boolean; dataDir?: string }

/** Picks the database. Local work can only reach a live database deliberately. */
export async function openDb(opts: OpenOptions = {}): Promise<Db> {
  const env = process.env
  if (env.SALIF_LIVE === '1') {
    if (!env.DATABASE_URL) throw new Error('SALIF_LIVE=1 but DATABASE_URL is not set.')
    return pgDb(env.DATABASE_URL)
  }
  if (opts.remote) {
    if (!env.REMOTE_DATABASE_URL) throw new Error('--remote needs REMOTE_DATABASE_URL in .env.')
    return pgDb(env.REMOTE_DATABASE_URL)
  }
  const dir = opts.dataDir ?? (env.SALIF_DEMO === '1' ? '.data-demo' : '.data')
  return pgliteDb(resolve(dir))
}

export function databaseHost(url: string): string {
  try { return new URL(url).host } catch { return '(unreadable URL)' }
}

/**
 * Neon closes idle connections and suspends compute. pg reports that as an 'error' on the pool; with no
 * listener Node would crash the function, so log it and let the pool open a fresh connection next time.
 */
export function makePool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 1, idleTimeoutMillis: 10_000 })
  pool.on('error', (e) => console.error('Database connection dropped:', e.message))
  return pool
}

function pgDb(connectionString: string): Db {
  const pool = makePool(connectionString)
  const wrap = (q: { query: pg.Pool['query'] }): Omit<Db, 'tx' | 'close'> => ({
    query: async <T>(sql: string, params?: unknown[]) => normalise<T>((await q.query(sql, params)).rows),
    exec: async (sql: string) => { await q.query(sql) },
  })
  return {
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const inner: Db = { ...wrap(client as unknown as { query: pg.Pool['query'] }), tx: (f) => f(inner), close: async () => {} }
        const out = await fn(inner)
        await client.query('commit')
        return out
      } catch (e) {
        await client.query('rollback')
        throw e
      } finally { client.release() }
    },
    close: () => pool.end(),
  }
}

/** PGlite allows one process per folder, so a lock file refuses a second opener. */
async function pgliteDb(dir: string | null): Promise<Db> {
  let release = () => {}
  if (dir) {
    mkdirSync(dir, { recursive: true })
    release = takeLock(join(dir, 'salif.lock'))
  }
  try {
    const { PGlite } = await import('@electric-sql/pglite')
    const lite = dir ? await PGlite.create(dir) : await PGlite.create()
    return fromPglite(lite, async () => { await lite.close(); release() })
  } catch (e) { release(); throw e }
}

type Lite = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>
  exec: (sql: string) => Promise<unknown>
  transaction: <T>(fn: (tx: Omit<Lite, 'transaction'>) => Promise<T>) => Promise<T>
}

function fromPglite(lite: Lite, close: () => Promise<void>): Db {
  const wrap = (q: Omit<Lite, 'transaction'>): Omit<Db, 'tx' | 'close'> => ({
    query: async <T>(sql: string, params?: unknown[]) => normalise<T>((await q.query(sql, params)).rows as Record<string, unknown>[]),
    exec: async (sql: string) => { await q.exec(sql) },
  })
  const db: Db = {
    ...wrap(lite),
    tx: (fn) => lite.transaction((t) => {
      const inner: Db = { ...wrap(t), tx: (f) => f(inner), close: async () => {} }
      return fn(inner)
    }),
    close,
  }
  return db
}

/** An in-memory PGlite database, for tests and the demo. */
export const inMemoryDb = () => pgliteDb(null)

function takeLock(path: string): () => void {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(path, 'wx')
      writeSync(fd, String(process.pid))
      closeSync(fd)
      return () => rmSync(path, { force: true })
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      const pid = Number(readFileSync(path, 'utf8'))
      if (isAlive(pid)) {
        throw new Error(`The local database in ${path.replace(/salif\.lock$/, '')} is already open in another process (pid ${pid}). Stop it first.`)
      }
      rmSync(path, { force: true }) // left behind by a crash
    }
  }
  throw new Error(`Could not lock ${path}.`)
}

function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM' }
}
