import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDb } from './db.ts'
import { setupDb } from './seed.ts'
import { memoryDb } from './testing.ts'

const count = async (db: Awaited<ReturnType<typeof memoryDb>>, sql: string) =>
  (await db.query<{ n: number }>(sql))[0]!.n

test('setup is repeatable and loads the real list', async () => {
  const db = await memoryDb(); await setupDb(db); await setupDb(db)
  expect((await db.query('select id from facility')).length).toBe(65)
  expect((await db.query('select id from item')).length).toBe(8)
  expect((await db.query("select id from facility where name ilike '%jere%'")).length).toBe(0)
})

test('flagged locations are marked approximate', async () => {
  const db = await memoryDb(); await setupDb(db)
  const flag = async (id: string) =>
    (await db.query<{ a: boolean }>('select location_approximate as a from facility where id = $1', [id]))[0]!.a
  expect(await flag('SN_214265E763')).toBe(true)
  expect(await flag('SN_53F204432A')).toBe(false)
})

test('setup never creates stock reports', async () => {
  const db = await memoryDb(); await setupDb(db)
  expect(await count(db, 'select count(*)::int as n from stock_report')).toBe(0)
})

test('items come back as { id, name }', async () => {
  const db = await memoryDb(); await setupDb(db)
  const items = await db.query('select id, display_name as name from item order by id limit 1')
  expect(items[0]).toEqual({ id: 'amoxicillin', name: 'Amoxicillin' })
})

describe('local database folder', () => {
  let dir: string
  const saved = { ...process.env }
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'salif-')) })
  afterEach(() => { process.env = { ...saved }; rmSync(dir, { recursive: true, force: true }) })

  test('openDb stays local unless told otherwise', async () => {
    process.env.REMOTE_DATABASE_URL = 'postgres://nobody:none@203.0.113.1:5432/x'
    process.env.DATABASE_URL = 'postgres://nobody:none@203.0.113.1:5432/x'
    delete process.env.SALIF_LIVE
    const db = await openDb({ dataDir: dir })
    try {
      expect(await count(db, 'select 1::int as n')).toBe(1)
    } finally { await db.close() }
  })

  test('a second open of the same local folder is refused', async () => {
    const first = await openDb({ dataDir: dir })
    try {
      await expect(openDb({ dataDir: dir })).rejects.toThrow(/already open/)
    } finally { await first.close() }
    const again = await openDb({ dataDir: dir })
    await again.close()
  })

  test('live mode without DATABASE_URL refuses to start', async () => {
    process.env.SALIF_LIVE = '1'
    delete process.env.DATABASE_URL
    await expect(openDb({ dataDir: dir })).rejects.toThrow(/DATABASE_URL/)
  })
})

test('counts come back as numbers', async () => {
  const db = await memoryDb(); await setupDb(db)
  expect(typeof (await db.query<{ n: unknown }>('select count(*)::int as n from item'))[0]!.n).toBe('number')
})

test('hiding a clinic that has reports is reported', async () => {
  const db = await memoryDb(); await setupDb(db)
  await db.query(
    "insert into stock_report (facility_id, item_id, state, reported_at, source) values ('SN_214265E763', 'oxytocin', 'out', now(), 'phone_reported')")
  const hide = { hide: [{ id: 'SN_214265E763', reason: 'test' }] }
  await expect(setupDb(db, hide)).rejects.toThrow(/SN_214265E763.*Nothing was changed/s)
  const hidden = async () => (await db.query<{ h: boolean }>("select hidden as h from facility where id = 'SN_214265E763'"))[0]!.h
  expect(await hidden()).toBe(false)
  expect((await setupDb(db, hide, { allowHiddenReports: true })).hiddenWithReports).toEqual(['SN_214265E763'])
  expect(await hidden()).toBe(true)
})

test('an override hides, and removing it unhides', async () => {
  const db = await memoryDb(); await setupDb(db)
  const hidden = async () =>
    (await db.query<{ h: boolean }>("select hidden as h from facility where id = 'SN_53F204432A'"))[0]!.h
  await setupDb(db, { hide: [{ id: 'SN_53F204432A', reason: 'test' }] })
  expect(await hidden()).toBe(true)
  await setupDb(db, { hide: [] })
  expect(await hidden()).toBe(false)
})

test('an override naming an unknown clinic stops setup', async () => {
  const db = await memoryDb()
  await expect(setupDb(db, { hide: [{ id: 'NOPE', reason: 'typo' }] })).rejects.toThrow(/NOPE/)
})
