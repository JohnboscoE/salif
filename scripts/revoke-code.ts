// Turns a clinic's report code off. With --remove-reports, also removes the reports sent with codes (never phone reports).
// Usage: npx tsx scripts/revoke-code.ts <facility_id> [--remove-reports] [--remote --yes]
import { revokeCode } from '../server/codes.ts'
import { flag, openTarget, positional } from './target.ts'

const id = positional()
if (!id) { console.error('Usage: npx tsx scripts/revoke-code.ts <facility_id> [--remove-reports] [--remote --yes]'); process.exit(1) }
const db = await openTarget()
try {
  const [c] = await db.query('select 1 from report_code where facility_id = $1', [id])
  if (!c) throw new Error(`${id} has no code.`)
  const { removed } = await revokeCode(db, id, flag('--remove-reports'))
  console.log(`Code turned off for ${id}.${flag('--remove-reports') ? ` Removed ${removed} staff reports.` : ''}`)
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
} finally {
  await db.close()
}
