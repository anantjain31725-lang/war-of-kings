import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/war-of-kings/' : '/',
  plugins: [react(), tailwind()],
  server: { watch: { ignored: ['**/.local/**', '**/test-results/**', '**/playwright-report/**'] } },
  build: { license: { fileName: 'third-party-licenses.md' }, chunkSizeWarningLimit: 1250 },
  test: { include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 15000 },
}))
