import { describeStatus } from '../../shared/freshness.ts'
import { watchClock } from './clock.ts'
import { restate, type Snapshot } from './snapshot.ts'

function fakePage() {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState })
  return { win, doc }
}
afterEach(() => vi.useRealTimers())

test('ticks every 60 seconds, and on resume, until stopped', () => {
  vi.useFakeTimers()
  const page = fakePage()
  const calls: boolean[] = []
  const stop = watchClock(page, (resumed) => calls.push(resumed))
  vi.advanceTimersByTime(60_000)
  expect(calls).toEqual([false])
  page.doc.dispatchEvent(new Event('visibilitychange'))
  page.win.dispatchEvent(new Event('pageshow'))
  page.win.dispatchEvent(new Event('focus'))
  expect(calls).toEqual([false, true, true, true])
  page.doc.visibilityState = 'hidden'
  page.doc.dispatchEvent(new Event('visibilitychange'))
  expect(calls).toHaveLength(4)
  stop()
  vi.advanceTimersByTime(120_000)
  page.win.dispatchEvent(new Event('focus'))
  expect(calls).toHaveLength(4)
})

test('ages move on when the app is resumed', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-17T10:00:00Z'))
  const gen = new Date().toISOString()
  const snapshot: Snapshot = {
    generated_at: gen, facilities: [], items: [],
    statuses: [{ facility_id: 'T1', item_id: 'oxytocin', ...describeStatus({ state: 'in_stock', reported_at: gen, source: 'staff_reported' }, new Date()) }],
  }
  const page = fakePage()
  let shown = restate(snapshot, new Date()).statuses![0]!.text
  watchClock(page, () => { shown = restate(snapshot, new Date()).statuses![0]!.text })
  expect(shown).toBe('In stock — reported by the clinic today')
  vi.setSystemTime(new Date('2026-12-20T10:00:00Z'))
  page.doc.dispatchEvent(new Event('visibilitychange'))
  expect(shown).toBe('Reported in stock 3 days ago — may have changed')
})
