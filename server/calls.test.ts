import { callStats, importCalls, parseCallLog } from './calls.ts'
import type { Db } from './db.ts'
import { testDb } from './testing.ts'

const NOW = new Date('2026-12-18T09:00:00Z')
const HEADER = 'call_no,facility_id,facility_name,phone,where_number_came_from,called_at_WAT,outcome,role_of_person,ok_to_publish,' +
  'oxytocin,magnesium_sulphate,misoprostol,iron_folic_acid,tetanus_vaccine,ors_zinc,paracetamol,amoxicillin,open_weekend,ok_to_call_back,call_back_date,notes'

// One log line. Fake clinics only; phone and names are blank.
function line(o: { id?: string; at?: string; outcome?: string; publish?: string; meds?: string[]; notes?: string } = {}) {
  const meds = o.meds ?? ['in', 'low', 'out', 'not_stocked', 'dont_know', 'skipped', '', 'in']
  return ['1', o.id ?? 'T1', '', '', '', o.at ?? '2026-12-16 10:30', o.outcome ?? 'answered', 'nurse', o.publish ?? 'yes',
    ...meds, '', '', '', o.notes ?? ''].join(',')
}
const log = (...lines: string[]) => [HEADER, ...lines].join('\n')

let db: Db
beforeEach(async () => { db = await testDb() })
afterEach(() => db.close())

const reports = () => db.query<{ facility_id: string; item_id: string; state: string; source: string }>(
  'select facility_id, item_id, state, source from stock_report order by id')

test('reads an Excel-saved file', () => {
  const csv = '﻿' + [HEADER, line({ at: '16/12/2026 10:30', notes: '"busy, call later"' }), ',,,,,,,,,,,,,,,,,,,,', ''].join('\r\n')
  const rows = parseCallLog(csv, NOW)
  expect(rows).toHaveLength(1)
  expect(rows[0]!.called_at.toISOString()).toBe('2026-12-16T09:30:00.000Z')
  expect(rows[0]!.line).toBe(2)
  expect(rows[0]!.states).toEqual({ oxytocin: 'in_stock', magnesium_sulphate: 'low', misoprostol: 'out', iron_folic_acid: 'not_stocked', amoxicillin: 'in_stock' })
})

test('accepts US-order dates when they cannot be confused', () => {
  expect(parseCallLog(log(line({ at: '12/16/2026 10:30' })), NOW)[0]!.called_at.toISOString()).toBe('2026-12-16T09:30:00.000Z')
})

test('also accepts 2026-12-16 10:30', () => {
  expect(parseCallLog(log(line({ at: '2026-12-16 10:30' })), NOW)[0]!.called_at.toISOString()).toBe('2026-12-16T09:30:00.000Z')
})

test('bad values stop with the line', () => {
  expect(() => parseCallLog(log(line({ at: '05/06/2026 10:30' })), NOW)).toThrow(/Line 2: called_at_WAT/)
  expect(() => parseCallLog(log(line({ meds: ['yes', '', '', '', '', '', '', ''] })), NOW)).toThrow(/Line 2: oxytocin/)
  expect(() => parseCallLog(log(line({ at: '2026-12-25 10:30' })), NOW)).toThrow(/Line 2/)
  expect(() => parseCallLog(log(line({ outcome: 'maybe' })), NOW)).toThrow(/Line 2: outcome/)
  expect(() => parseCallLog(log(line(), line({ id: '' })), NOW)).toThrow(/Line 3: facility_id/)
})

test('only answered calls with ok_to_publish yes are imported', async () => {
  const rows = parseCallLog(log(
    line({ id: 'T1' }),
    line({ id: 'T2', publish: 'no' }),
    line({ id: 'T2', outcome: 'call_back_later', publish: '' }),
  ), NOW)
  expect(await importCalls(db, rows)).toEqual({ reports: 5, facilities: 1 })
  expect(new Set((await reports()).map((r) => r.facility_id))).toEqual(new Set(['T1']))
})

test('dont_know, skipped and blank create no report', async () => {
  await importCalls(db, parseCallLog(log(line({ meds: ['dont_know', 'skipped', '', '', '', '', '', 'out'] })), NOW))
  expect(await reports()).toEqual([{ facility_id: 'T1', item_id: 'amoxicillin', state: 'out', source: 'phone_reported' }])
})

test('re-import applies corrections and withdrawn permission', async () => {
  await importCalls(db, parseCallLog(log(line({ meds: ['in', '', '', '', '', '', '', ''] })), NOW))
  await importCalls(db, parseCallLog(log(line({ meds: ['out', '', '', '', '', '', '', ''] })), NOW))
  expect((await reports()).map((r) => r.state)).toEqual(['out'])

  // A later call where the clinic says no takes back the earlier yes.
  const rows = parseCallLog(log(line({ meds: ['out', '', '', '', '', '', '', ''] }), line({ at: '2026-12-17 09:00', publish: 'no' })), NOW)
  await importCalls(db, rows, { allowEmpty: true })
  expect(await reports()).toEqual([])
})

