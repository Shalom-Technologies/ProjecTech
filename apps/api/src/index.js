import { Hono } from 'hono'
import auth from './routes/auth.js'
import sites from './routes/sites.js'
import media from './routes/media.js'
import ai from './routes/ai.js'
import plan from './routes/plan.js'
import billing from './routes/billing.js'
import insights from './routes/insights.js'
import domains from './routes/domains.js'
import { subdomainOf, serveSite, isOwnHost } from './lib/serve.js'
import { runMaintenance } from './lib/maintenance.js'
import { serveApp } from './lib/webapp.js'

const app = new Hono()

const MAX_JSON_BYTES = 2 * 1024 * 1024
const MAX_UPLOAD_BYTES = 11 * 1024 * 1024

// Every API answer is data, never a page: tell browsers not to sniff it, cache it, or leak where it came from.
app.use('/api/*', async (c, next) => {
  await next()
  c.res.headers.set('X-Content-Type-Options', 'nosniff')
  c.res.headers.set('Referrer-Policy', 'no-referrer')
  if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store')
  if (!c.res.headers.has('Content-Security-Policy')) c.res.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
})

// Refuse oversized bodies up front, before reading them into memory.
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const isUpload = c.req.method === 'POST' && /^\/api\/sites\/[^/]+\/media$/.test(c.req.path)
    if (Number(c.req.header('content-length') || 0) > (isUpload ? MAX_UPLOAD_BYTES : MAX_JSON_BYTES)) {
      return c.json({ error: 'That request is too large', code: 'too_large' }, 413)
    }
  }
  await next()
})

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
app.route('/api/billing', billing)
app.route('/api/plan', plan)

// Visitors to name.projectech.dev get the published site; everything else is the app and its API.
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const base = (env.SITES_DOMAIN || 'projectech.dev').toLowerCase()
    // www.projectech.dev is just another way to type projectech.dev.
    if (url.hostname.toLowerCase() === `www.${base}`) return Response.redirect(`https://${base}${url.pathname}${url.search}`, 301)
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
    // Anything that is not the API is a page of the ProjecTech website itself.
    if (!url.pathname.startsWith('/api/')) {
      const page = await serveApp(request, env)
      if (page) return page
    }
    return app.fetch(request, env, ctx)
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMaintenance(env))
  },
}
