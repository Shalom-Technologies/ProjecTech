import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setup } from './helpers.js'
import { runMaintenance } from '../src/lib/maintenance.js'

let t
const json = (r) => r.json()
const DAY = 86400
const now = () => Math.floor(Date.now() / 1000)
const SECRET = 'sk_test_unit'

// A pretend Paystack. `paid` holds the outcome per reference (default: success), and `calls` records what we asked it.
let paid, calls
function paystack(method, path, body) {
  calls.push({ method, path, body })
  if (path === '/transaction/initialize') return { authorization_url: `https://checkout.paystack.test/${body.reference}`, reference: body.reference }
  const ref = decodeURIComponent(path.split('/').pop())
  const o = paid[ref] || {}
  return { status: o.status || 'success', amount: o.amount ?? (o.row?.amount ?? 0), currency: o.currency || 'KES', id: 4242, channel: o.channel || 'mobile_money', reference: ref }
}

beforeAll(async () => { t = await setup() })
afterAll(() => t.dispose())
beforeEach(() => {
  paid = {}
  calls = []
  t.env.PAYSTACK_MOCK = paystack
  t.env.PAYSTACK_SECRET_KEY = SECRET
  t.env.ALLOW_PLAN_SWITCH = ''
})

const userRow = (email) => t.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first()
const payRow = (ref) => t.env.DB.prepare('SELECT * FROM payments WHERE reference = ?').bind(ref).first()
async function checkout(cookie, plan) {
  const res = await t.call('/api/billing/checkout', { cookie, body: { plan } })
  return { res, out: await json(res.clone()) }
}
// Tell the pretend Paystack that this payment went through for exactly the amount we asked.
async function markPaid(ref, extra = {}) {
  const row = await payRow(ref)
  paid[ref] = { status: 'success', amount: row.amount * 100, ...extra }
}
const sign = (body) => createHmac('sha512', SECRET).update(body).digest('hex')

describe('prices', () => {
  it('charges KES 500 for Starter and KES 1,500 for Pro', async () => {
    const cookie = await t.signupVerified('b-prices@example.com')
    const out = await json(await t.call('/api/billing', { method: 'GET', cookie }))
    expect(out.enabled).toBe(true)
    expect(out.quotes.starter).toMatchObject({ amount: 500, kind: 'new' })
    expect(out.quotes.pro).toMatchObject({ amount: 1500, kind: 'new' })
  })
})

describe('starting a payment', () => {
  it('needs login', async () => {
    expect((await t.call('/api/billing', { method: 'GET' })).status).toBe(401)
    expect((await t.call('/api/billing/checkout', { body: { plan: 'starter' } })).status).toBe(401)
  })

  it('is closed when Paystack is not set up', async () => {
    const cookie = await t.signupVerified('b-closed@example.com')
    delete t.env.PAYSTACK_MOCK
    delete t.env.PAYSTACK_SECRET_KEY
    expect((await t.call('/api/billing', { method: 'GET', cookie }).then(json)).enabled).toBe(false)
    const { res, out } = await checkout(cookie, 'starter')
    expect(res.status).toBe(503)
    expect(out.code).toBe('billing_unavailable')
  })

  it('wants a verified email so the receipt reaches a real inbox', async () => {
    const cookie = await t.signup('b-unverified@example.com')
    const { res, out } = await checkout(cookie, 'starter')
    expect(res.status).toBe(403)
    expect(out.code).toBe('email_unverified')
    expect(calls).toHaveLength(0)
  })

  it('says when payments are test payments, so nobody thinks money is being taken', async () => {
    const cookie = await t.signupVerified('b-mode@example.com')
    t.env.PAYSTACK_SECRET_KEY = 'sk_test_abc'
    expect((await json(await t.call('/api/billing', { method: 'GET', cookie }))).testMode).toBe(true)
    t.env.PAYSTACK_SECRET_KEY = 'sk_live_abc'
    expect((await json(await t.call('/api/billing', { method: 'GET', cookie }))).testMode).toBe(false)
  })

  it('refuses the free plan and unknown plans', async () => {
    const cookie = await t.signupVerified('b-bad@example.com')
    expect((await checkout(cookie, 'free')).res.status).toBe(400)
    expect((await checkout(cookie, 'platinum')).res.status).toBe(400)
  })

  it('records the attempt and sends the person to Paystack in shillings (as cents)', async () => {
    const cookie = await t.signupVerified('b-start@example.com')
    const { res, out } = await checkout(cookie, 'starter')
    expect(res.status).toBe(200)
    expect(out.url).toBe(`https://checkout.paystack.test/${out.reference}`)
    expect(calls[0].body).toMatchObject({ email: 'b-start@example.com', amount: 50000, currency: 'KES', callback_url: 'http://localhost:5173/billing/return' })
    expect(await payRow(out.reference)).toMatchObject({ status: 'pending', plan: 'starter', amount: 500, kind: 'new' })
    expect((await userRow('b-start@example.com')).plan).toBe('free')
  })

  it('marks the attempt failed if Paystack cannot be reached', async () => {
    const cookie = await t.signupVerified('b-down@example.com')
    t.env.PAYSTACK_MOCK = () => { throw new Error('boom') }
    const res = await t.call('/api/billing/checkout', { cookie, body: { plan: 'starter' } })
    expect(res.status).toBe(502)
    const row = await t.env.DB.prepare("SELECT status FROM payments WHERE email = 'b-down@example.com'").first()
    expect(row.status).toBe('failed')
  })
})

