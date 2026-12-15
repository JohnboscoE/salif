import { clientIp, restorePath } from './vercel.ts'

test('a rewritten request gets its original API path back', () => {
  const req = restorePath(new Request('https://salif.example/api?__path=status&facility=T1'))
  expect(new URL(req.url).pathname).toBe('/api/status')
  expect(new URL(req.url).search).toBe('?facility=T1')
})

test('a request that kept its path is left alone, method and body included', async () => {
  const req = new Request('https://salif.example/api/ussd', { method: 'POST', body: 'text=1' })
  const out = restorePath(req)
  expect(new URL(out.url).pathname).toBe('/api/ussd')
  expect(out.method).toBe('POST')
  expect(await out.text()).toBe('text=1')
})

test('the path cannot escape /api', () => {
  expect(new URL(restorePath(new Request('https://salif.example/api?__path=../secret')).url).pathname).toBe('/api/secret')
})

test('client IP is the first x-forwarded-for value', () => {
  expect(clientIp(new Request('https://x/api', { headers: { 'x-forwarded-for': '102.89.1.2, 10.0.0.1' } }))).toBe('102.89.1.2')
  expect(clientIp(new Request('https://x/api'))).toBe('unknown')
})
