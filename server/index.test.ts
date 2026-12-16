import { spawnSync } from 'node:child_process'

test('the local demo server refuses to start with the live database settings', () => {
  const run = spawnSync(process.execPath, ['--import', 'tsx', 'server/index.ts', '--demo'], {
    env: { ...process.env, SALIF_LIVE: '1', DATABASE_URL: 'postgres://nobody:none@203.0.113.1:5432/x', PORT: '0' },
    encoding: 'utf8', timeout: 60_000,
  })
  expect(run.status).not.toBe(0)
  expect(run.stderr).toContain('demo data never goes near the live database')
}, 90_000)
