import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { siteSchema, createBlankSite } from '@sitebuilder/schema'

const app = new Hono()
app.use('/api/*', cors())

app.get('/api/health', (c) => c.json({ ok: true, service: 'sitebuilder-api' }))

// Returns a valid blank site, proving the shared schema works in the Worker.
app.get('/api/sample-site', (c) => c.json(siteSchema.parse(createBlankSite('Sample'))))

export default app
