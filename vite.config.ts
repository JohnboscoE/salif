import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: 'web',
  plugins: [react()],
  // Two pages: the landing page at / and the app at /app/.
  build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input: { main: page('./web/index.html'), app: page('./web/app/index.html') } } },
  server: { proxy: { '/api': 'http://localhost:3000' } },
  preview: { proxy: { '/api': process.env.SALIF_API ?? 'http://localhost:3000' } },
})