describe('finishing a payment', () => {
  it('gives the plan for 30 days once Paystack confirms, and only once', async () => {
    const cookie = await t.signupVerified('b-pay@example.com')
    const { out } = await checkout(cookie, 'starter')
    await markPaid(out.reference)
    const first = await json(await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } }))
    expect(first.status).toBe('success')
    expect(first.plan).toBe('starter')
    expect(first.expiresAt).toBeGreaterThan(now() + 29.9 * DAY)
    expect(first.expiresAt).toBeLessThan(now() + 30.1 * DAY)
    // Coming back to the page again, or a webhook arriving late, must not add another month.
    const again = await json(await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } }))
    expect(again.expiresAt).toBe(first.expiresAt)
    expect(await payRow(out.reference)).toMatchObject({ status: 'success', channel: 'mobile_money', provider_id: '4242' })
    expect((await payRow(out.reference)).expires_at).toBe(first.expiresAt)
    // The limits follow at once.
    const plan = await json(await t.call('/api/plan', { method: 'GET', cookie }))
    expect(plan.plan).toBe('starter')
    expect(plan.limits.sites).toBe(3)
  })

  it('mails a receipt', async () => {
    const cookie = await t.signupVerified('b-receipt@example.com')
    const logged = []
    const orig = console.log
    console.log = (...a) => { logged.push(a.join(' ')); }
    try {
      const { out } = await checkout(cookie, 'starter')
      await markPaid(out.reference)
      await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    } finally { console.log = orig }
    expect(logged.join('\n')).toMatch(/to=b-receipt@example.com subject="Payment received: Starter plan"/)
  })

  it('does not grant anything while the payment is still pending, failed or abandoned', async () => {
    const cookie = await t.signupVerified('b-nopay@example.com')
    const { out } = await checkout(cookie, 'starter')
    paid[out.reference] = { status: 'pending' }
    expect((await json(await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } }))).status).toBe('pending')
    expect((await userRow('b-nopay@example.com')).plan).toBe('free')
    paid[out.reference] = { status: 'failed' }
    expect((await json(await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } }))).status).toBe('failed')
    expect((await userRow('b-nopay@example.com')).plan).toBe('free')
    expect((await payRow(out.reference)).status).toBe('failed')
  })

  it('refuses a payment for the wrong amount or currency', async () => {
    const cookie = await t.signupVerified('b-short@example.com')
    const a = await checkout(cookie, 'pro')
    paid[a.out.reference] = { status: 'success', amount: 100 * 100 }
    expect((await json(await t.call('/api/billing/verify', { cookie, body: { reference: a.out.reference } }))).status).toBe('rejected')
    const b = await checkout(cookie, 'pro')
    paid[b.out.reference] = { status: 'success', amount: 1500 * 100, currency: 'USD' }
    expect((await json(await t.call('/api/billing/verify', { cookie, body: { reference: b.out.reference } }))).status).toBe('rejected')
    expect((await userRow('b-short@example.com')).plan).toBe('free')
  })

  it("cannot be used with someone else's payment", async () => {
    const owner = await t.signupVerified('b-owner@example.com')
    const other = await t.signupVerified('b-other@example.com')
    const { out } = await checkout(owner, 'starter')
    await markPaid(out.reference)
    expect((await t.call('/api/billing/verify', { cookie: other, body: { reference: out.reference } })).status).toBe(404)
    expect((await userRow('b-other@example.com')).plan).toBe('free')
  })

  it('handles the return page and the webhook arriving at the same moment', async () => {
    const cookie = await t.signupVerified('b-race@example.com')
    const { out } = await checkout(cookie, 'starter')
    await markPaid(out.reference)
    const body = JSON.stringify({ event: 'charge.success', data: { reference: out.reference } })
    const hook = () => t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': sign(body) } })
    const verifyIt = () => t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    const results = await Promise.all([verifyIt(), hook(), verifyIt(), hook()])
    expect(results.every((r) => r.status === 200)).toBe(true)
    const u = await userRow('b-race@example.com')
    expect(u.plan).toBe('starter')
    expect(u.plan_expires_at).toBeLessThan(now() + 30.1 * DAY)
  })
})

