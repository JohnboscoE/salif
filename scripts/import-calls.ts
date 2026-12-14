// Replaces every phone report with what private/call-log.csv says. Staff reports are untouched.
import { importCalls } from '../server/calls.ts'
import { readCallLog } from './calls-file.ts'
import { flag, openTarget } from './target.ts'

const rows = readCallLog()
const db = await openTarget()
try {
  const { reports, facilities } = await importCalls(db, rows, { allowEmpty: flag('--allow-empty') })
  console.log(`Imported ${reports} reports from ${facilities} clinics (${rows.length} calls in the log).`)
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
} finally {
  await db.close()
}
