import { Hono } from 'hono'
import { z } from 'zod'
import { PLAN_ORDER } from '@sitebuilder/schema'
import { requireUser } from './auth.js'
import { aiUsage } from '../lib/ai.js'
import { hit } from '../lib/ratelimit.js'
import { planFor } from '../limits.js'

const plan = new Hono()
plan.use('*', requireUser)

// Test mode only: switching plans without paying. It exists so everything can be tried before billing is built,
// and is on only where ALLOW_PLAN_SWITCH is "true" (a local .dev.vars file). It is never set online.
const switchEnabled = (c) => c.env.ALLOW_PLAN_SWITCH === 'true'

async function overview(c) {
  const user = c.get('user')
  const [sites, media] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) n FROM sites WHERE user_id = ?').bind(user.id).first(),
    c.env.DB.prepare('SELECT COALESCE(SUM(size), 0) n FROM media WHERE user_id = ?').bind(user.id).first(),
  ])
  return {
    plan: user.plan || 'free',
    limits: planFor(user),
    usage: { sites: sites.n, storageBytes: media.n },
    ai: await aiUsage(c.env, user),
    expiresAt: user.plan !== 'free' ? user.plan_expires_at || null : null,
    switchEnabled: switchEnabled(c),
  }
}

plan.get('/', async (c) => c.json(await overview(c)))

plan.post('/', async (c) => {
  if (!switchEnabled(c)) {
    return c.json({ error: 'Paid plans are not open yet.', code: 'billing_unavailable' }, 403)
  }
  const user = c.get('user')
  if (!(await hit(c.env, `plan:${user.id}`, 20, 3600))) return c.json({ error: 'Too many changes. Try again later.' }, 429)
  let parsed
  try { parsed = z.object({ plan: z.enum(PLAN_ORDER) }).safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!parsed.success) return c.json({ error: 'Unknown plan' }, 400)
  await c.env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = NULL WHERE id = ?').bind(parsed.data.plan, user.id).run()
  c.set('user', { ...user, plan: parsed.data.plan })
  return c.json(await overview(c))
})

export default plan
