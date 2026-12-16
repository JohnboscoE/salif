import { latestOnly } from './latest.ts'

test('only the newest request may show its answer', () => {
  const latest = latestOnly()
  const first = latest()
  const second = latest()
  expect(first()).toBe(false)
  expect(second()).toBe(true)
})
