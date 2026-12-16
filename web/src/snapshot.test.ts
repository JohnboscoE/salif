import { describeStatus } from '../../shared/freshness.ts'
import type { Facility, StatusEntry } from '../../shared/types.ts'
import { DEMO_FACILITIES } from '../../shared/demo.ts'
import { builtInSnapshot, effectiveNow, loadSnapshot, restate, startingData, type Snapshot } from './snapshot.ts'

const T1: Facility = { id: 'T1', name: 'Test Clinic A', ward: 'Test Ward', type: 'Clinic', lat: 10.46, lng: 7.64, location_approximate: false }
const GEN = '2026-12-17T10:00:00.000Z'
const entry = (at = '2026-12-17T09:00:00.000Z'): StatusEntry =>
  ({ facility_id: 'T1', item_id: 'oxytocin', ...describeStatus({ state: 'in_stock', reported_at: at, source: 'phone_reported' }, new Date(GEN)) })
const snap = (): Snapshot => ({ generated_at: GEN, facilities: [T1], items: [{ id: 'oxytocin', name: 'Oxytocin' }], statuses: [entry()] })

function memoryStore(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init))
  return {
    get length() { return m.size }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k),
  }
}
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
const okFetch = (generated_at = GEN): typeof fetch => (async (url: string | URL | Request) => {
  const u = String(url)
  if (u.includes('/api/facilities')) return json({ generated_at, facilities: [T1], items: [{ id: 'oxytocin', name: 'Oxytocin' }] })
  if (u.includes('/api/status')) return json({ generated_at, statuses: [entry()] })
  return new Response('not found', { status: 404 })
}) as typeof fetch
const failFetch = (async () => { throw new TypeError('Failed to fetch') }) as typeof fetch

afterEach(() => vi.useRealTimers())

test('offline for 5 days: the age moves on', () => {
  const s = snap()
  expect(s.statuses![0]!.text).toBe('In stock — reported by the clinic today')
  expect(restate(s, new Date('2026-12-22T10:00:00Z')).statuses![0]!.text).toBe('Reported in stock 5 days ago — may have changed')
})

test('a clock set in the past does not freshen a report', async () => {
  const past = new Date('2026-01-01T09:00:00Z')
  expect(effectiveNow(past, GEN).toISOString()).toBe(GEN)
  const r = await loadSnapshot(okFetch(), memoryStore(), past)
  expect(r.clockWrong).toBe(true)
  expect(r.snapshot.statuses![0]!.text).toBe('In stock — reported by the clinic today')
  expect((await loadSnapshot(okFetch(), memoryStore(), new Date('2026-12-17T10:01:00Z'))).clockWrong).toBe(false)
})

test('network failure returns the saved copy', async () => {
  const store = memoryStore()
  expect((await loadSnapshot(okFetch(), store, new Date(GEN))).offline).toBe(false)
  const later = await loadSnapshot(failFetch, store, new Date('2026-12-22T10:00:00Z'))
  expect(later.offline).toBe(true)
  expect(later.snapshot.generated_at).toBe(GEN)
  expect(later.snapshot.statuses![0]!.text).toBe('Reported in stock 5 days ago — may have changed')

  const first = await loadSnapshot(failFetch, memoryStore(), new Date(GEN))
  expect(first.offline).toBe(true)
  expect(first.snapshot.statuses).toBeNull()
  expect(first.snapshot.facilities).toHaveLength(65)
  expect(first.snapshot.items).toHaveLength(8)
})

