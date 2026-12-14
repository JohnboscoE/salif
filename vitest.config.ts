import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: '.',
  test: { globals: true, testTimeout: 60_000, hookTimeout: 60_000, include: ['shared/**/*.test.ts', 'server/**/*.test.ts', 'web/src/**/*.test.{ts,tsx}'] },
})
