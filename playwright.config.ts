import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 100000,
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    actionTimeout: 12000,
    baseURL: 'http://localhost:5173',
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60000,
  },
})
