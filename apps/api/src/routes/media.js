import { Hono } from 'hono'

// Public image delivery. Images appear on published sites, and ids are unguessable UUIDs.
const media = new Hono()

media.get('/:id', async (c) => {
  // Popular pictures are kept at the edge, so they do not read the database and storage on every view.
  const cache = typeof caches !== 'undefined' ? caches.default : null
  const key = new Request(new URL(c.req.url).origin + new URL(c.req.url).pathname)
  const hit = cache && (await cache.match(key))
  if (hit) return hit

  const m = await c.env.DB.prepare('SELECT m.r2_key, m.content_type FROM media m JOIN sites s ON s.id = m.site_id JOIN users u ON u.id = s.user_id WHERE m.id = ? AND u.suspended = 0').bind(c.req.param('id')).first()
  if (!m) return c.json({ error: 'Not found' }, 404)
  const obj = await c.env.MEDIA.get(m.r2_key)
  if (!obj) return c.json({ error: 'Not found' }, 404)
  const res = new Response(obj.body, {
    headers: {
      'Content-Type': m.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  })
  if (cache && c.executionCtx?.waitUntil) c.executionCtx.waitUntil(cache.put(key, res.clone()))
  return res
})

export default media
