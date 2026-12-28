import { defineConfig } from '@playwright/test'

// End-to-end tests drive the real app in a real browser (your installed Chrome), against the local servers.
// Run them with:  npm run e2e   (it starts the servers itself if they are not already running)
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5173', channel: 'chrome', headless: true, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    { command: 'npm run dev:api', url: 'http://127.0.0.1:8787/api/health', reuseExistingServer: true, timeout: 120_000 },
    { command: 'npm run dev:web', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 120_000 },
  ],
})
