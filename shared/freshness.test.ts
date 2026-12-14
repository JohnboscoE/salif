import { describeStatus } from './freshness.ts'
import type { Report, State } from './types.ts'

const now = new Date('2026-12-18T12:00:00+01:00')
const r = (state: State, at: string): Report => ({ state, reported_at: at, source: 'phone_reported' })
const text = (state: State, at: string) => describeStatus(r(state, at), now).text

test('fresh', () => {
  expect(text('in_stock', '2026-12-18T09:00:00+01:00')).toBe('In stock — reported by the clinic today')
  expect(text('in_stock', '2026-12-17T09:00:00+01:00')).toBe('In stock — reported by the clinic yesterday')
  expect(text('low', '2026-12-16T23:00:00+01:00')).toBe('Running low — reported by the clinic 2 days ago')
  expect(text('not_stocked', '2026-12-18T09:00:00+01:00')).toBe('Not normally stocked here — reported by the clinic today')
})

test('stale', () => {
  expect(text('in_stock', '2026-12-13T09:00:00+01:00')).toBe('Reported in stock 5 days ago — may have changed')
  expect(text('out', '2026-12-13T09:00:00+01:00')).toBe('Reported out of stock 5 days ago — may have changed')
})

test('history puts the warning first', () => {
  expect(text('in_stock', '2026-12-10T09:00:00+01:00')).toBe('Not confirmed recently. Last reported in stock on 10 Dec')
  expect(describeStatus(r('low', '2026-12-30T09:00:00+01:00'), new Date('2027-01-09T09:00:00+01:00')).text)
    .toBe('Not confirmed recently. Last reported running low on 30 Dec 2026')
})

test('boundaries', () => {
  const f = (at: string) => describeStatus(r('in_stock', at), now).freshness
  expect(f('2026-12-16T12:00:01+01:00')).toBe('fresh')
  expect(f('2026-12-16T12:00:00+01:00')).toBe('stale')
  expect(f('2026-12-11T12:00:00+01:00')).toBe('stale')
  expect(f('2026-12-11T11:59:59+01:00')).toBe('history')
})

test('no report', () => expect(describeStatus(null, now)).toEqual(
  { state: null, freshness: 'none', reported_at: null, source: null, text: 'No report yet' }))

test('yesterday follows the Lagos calendar', () =>
  expect(describeStatus(r('in_stock', '2026-12-17T22:30:00Z'), new Date('2026-12-17T23:30:00Z')).text)
    .toBe('In stock — reported by the clinic yesterday'))

test('a report timed slightly ahead of the clock still reads as today', () =>
  expect(describeStatus(r('in_stock', '2026-12-18T12:03:00+01:00'), now)).toMatchObject(
    { freshness: 'fresh', text: 'In stock — reported by the clinic today' }))
