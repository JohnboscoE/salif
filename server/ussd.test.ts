import { createApp } from './app.ts'
import type { Db } from './db.ts'
import { applySchema, setupDb, upsertItems } from './seed.ts'
import { getStatuses } from './status.ts'
import { memoryDb } from './testing.ts'
import { ussdReply } from './ussd.ts'

const NOW = new Date('2026-12-18T09:00:00Z')
const FAKE_PHONE = '+2340000000000' // not a real number format; never stored or logged
let db: Db

beforeAll(async () => {
  db = await memoryDb()
  await applySchema(db)
  await upsertItems(db)
  await setupDb(db)
})
afterAll(() => db.close())
afterEach(() => vi.restoreAllMocks())

const options = (reply: string) => reply.split('\n').slice(1).map((l) => l.match(/^(\d+) /)?.[1]).filter((n): n is string => !!n && n !== '0')

test('an empty text asks for the medicine', async () => {
  const r = await ussdReply(db, '', NOW)
  expect(r.startsWith('CON Salif: which medicine?')).toBe(true)
  expect(options(r)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
  expect(r).toContain('1 Oxytocin')
})

test('then ward, then clinic, then the answer', async () => {
  const ward = await ussdReply(db, '1', NOW)
  expect(ward.startsWith('CON Which ward?')).toBe(true)
  const clinic = await ussdReply(db, '1*1', NOW)
  expect(clinic.startsWith('CON Which clinic?')).toBe(true)
  const answer = await ussdReply(db, '1*1*1', NOW)
  expect(answer.startsWith('END ')).toBe(true)
  const firstWard = ward.split('\n')[1]!.replace(/^1 /, '')
  const [f] = await db.query<{ id: string }>('select id from facility where ward = $1 and not hidden order by name, id limit 1', [firstWard])
  const [s] = await getStatuses(db, { facility: f!.id, item: 'oxytocin' }, NOW)
  expect(answer).toContain(s!.text)
  expect(answer).toContain('Oxytocin')
})

test('0 shows the next page, and wraps to the first', async () => {
  // Kakau has 13 clinics: more than one screen.
  const wards = await ussdReply(db, '1', NOW)
  const kakau = wards.split('\n').find((l) => / Kakau$/.test(l))!.split(' ')[0]
  const base = `1*${kakau}`
  const first = await ussdReply(db, base, NOW)
  expect(first).toContain('\n0 More')
  const second = await ussdReply(db, `${base}*0`, NOW)
  expect(second).not.toEqual(first)
  expect(options(second)[0]).toBe(String(options(first).length + 1))
  let page = second, path = `${base}*0`
  for (let i = 0; i < 10 && page !== first; i++) { path += '*0'; page = await ussdReply(db, path, NOW) }
  expect(page).toEqual(first)
  // A clinic on the second page is chosen by its own number.
  const n = options(second)[0]!
  expect((await ussdReply(db, `${base}*0*${n}`, NOW)).startsWith('END ')).toBe(true)
})

test('every reachable screen is at most 182 characters', async () => {
  // The longest answers: an old "not normally stocked" report from last year at every clinic.
  await db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source)
    select id, 'magnesium_sulphate', 'not_stocked', '2025-11-30T09:00:00Z', 'phone_reported' from facility`)
  const seen = new Set<string>()
  let answers = 0, longest = 0
  async function walk(path: string, depth: number): Promise<void> {
    const r = await ussdReply(db, path, NOW)
    longest = Math.max(longest, r.length)
    expect(r.length, `${path}: ${r}`).toBeLessThanOrEqual(182)
    if (r.startsWith('END ')) { answers++; return }
    if (seen.has(`${depth}|${r}`)) return
    seen.add(`${depth}|${r}`)
    for (const n of options(r)) await walk(path ? `${path}*${n}` : n, depth + 1)
    if (r.includes('\n0 More')) await walk(path ? `${path}*0` : '0', depth)
  }
  await walk('2', 1)
  expect(answers).toBe(65)
  expect(await ussdReply(db, '', NOW)).not.toContain('0 More')
})

test('a choice not on the list ends politely', async () => {
  const polite = 'END Sorry, that choice is not on the list. Please try again.'
  expect(await ussdReply(db, '9', NOW)).toBe(polite)
  expect(await ussdReply(db, 'x', NOW)).toBe(polite)
  expect(await ussdReply(db, '1*999', NOW)).toBe(polite)
  const kakau = (await ussdReply(db, '1', NOW)).split('\n').find((l) => / Kakau$/.test(l))!.split(' ')[0]
  const first = await ussdReply(db, `1*${kakau}`, NOW)
  const beyond = Number(options(first).at(-1)) + 1
  expect(await ussdReply(db, `1*${kakau}*${beyond}`, NOW)).toBe(polite) // a clinic on the next page, not this one
  expect((await ussdReply(db, `1*${kakau}*0*${beyond}`, NOW)).startsWith('END ')).toBe(true)
})

test('the API answers in text/plain and reads only text', async () => {
  const app = createApp({ db, now: () => NOW })
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const body = new URLSearchParams({ sessionId: 'ATUid_1', serviceCode: '*384*1#', phoneNumber: FAKE_PHONE, text: '' })
  const res = await app(new Request('http://local/api/ussd', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body }), { ip: '1' })
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toMatch(/^text\/plain/)
  expect(await res.text()).toMatch(/^CON Salif: which medicine\?/)

  const logged = [...log.mock.calls, ...warn.mock.calls, ...error.mock.calls].flat().join(' ')
  expect(logged).not.toContain(FAKE_PHONE.slice(4))
  const tables = await db.query<{ t: string }>(`select string_agg(t, ' ') as t from (
    select row_to_json(s)::text as t from stock_report s union all select row_to_json(c)::text from code_attempt c
    union all select row_to_json(r)::text from report_code r) x`)
  expect(tables[0]?.t ?? '').not.toContain(FAKE_PHONE.slice(4))
})

test('two clinics never look the same in a menu', async () => {
  const wards = (await ussdReply(db, '1', NOW)).split('\n').slice(1).map((l) => l.split(' ')[0]!)
  for (const w of wards) {
    const labels: string[] = []
    let path = `1*${w}`
    for (let i = 0; i < 5; i++) {
      const r = await ussdReply(db, path, NOW)
      const lines = r.split('\n').slice(1).filter((l) => !l.startsWith('0 '))
      if (labels.includes(lines[0]!)) break
      labels.push(...lines)
      if (!r.includes('\n0 More')) break
      path += '*0'
    }
    const names = labels.map((l) => l.replace(/^\d+ /, ''))
    expect(new Set(names).size, `ward ${w}: ${names.join(' | ')}`).toBe(names.length)
  }
})
