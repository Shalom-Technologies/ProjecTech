import { Hono } from 'hono'
import { z } from 'zod'
import { requireUser } from './auth.js'
import { planFor } from '../limits.js'

// The site owner's view of what visitors did: contact-form messages and visit counts.
const insights = new Hono()
insights.use('*', requireUser)

const owned = (c) => c.env.DB.prepare('SELECT id, published_at FROM sites WHERE id = ? AND user_id = ?').bind(c.req.param('id'), c.get('user').id).first()
const notFound = (c) => c.json({ error: 'Site not found' }, 404)
const shape = (m) => ({ id: m.id, name: m.name, email: m.email, phone: m.phone, message: m.message, read: !!m.is_read, createdAt: m.created_at })

insights.get('/:id/messages', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  const { results } = await c.env.DB.prepare('SELECT * FROM submissions WHERE site_id = ? ORDER BY created_at DESC LIMIT 200').bind(site.id).all()
  const unread = results.filter((m) => !m.is_read).length
  return c.json({ messages: results.map(shape), unread, monthlyLimit: planFor(c.get('user')).forms })
})

insights.patch('/:id/messages/:mid', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  let body
  try { body = z.object({ read: z.boolean() }).safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!body.success) return c.json({ error: 'Invalid request' }, 400)
  await c.env.DB.prepare('UPDATE submissions SET is_read = ? WHERE id = ? AND site_id = ?').bind(body.data.read ? 1 : 0, c.req.param('mid'), site.id).run()
  return c.json({ ok: true })
})

insights.delete('/:id/messages/:mid', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  await c.env.DB.prepare('DELETE FROM submissions WHERE id = ? AND site_id = ?').bind(c.req.param('mid'), site.id).run()
  return c.json({ ok: true })
})

// Visit counts for the last 30 days. Collected for every plan; shown from Starter up.
insights.get('/:id/stats', async (c) => {
  const site = await owned(c)
  if (!site) return notFound(c)
  if (!planFor(c.get('user')).analytics) return c.json({ locked: true })
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
  const { results } = await c.env.DB.prepare('SELECT day, kind, key, count FROM view_stats WHERE site_id = ? AND day >= ?').bind(site.id, since).all()
  const perDay = {}
  const pages = {}
  const refs = {}
  let total = 0
  for (const r of results) {
    if (r.kind === 'page') { perDay[r.day] = (perDay[r.day] || 0) + r.count; pages[r.key] = (pages[r.key] || 0) + r.count; total += r.count }
    else refs[r.key] = (refs[r.key] || 0) + r.count
  }
  const days = []
  for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); days.push({ day: d, views: perDay[d] || 0 }) }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([key, count]) => ({ key, count }))
  return c.json({ locked: false, total, days, pages: top(pages), referrers: top(refs) })
})

export default insights
