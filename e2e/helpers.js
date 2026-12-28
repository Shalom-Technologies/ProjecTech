import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const apiDir = fileURLToPath(new URL('../apps/api/', import.meta.url))
// wrangler does not export its launcher, so find it next to its package.json
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))

// A throwaway account for one test run.
export const newUser = () => ({ name: 'E2E Tester', email: `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.com`, password: 'tumbleweed-orbit-47' })

// E2E_REMOTE=1 points these helpers at the live database instead of the one on this computer.
const where = process.env.E2E_REMOTE ? '--remote' : '--local'

// Marks an email as verified in the local database, as if the person had clicked the link we email.
export function verifyEmail(email) {
  if (!/^[\w.+-]+@example\.com$/.test(email)) throw new Error('only test addresses can be verified this way')
  execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'projectech-db', where, '--command', `UPDATE users SET email_verified = 1 WHERE email = '${email}'`], { cwd: apiDir, stdio: 'pipe', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } })
}

// Removes any leftover accounts made by these tests (and everything in them).
export function cleanupTestUsers() {
  // Local runs also clear the rate-limit counters, so repeated runs are not blocked. Never on the live database.
  const sql = "DELETE FROM users WHERE email LIKE 'e2e-%@example.com' OR email LIKE 'weak-%@example.com'" + (process.env.E2E_REMOTE ? '' : '; DELETE FROM rate_limits')
  execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'projectech-db', where, '--command', sql], { cwd: apiDir, stdio: 'pipe', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } })
}

export async function signUp(page, user) {
  await page.goto('/signup')
  await page.getByLabel('Name').fill(user.name)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel(/^Password/).fill(user.password)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await page.waitForURL('**/dashboard')
}
