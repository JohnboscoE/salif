import { hasLanded, type JustSent } from './landed.ts'
import { describeStatus } from '../../shared/freshness.ts'

const NOW = new Date('2026-12-18T09:00:00Z')
const sent: JustSent = { facility: 'DEMO_A', items: ['oxytocin', 'amoxicillin'], at: 1_000_000 }
const fresh = describeStatus({ state: 'in_stock', reported_at: '2026-12-18T08:59:30Z', source: 'staff_reported' }, NOW)
const older = describeStatus({ state: 'in_stock', reported_at: '2026-12-18T07:00:00Z', source: 'staff_reported' }, NOW)
const at = (ms: number) => ({ generatedAt: NOW.toISOString(), deviceMs: sent.at + ms })

test('a medicine just sent lands once the refreshed report shows it', () => {
  expect(hasLanded(sent, 'DEMO_A', 'oxytocin', fresh, at(5_000))).toBe(true)
})

test('nothing lands while the screen still shows the older report', () => {
  expect(hasLanded(sent, 'DEMO_A', 'oxytocin', older, at(5_000))).toBe(false)
})

test('only the clinic and medicines that were sent land, and only for 2 minutes', () => {
  expect(hasLanded(sent, 'DEMO_B', 'oxytocin', fresh, at(5_000))).toBe(false)
  expect(hasLanded(sent, 'DEMO_A', 'paracetamol', fresh, at(5_000))).toBe(false)
  expect(hasLanded(null, 'DEMO_A', 'oxytocin', fresh, at(5_000))).toBe(false)
  expect(hasLanded(sent, 'DEMO_A', 'oxytocin', fresh, at(2 * 60_000 + 1))).toBe(false)
  expect(hasLanded(sent, 'DEMO_A', 'oxytocin', null, at(5_000))).toBe(false)
})
