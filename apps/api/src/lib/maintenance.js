import { removeHostname } from './domains.js'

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
  console.log('[maintenance]', JSON.stringify(report))
  return report
}
