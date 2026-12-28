import { Hono } from 'hono'
import { siteSchema, createBlankSite } from '@sitebuilder/schema'
import auth from './routes/auth.js'
import sites from './routes/sites.js'
import media from './routes/media.js'
import ai from './routes/ai.js'
import plan from './routes/plan.js'
import insights from './routes/insights.js'
import domains from './routes/domains.js'
import { subdomainOf, serveSite, isOwnHost } from './lib/serve.js'

const app = new Hono()

// Cookie auth is same-site only (no CORS). Reject cross-site writes and non-JSON bodies.
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('origin')
    if (origin && origin !== new URL(c.req.url).origin && origin !== c.env.APP_URL) {
      return c.json({ error: 'Forbidden' }, 403)
    }
    // Image uploads send raw bytes; everything else must be JSON.
    const isUpload = c.req.method === 'POST' && /^\/api\/sites\/[^/]+\/media$/.test(c.req.path)
    const type = c.req.header('content-type') || ''
    if (isUpload ? !type.startsWith('image/') : !type.includes('application/json')) {
      return c.json({ error: isUpload ? 'Upload an image file' : 'Content-Type must be application/json' }, 415)
    }
  }
  await next()
})

app.get('/api/health', (c) => c.json({ ok: true, service: 'projectech-api' }))

app.route('/api/auth', auth)
app.route('/api/sites', sites)
app.route('/api/sites', insights)
app.route('/api/sites', domains)
app.route('/api/media', media)
app.route('/api/ai', ai)
app.route('/api/plan', plan)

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

// Visitors to name.projectech.dev get the published site; everything else is the app and its API.
export default {
  async fetch(request, env, ctx) {
    const sub = subdomainOf(request.url, env)
    if (sub) {
      const res = await serveSite(request, env, { sub }, ctx)
      if (res) return res
    } else {
      const host = new URL(request.url).hostname.toLowerCase()
      // Not one of our own addresses, so it is a customer's own domain. While developing, names ending in
      // .localhost are tried too, but an unknown one just falls through to the app.
      if (!isOwnHost(request.url, env)) {
        const res = await serveSite(request, env, { host }, ctx)
        if (res) return res
      } else if (host.endsWith('.localhost')) {
        const res = await serveSite(request, env, { host, soft: true }, ctx)
        if (res) return res
      }
    }
    return app.fetch(request, env, ctx)
  },
}
