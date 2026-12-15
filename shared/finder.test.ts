import raw from '../server/data/facilities.json' with { type: 'json' }
import { distanceKm, formatDistance, groupFacilities, isNearby } from './finder.ts'
import { builtInFacilities } from './facilities.ts'
import { describeStatus } from './freshness.ts'
import type { Facility, State, StatusEntry } from './types.ts'

const NOW = new Date('2026-12-18T09:00:00Z')
const F = (id: string, ward: string, lat: number, lng: number): Facility =>
  ({ id, name: `Test Clinic ${id}`, ward, type: 'Clinic', lat, lng, location_approximate: false })
const fac = [F('A', 'Kujama', 10.46, 7.64), F('B', 'Narayi', 10.47, 7.45), F('C', 'Kujama', 10.5, 7.64), F('D', 'Rido', 10.4, 7.5), F('E', 'Rido', 10.41, 7.52)]
const st = (facility_id: string, state: State, reported_at: string, item_id = 'oxytocin'): StatusEntry =>
  ({ facility_id, item_id, ...describeStatus({ state, reported_at, source: 'phone_reported' }, NOW) })
const statuses = [
  st('A', 'in_stock', '2026-12-17T09:00:00Z'),
  st('C', 'low', '2026-12-14T09:00:00Z'),
  st('B', 'out', '2026-12-17T09:00:00Z'),
  st('E', 'in_stock', '2026-12-01T09:00:00Z'),
  st('D', 'in_stock', '2026-12-17T09:00:00Z', 'paracetamol'),
]
const KUJAMA = { lat: 10.46, lng: 7.64 }
const ids = (g: { rows: { facility: Facility }[] }) => g.rows.map((r) => r.facility.id)

test('distances', () => {
  expect(distanceKm(KUJAMA, KUJAMA)).toBe(0)
  expect(distanceKm({ lat: 10.5, lng: 7.4 }, { lat: 6.5244, lng: 3.3792 })).toBeGreaterThan(600)
  expect(formatDistance(0.4)).toBe('under 1 km')
  expect(formatDistance(4.4)).toBe('about 4 km')
})

test('grouping with a nearby origin', () => {
  const groups = groupFacilities(fac, statuses, 'oxytocin', KUJAMA)
  expect(groups.map((g) => g.title)).toEqual(['Reported in stock in the past 7 days', 'Other clinics'])
  expect(ids(groups[0]!)).toEqual(['A', 'C'])
  expect(ids(groups[1]!)).toEqual(['E', 'D', 'B'])
  for (const g of groups) {
    const km = g.rows.map((r) => r.km!)
    expect(km).toEqual([...km].sort((a, b) => a - b))
  }
})

test('low counts as in stock; dated history and out do not', () => {
  const [inStock, other] = groupFacilities(fac, statuses, 'oxytocin', KUJAMA)
  expect(inStock!.rows.find((r) => r.facility.id === 'C')!.status!.state).toBe('low')
  expect(other!.rows.find((r) => r.facility.id === 'E')!.status!.freshness).toBe('history')
  expect(ids(other!)).toContain('B')
})

test('grouping without an origin', () => {
  const groups = groupFacilities(fac, statuses, 'oxytocin', null)
  expect(groups.map((g) => g.title)).toEqual(['Reported in stock in the past 7 days', 'Narayi', 'Rido'])
  expect(ids(groups[2]!)).toEqual(['D', 'E'])
  expect(groups.flatMap((g) => g.rows).every((r) => r.km === null)).toBe(true)
})

test('a clinic with no report for this medicine reads "No report yet"', () => {
  const groups = groupFacilities(fac, statuses, 'oxytocin', null)
  expect(groups.flatMap((g) => g.rows).find((r) => r.facility.id === 'D')!.status!.text).toBe('No report yet')
})

test('reports that could not be loaded leave every status null', () => {
  const groups = groupFacilities(fac, null, 'oxytocin', null)
  expect(groups.map((g) => g.title)).toEqual(['Kujama', 'Narayi', 'Rido'])
  expect(groups.flatMap((g) => g.rows).every((r) => r.status === null)).toBe(true)
})

test('far-away origin is not nearby', () => {
  const real = builtInFacilities(raw, [])
  expect(real).toHaveLength(65)
  expect(isNearby({ lat: 6.5244, lng: 3.3792 }, real)).toBe(false)
  expect(isNearby(KUJAMA, real)).toBe(true)
})

test('built-in clinics leave out hidden ones and flag approximate locations', () => {
  const real = builtInFacilities(raw, ['SN_53F204432A'])
  expect(real).toHaveLength(64)
  expect(real.find((f) => f.id === 'SN_214265E763')!.location_approximate).toBe(true)
  expect(Object.keys(real[0]!).sort()).toEqual(['id', 'lat', 'lng', 'location_approximate', 'name', 'type', 'ward'])
})
