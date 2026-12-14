import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: '.',
  test: { globals: true, include: ['shared/**/*.test.ts', 'server/**/*.test.ts', 'web/src/**/*.test.{ts,tsx}'] },
})
