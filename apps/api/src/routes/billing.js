import { Hono } from 'hono'
import { z } from 'zod'
import { PLAN_ORDER } from '@sitebuilder/schema'
import { requireUser } from './auth.js'
import { hit } from '../lib/ratelimit.js'
import { billingConfigured, initialize, verify, validSignature, PaystackError } from '../lib/paystack.js'
import { quote, applyPayment, effectivePlan } from '../lib/billing.js'

const billing = new Hono()

const now = () => Math.floor(Date.now() / 1000)
const paidPlans = PLAN_ORDER.filter((k) => k !== 'free')

// Paystack tells us about every payment here, even when the person closes the browser before coming back.
// No login, so the signature is the proof it is really Paystack. We then ask Paystack again before believing it.
billing.post('/webhook', async (c) => {
  const raw = await c.req.text()
  if (!(await validSignature(c.env, raw, c.req.header('x-paystack-signature')))) return c.json({ error: 'Bad signature' }, 401)
  let event
  try { event = JSON.parse(raw) } catch { return c.json({ ok: true }) }
  const reference = event?.data?.reference
  if (event?.event === 'charge.success' && typeof reference === 'string') {
    const known = await c.env.DB.prepare('SELECT 1 FROM payments WHERE reference = ?').bind(reference).first()
    if (known) {
      try { await applyPayment(c.env, reference, await verify(c.env, reference)) } catch (e) {
        console.error('[billing] webhook', reference, e.message)
        return c.json({ error: 'Try again' }, 500) // Paystack will send it again
      }
    }
  }
  return c.json({ ok: true })
})

billing.use('*', requireUser)

async function overview(c) {
  const user = c.get('user')
  const t = now()
  const quotes = {}
  for (const key of paidPlans) {
    const q = quote(user, key, t)
    quotes[key] = q.ok ? { amount: q.amount, kind: q.kind, credit: q.credit } : { unavailable: q.error }
  }
  const { results } = await c.env.DB.prepare(
    'SELECT reference, plan, kind, amount, status, channel, created_at, paid_at, expires_at FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 12',
  ).bind(user.id).all()
  return {
    enabled: billingConfigured(c.env),
    // With a Paystack test key nobody is charged, so the page says so.
    testMode: /^sk_test_/.test(c.env.PAYSTACK_SECRET_KEY || ''),
    plan: effectivePlan(user, t),
    expiresAt: user.plan_expires_at && effectivePlan(user, t) !== 'free' ? user.plan_expires_at : null,
    quotes,
    payments: results,
  }
}

billing.get('/', async (c) => c.json(await overview(c)))

// Step 1: the person picks a plan. We record the attempt and send them to Paystack's own page to pay (M-Pesa or card).
billing.post('/checkout', async (c) => {
  if (!billingConfigured(c.env)) return c.json({ error: 'Payments are not open yet.', code: 'billing_unavailable' }, 503)
  const user = c.get('user')
  if (!user.email_verified) return c.json({ error: 'Verify your email address before paying, so we can send your receipt.', code: 'email_unverified' }, 403)
  if (!(await hit(c.env, `checkout:${user.id}`, 10, 3600))) return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  let parsed
  try { parsed = z.object({ plan: z.enum(paidPlans) }).safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!parsed.success) return c.json({ error: 'Choose a paid plan.' }, 400)
  const q = quote(user, parsed.data.plan)
  if (!q.ok) return c.json({ error: q.error, code: q.code }, 400)

  const reference = `pt_${crypto.randomUUID().replace(/-/g, '')}`
  await c.env.DB.prepare('INSERT INTO payments (id, user_id, email, reference, plan, kind, amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), user.id, user.email, reference, q.plan, q.kind, q.amount, now()).run()
  try {
    const out = await initialize(c.env, {
      email: user.email,
      amountKes: q.amount,
      reference,
      callbackUrl: `${c.env.APP_URL}/billing/return`,
      metadata: { user_id: user.id, plan: q.plan, kind: q.kind, product: 'ProjecTech' },
    })
    return c.json({ url: out.authorization_url, reference })
  } catch (e) {
    await c.env.DB.prepare("UPDATE payments SET status = 'failed' WHERE reference = ?").bind(reference).run()
    console.error('[billing] initialize', e.message)
    return c.json({ error: e instanceof PaystackError ? 'We could not start the payment. Please try again in a moment.' : 'Something went wrong. Please try again.' }, 502)
  }
})

// Step 2: Paystack sends the person back here with the reference. We ask Paystack what happened.
billing.post('/verify', async (c) => {
  if (!billingConfigured(c.env)) return c.json({ error: 'Payments are not open yet.', code: 'billing_unavailable' }, 503)
  const user = c.get('user')
  if (!(await hit(c.env, `verify:${user.id}`, 60, 3600))) return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  let parsed
  try { parsed = z.object({ reference: z.string().min(5).max(80) }).safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!parsed.success) return c.json({ error: 'Invalid request' }, 400)
  const row = await c.env.DB.prepare('SELECT status FROM payments WHERE reference = ? AND user_id = ?').bind(parsed.data.reference, user.id).first()
  if (!row) return c.json({ error: 'We could not find that payment.' }, 404)
  let result = { status: row.status }
  if (row.status === 'pending') {
    try { result = await applyPayment(c.env, parsed.data.reference, await verify(c.env, parsed.data.reference)) } catch (e) {
      console.error('[billing] verify', e.message)
      return c.json({ error: 'We could not check the payment just now. Please try again in a moment.' }, 502)
    }
  }
  const fresh = await c.env.DB.prepare('SELECT plan, plan_expires_at FROM users WHERE id = ?').bind(user.id).first()
  return c.json({ status: result.status, plan: effectivePlan(fresh), expiresAt: fresh.plan_expires_at })
})

export default billing
