import { readFileSync } from 'node:fs'
import { parseCallLog } from '../server/calls.ts'

export const CALL_LOG = 'private/call-log.csv'

export function readCallLog() {
  let csv: string
  try { csv = readFileSync(CALL_LOG, 'utf8') }
  catch { console.error(`Could not read ${CALL_LOG}. Run this from the project folder.`); process.exit(1) }
  try { return parseCallLog(csv, new Date()) }
  catch (e) { console.error(`${CALL_LOG}: ${(e as Error).message}`); process.exit(1) }
}
