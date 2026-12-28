import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { newUser, signUp, verifyEmail, cleanupTestUsers } from './helpers.js'

// Automated accessibility checks (colour contrast, labels, names, structure). They catch roughly a third of the problems
// a person using a screen reader or keyboard would meet, so they are a floor, not a finish line.

const user = newUser()
let page, context, siteUrl
const seriousOnly = (v) => ['serious', 'critical'].includes(v.impact)

async function scan(label, target = page) {
  const result = await new AxeBuilder({ page: target }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const bad = result.violations.filter(seriousOnly)
  const report = bad.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')}  [${(n.any[0]?.message || n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 150)}]`).join('\n    ')}`).join('\n  ')
  // Soft: keep scanning the other pages, and report everything at the end.
  expect.soft(report, label).toBe('')
}

test.beforeAll(() => cleanupTestUsers())

test('public pages', async ({ page: visitor }) => {
  for (const path of ['/', '/login', '/signup', '/forgot-password', '/terms', '/privacy', '/acceptable-use']) {
    await visitor.goto(path)
    await visitor.waitForLoadState('networkidle')
    await scan(path, visitor)
  }
})

// The rest follows one signed-in person, in order.
test.describe('signed in', () => {
  test.describe.configure({ mode: 'serial' })
  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext()
    page = await context.newPage()
  })
  test.afterAll(async () => { await context.close(); cleanupTestUsers() })

  test('signed-in pages', async () => {
    await signUp(page, user)
    verifyEmail(user.email)
    await page.reload()
    await scan('dashboard (empty)')
    await page.getByRole('button', { name: 'New site' }).first().click()
    await scan('dashboard (new site form)')
    await page.getByPlaceholder('e.g. Kahawa Corner').fill('A11y Cafe')
    await page.locator('.tpl-card', { hasText: 'Blank' }).click()
    await page.getByRole('button', { name: 'Create site' }).click()
    await page.waitForURL(/\/sites\/[^/]+$/)
    await page.waitForLoadState('networkidle')
    await scan('site settings')
    for (const path of ['/plans', '/account', '/billing/return']) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await scan(path)
    }
  })

  test('the editor', async () => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /A11y Cafe/ }).first().click()
    await expect(page.locator('.ed-frame')).toBeVisible()
    await page.locator('.lib-item', { hasText: /^Contact$/ }).click()
    await scan('editor (light)')
    await page.getByRole('button', { name: 'Switch editor theme' }).click()
    await scan('editor (dark)')
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByRole('link', { name: /View site/ })).toBeVisible({ timeout: 30_000 })
    siteUrl = await page.getByRole('link', { name: /View site/ }).getAttribute('href')
  })

  test('a published site, and the reply page', async ({ browser }) => {
    const visitor = await (await browser.newContext()).newPage()
    await visitor.goto(siteUrl)
    await scan('published site', visitor)
    await visitor.getByLabel('Your name').fill('Visitor')
    await visitor.getByLabel('Email').fill('v@example.com')
    await visitor.getByLabel('Message').fill('Hello')
    await visitor.getByRole('button', { name: 'Send message' }).click()
    await expect(visitor.getByRole('heading', { name: 'Thank you!' })).toBeVisible()
    await scan('thank-you page', visitor)
    await visitor.context().close()
  })
})
