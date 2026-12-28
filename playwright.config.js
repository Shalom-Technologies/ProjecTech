import { defineConfig } from '@playwright/test'

// End-to-end tests drive the real app in a real browser (your installed Chrome).
//
//   npm run e2e                                  the local servers (started for you if they are not running)
//   E2E_BASE_URL=http://localhost:8787 npm run e2e   the app served by the Worker alone, as it is online
//   E2E_BASE_URL=https://projectech.dev E2E_REMOTE=1 npm run e2e   the live site (makes and deletes test accounts)
const external = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: external || 'http://localhost:5173', channel: 'chrome', headless: true, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: external
    ? undefined
    : [
        { command: 'npm run dev:api', url: 'http://127.0.0.1:8787/api/health', reuseExistingServer: true, timeout: 120_000 },
        { command: 'npm run dev:web', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 120_000 },
      ],
})