test('an HTML error page or a timeout counts as a failure', async () => {
  const html = (async () => new Response('<html>Bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } })) as typeof fetch
  expect((await loadSnapshot(html, memoryStore(), new Date(GEN))).snapshot.statuses).toBeNull()
  const page = (async () => new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch
  expect((await loadSnapshot(page, memoryStore(), new Date(GEN))).offline).toBe(true)

  vi.useFakeTimers()
  let calls = 0
  const hang = (() => { calls++; return new Promise<Response>(() => {}) }) as typeof fetch
  const pending = loadSnapshot(hang, memoryStore(), new Date(GEN))
  await vi.advanceTimersByTimeAsync(8_000)
  await vi.advanceTimersByTimeAsync(8_000)
  const r = await pending
  expect(r.offline).toBe(true)
  expect(r.snapshot.statuses).toBeNull()
  expect(calls).toBeGreaterThanOrEqual(2)
})

test('a blocked or corrupt store does not crash', async () => {
  const broken = memoryStore({ 'salif.snapshot': '{' })
  broken.setItem = () => { throw new Error('QuotaExceededError') }
  expect((await loadSnapshot(okFetch(), broken, new Date(GEN))).offline).toBe(false)
  const r = await loadSnapshot(failFetch, broken, new Date(GEN))
  expect(r.offline).toBe(true)
  expect(r.snapshot.statuses).toBeNull()

  const wrongShape = memoryStore({ 'salif.snapshot': '{"generated_at":"x"}' })
  expect((await loadSnapshot(failFetch, wrongShape, new Date(GEN))).snapshot.facilities).toHaveLength(65)
})

test('the demo flag from the server is kept, also offline', async () => {
  const store = memoryStore()
  const demoFetch = (async (url: string) => String(url).includes('/api/facilities')
    ? json({ generated_at: GEN, facilities: [T1], items: [{ id: 'oxytocin', name: 'Oxytocin' }], demo: true })
    : json({ generated_at: GEN, statuses: [] })) as unknown as typeof fetch
  expect((await loadSnapshot(demoFetch, store, new Date(GEN))).snapshot.demo).toBe(true)
  expect((await loadSnapshot(failFetch, store, new Date(GEN))).snapshot.demo).toBe(true)
  expect((await loadSnapshot(okFetch(), memoryStore(), new Date(GEN))).snapshot.demo).toBeFalsy()
})

test('a demo build starts with the two test clinics and the demo banner, never the real list', async () => {
  const at = new Date('2026-12-18T09:00:00Z')
  const demo = builtInSnapshot(at, DEMO_FACILITIES)
  expect(demo.facilities.map((f) => f.id)).toEqual(['DEMO_A', 'DEMO_B'])
  expect(demo.demo).toBe(true)
  const live = builtInSnapshot(at)
  expect(live.demo).toBeUndefined()
  expect(live.facilities.length).toBe(65)
  const down = (() => Promise.reject(new Error('down'))) as unknown as typeof fetch
  const r = await loadSnapshot(down, null, at, DEMO_FACILITIES)
  expect(r.snapshot.facilities.map((f) => f.id)).toEqual(['DEMO_A', 'DEMO_B'])
})

test('opening the app shows what was saved without claiming to be offline before the first fetch', () => {
  const store = memoryStore()
  const saved: Snapshot = { generated_at: '2026-12-17T10:00:00Z', facilities: [], items: [], statuses: [] }
  store.setItem('salif.snapshot', JSON.stringify(saved))
  const start = startingData(store, new Date('2026-12-17T11:00:00Z'))
  expect(start.offline).toBe(false)
  expect(start.snapshot.generated_at).toBe(saved.generated_at)
  expect(startingData(null, new Date('2026-12-17T11:00:00Z')).snapshot.statuses).toBeNull()
})

test('a phone clock set ahead is flagged when online, but an old saved copy is not', async () => {
  expect((await loadSnapshot(okFetch(), memoryStore(), new Date('2027-01-01T10:00:00Z'))).clockWrong).toBe(true)
  const store = memoryStore()
  await loadSnapshot(okFetch(), store, new Date(GEN))
  expect((await loadSnapshot(failFetch, store, new Date(Date.parse(GEN) + 3 * 86_400_000))).clockWrong).toBe(false)
})

test('the live app\'s code does not carry the made-up demo clinics', async () => {
  const { readFileSync } = await import('node:fs')
  expect(readFileSync('web/src/snapshot.ts', 'utf8')).not.toContain('shared/demo')
  expect(readFileSync('web/src/App.tsx', 'utf8')).toMatch(/import\.meta\.env\.VITE_SALIF_DEMO === '1' \? DEMO_FACILITIES/)
})
