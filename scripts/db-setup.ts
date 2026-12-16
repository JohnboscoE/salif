// Creates the tables and loads the 8 medicines, the GRID3 clinic list and the hide list.
// Safe to run repeatedly. Never adds, changes or removes stock reports.
import { setupDb } from '../server/seed.ts'
import { flag, openTarget } from './target.ts'

const db = await openTarget()
try {
  const { hiddenWithReports } = await setupDb(db, undefined, { allowHiddenReports: flag('--allow-hidden-reports') })
  if (hiddenWithReports.length) console.warn(`Hidden although they have stock reports: ${hiddenWithReports.join(', ')}`)
  const [counts] = await db.query<{ f: number; i: number; h: number }>(
    'select (select count(*)::int from facility where not hidden) as f, (select count(*)::int from item) as i, (select count(*)::int from facility where hidden) as h')
  console.log(`${counts!.f} facilities, ${counts!.i} medicines, ${counts!.h} hidden`)
} finally {
  await db.close()
}