describe('the webhook', () => {
  it('rejects anything not signed by Paystack', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'x' } })
    expect((await t.call('/api/billing/webhook', { raw: body, type: 'application/json' })).status).toBe(401)
    expect((await t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': 'nope' } })).status).toBe(401)
    expect((await t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': sign(body + ' ') } })).status).toBe(401)
  })

  it('gives the plan when Paystack reports a payment, even if the person never came back', async () => {
    const cookie = await t.signupVerified('b-hook@example.com')
    const { out } = await checkout(cookie, 'pro')
    await markPaid(out.reference)
    const body = JSON.stringify({ event: 'charge.success', data: { reference: out.reference } })
    const res = await t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': sign(body) } })
    expect(res.status).toBe(200)
    expect((await userRow('b-hook@example.com')).plan).toBe('pro')
  })

  it('does not believe the webhook alone: it asks Paystack, which says it was not paid', async () => {
    const cookie = await t.signupVerified('b-lie@example.com')
    const { out } = await checkout(cookie, 'pro')
    paid[out.reference] = { status: 'failed' }
    const body = JSON.stringify({ event: 'charge.success', data: { reference: out.reference } })
    await t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': sign(body) } })
    expect((await userRow('b-lie@example.com')).plan).toBe('free')
  })

  it('ignores references it has never seen and other events', async () => {
    for (const body of [JSON.stringify({ event: 'charge.success', data: { reference: 'pt_unknown' } }), JSON.stringify({ event: 'transfer.success', data: {} }), 'not json']) {
      const res = await t.call('/api/billing/webhook', { raw: body, type: 'application/json', headers: { 'x-paystack-signature': sign(body) } })
      expect(res.status).toBe(200)
    }
  })
})

describe('renewing, upgrading and ending', () => {
  async function onPlan(email, plan, daysLeft) {
    const cookie = await t.signupVerified(email)
    await t.env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE email = ?').bind(plan, now() + daysLeft * DAY, email).run()
    return cookie
  }

  it('adds 30 days on to the end date when renewing early', async () => {
    const cookie = await onPlan('b-renew@example.com', 'starter', 10)
    const { out } = await checkout(cookie, 'starter')
    expect((await payRow(out.reference)).kind).toBe('renewal')
    await markPaid(out.reference)
    await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    const left = ((await userRow('b-renew@example.com')).plan_expires_at - now()) / DAY
    expect(left).toBeGreaterThan(39.9)
    expect(left).toBeLessThan(40.1)
  })

  it('credits the days left when upgrading', async () => {
    const cookie = await onPlan('b-up@example.com', 'starter', 15)
    const q = (await json(await t.call('/api/billing', { method: 'GET', cookie }))).quotes.pro
    expect(q).toMatchObject({ amount: 1250, kind: 'upgrade', credit: 250 })
    const { out } = await checkout(cookie, 'pro')
    expect((await payRow(out.reference)).amount).toBe(1250)
    expect(calls[0].body.amount).toBe(125000)
    await markPaid(out.reference)
    await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    const u = await userRow('b-up@example.com')
    expect(u.plan).toBe('pro')
    expect((u.plan_expires_at - now()) / DAY).toBeGreaterThan(29.9)
    expect((u.plan_expires_at - now()) / DAY).toBeLessThan(30.1)
  })

  it('does not allow a cheaper plan while a dearer one is running', async () => {
    const cookie = await onPlan('b-cheaper@example.com', 'pro', 20)
    const { res, out } = await checkout(cookie, 'starter')
    expect(res.status).toBe(400)
    expect(out.code).toBe('downgrade')
    expect(out.error).toMatch(/Pro plan runs until/)
  })

  it('treats an ended plan as the free plan straight away', async () => {
    const cookie = await onPlan('b-ended@example.com', 'starter', -1)
    const plan = await json(await t.call('/api/plan', { method: 'GET', cookie }))
    expect(plan.plan).toBe('free')
    expect(plan.limits.sites).toBe(1)
    expect((await json(await t.call('/api/billing', { method: 'GET', cookie }))).quotes.starter.kind).toBe('new')
    await t.call('/api/sites', { cookie, body: { name: 'One' } })
    expect((await t.call('/api/sites', { cookie, body: { name: 'Two' } })).status).toBe(403)
  })

  it('restarts from today after a plan has ended', async () => {
    const cookie = await onPlan('b-back@example.com', 'starter', -5)
    const { out } = await checkout(cookie, 'starter')
    await markPaid(out.reference)
    await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    const left = ((await userRow('b-back@example.com')).plan_expires_at - now()) / DAY
    expect(left).toBeGreaterThan(29.9)
    expect(left).toBeLessThan(30.1)
  })

  it('keeps a hand-granted plan with no end date as it is', async () => {
    const cookie = await t.signupVerified('b-gift@example.com')
    await t.env.DB.prepare("UPDATE users SET plan = 'pro' WHERE email = 'b-gift@example.com'").run()
    expect((await json(await t.call('/api/plan', { method: 'GET', cookie }))).plan).toBe('pro')
  })

  it('takes the end date off when the local test switch is used', async () => {
    t.env.ALLOW_PLAN_SWITCH = 'true'
    const cookie = await onPlan('b-switch@example.com', 'starter', 5)
    await t.call('/api/plan', { cookie, body: { plan: 'pro' } })
    expect((await userRow('b-switch@example.com')).plan_expires_at).toBeNull()
  })
})

