// Fills .data-demo/ with two made-up clinics, made-up reports and one code, for the video only.
// Never touches the real or live database. Serve it with: npm run dev:demo
import { setCode } from '../server/codes.ts'
import { openDb } from '../server/db.ts'
import { applySchema, upsertItems } from '../server/seed.ts'

if (process.argv.includes('--remote') || process.env.DATABASE_URL || process.env.SALIF_LIVE) {
  console.error('demo.ts only writes to the local demo database. Unset DATABASE_URL and SALIF_LIVE, and drop --remote.')
  process.exit(1)
}
process.env.SALIF_DEMO = '1'

const HOUR = 3_600_000
const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * HOUR).toISOString()
// [clinic, medicine, state, hours ago, source]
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

const db = await openDb()
try {
  await db.exec('drop table if exists code_attempt, report_code, stock_report, item, facility cascade')
  await applySchema(db)
  await upsertItems(db)
  await db.query(
    `insert into facility (id, name, lga, state, ward, type, lat, lng, source) values
     ('DEMO_A', 'Test Clinic A', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.46, 7.64, 'manual'),
     ('DEMO_B', 'Test Clinic B', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.45, 7.45, 'manual')`)
  for (const [f, item, state, hours, source] of REPORTS)
    await db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source, reporter_label) values ($1, $2, $3, $4, $5, 'demo')`,
      [f, item, state, at(hours), source])
  const code = await setCode(db, 'DEMO_A')
  console.log(`Demo database ready in .data-demo: 2 test clinics, ${REPORTS.length} made-up reports.`)
  console.log(`Demo code for Test Clinic A: ${code}`)
  console.log('Serve it with: npm run dev:demo (then npm run dev:web)')
} finally {
  await db.close()
}
