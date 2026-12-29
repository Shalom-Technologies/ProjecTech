import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { newUser, signUp, verifyEmail, cleanupTestUsers } from './helpers.js'
import { kitStyle } from '../packages/schema/src/style.js'

// The AI questions and design choices. The AI itself is stubbed in the browser, so this costs nothing.
const interview = { summary: "Here's what I understood: a barbershop in Kilimani.", questions: [
  { id: 'q1', text: 'What feeling should visitors get?', options: ['Sharp', 'Relaxed', 'Family friendly'] },
  { id: 'q2', text: 'Anything you are proud of?', options: [] },
] }
const concept = (name, primary, kit) => ({ name, mood: `${name} mood`, headline: `${name} headline`, colors: { primary, background: '#fffaf5', text: '#2b1d14' }, fonts: { heading: 'Lora', body: 'Inter' }, style: kitStyle(kit), direction: 1 })
const concepts = [concept('Morning Market', '#ea580c', 'friendly'), concept('Night Shift', '#15803d', 'bold'), concept('Quiet Hours', '#7c3aed', 'luxe')]

test.describe.configure({ mode: 'serial' })
const user = newUser()
let page, ctx, created

test.beforeAll(async ({ browser }) => {
  cleanupTestUsers()
  ctx = await browser.newContext()
  page = await ctx.newPage()
  await signUp(page, user)
  verifyEmail(user.email)
  await page.route('**/api/ai/usage', (r) => r.fulfill({ json: { configured: true, generate: { used: 0, limit: 1 }, edit: { used: 0, limit: 10 } } }))
  await page.route('**/api/ai/interview', (r) => r.fulfill({ json: interview }))
  await page.route('**/api/ai/concepts', (r) => r.fulfill({ json: { concepts } }))
  await page.route('**/api/sites', (r) => {
    if (r.request().method() !== 'POST') return r.continue()
    created = r.request().postDataJSON()
    return r.fulfill({ status: 201, json: { site: { id: 'stub', name: 'Sharp Cuts' } } })
  })
})
test.afterAll(async () => { await ctx.close(); cleanupTestUsers() })

test('asks questions, shows three looks, and builds with the chosen one', async () => {
  await page.goto('/dashboard')
  await page.getByRole('button', { name: /new site/i }).click()
  await page.getByLabel('Site name').fill('Sharp Cuts')
  await page.getByLabel(/Tell us about your business/).fill('A barbershop in Kilimani, Nairobi. Haircuts, beards and kids cuts.')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByText(/Here's what I understood/)).toBeVisible()
  await page.getByRole('button', { name: 'Relaxed' }).click()
  await expect(page.getByRole('button', { name: 'Relaxed' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Anything you are proud of? (your own words)').fill('Open since the 90s')
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([])
  await page.getByRole('button', { name: 'Show me design ideas' }).click()

  await expect(page.getByRole('heading', { name: 'Pick a look' })).toBeVisible()
  await expect(page.locator('.wiz-concept')).toHaveCount(3)
  await page.screenshot({ path: '.scratch/wizard-concepts.png', fullPage: true })
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([])
  await page.locator('.wiz-concept b', { hasText: 'Night Shift' }).click()
  await page.getByRole('button', { name: 'Build with this look' }).click()

  await expect.poll(() => created).toBeTruthy()
  expect(created.templateId).toBe('ai')
  expect(created.concept.name).toBe('Night Shift')
  expect(created.concept.style.kit).toBe('bold')
  expect(created.answers).toEqual([{ q: 'What feeling should visitors get?', a: 'Relaxed' }, { q: 'Anything you are proud of?', a: 'Open since the 90s' }])
})

test('questions can all be skipped', async () => {
  created = null
  await page.goto('/dashboard')
  await page.getByRole('button', { name: /new site/i }).click()
  await page.getByLabel('Site name').fill('Skippy')
  await page.getByLabel(/Tell us about your business/).fill('A small bakery in Nakuru selling bread and cakes.')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Skip, surprise me' }).click()
  await expect(page.locator('.wiz-concept')).toHaveCount(3)
  await page.getByRole('button', { name: 'Build with this look' }).click()
  await expect.poll(() => created).toBeTruthy()
  expect(created.answers).toEqual([])
})
