import { createApp } from './app.ts'
import { checkCode, hashCode, newCode, revokeCode, setCode } from './codes.ts'
import type { Db } from './db.ts'
import { testDb } from './testing.ts'

let db: Db
let clock: Date
let app: ReturnType<typeof createApp>
let code: string

const minutes = (n: number) => { clock = new Date(clock.getTime() + n * 60_000) }
const post = async (body: unknown, ip = '102.89.1.1') => {
  const res = await app(new Request('http://local/api/reports', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), { ip })
  return { status: res.status, body: await res.json() as any }
}
const report = (over: Record<string, unknown> = {}) => ({ facility_id: 'T1', code, states: { oxytocin: 'in_stock' }, ...over })
const rows = () => db.query<{ facility_id: string; source: string; reported_at: Date }>('select facility_id, source, reported_at from stock_report order by id')

beforeEach(async () => {
  db = await testDb()
  clock = new Date('2026-12-18T09:00:00Z')
  app = createApp({ db, now: () => clock })
  code = await setCode(db, 'T1')
})
afterEach(async () => {
  vi.restoreAllMocks()
  await db.close()
})

test('codes are 8 unambiguous characters shown as XXXX-XXXX', () => {
  for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/)
})

test('a valid report appears in /api/status', async () => {
  expect(await post(report())).toEqual({ status: 201, body: { saved: 1 } })
  const res = await app(new Request('http://local/api/status?facility=T1&item=oxytocin'), { ip: '1' })
  const { statuses } = await res.json() as any
  expect(statuses[0]).toMatchObject({ source: 'staff_reported', text: 'In stock — reported by the clinic today' })
})

test('accepts lowercase, spaces and a missing hyphen', async () => {
  for (const typed of [code.toLowerCase(), `  ${code.replace('-', ' ')} `, code.replace('-', '')]) {
    expect((await post(report({ code: typed }))).status).toBe(201)
    minutes(1)
  }
})

test('wrong code, another clinic’s code, inactive code and unknown clinic all give the same 401', async () => {
  const other = await setCode(db, 'T2')
  const wrong = await post(report({ code: 'AAAA-AAAA' }))
  expect(wrong.status).toBe(401)
  expect(wrong.body.error.code).toBe('bad_code')
  expect(await post(report({ code: other }), '102.89.1.2')).toEqual(wrong)
  expect(await post(report({ facility_id: 'NOPE' }), '102.89.1.3')).toEqual(wrong)
  await revokeCode(db, 'T1', false)
  expect(await post(report(), '102.89.1.4')).toEqual(wrong)
  expect(await rows()).toEqual([])
})

test('nothing is saved when one item is invalid', async () => {
  expect((await post(report({ states: { oxytocin: 'in_stock', nope: 'out' } }))).status).toBe(400)
  const notStocked = await post(report({ states: { oxytocin: 'in_stock', misoprostol: 'not_stocked' } }))
  expect(notStocked).toMatchObject({ status: 400, body: { error: { code: 'invalid_report' } } })
  expect(await rows()).toEqual([])
})

test('empty states → 400', async () => {
  expect((await post(report({ states: {} }))).status).toBe(400)
  expect((await post(report({ states: undefined }))).status).toBe(400)
  expect((await post('{not json')).status).toBe(400)
  expect((await post(report({ facility_id: 7 }))).status).toBe(400)
})

test('the 6th wrong code from one address for one clinic in 15 minutes → 429', async () => {
  for (let i = 0; i < 5; i++) expect((await post(report({ code: 'AAAA-AAAA' }))).status).toBe(401)
  expect((await post(report({ code: 'AAAA-AAAA' }))).status).toBe(429)
  expect(await post(report())).toMatchObject({ status: 429, body: { error: { code: 'too_many' } } })
  expect((await post(report(), '102.89.9.9')).status).toBe(201)
  minutes(60)
  expect((await post(report({ code: 'AAAA-AAAA' }))).status).toBe(401)
})

test('the 61st code check on the whole server in a minute → 429, whatever address is claimed', async () => {
  for (let i = 0; i < 60; i++) expect((await post(report({ code: 'AAAA-AAAA' }), `10.0.${i}.1`)).status).toBe(401)
  expect((await post(report(), '10.0.99.1')).status).toBe(429)
  minutes(1)
  expect((await post(report(), '10.0.99.1')).status).toBe(201)
})

test('revoking stops the code and can remove only that clinic’s form reports', async () => {
  const other = await setCode(db, 'T2')
  expect((await post(report())).status).toBe(201)
  expect((await post(report({ facility_id: 'T2', code: other }))).status).toBe(201)
  await db.query(`insert into stock_report (facility_id, item_id, state, reported_at, source) values ('T1', 'paracetamol', 'low', now(), 'phone_reported')`)

  expect(await revokeCode(db, 'T1', true)).toEqual({ removed: 1 })
  expect((await rows()).map((r) => `${r.facility_id} ${r.source}`).sort()).toEqual(['T1 phone_reported', 'T2 staff_reported'])
  minutes(1)
  expect((await post(report())).status).toBe(401)
  expect(await revokeCode(db, 'T2', false)).toEqual({ removed: 0 })
})

