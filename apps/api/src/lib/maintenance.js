import { PLANS } from '@sitebuilder/schema'
import { removeHostname } from './domains.js'
import { sendEmail } from './email.js'
import { formatDate, REMINDER_DAYS } from './billing.js'

const DAY = 86400

// Runs once a day (see [triggers] in wrangler.toml). Removes data that is no longer needed, so the free database
// does not fill up with expired sessions, old rate-limit counters and abandoned domain requests.
export async function runMaintenance(env) {
  const now = Math.floor(Date.now() / 1000)
  const report = {}
  const del = async (name, sql, ...args) => {
    try { report[name] = (await env.DB.prepare(sql).bind(...args).run()).meta?.changes ?? 0 } catch (e) { report[name] = `error: ${e.message}`; console.error('[maintenance]', name, e.message) }
  }
  await del('rate_limits', 'DELETE FROM rate_limits WHERE reset_at < ?', now - 3600)
  await del('sessions', 'DELETE FROM sessions WHERE expires_at < ?', now)
  await del('email_tokens', 'DELETE FROM email_tokens WHERE expires_at < ?', now)
  await del('view_stats', 'DELETE FROM view_stats WHERE day < ?', new Date((now - 400 * DAY) * 1000).toISOString().slice(0, 10))
  await del('ai_usage', 'DELETE FROM ai_usage WHERE created_at < ?', now - 400 * DAY)

  // A domain that was added but never set up is released after a week, so nobody can hold a name they do not own.
  try {
    const { results } = await env.DB.prepare("SELECT id, cf_id FROM domains WHERE status != 'active' AND created_at < ?").bind(now - 7 * DAY).all()
    for (const d of results) {
      try { await removeHostname(env, d) } catch (e) { console.error('[maintenance] release failed', e.message); continue }
      await env.DB.prepare('DELETE FROM domains WHERE id = ?').bind(d.id).run()
    }
    report.stale_domains = results.length
  } catch (e) { report.stale_domains = `error: ${e.message}`; console.error('[maintenance] domains', e.message) }
  // Payment attempts nobody finished.
  await del('stale_payments', "UPDATE payments SET status = 'abandoned' WHERE status = 'pending' AND created_at < ?", now - 7 * DAY)

  // Plans: tell people before one ends, and move them to the free plan after. (The app already treats an ended plan as free
  // the moment it ends, so this is for the emails and for tidy data.) Capped, because the email service has a daily limit.
  try {
    const { results: soon } = await env.DB.prepare(
      "SELECT id, name, email, plan, plan_expires_at FROM users WHERE plan != 'free' AND plan_expires_at > ? AND plan_expires_at <= ? AND (plan_reminded_for IS NULL OR plan_reminded_for != plan_expires_at) LIMIT 30",
    ).bind(now, now + REMINDER_DAYS * DAY).all()
    for (const u of soon) {
      await sendEmail(env, {
        to: u.email,
        subject: `Your ${PLANS[u.plan]?.name || ''} plan ends on ${formatDate(u.plan_expires_at)}`,
        text: `Hi ${u.name},\n\nYour ${PLANS[u.plan]?.name || ''} plan ends on ${formatDate(u.plan_expires_at)}. It does not renew by itself.\n\nTo keep it, renew here (M-Pesa or card, KES ${PLANS[u.plan]?.priceKes?.toLocaleString() || ''}):\n${env.APP_URL}/plans\n\nIf you do nothing, your sites stay online and nothing is deleted. You will move to the free plan, which has smaller limits, no custom domain, and a small ProjecTech badge on your sites.\n\nProjecTech`,
      }).catch((e) => console.error('[maintenance] reminder', e.message))
      await env.DB.prepare('UPDATE users SET plan_reminded_for = ? WHERE id = ?').bind(u.plan_expires_at, u.id).run()
    }
    report.reminders = soon.length

    const { results: ended } = await env.DB.prepare("SELECT id, name, email, plan FROM users WHERE plan != 'free' AND plan_expires_at IS NOT NULL AND plan_expires_at < ? LIMIT 30").bind(now).all()
    for (const u of ended) {
      await env.DB.prepare("UPDATE users SET plan = 'free', plan_expires_at = NULL, plan_reminded_for = NULL WHERE id = ?").bind(u.id).run()
      await sendEmail(env, {
        to: u.email,
        subject: `Your ${PLANS[u.plan]?.name || ''} plan has ended`,
        text: `Hi ${u.name},\n\nYour ${PLANS[u.plan]?.name || ''} plan has ended, so your account is on the free plan now. Your sites are still online and nothing was deleted. You just cannot add beyond the free limits, and a custom domain sends visitors to your free yourname.projectech.dev address.\n\nYou can come back any time: ${env.APP_URL}/plans\n\nProjecTech`,
      }).catch((e) => console.error('[maintenance] ended email', e.message))
    }
    report.plans_ended = ended.length
  } catch (e) { report.plans = `error: ${e.message}`; console.error('[maintenance] plans', e.message) }
  console.log('[maintenance]', JSON.stringify(report))
  return report
}
