import { test, expect } from '@playwright/test'
import { newUser, signUp, verifyEmail, cleanupTestUsers } from './helpers.js'

// One person's whole trip: sign up, build a site, publish it, be a visitor, read the message, delete everything.
test.describe.configure({ mode: 'serial' })

const user = newUser()
let siteUrl
let page // the owner's browser, kept for the whole journey so they stay signed in
let owner

test.beforeAll(async ({ browser }) => {
  cleanupTestUsers() // start from a clean slate: no leftovers, and no rate-limit counters from earlier runs
  owner = await browser.newContext()
  page = await owner.newPage()
})
test.afterAll(async () => {
  await owner.close()
  cleanupTestUsers() // a safety net, in case a test stopped before it deleted its account
})

test('signs up and lands on an empty dashboard', async () => {
  await signUp(page, user)
  await expect(page.getByRole('heading', { name: /sites/i }).first()).toBeVisible()
  await expect(page.getByText('No sites yet')).toBeVisible()
})

test('refuses an easy password', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/signup')
  await page.getByLabel('Name').fill('Weak Pass')
  await page.getByLabel('Email').fill(`weak-${Date.now()}@example.com`)
  await page.getByLabel(/^Password/).fill('password123')
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page.getByRole('alert')).toContainText(/too easy to guess/i)
})

test('builds a site with a contact form and edits its text', async () => {
  await page.goto('/dashboard')
  verifyEmail(user.email)
  await page.reload()

  await page.getByRole('button', { name: 'New site' }).first().click()
  await page.getByPlaceholder('e.g. Kahawa Corner').fill('E2E Cafe')
  await page.locator('.tpl-card', { hasText: 'Blank' }).click()
  await page.getByRole('button', { name: 'Create site' }).click()
  await page.getByRole('link', { name: 'Open the editor' }).click()
  await expect(page.locator('.ed-frame')).toBeVisible()

  // Add a contact section (it comes with a form) and change the first heading.
  await page.locator('.lib-item', { hasText: /^Contact$/ }).click()
  await expect(page.locator('.ed-frame form.sv-form')).toBeVisible()
  const heading = page.locator('.ed-frame h1 [contenteditable], .ed-frame h1[contenteditable]').first()
  await heading.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Fresh coffee, made for you')
  await expect(page.locator('.ed-state')).toHaveText('All changes saved', { timeout: 30_000 })
})

test('publishes, and a visitor sees the site and can send a message', async ({ browser }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: /E2E Cafe/ }).first().click()
  await expect(page.locator('.ed-frame')).toBeVisible()
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.getByRole('link', { name: /View site/ })).toBeVisible({ timeout: 30_000 })
  siteUrl = await page.getByRole('link', { name: /View site/ }).getAttribute('href')
  expect(siteUrl).toMatch(/^http:\/\/e2e-cafe[a-z0-9-]*\.localhost:8787/)

  // A visitor with no account.
  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto(siteUrl)
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Fresh coffee, made for you')
  await expect(visitor.getByText('Made with ProjecTech')).toBeVisible()
  expect(await visitor.locator('script').count()).toBe(0)

  // What they type must be readable (dark text on a light box), and the message must arrive.
  const name = visitor.getByLabel('Your name')
  await name.fill('Wanjiru')
  const colour = await name.evaluate((el) => getComputedStyle(el).color)
  const background = await name.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(colour).not.toBe(background)
  expect(colour).toBe('rgb(17, 24, 39)')
  await visitor.getByLabel('Email').fill('wanjiru@example.com')
  await visitor.getByLabel('Message').fill('Do you deliver to Nakuru?')
  await visitor.getByRole('button', { name: 'Send message' }).click()
  await expect(visitor.getByRole('heading', { name: 'Thank you!' })).toBeVisible()
  await visitor.getByRole('link', { name: /Back to E2E Cafe/ }).click()
  await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible()
  await visitor.context().close()
})

test('the owner reads the message', async () => {
  await page.goto('/dashboard')
  await expect(page.getByText('1 new')).toBeVisible()
  await page.getByRole('link', { name: /Messages and visits/ }).click()
  await expect(page.getByText('Do you deliver to Nakuru?')).toBeVisible()
  await page.getByRole('button', { name: 'Mark as read' }).click()
  await expect(page.getByRole('button', { name: 'Mark as new' })).toBeVisible()
})

test('changes the password, then deletes the account and the site disappears', async ({ browser }) => {
  await page.goto('/account')
  await page.getByLabel('Current password').fill(user.password)
  await page.getByLabel('New password').fill('another-long-phrase-83')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByRole('status')).toContainText('password was changed')
  user.password = 'another-long-phrase-83'

  await page.getByRole('button', { name: /Delete my account/ }).click()
  await page.getByLabel(/Type your password/).fill(user.password)
  await page.getByRole('button', { name: 'Yes, delete everything' }).click()
  await page.waitForURL(/localhost:5173\/?$/)

  const visitor = await (await browser.newContext()).newPage()
  const res = await visitor.goto(siteUrl)
  expect(res.status()).toBe(404)
  await visitor.context().close()
})
