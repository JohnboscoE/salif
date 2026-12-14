// Creates the tables and loads the 8 medicines, the GRID3 clinic list and the hide list.
// Safe to run repeatedly. Never adds, changes or removes stock reports.
import { setupDb } from '../server/seed.ts'
import { flag, openTarget } from './target.ts'

const db = await openTarget()
try {
  const { hiddenWithReports } = await setupDb(db)
  if (hiddenWithReports.length && !flag('--allow-hidden-reports')) {
    console.error(`These hidden clinics have stock reports, which will no longer be shown: ${hiddenWithReports.join(', ')}`)
    console.error('Move the reports to the clinic that stays, or run again with --allow-hidden-reports.')
    process.exitCode = 1
  }
  const [counts] = await db.query<{ f: number; i: number; h: number }>(
    'select (select count(*)::int from facility where not hidden) as f, (select count(*)::int from item) as i, (select count(*)::int from facility where hidden) as h')
  console.log(`${counts!.f} facilities, ${counts!.i} medicines, ${counts!.h} hidden`)
} finally {
  await db.close()
}
