// Fills .data-demo/ with two made-up clinics, made-up reports and the demo code, for the video only.
// Never touches the real or live database. Serve it with: npm run dev:demo
import { DEMO_CODE } from '../shared/demo.ts'
import { openDb } from '../server/db.ts'
import { seedDemo } from '../server/demo.ts'

if (process.argv.includes('--remote') || process.env.DATABASE_URL || process.env.SALIF_LIVE) {
  console.error('demo.ts only writes to the local demo database. Unset DATABASE_URL and SALIF_LIVE, and drop --remote.')
  process.exit(1)
}
process.env.SALIF_DEMO = '1'

const db = await openDb()
try {
  const { reports } = await seedDemo(db, new Date())
  console.log(`Demo database ready in .data-demo: 2 test clinics, ${reports} made-up reports.`)
  console.log(`Demo code for Sample Clinic North: ${DEMO_CODE}`)
  console.log('Serve it with: npm run dev:demo (then npm run dev:web)')
} finally {
  await db.close()
}
