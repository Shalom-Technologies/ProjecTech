import { PLANS, PLAN_ORDER } from '@sitebuilder/schema'
import { sendEmail } from './email.js'

// A paid plan is prepaid for 30 days and does not renew by itself (M-Pesa cannot be charged again without the person).
export const PERIOD = 30 * 86400
export const REMINDER_DAYS = 3

const nowSec = () => Math.floor(Date.now() / 1000)
const rank = (key) => PLAN_ORDER.indexOf(key)

// The plan a person is really on right now: a paid plan whose end date has passed counts as free.
export function effectivePlan(user, now = nowSec()) {
  const plan = user.plan || 'free'
  if (plan !== 'free' && user.plan_expires_at && user.plan_expires_at < now) return 'free'
  return plan
}

export const formatDate = (sec) => new Date(sec * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' })

// What would it cost to move to `planKey` now? Returns { ok: true, plan, amount, kind, credit } or { ok: false, error }.
//   new      from the free plan
//   renewal  the same plan again: adds 30 days on to the end date
//   upgrade  a bigger plan: days left on the current plan are credited, and the new plan runs 30 days from today
export function quote(user, planKey, now = nowSec()) {
  const target = PLANS[planKey]
  if (!target || planKey === 'free') return { ok: false, error: 'Choose a paid plan.' }
  const current = effectivePlan(user, now)
  const end = user.plan_expires_at || 0
  if (current === 'free') return { ok: true, plan: planKey, amount: target.priceKes, kind: 'new', credit: 0 }
  if (rank(planKey) < rank(current)) {
    return { ok: false, code: 'downgrade', error: `Your ${PLANS[current].name} plan runs until ${end ? formatDate(end) : 'you change it'}. You can choose ${target.name} after that.` }
  }
  if (planKey === current) return { ok: true, plan: planKey, amount: target.priceKes, kind: 'renewal', credit: 0 }
  const left = Math.max(0, end - now)
  const credit = Math.min(PLANS[current].priceKes, Math.floor((PLANS[current].priceKes * left) / PERIOD))
  return { ok: true, plan: planKey, amount: Math.max(1, target.priceKes - credit), kind: 'upgrade', credit }
}

// Applies a payment that Paystack has confirmed. Safe to call many times, and from the return page and the webhook at once:
// only the call that flips the row from pending to success grants the plan.
export async function applyPayment(env, reference, txn) {
  const row = await env.DB.prepare('SELECT * FROM payments WHERE reference = ?').bind(reference).first()
  if (!row) return { found: false }
  if (row.status === 'success') return { found: true, status: 'success', granted: false, row }
  if (txn.status !== 'success') {
    const bad = txn.status === 'failed' || txn.status === 'abandoned' || txn.status === 'reversed'
    if (bad) await env.DB.prepare("UPDATE payments SET status = ? WHERE reference = ? AND status = 'pending'").bind(txn.status, reference).run()
    return { found: true, status: bad ? txn.status : 'pending', granted: false, row }
  }
  // Paystack says it is paid. Make sure it is the amount and currency we asked for.
  if (txn.currency !== row.currency || Number(txn.amount) !== row.amount * 100) {
    console.error('[billing] amount mismatch', reference, txn.amount, txn.currency, 'expected', row.amount * 100, row.currency)
    await env.DB.prepare("UPDATE payments SET status = 'rejected' WHERE reference = ? AND status = 'pending'").bind(reference).run()
    return { found: true, status: 'rejected', granted: false, row }
  }
  const now = nowSec()
  const [flip] = await env.DB.batch([
    env.DB.prepare("UPDATE payments SET status = 'success', paid_at = ?, channel = ?, provider_id = ? WHERE reference = ? AND status = 'pending'")
      .bind(now, txn.channel || null, txn.id != null ? String(txn.id) : null, reference),
    // Runs in the same transaction, and only if the statement above changed a row.
    env.DB.prepare(
      `UPDATE users SET plan = ?1,
         plan_expires_at = CASE WHEN plan = ?1 AND plan_expires_at IS NOT NULL AND plan_expires_at > ?2 THEN plan_expires_at + ?3 ELSE ?2 + ?3 END,
         plan_reminded_for = NULL
       WHERE id = ?4 AND (SELECT changes()) = 1`,
    ).bind(row.plan, now, PERIOD, row.user_id),
    env.DB.prepare("UPDATE payments SET expires_at = (SELECT plan_expires_at FROM users WHERE id = ?) WHERE reference = ? AND status = 'success' AND expires_at IS NULL")
      .bind(row.user_id, reference),
  ])
  const granted = flip.meta.changes === 1
  if (granted) {
    const user = row.user_id ? await env.DB.prepare('SELECT name, email, plan_expires_at FROM users WHERE id = ?').bind(row.user_id).first() : null
    if (user) {
      await sendEmail(env, {
        to: user.email,
        subject: `Payment received: ${PLANS[row.plan].name} plan`,
        text: `Hi ${user.name},\n\nThank you. We received KES ${row.amount.toLocaleString()} for your ${PLANS[row.plan].name} plan.\nIt is active until ${formatDate(user.plan_expires_at)}.\n\nReference: ${row.reference}\n\nYour plan does not renew by itself. We will email you a few days before it ends, and you can renew any time at ${env.APP_URL}/plans.\n\nProjecTech`,
      }).catch((e) => console.error('[billing] receipt email', e.message))
    }
  }
  return { found: true, status: 'success', granted, row }
}
