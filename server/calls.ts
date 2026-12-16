// Reads private/call-log.csv. The log is the single source of truth for phone reports:
// each import replaces every phone_reported row. Nothing here prints phones, roles or notes.
import { ITEMS } from '../shared/items.ts'
import type { State } from '../shared/types.ts'
import type { Db } from './db.ts'

export interface CallRow {
  line: number
  facility_id: string
  called_at: Date
  outcome: string
  role: string
  /** The clinic's answer to "may we publish?": yes, no, or not asked on this call. */
  permission: 'yes' | 'no' | null
  states: Record<string, State>
}

export const OUTCOMES = ['answered', 'no_answer', 'number_dead', 'wrong_number', 'call_back_later', 'refused'] as const
const SPOKE = new Set(['answered', 'refused', 'call_back_later'])
const STATE_OF: Record<string, State | null> = {
  in: 'in_stock', low: 'low', out: 'out', not_stocked: 'not_stocked', dont_know: null, skipped: null, '': null,
}
const REQUIRED = ['facility_id', 'called_at_WAT', 'outcome', 'role_of_person', 'ok_to_publish', ...ITEMS.map((i) => i.id)]
const WAT_OFFSET_MS = 3_600_000

/** RFC 4180 records with the line each one starts on. */
function records(text: string): { line: number; cells: string[] }[] {
  const out: { line: number; cells: string[] }[] = []
  let cells: string[] = [], cell = '', quoted = false, line = 1, start = 1
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else { if (c === '\n') line++; cell += c }
    } else if (c === '"') quoted = true
    else if (c === ',') { cells.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      cells.push(cell); out.push({ line: start, cells }); cells = []; cell = ''
      line++; start = line
    } else cell += c
  }
  if (cell !== '' || cells.length) { cells.push(cell); out.push({ line: start, cells }) }
  return out
}

/** "2026-12-16 10:30", or d/m/yyyy or m/d/yyyy when the order is clear. West Africa Time. */
function parseWat(raw: string): Date | null {
  let y: number, mo: number, d: number
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  let hh: number, mm: number, ss: number
  if (iso) {
    [y, mo, d, hh, mm, ss] = [+iso[1]!, +iso[2]!, +iso[3]!, +iso[4]!, +iso[5]!, +(iso[6] ?? 0)]
  } else if (slash) {
    const a = +slash[1]!, b = +slash[2]!
    y = +slash[3]!; [hh, mm, ss] = [+slash[4]!, +slash[5]!, +(slash[6] ?? 0)]
    if (a === b) [d, mo] = [a, b]
    else if (a > 12 && b <= 12) [d, mo] = [a, b]
    else if (b > 12 && a <= 12) [d, mo] = [b, a]
    else return null
  } else return null
  const t = Date.UTC(y, mo - 1, d, hh, mm, ss) - WAT_OFFSET_MS
  const check = new Date(t + WAT_OFFSET_MS)
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || hh > 23 || mm > 59 || ss > 59) return null
  return new Date(t)
}

export function parseCallLog(csv: string, now: Date): CallRow[] {
  const recs = records(csv.replace(/^﻿/, ''))
  const header = recs.shift()?.cells.map((h) => h.trim()) ?? []
  const missing = REQUIRED.filter((h) => !header.includes(h))
  if (missing.length) throw new Error(`Line 1: the header is missing ${missing.join(', ')}`)
  const col = (cells: string[], name: string) => (cells[header.indexOf(name)] ?? '').trim()

  const rows: CallRow[] = []
  for (const { line, cells } of recs) {
    if (cells.every((c) => c.trim() === '')) continue
    const bad = (field: string, why: string): never => { throw new Error(`Line ${line}: ${field} ${why}`) }
    const get = (name: string) => col(cells, name)

    const facility_id = get('facility_id') || bad('facility_id', 'is empty')
    const rawAt = get('called_at_WAT')
    const called_at = parseWat(rawAt) ?? bad('called_at_WAT', `"${rawAt}" is not a date like 2026-12-16 10:30 (a date such as 05/06/2026 could be May or June)`)
    if (called_at.getTime() > now.getTime()) bad('called_at_WAT', `"${rawAt}" is in the future`)
    const outcome = get('outcome').toLowerCase()
    if (!(OUTCOMES as readonly string[]).includes(outcome)) bad('outcome', `"${get('outcome')}" must be one of ${OUTCOMES.join(', ')}`)
    const p = get('ok_to_publish').toLowerCase()
    const permission = p === 'yes' || p === 'y' ? 'yes' : p === 'no' || p === 'n' ? 'no' : p === '' ? null : bad('ok_to_publish', `"${p}" must be yes, no or blank`)

    const states: Record<string, State> = {}
    for (const { id } of ITEMS) {
      const v = get(id).toLowerCase()
      if (!(v in STATE_OF)) bad(id, `"${v}" must be in, low, out, not_stocked, dont_know, skipped or blank`)
      const s = STATE_OF[v]
      if (s) states[id] = s
    }
    rows.push({ line, facility_id, called_at, outcome, role: get('role_of_person'), permission, states })
  }
  return rows
}

