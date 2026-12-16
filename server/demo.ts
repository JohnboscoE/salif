// Two made-up clinics, made-up reports and the published demo code: for the demo site and the video.
// Never run against the real or live database: callers make sure of that (scripts/demo.ts, api/index.ts).
import { DEMO_CODE } from '../shared/demo.ts'
import { setCode } from './codes.ts'
import type { Db } from './db.ts'
import { applySchema, upsertItems } from './seed.ts'

const HOUR = 3_600_000
// [clinic, medicine, state, hours before now, source]
const REPORTS: [string, string, string, number, string][] = [
  ['DEMO_A', 'oxytocin', 'in_stock', 2, 'staff_reported'],
  ['DEMO_A', 'magnesium_sulphate', 'out', 2, 'staff_reported'],
  ['DEMO_A', 'misoprostol', 'low', 26, 'staff_reported'],
  ['DEMO_A', 'iron_folic_acid', 'in_stock', 5 * 24, 'phone_reported'],
  ['DEMO_A', 'tetanus_vaccine', 'in_stock', 12 * 24, 'phone_reported'],
  ['DEMO_A', 'ors_zinc', 'in_stock', 2, 'staff_reported'],
  ['DEMO_A', 'amoxicillin', 'not_stocked', 2, 'staff_reported'],
  ['DEMO_B', 'oxytocin', 'low', 4 * 24, 'phone_reported'],
  ['DEMO_B', 'paracetamol', 'in_stock', 30, 'phone_reported'],
  ['DEMO_B', 'amoxicillin', 'out', 9 * 24, 'phone_reported'],
]

/** Empties the database and fills it with the demo. Report times are counted back from now. */
export async function seedDemo(db: Db, now: Date): Promise<{ reports: number }> {
  await db.exec('drop table if exists code_attempt, report_code, stock_report, item, facility cascade')
  await applySchema(db)
  await upsertItems(db)
  await db.query(
    `insert into facility (id, name, lga, state, ward, type, lat, lng, source) values
     ('DEMO_A', 'Test Clinic A', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.46, 7.64, 'manual'),
     ('DEMO_B', 'Test Clinic B', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.45, 7.45, 'manual')`)
  for (const [f, item, state, hours, source] of REPORTS)
    await db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source, reporter_label) values ($1, $2, $3, $4, $5, 'demo')`,
      [f, item, state, new Date(now.getTime() - hours * HOUR).toISOString(), source])
  await setCode(db, 'DEMO_A', DEMO_CODE)
  return { reports: REPORTS.length }
}
