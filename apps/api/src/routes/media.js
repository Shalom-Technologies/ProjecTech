import { Hono } from 'hono'

// Public image delivery. Images appear on published sites, and ids are unguessable UUIDs.
const media = new Hono()

media.get('/:id', async (c) => {
  const m = await c.env.DB.prepare('SELECT r2_key, content_type FROM media WHERE id = ?').bind(c.req.param('id')).first()
  if (!m) return c.json({ error: 'Not found' }, 404)
  const obj = await c.env.MEDIA.get(m.r2_key)
  if (!obj) return c.json({ error: 'Not found' }, 404)
  return new Response(obj.body, {
    headers: {
      'Content-Type': m.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  })
})

export default media