test('the 7th accepted report for a clinic in 24 hours → 429', async () => {
  for (let i = 0; i < 6; i++) {
    expect((await post(report())).status).toBe(201)
    minutes(1)
  }
  expect((await post(report())).status).toBe(429)
  minutes(24 * 60)
  expect((await post(report())).status).toBe(201)
})

test('practice mode saves nothing and still checks everything', async () => {
  const practice = { facility_id: 'T2', code: 'practice', practice: true, states: { oxytocin: 'low' } }
  expect((await post({ ...practice, states: { nope: 'low' } })).status).toBe(400)
  expect(await post(practice)).toEqual({ status: 201, body: { saved: 0, practice: true } })
  expect((await post({ ...practice, code: 'AAAA-AAAA' })).status).toBe(401)
  expect((await post({ ...practice, facility_id: 'NOPE' })).status).toBe(401)
  expect((await post({ ...practice, practice: false })).status).toBe(401)
  expect(await rows()).toEqual([])
})

test('the server sets the time', async () => {
  expect((await post(report({ reported_at: '2020-01-01T00:00:00Z' }))).status).toBe(201)
  expect(new Date((await rows())[0]!.reported_at).toISOString()).toBe(clock.toISOString())
})

test('rejections are logged without the code', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await post(report({ code: 'WXYZ-2345' }))
  await post(report({ states: {} }))
  const logged = warn.mock.calls.map((c) => c.join(' ')).join('\n')
  expect(logged).toContain('T1')
  expect(logged).toContain('bad_code')
  expect(logged).toContain('invalid_report')
  expect(logged).not.toMatch(/WXYZ|2345/)
  expect(logged).not.toContain(code.replace('-', ''))
})

test('the stored hash does not contain the code', async () => {
  const [{ code_hash }] = await db.query<{ code_hash: string }>(`select code_hash from report_code where facility_id = 'T1'`) as [{ code_hash: string }]
  expect(code_hash).toMatch(/^scrypt\$/)
  expect(code_hash).not.toContain(code.replace('-', ''))
  expect(code_hash.toUpperCase()).not.toContain(code.slice(0, 4))
  expect(await hashCode(code)).not.toBe(code_hash)
  expect(await checkCode(db, 'T1', code)).toBe(true)
})

test('parallel wrong codes cannot get past the 5-wrong-codes limit', async () => {
  const answers = await Promise.all(Array.from({ length: 10 }, () => post(report({ code: 'AAAA-AAAA' }))))
  expect(answers.filter((a) => a.status === 401)).toHaveLength(5)
  expect(answers.filter((a) => a.status === 429)).toHaveLength(5)
})

test('junk sent for clinics that are not on the list does not use up the server limit', async () => {
  for (let i = 0; i < 61; i++) expect((await post(report({ facility_id: `NOPE${i}` }), `10.1.${i}.1`)).status).toBe(401)
  expect((await post(report(), '10.1.99.1')).status).toBe(201)
})

test('one address cannot use up the whole server limit', async () => {
  const practice = { facility_id: 'T2', code: 'practice', practice: true, states: { oxytocin: 'low' } }
  for (let i = 0; i < 20; i++) expect((await post(practice, '10.2.0.1')).status).toBe(201)
  expect((await post(report(), '10.2.0.1')).status).toBe(429)
  expect((await post(report(), '10.2.0.2')).status).toBe(201)
})

test('a clinic with no code takes about as long to answer as one with a code', async () => {
  const time = async (facility_id: string, ip: string) => { const t = performance.now(); await post(report({ facility_id, code: 'AAAA-AAAA' }), ip); return performance.now() - t }
  let withCode = 0, without = 0
  for (let i = 0; i < 3; i++) { withCode += await time('T1', `10.3.${i}.1`); without += await time('T2', `10.3.${i}.2`) }
  expect(without).toBeGreaterThan(withCode * 0.5)
})

test('a facility_id with line breaks cannot forge log lines', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await post(report({ facility_id: 'T1\nReport accepted: facility T2' }))
  const logged = warn.mock.calls.map((c) => c.join(' '))
  expect(logged).toHaveLength(1)
  expect(logged[0]).not.toContain('\n')
})

test('addresses of code checks are deleted after 24 hours even when no report arrives', async () => {
  await post(report({ code: 'AAAA-AAAA' }))
  minutes(24 * 60 + 1)
  await app(new Request('http://local/api/status'), { ip: '102.89.1.1' })
  expect(await db.query('select ip from code_attempt')).toEqual([])
})

test('an oversized USSD request is refused', async () => {
  const res = await app(new Request('http://local/api/ussd', { method: 'POST', body: 'text=' + '1*'.repeat(6000) }), { ip: '102.89.1.1' })
  expect(res.status).toBe(413)
})
