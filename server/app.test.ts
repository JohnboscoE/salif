import type { Db } from './db.ts'
import { createApp } from './app.ts'
import { testDb } from './testing.ts'

const NOW = new Date('2026-12-18T09:00:00Z')
let db: Db
let app: ReturnType<typeof createApp>

const get = async (path: string, init?: RequestInit) => {
  const res = await app(new Request(`http://local${path}`, init), { ip: '127.0.0.1' })
  return { status: res.status, body: await res.json() as any, headers: res.headers }
}
const report = (facility: string, item: string, state: string, at: string) =>
  db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source) values ($1, $2, $3, $4, 'phone_reported')`,
    [facility, item, state, at])

beforeEach(async () => {
  db = await testDb()
  app = createApp({ db, now: () => NOW })
})
afterEach(() => db.close())

test('health', async () => {
  expect(await get('/api/health')).toMatchObject({ status: 200, body: { ok: true } })
})

test('latest report wins', async () => {
  await report('T1', 'oxytocin', 'out', '2026-12-16T10:00:00Z')
  await report('T1', 'oxytocin', 'in_stock', '2026-12-17T10:00:00Z')
  const { body } = await get('/api/status?facility=T1&item=oxytocin')
  expect(body.statuses).toHaveLength(1)
  expect(body.statuses[0]).toMatchObject({ facility_id: 'T1', item_id: 'oxytocin', state: 'in_stock', freshness: 'fresh', reported_at: '2026-12-17T10:00:00.000Z' })
})

test('facility query returns all 8 items', async () => {
  await report('T1', 'oxytocin', 'in_stock', '2026-12-17T10:00:00Z')
  const { body } = await get('/api/status?facility=T1')
  expect(body.statuses).toHaveLength(8)
  expect(body.statuses.map((s: any) => s.item_id)[0]).toBe('oxytocin')
  expect(body.statuses.filter((s: any) => s.text === 'No report yet')).toHaveLength(7)
  expect(body.generated_at).toBe(NOW.toISOString())
})

test('query without facility omits empty pairs', async () => {
  await report('T2', 'paracetamol', 'low', '2026-12-14T10:00:00Z')
  const { body } = await get('/api/status')
  expect(body.statuses).toHaveLength(1)
  expect(body.statuses[0]).toMatchObject({ facility_id: 'T2', item_id: 'paracetamol', freshness: 'stale' })
})

test('unknown facility or item → 404', async () => {
  expect(await get('/api/status?facility=NOPE')).toMatchObject({ status: 404, body: { error: { code: 'unknown_facility' } } })
  expect(await get('/api/status?item=nope')).toMatchObject({ status: 404, body: { error: { code: 'unknown_item' } } })
})

test('hidden facilities are absent from both endpoints', async () => {
  await report('T2', 'oxytocin', 'in_stock', '2026-12-17T10:00:00Z')
  await db.query(`update facility set hidden = true where id = 'T2'`)
  const f = await get('/api/facilities')
  expect(f.body.facilities.map((x: any) => x.id)).toEqual(['T1'])
  expect((await get('/api/status')).body.statuses).toEqual([])
  expect((await get('/api/status?facility=T2')).status).toBe(404)
})

test('facilities response exposes only the Facility fields', async () => {
  await db.query(`update facility set phone_public = '0800', hfr_code = 'X' where id = 'T1'`)
  const { body } = await get('/api/facilities')
  expect(Object.keys(body.facilities[0]).sort()).toEqual(['id', 'lat', 'lng', 'location_approximate', 'name', 'type', 'ward'])
  expect(body.facilities[0]).toMatchObject({ id: 'T1', lat: 10.46, lng: 7.64, location_approximate: false })
  expect(body.items).toHaveLength(8)
  expect(body.items[0]).toEqual({ id: 'oxytocin', name: 'Oxytocin' })
})

test('unknown route → 404; wrong method → 405; database failure → 500 without the SQL message', async () => {
  expect(await get('/api/nothing')).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } })
  expect(await get('/api/status', { method: 'DELETE' })).toMatchObject({ status: 405, body: { error: { code: 'method_not_allowed' } } })
  await db.exec('drop table stock_report')
  const broken = await get('/api/status?facility=T1')
  expect(broken.status).toBe(500)
  expect(broken.body.error.code).toBe('server_error')
  expect(JSON.stringify(broken.body)).not.toMatch(/stock_report|relation|select/i)
})

test('every API response says no-store', async () => {
  expect((await get('/api/health')).headers.get('cache-control')).toBe('no-store')
  expect((await get('/api/nothing')).headers.get('cache-control')).toBe('no-store')
})
