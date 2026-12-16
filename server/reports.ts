// Stock reports sent by clinic staff with their clinic's code.
import { ITEMS } from '../shared/items.ts'
import type { ApiErrorCode } from '../shared/copy.ts'
import { checkCode, normaliseCode } from './codes.ts'
import type { Db } from './db.ts'

export class ApiFail extends Error {
  constructor(public code: ApiErrorCode) { super(code) }
}

const FORM_STATES = new Set(['in_stock', 'low', 'out'])
const ITEM_IDS = new Set(ITEMS.map((i) => i.id))
const MINUTE = 60_000
const LIMITS = {
  serverChecksPerMinute: 60,
  addressChecksPerMinute: 20,  // so one address can't use up the whole server's share
  wrongCodesPer15Min: 5,     // per address and clinic
  reportsPerDay: 6,          // accepted reports per clinic
}
const PRACTICE_CODE = 'PRACTICE'

interface Valid { facility_id: string; code: string; states: Record<string, string>; practice: boolean }

function validate(body: unknown): Valid | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  if (typeof b.facility_id !== 'string' || !b.facility_id || b.facility_id.length > 64) return null
  if (typeof b.code !== 'string' || b.code.length > 32) return null
  if (b.practice !== undefined && typeof b.practice !== 'boolean') return null
  if (!b.states || typeof b.states !== 'object' || Array.isArray(b.states)) return null
  const states = b.states as Record<string, unknown>
  const keys = Object.keys(states)
  if (!keys.length || keys.some((k) => !ITEM_IDS.has(k) || typeof states[k] !== 'string' || !FORM_STATES.has(states[k] as string))) return null
  return { facility_id: b.facility_id, code: b.code, states: states as Record<string, string>, practice: b.practice === true }
}

/** Code checks keep the sender's address for the limits; nothing older than 24 hours is kept. */
export async function forgetOldAttempts(db: Db, now: Date): Promise<void> {
  await db.query('delete from code_attempt where at < $1', [new Date(now.getTime() - 24 * 60 * MINUTE).toISOString()])
}

const count = async (db: Db, sql: string, params: unknown[]) =>
  (await db.query<{ n: number }>(sql, params))[0]?.n ?? 0

/**
 * Checks the report, the limits (before the slow code check) and the code, then saves every item or none.
 * Practice mode runs the same checks with the code PRACTICE and saves nothing.
 */
export async function submitReport(db: Db, body: unknown, ctx: { ip: string; now: Date }): Promise<{ saved: number; practice?: true }> {
  const r = validate(body)
  const facility = typeof (body as { facility_id?: unknown })?.facility_id === 'string' ? (body as { facility_id: string }).facility_id.slice(0, 64) : '?'
  const reject = (code: ApiErrorCode): never => {
    console.warn(`Report rejected: facility ${JSON.stringify(facility)}, ${code}`)
    throw new ApiFail(code)
  }
  if (!r) return reject('invalid_report')

  const now = ctx.now
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
  // A clinic that isn't on the public list can't be reported for: answer at once, without using up any limit.
  const [shown] = await db.query('select 1 from facility where id = $1 and not hidden', [r.facility_id])
  if (!shown) return reject('bad_code')

  // Count and record in one locked step, so requests sent at the same moment can't all slip under a limit.
  // The attempt is recorded as wrong until the code is found to match.
  const over = await db.tx(async (tx) => {
    await tx.query('select pg_advisory_xact_lock(4207)')
    await forgetOldAttempts(tx, now)
    const n = (sql: string, params: unknown[]) => count(tx, sql, params)
    if (await n('select count(*)::int as n from code_attempt where at > $1', [ago(MINUTE)]) >= LIMITS.serverChecksPerMinute ||
      await n('select count(*)::int as n from code_attempt where ip = $1 and at > $2', [ctx.ip, ago(MINUTE)]) >= LIMITS.addressChecksPerMinute ||
      await n('select count(*)::int as n from code_attempt where ip = $1 and facility_id = $2 and not ok and at > $3',
        [ctx.ip, r.facility_id, ago(15 * MINUTE)]) >= LIMITS.wrongCodesPer15Min) return true
    await tx.query('insert into code_attempt (at, facility_id, ip, ok) values ($1, $2, $3, false)', [now.toISOString(), r.facility_id, ctx.ip])
    return false
  })
  if (over) return reject('too_many')

  const ok = r.practice ? normaliseCode(r.code) === PRACTICE_CODE : await checkCode(db, r.facility_id, r.code)
  if (!ok) return reject('bad_code')
  await db.query(`update code_attempt set ok = true where ctid = (select ctid from code_attempt
    where at = $1 and facility_id = $2 and ip = $3 and not ok limit 1)`, [now.toISOString(), r.facility_id, ctx.ip])
  if (r.practice) return { saved: 0, practice: true }

  if (await count(db, `select count(distinct reported_at)::int as n from stock_report
      where facility_id = $1 and source = 'staff_reported' and reported_at > $2`, [r.facility_id, ago(24 * 60 * MINUTE)]) >= LIMITS.reportsPerDay)
    return reject('too_many')

  const entries = Object.entries(r.states)
  await db.tx(async (tx) => {
    for (const [item, state] of entries)
      await tx.query(
        `insert into stock_report (facility_id, item_id, state, reported_at, source, reporter_label) values ($1, $2, $3, $4, 'staff_reported', 'clinic staff')`,
        [r.facility_id, item, state, now.toISOString()])
  })
  return { saved: entries.length }
}
