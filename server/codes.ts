// One code per clinic, for staff to send stock reports. Only a salted scrypt hash is stored.
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Db } from './db.ts'

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const KEY_LEN = 32

/** 8 characters without 0/O, 1/I/L, shown as XXXX-XXXX. */
export function newCode(): string {
  const s = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  return `${s.slice(0, 4)}-${s.slice(4)}`
}

/** Upper case, without spaces or hyphens, so "abcd efgh" and "ABCD-EFGH" match. */
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[\s-]+/g, '')

export async function hashCode(code: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(normaliseCode(code), salt, KEY_LEN)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

async function matches(code: string, stored: string): Promise<boolean> {
  const [kind, salt, key] = stored.split('$')
  if (kind !== 'scrypt' || !salt || !key) return false
  const want = Buffer.from(key, 'hex')
  const got = await scrypt(normaliseCode(code), Buffer.from(salt, 'hex'), want.length)
  return timingSafeEqual(got, want)
}

/** True only for the active code of a shown clinic. */
export async function checkCode(db: Db, facilityId: string, code: string): Promise<boolean> {
  const [row] = await db.query<{ code_hash: string }>(
    `select c.code_hash from report_code c join facility f on f.id = c.facility_id
     where c.facility_id = $1 and c.active and not f.hidden`, [facilityId])
  if (row) return matches(code, row.code_hash)
  await matches(code, await dummyHash) // same work as a real check, so the time taken doesn't show which clinics have codes
  return false
}

const dummyHash = hashCode(newCode())

/** Gives a clinic a new code, replacing any old one. Returns it; it cannot be shown again. Only the demo passes its own code. */
export async function setCode(db: Db, facilityId: string, code: string = newCode()): Promise<string> {
  const [f] = await db.query('select 1 from facility where id = $1', [facilityId])
  if (!f) throw new Error(`${facilityId} is not in the clinic list`)
  await db.query(
    `insert into report_code (facility_id, code_hash, active) values ($1, $2, true)
     on conflict (facility_id) do update set code_hash = excluded.code_hash, active = true`,
    [facilityId, await hashCode(code)])
  return code
}

/** Turns a clinic's code off and, if asked, removes the reports sent with it (never phone reports). */
export async function revokeCode(db: Db, facilityId: string, removeReports: boolean): Promise<{ removed: number }> {
  return db.tx(async (tx) => {
    await tx.query('update report_code set active = false where facility_id = $1', [facilityId])
    if (!removeReports) return { removed: 0 }
    const gone = await tx.query(`delete from stock_report where facility_id = $1 and source = 'staff_reported' returning id`, [facilityId])
    return { removed: gone.length }
  })
}
