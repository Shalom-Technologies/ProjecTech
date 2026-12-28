import { Hono } from 'hono'
import { z } from 'zod'
import { getPlan } from '@sitebuilder/schema'
import { requireUser } from './auth.js'
import { hit } from '../lib/ratelimit.js'
import { publishSite } from '../lib/publish.js'
import { normalizeHostname, counterpart, domainsConfigured, addHostname, removeHostname, refreshDomain, recordsFor, liveOrigin } from '../lib/domains.js'

// Connecting a customer's own domain to a published site.
const domains = new Hono()
domains.use('*', requireUser)

const GLOBAL_CAP = (env) => Number(env.DOMAINS_GLOBAL_CAP || 90) // Cloudflare for SaaS: the first 100 are free
const owned = (c) => c.env.DB.prepare('SELECT * FROM sites WHERE id = ? AND user_id = ?').bind(c.req.param('id'), c.get('user').id).first()
const notFound = (c) => c.json({ error: 'Site not found' }, 404)

const shape = (c, d) => ({
  hostname: d.hostname,
  main: !d.redirect_to,
  redirectsTo: d.redirect_to || null,
  status: d.status,
  detail: d.detail,
  records: recordsFor(c.env, d.hostname),
})

async function overview(c, site) {
  const { results } = await c.env.DB.prepare('SELECT * FROM domains WHERE site_id = ? ORDER BY redirect_to IS NOT NULL, created_at').bind(site.id).all()
  const rows = []
  for (const d of results) rows.push(await refreshDomain(c.env, d))
  const user = c.get('user')
  const plan = getPlan(user.plan)
  return {
    available: domainsConfigured(c.env),
    allowed: plan.customDomain,
    planName: plan.name,
    target: c.env.CNAME_TARGET || 'sites.projectech.dev',
    domains: rows.map((d) => shape(c, d)),
  }
}

// After a domain goes live or is removed, the saved pages are drawn again so their web addresses are right.
async function rerender(c, site) {
  if (!site.published_at) return
  try {
    const fresh = await owned(c)
    await publishSite(c.env, fresh, await liveOrigin(c.env, c.req.url, fresh, c.get('user').plan))
  } catch (e) { console.error('[domains] re-render failed', e.message) }
}

domains.get('/:id/domain', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  const before = (await c.env.DB.prepare("SELECT COUNT(*) n FROM domains WHERE site_id = ? AND status = 'active'").bind(site.id).first()).n
  const out = await overview(c, site)
  const after = out.domains.filter((d) => d.status === 'active').length
  if (after !== before) await rerender(c, site)
  return c.json(out)
})

domains.post('/:id/domain', async (c) => {
  const user = c.get('user')
  const site = await owned(c)
  if (!site) return notFound(c)
  if (!domainsConfigured(c.env)) return c.json({ error: 'Custom domains are not switched on yet.', code: 'domains_unavailable' }, 503)
  let body
  try { body = z.object({ hostname: z.string().max(300) }).safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!body.success) return c.json({ error: 'Enter your domain' }, 400)
  const n = normalizeHostname(body.data.hostname, c.env)
  if (n.error) return c.json({ error: n.error }, 400)

  if (!(await hit(c.env, `domain:${user.id}`, 20, 3600))) return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  const mine = await c.env.DB.prepare('SELECT COUNT(*) n FROM domains WHERE site_id = ?').bind(site.id).first()
  if (mine.n > 0) return c.json({ error: 'This site already has a domain. Remove it first to connect a different one.', code: 'domain_exists' }, 409)
  if (await c.env.DB.prepare('SELECT 1 FROM domains WHERE hostname = ?').bind(n.hostname).first()) {
    return c.json({ error: 'That domain is already connected to a site.', code: 'domain_taken' }, 409)
  }
  const total = await c.env.DB.prepare('SELECT COUNT(*) n FROM domains').first()
  if (total.n + 2 > GLOBAL_CAP(c.env)) return c.json({ error: 'We cannot add more domains right now. Please try again later.', code: 'domains_full' }, 503)

  // The main address, plus (optionally) its www/bare twin, which just sends visitors to the main one.
  const names = [{ hostname: n.hostname, redirect: null }]
  const twin = counterpart(n.hostname)
  if (twin) names.push({ hostname: twin, redirect: n.hostname })
  const t = Math.floor(Date.now() / 1000)
  const made = []
  try {
    for (const item of names) {
      if (item.redirect && (await c.env.DB.prepare('SELECT 1 FROM domains WHERE hostname = ?').bind(item.hostname).first())) continue
      const h = await addHostname(c.env, item.hostname)
      const id = crypto.randomUUID()
      await c.env.DB.prepare('INSERT INTO domains (id, site_id, hostname, redirect_to, cf_id, status, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, site.id, item.hostname, item.redirect, h.id, 'pending', 'Waiting for the record you added. This can take from a few minutes to a few hours.', t).run()
      made.push({ id, cf_id: h.id })
    }
  } catch (e) {
    // Undo what was created so nothing is left half-set-up.
    for (const m of made) {
      try { await removeHostname(c.env, { cf_id: m.cf_id }) } catch { /* nothing more to do */ }
      await c.env.DB.prepare('DELETE FROM domains WHERE id = ?').bind(m.id).run()
    }
    return c.json({ error: `We could not add that domain: ${e.message}`, code: 'domain_failed' }, 422)
  }
  return c.json(await overview(c, site), 201)
})

domains.delete('/:id/domain', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  const { results } = await c.env.DB.prepare('SELECT * FROM domains WHERE site_id = ?').bind(site.id).all()
  for (const d of results) {
    try { await removeHostname(c.env, d) } catch (e) { console.error('[domains] remove failed', e.message) }
  }
  await c.env.DB.prepare('DELETE FROM domains WHERE site_id = ?').bind(site.id).run()
  await rerender(c, site)
  return c.json(await overview(c, site))
})

export default domains
