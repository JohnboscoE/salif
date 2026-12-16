import { DEMO_CODE } from '../shared/demo.ts'
import { checkCode, normaliseCode } from './codes.ts'
import { seedDemo } from './demo.ts'
import { memoryDb } from './testing.ts'

const NOW = new Date('2026-12-18T09:00:00Z')

test('the demo database holds only the two test clinics, the made-up reports and the demo code', async () => {
  const db = await memoryDb()
  await seedDemo(db, NOW)
  expect((await db.query<{ id: string }>('select id from facility order by id')).map((r) => r.id)).toEqual(['DEMO_A', 'DEMO_B'])
  expect((await db.query('select 1 from stock_report')).length).toBe(10)
  const [r] = await db.query<{ reported_at: Date }>(`select reported_at from stock_report where facility_id = 'DEMO_A' and item_id = 'oxytocin'`)
  expect(new Date(r!.reported_at).getTime()).toBe(NOW.getTime() - 2 * 3_600_000)
  expect(await checkCode(db, 'DEMO_A', DEMO_CODE)).toBe(true)
  expect(await checkCode(db, 'DEMO_B', DEMO_CODE)).toBe(false)
  await db.close()
})

test('the demo code is a well-formed clinic code', () => {
  expect(normaliseCode(DEMO_CODE)).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)
})