/**
 * Calls whose answers may be published: answered, with permission on that call or a blank that follows an
 * earlier yes (a follow-up call doesn't ask again), and not taken back by a later no.
 */
function publishable(rows: CallRow[]): CallRow[] {
  const answerSoFar = new Map<string, 'yes' | 'no'>()
  const allowed = new Set<CallRow>()
  for (const r of [...rows].sort((a, b) => a.called_at.getTime() - b.called_at.getTime())) {
    if (r.permission) answerSoFar.set(r.facility_id, r.permission)
    if (r.outcome === 'answered' && answerSoFar.get(r.facility_id) === 'yes') allowed.add(r)
  }
  // answerSoFar now holds each clinic's latest answer: a later no withdraws every earlier call.
  return rows.filter((r) => allowed.has(r) && answerSoFar.get(r.facility_id) === 'yes')
}

export async function importCalls(db: Db, rows: CallRow[], opts: { allowEmpty?: boolean } = {}): Promise<{ reports: number; facilities: number }> {
  const keep = publishable(rows)
  return db.tx(async (tx) => {
    const known = new Map((await tx.query<{ id: string; hidden: boolean }>('select id, hidden from facility')).map((f) => [f.id, f.hidden]))
    for (const r of rows) {
      if (!known.has(r.facility_id)) throw new Error(`Line ${r.line}: facility_id ${r.facility_id} is not in the clinic list`)
      if (known.get(r.facility_id) && keep.includes(r)) console.warn(`Line ${r.line}: ${r.facility_id} is hidden, so its reports will not be shown`)
    }
    const count = keep.reduce((n, r) => n + Object.keys(r.states).length, 0)
    const [{ existing } = { existing: 0 }] = await tx.query<{ existing: number }>(`select count(*)::int as existing from stock_report where source = 'phone_reported'`)
    if (count === 0 && existing > 0 && !opts.allowEmpty)
      throw new Error(`The call log has no reports to publish, and importing it would delete ${existing} existing phone reports. Run again with --allow-empty if that is what you want.`)

    await tx.query(`delete from stock_report where source = 'phone_reported'`)
    for (const r of keep)
      for (const [item, state] of Object.entries(r.states))
        await tx.query(
          `insert into stock_report (facility_id, item_id, state, reported_at, source, reporter_label) values ($1, $2, $3, $4, 'phone_reported', 'phone call')`,
          [r.facility_id, item, state, r.called_at.toISOString()])
    return { reports: count, facilities: new Set(keep.filter((r) => Object.keys(r.states).length).map((r) => r.facility_id)).size }
  })
}

export function callStats(rows: CallRow[]) {
  const clinics = (rs: CallRow[]) => new Set(rs.map((r) => r.facility_id)).size
  const keep = publishable(rows)
  const latest = new Map<string, CallRow>()
  for (const r of keep) {
    const prev = latest.get(r.facility_id)
    if (!prev || r.called_at >= prev.called_at) latest.set(r.facility_id, r)
  }
  const out: Record<string, { out: number; asked: number }> = {}
  for (const { id } of ITEMS) {
    const answers = [...latest.values()].map((r) => r.states[id]).filter((s) => s === 'in_stock' || s === 'low' || s === 'out')
    out[id] = { out: answers.filter((s) => s === 'out').length, asked: answers.length }
  }
  return { attempted: clinics(rows), answered: clinics(rows.filter((r) => SPOKE.has(r.outcome))), publishable: clinics(keep), out }
}
