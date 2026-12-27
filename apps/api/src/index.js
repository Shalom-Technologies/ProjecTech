import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { siteSchema, createBlankSite } from '@sitebuilder/schema'

const app = new Hono()
app.use('/api/*', cors())

app.get('/api/health', (c) => c.json({ ok: true, service: 'projectech-api' }))

// Returns a valid blank site, proving the shared schema works in the Worker.
app.get('/api/sample-site', (c) => c.json(siteSchema.parse(createBlankSite('Sample'))))

// Confirms the Worker can reach D1, KV and R2. Used for setup checks.
app.get('/api/infra-check', async (c) => {
  const result = {}
  try {
    await c.env.DB.prepare('SELECT 1').first()
    result.d1 = 'ok'
  } catch (e) {
    result.d1 = `error: ${e.message}`
  }
  try {
    await c.env.CACHE.put('infra-check', String(Date.now()), { expirationTtl: 60 })
    result.kv = (await c.env.CACHE.get('infra-check')) ? 'ok' : 'error: empty read'
  } catch (e) {
    result.kv = `error: ${e.message}`
  }
  try {
    await c.env.MEDIA.put('infra-check.txt', 'ok')
    result.r2 = (await c.env.MEDIA.get('infra-check.txt')) ? 'ok' : 'error: empty read'
    await c.env.MEDIA.delete('infra-check.txt')
  } catch (e) {
    result.r2 = `error: ${e.message}`
  }
  return c.json(result)
})

export default app
