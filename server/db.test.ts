import { makePool } from './db.ts'

test('a dropped database connection is logged, not left to crash the server', async () => {
  const pool = makePool('postgres://nobody:none@203.0.113.1:5432/x')
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => pool.emit('error', new Error('Connection terminated unexpectedly'))).not.toThrow()
  expect(log).toHaveBeenCalledWith('Database connection dropped:', 'Connection terminated unexpectedly')
  log.mockRestore()
  await pool.end()
})