test('re-import leaves staff_reported rows alone', async () => {
  await db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source) values ('T2', 'oxytocin', 'low', now(), 'staff_reported')`)
  await importCalls(db, parseCallLog(log(line({ meds: ['in', '', '', '', '', '', '', ''] })), NOW))
  await importCalls(db, parseCallLog(log(line({ meds: ['in', '', '', '', '', '', '', ''] })), NOW))
  expect((await reports()).map((r) => r.source).sort()).toEqual(['phone_reported', 'staff_reported'])
})

test('refuses to wipe existing reports with an empty log', async () => {
  await importCalls(db, parseCallLog(log(line()), NOW))
  await expect(importCalls(db, parseCallLog(log(), NOW))).rejects.toThrow(/empty|no reports/i)
  expect((await reports()).length).toBe(5)
  expect(await importCalls(db, parseCallLog(log(), NOW), { allowEmpty: true })).toEqual({ reports: 0, facilities: 0 })
})

test('an unknown clinic stops the import and changes nothing', async () => {
  await importCalls(db, parseCallLog(log(line()), NOW))
  await expect(importCalls(db, parseCallLog(log(line({ id: 'NOPE' })), NOW))).rejects.toThrow(/Line 2: .*NOPE/)
  expect((await reports()).length).toBe(5)
})

test('stats count clinics, not calls', () => {
  const rows = parseCallLog(log(
    line({ id: 'T1', outcome: 'no_answer', publish: '' }),
    line({ id: 'T1', outcome: 'no_answer', publish: '' }),
    line({ id: 'T1' }),
    line({ id: 'T2', outcome: 'no_answer', publish: '' }),
  ), NOW)
  expect(callStats(rows)).toMatchObject({ attempted: 2, answered: 1, publishable: 1 })
})

test('answered means someone at the clinic spoke', () => {
  const outcomes = ['answered', 'refused', 'call_back_later', 'no_answer', 'number_dead', 'wrong_number']
  const rows = parseCallLog(log(...outcomes.map((o, i) => line({ id: `X${i}`, outcome: o, publish: '' }))), NOW)
  expect(callStats(rows)).toMatchObject({ attempted: 6, answered: 3, publishable: 0 })
})

test('not_stocked is not counted as out', () => {
  const rows = parseCallLog(log(
    line({ id: 'T1', meds: ['out', 'not_stocked', '', '', '', '', '', ''] }),
    line({ id: 'T2', meds: ['in', 'out', '', '', '', '', '', ''] }),
  ), NOW)
  const { out } = callStats(rows)
  expect(out.oxytocin).toEqual({ out: 1, asked: 2 })
  expect(out.magnesium_sulphate).toEqual({ out: 1, asked: 1 })
})

test('stats use each clinic\'s latest publishable call', () => {
  const rows = parseCallLog(log(
    line({ id: 'T1', at: '2026-12-16 10:30', meds: ['out', '', '', '', '', '', '', ''] }),
    line({ id: 'T1', at: '2026-12-17 10:30', meds: ['in', '', '', '', '', '', '', ''] }),
  ), NOW)
  expect(callStats(rows).out.oxytocin).toEqual({ out: 0, asked: 1 })
})

test('a follow-up call with permission left blank keeps the clinic\'s earlier yes', async () => {
  const only = (s: string) => [s, '', '', '', '', '', '', '']
  const rows = parseCallLog(log(
    line({ at: '2026-12-15 10:00', meds: only('in') }),
    line({ at: '2026-12-17 10:00', publish: '', meds: only('out') }),
  ), NOW)
  await importCalls(db, rows)
  const latest = await db.query<{ state: string }>(`select state from stock_report where item_id = 'oxytocin' order by reported_at desc limit 1`)
  expect(latest[0]?.state).toBe('out')
  expect(callStats(rows).out.oxytocin).toEqual({ out: 1, asked: 1 })
})

test('a call with permission blank before any yes is not published', async () => {
  const only = (s: string) => [s, '', '', '', '', '', '', '']
  const rows = parseCallLog(log(
    line({ at: '2026-12-15 10:00', publish: '', meds: only('out') }),
    line({ at: '2026-12-17 10:00', meds: only('in') }),
  ), NOW)
  await importCalls(db, rows)
  expect((await reports()).map((r) => r.state)).toEqual(['in_stock'])
})