describe('the daily job and billing', () => {
  it('reminds once, three days before the end', async () => {
    const email = 'b-remind@example.com'
    await t.signupVerified(email)
    await t.env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE email = ?').bind('starter', now() + 2 * DAY, email).run()
    const logged = []
    const orig = console.log
    console.log = (...a) => { logged.push(a.join(' ')) }
    try {
      const first = await runMaintenance(t.env)
      const second = await runMaintenance(t.env)
      expect(first.reminders).toBeGreaterThanOrEqual(1)
      expect(second.reminders).toBe(0)
    } finally { console.log = orig }
    expect(logged.filter((l) => l.includes(`to=${email}`) && l.includes('Your Starter plan ends on'))).toHaveLength(1)
  })

  it('moves ended plans to free, with a notice, and removes nothing else', async () => {
    const email = 'b-lapse@example.com'
    const cookie = await t.signupVerified(email)
    await t.env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE email = ?').bind('starter', now() - 60, email).run()
    const logged = []
    const orig = console.log
    console.log = (...a) => { logged.push(a.join(' ')) }
    let report
    try { report = await runMaintenance(t.env) } finally { console.log = orig }
    expect(report.plans_ended).toBeGreaterThanOrEqual(1)
    expect(await userRow(email)).toMatchObject({ plan: 'free', plan_expires_at: null })
    expect(logged.some((l) => l.includes(`to=${email}`) && l.includes('has ended'))).toBe(true)
    expect((await t.call('/api/plan', { method: 'GET', cookie })).status).toBe(200)
  })

  it('tidies abandoned payment attempts but keeps them as records', async () => {
    const cookie = await t.signupVerified('b-old@example.com')
    const { out } = await checkout(cookie, 'starter')
    await t.env.DB.prepare('UPDATE payments SET created_at = ? WHERE reference = ?').bind(now() - 8 * DAY, out.reference).run()
    await runMaintenance(t.env)
    expect((await payRow(out.reference)).status).toBe('abandoned')
  })

  it('keeps the payment record, without the link to a person, when an account is deleted', async () => {
    const cookie = await t.signupVerified('b-gone@example.com')
    const { out } = await checkout(cookie, 'starter')
    await markPaid(out.reference)
    await t.call('/api/billing/verify', { cookie, body: { reference: out.reference } })
    const res = await t.call('/api/auth/account', { method: 'DELETE', cookie, body: { password: 'supersecret1' } })
    expect(res.status).toBe(200)
    const row = await payRow(out.reference)
    expect(row).toMatchObject({ status: 'success', amount: 500, user_id: null, email: 'b-gone@example.com' })
  })
})

describe('the settings', () => {
  it('has no Paystack key in the deployed settings', () => {
    expect(readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')).not.toMatch(/PAYSTACK_SECRET_KEY|sk_(test|live)_/)
  })
})
