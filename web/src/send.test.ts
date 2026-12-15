import { sendReport } from './send.ts'

const body = { facility_id: 'T1', code: 'ABCD-EFGH', states: { oxytocin: 'in_stock' as const }, practice: false }
const reply = (status: number, json: unknown) => (async () =>
  new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } })) as typeof fetch

afterEach(() => vi.useRealTimers())

test('sent', async () => {
  let sent: RequestInit | undefined
  const f = (async (_u: string, init: RequestInit) => { sent = init; return reply(201, { saved: 1 })('') }) as unknown as typeof fetch
  expect(await sendReport(f, body)).toEqual({ ok: true, saved: 1, practice: false })
  expect(sent!.method).toBe('POST')
  expect(JSON.parse(String(sent!.body))).toEqual(body)
  expect(await sendReport(reply(201, { saved: 0, practice: true }), { ...body, practice: true })).toEqual({ ok: true, saved: 0, practice: true })
})

test('each failure has its own message', async () => {
  expect(await sendReport(reply(401, { error: { code: 'bad_code' } }), body)).toEqual({ ok: false, message: "That code doesn't match this clinic." })
  expect(await sendReport(reply(429, { error: { code: 'too_many' } }), body)).toEqual({ ok: false, message: 'Too many tries. Please wait and try again.' })
  expect(await sendReport(reply(400, { error: { code: 'invalid_report' } }), body)).toMatchObject({ ok: false, message: expect.stringContaining('Choose') })
  expect(await sendReport(reply(500, { error: { code: 'server_error' } }), body)).toMatchObject({ ok: false, message: expect.stringContaining('Not sent') })
  const html = (async () => new Response('<html>', { status: 502, headers: { 'content-type': 'text/html' } })) as typeof fetch
  expect(await sendReport(html, body)).toMatchObject({ ok: false, message: expect.stringContaining('Not sent') })
})

test('no network or no answer in 15 seconds: not sent, offline', async () => {
  const offline = (async () => { throw new TypeError('Failed to fetch') }) as typeof fetch
  expect(await sendReport(offline, body)).toEqual({ ok: false, message: "Not sent. You're offline." })
  vi.useFakeTimers()
  const pending = sendReport((() => new Promise<Response>(() => {})) as typeof fetch, body)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(await pending).toEqual({ ok: false, message: "Not sent. You're offline." })
})
