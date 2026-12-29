import { Hono } from 'hono'
import { z } from 'zod'
import { siteSchema, createBlankSite, createSiteFromTemplate, templates, buildAiSite, AI_LIMITS } from '@sitebuilder/schema'
import { requireUser } from './auth.js'
import { hit } from '../lib/ratelimit.js'
import { isValidSubdomain, uniqueSubdomain } from '../lib/slug.js'
import { sniffImage } from '../lib/images.js'
import { publishSite, unpublishSite, publicOrigin } from '../lib/publish.js'
import { liveOrigin, removeHostname } from '../lib/domains.js'
import { run, runLight, AiError, generateSystem, generateUser, pickDirection, GENERATE_MAX_TOKENS } from '../lib/ai.js'
import { fillPhotos } from '../lib/photos.js'
import { polishCopy } from '../lib/polish.js'
import { conceptSchema, answersSchema, buildExtra, conceptDirection, rememberDesign, recentDesigns, planSystem, planUser, parsePlan, planText } from '../lib/design.js'
import { planFor, MAX_CONTENT_BYTES, SNAPSHOT_INTERVAL, MAX_VERSIONS, UPLOADS_PER_HOUR } from '../limits.js'

const sites = new Hono()
sites.use('*', requireUser)

const now = () => Math.floor(Date.now() / 1000)
const nameField = z.string().trim().min(1, 'Give your site a name').max(60)

const summary = (r, c) => ({
  id: r.id, name: r.name, subdomain: r.subdomain, version: r.version, createdAt: r.created_at, updatedAt: r.updated_at,
  published: !!r.published_at, publishedAt: r.published_at || null, publishedVersion: r.published_version || null,
  url: r.published_at ? publicOrigin(c.env, c.req.url, r.subdomain) : null,
  unread: r.unread || 0,
})

async function usage(c, user) {
  const [s, m] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) n FROM sites WHERE user_id = ?').bind(user.id).first(),
    c.env.DB.prepare('SELECT COALESCE(SUM(size), 0) n FROM media WHERE user_id = ?').bind(user.id).first(),
  ])
  const plan = planFor(user)
  return {
    plan: user.plan,
    limits: plan,
    sites: s.n,
    storageBytes: m.n,
  }
}

// Loads a site only if it belongs to the logged-in user. Otherwise it looks like it doesn't exist.
async function ownedSite(c) {
  return c.env.DB.prepare('SELECT * FROM sites WHERE id = ? AND user_id = ?').bind(c.req.param('id'), c.get('user').id).first()
}
const notFound = (c) => c.json({ error: 'Site not found' }, 404)

async function json(c, schema) {
  let raw
  try { raw = await c.req.json() } catch { return { error: c.json({ error: 'Invalid request' }, 400) } }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { error: c.json({ error: parsed.error.issues[0]?.message || 'Invalid request' }, 400) }
  return { data: parsed.data }
}

sites.get('/', async (c) => {
  const user = c.get('user')
  const { results } = await c.env.DB.prepare('SELECT id, name, subdomain, version, created_at, updated_at, published_at, published_version, (SELECT COUNT(*) FROM submissions m WHERE m.site_id = sites.id AND m.is_read = 0) AS unread FROM sites WHERE user_id = ? ORDER BY updated_at DESC').bind(user.id).all()
  return c.json({ sites: results.map((r) => summary(r, c)), usage: await usage(c, user) })
})

sites.post('/', async (c) => {
  const user = c.get('user')
  const { data, error } = await json(c, z.object({
    name: nameField,
    templateId: z.enum(['blank', 'ai', ...Object.keys(templates)]).default('blank'),
    prompt: z.string().trim().max(AI_LIMITS.prompt).optional(),
    // From the multi-step flow: the owner's answers and the design concept they picked
    answers: answersSchema.optional(),
    concept: conceptSchema.optional(),
  }))
  if (error) return error
  if (data.templateId === 'ai' && (data.prompt || '').length < 10) {
    return c.json({ error: 'Tell us a little more about your business (at least a sentence).' }, 400)
  }
  if (data.templateId === 'ai' && !user.email_verified) {
    return c.json({ error: 'Please verify your email address to use the AI assistant. We sent you a link when you signed up.', code: 'email_unverified' }, 403)
  }
  const u = await usage(c, user)
  if (u.sites >= u.limits.sites) {
    return c.json({ error: `Your ${user.plan} plan allows ${u.limits.sites} site${u.limits.sites === 1 ? '' : 's'}. Upgrade to add more.`, code: 'site_limit' }, 403)
  }
  const id = crypto.randomUUID()
  let built
  if (data.templateId === 'ai') {
    // The site is only created if the AI succeeds, so a failure never uses up the user's site allowance.
    try {
      const { concept } = data
      const answers = data.answers || []
      // First a short plan (what does a visitor want to know, so which sections?). If it fails, the build goes ahead without it.
      let plan = ''
      let minSections = 1
      try {
        const recent = await recentDesigns(c.env)
        const planned = await runLight(c.env, user, 'plan', { system: planSystem(), user: planUser({ name: data.name, description: data.prompt, answers, concept, recentOpenings: recent.map((r) => r.opening) }), maxTokens: 2500 }, parsePlan)
        plan = planText(planned)
        minSections = Math.max(2, planned.sections.length - 3)
      } catch (err) {
        console.warn('[ai] planning step skipped:', err?.message)
      }
      const prompt = generateUser(data.name, data.prompt, concept ? conceptDirection(concept) : pickDirection(), buildExtra({ answers, concept }) + plan)
      built = await run(c.env, user, 'generate', { system: generateSystem(), user: prompt, maxTokens: GENERATE_MAX_TOKENS }, (spec) => buildAiSite(spec, data.name, concept, minSections))
      await polishCopy(c.env, user, built).catch((e) => console.warn('[ai] copy polish skipped:', e?.message))
      await rememberDesign(c.env, built).catch((e) => console.warn('[ai] could not remember the design:', e?.message))
    } catch (err) {
      if (err instanceof AiError) return c.json({ error: err.message, code: err.code }, err.status)
      console.error('[ai] could not build a site', err?.message)
      return c.json({ error: 'The AI answer could not be used. Please try again.', code: 'ai_failed' }, 502)
    }
  } else {
    built = data.templateId === 'blank' ? createBlankSite(data.name) : createSiteFromTemplate(data.templateId, data.name)
  }
  const content = JSON.stringify(built)
  const subdomain = await uniqueSubdomain(c.env.DB, data.name)
  const t = now()
  try {
    await c.env.DB.prepare('INSERT INTO sites (id, user_id, name, subdomain, content, version, last_snapshot_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)')
      .bind(id, user.id, data.name, subdomain, content, t, t, t).run()
  } catch {
    return c.json({ error: 'Could not create the site. Please try again.' }, 409)
  }
  // AI sites get real stock photos for their empty image slots. The pictures belong to the site, so this comes after it exists.
  if (data.templateId === 'ai') {
    try {
      const u = await usage(c, user)
      const placed = await fillPhotos(c.env, built, { siteId: id, userId: user.id, budget: Math.max(0, u.limits.storageBytes - u.storageBytes) })
      if (placed) await c.env.DB.prepare('UPDATE sites SET content = ? WHERE id = ?').bind(JSON.stringify(built), id).run()
    } catch (e) {
      console.warn('[photos] skipped:', e?.message)
    }
  }
  return c.json({ site: { id, name: data.name, subdomain, version: 1, createdAt: t, updatedAt: t } }, 201)
})

sites.get('/:id', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  return c.json({ site: { ...summary(row, c), content: JSON.parse(row.content) }, limits: planFor(c.get('user')) })
})

// Saves the site content. `baseVersion` must match the stored version, so two open tabs cannot
// silently overwrite each other.
sites.put('/:id', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const { data, error } = await json(c, z.object({ content: siteSchema, baseVersion: z.number().int() }))
  if (error) return error
  const text = JSON.stringify(data.content)
  if (new TextEncoder().encode(text).length > MAX_CONTENT_BYTES) {
    return c.json({ error: 'This site is too large to save', code: 'too_large' }, 413)
  }
  const limits = planFor(c.get('user'))
  // Over the limit is fine if the site already was (for example after a downgrade): never lock existing work.
  // What is blocked is adding more pages than the plan allows.
  const before = JSON.parse(row.content).pages?.length || 1
  if (data.content.pages.length > limits.pages && data.content.pages.length > before) {
    return c.json({ error: `Your ${c.get('user').plan} plan allows ${limits.pages} page${limits.pages === 1 ? '' : 's'} per site. Upgrade to add more.`, code: 'page_limit' }, 403)
  }
  const t = now()
  const snapshot = t - row.last_snapshot_at >= SNAPSHOT_INTERVAL
  const stmts = [
    // Only succeeds if nobody else saved since baseVersion.
    c.env.DB.prepare('UPDATE sites SET content = ?, version = version + 1, updated_at = ?, last_snapshot_at = CASE WHEN ?4 THEN ?2 ELSE last_snapshot_at END WHERE id = ?3 AND version = ?5')
      .bind(text, t, row.id, snapshot ? 1 : 0, data.baseVersion),
  ]
  const [res] = await c.env.DB.batch(stmts)
  if (res.meta.changes === 0) {
    return c.json({ error: 'This site was changed somewhere else. Reload to get the latest version.', code: 'conflict', version: row.version }, 409)
  }
  if (snapshot) await addVersion(c.env.DB, row.id, data.baseVersion + 1, text, t)
  return c.json({ version: data.baseVersion + 1, updatedAt: t })
})

async function addVersion(db, siteId, version, content, t) {
  await db.batch([
    db.prepare('INSERT INTO site_versions (site_id, version, content, created_at) VALUES (?, ?, ?, ?)').bind(siteId, version, content, t),
    db.prepare('DELETE FROM site_versions WHERE site_id = ?1 AND id NOT IN (SELECT id FROM site_versions WHERE site_id = ?1 ORDER BY id DESC LIMIT ?2)').bind(siteId, MAX_VERSIONS),
  ])
}

sites.patch('/:id', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const { data, error } = await json(c, z.object({ name: nameField.optional(), subdomain: z.string().trim().toLowerCase().optional() }))
  if (error) return error
  const name = data.name ?? row.name
  let subdomain = row.subdomain
  if (data.subdomain && data.subdomain !== row.subdomain) {
    if (!isValidSubdomain(data.subdomain)) {
      return c.json({ error: 'Use 3 to 30 letters, numbers or single hyphens. Some names are reserved.' }, 400)
    }
    subdomain = data.subdomain
  }
  try {
    await c.env.DB.prepare('UPDATE sites SET name = ?, subdomain = ?, updated_at = ? WHERE id = ?').bind(name, subdomain, now(), row.id).run()
  } catch {
    return c.json({ error: 'That address is already taken' }, 409)
  }
  // A published site moves to its new address: render it again so its links and previews are right.
  if (row.published_at && subdomain !== row.subdomain) {
    try { await publishSite(c.env, { ...row, subdomain }, await liveOrigin(c.env, c.req.url, { ...row, subdomain }, c.get('user').plan)) } catch (e) { console.error('[publish] re-render failed', e.message) }
  }
  const fresh = await ownedSite(c)
  return c.json({ site: { ...summary(fresh, c), name, subdomain } })
})

// ---- Publishing ----
sites.post('/:id/publish', async (c) => {
  const user = c.get('user')
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  if (!user.email_verified) {
    return c.json({ error: 'Please verify your email address before publishing. We sent you a link when you signed up.', code: 'email_unverified' }, 403)
  }
  if (!(await hit(c.env, `publish:${user.id}`, 30, 3600))) {
    return c.json({ error: 'You have published a lot in a short time. Please wait a little and try again.' }, 429)
  }
  try {
    const origin = await liveOrigin(c.env, c.req.url, row, user.plan)
    const out = await publishSite(c.env, row, origin)
    return c.json({ ...out, url: origin })
  } catch (e) {
    return c.json({ error: e.message, code: 'publish_failed' }, 422)
  }
})

sites.post('/:id/unpublish', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  await unpublishSite(c.env, row.id)
  return c.json({ ok: true })
})

sites.delete('/:id', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const { results } = await c.env.DB.prepare('SELECT r2_key FROM media WHERE site_id = ?').bind(row.id).all()
  if (results.length) await c.env.MEDIA.delete(results.map((m) => m.r2_key))
  // Release any connected domains at Cloudflare too, so they stop counting toward its free allowance.
  const { results: doms } = await c.env.DB.prepare('SELECT cf_id FROM domains WHERE site_id = ?').bind(row.id).all()
  for (const d of doms) { try { await removeHostname(c.env, d) } catch (e) { console.error('[domains] release failed', e.message) } }
  await c.env.DB.prepare('DELETE FROM sites WHERE id = ?').bind(row.id).run() // media, versions and domains cascade
  return c.json({ ok: true })
})

// ---- Version history ----
sites.get('/:id/versions', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const { results } = await c.env.DB.prepare('SELECT id, version, created_at FROM site_versions WHERE site_id = ? ORDER BY id DESC').bind(row.id).all()
  return c.json({ versions: results.map((v) => ({ id: v.id, version: v.version, createdAt: v.created_at })) })
})

sites.post('/:id/versions/:versionId/restore', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const v = await c.env.DB.prepare('SELECT content FROM site_versions WHERE id = ? AND site_id = ?').bind(c.req.param('versionId'), row.id).first()
  if (!v) return c.json({ error: 'Version not found' }, 404)
  const t = now()
  // Keep the current content as a version first, so a restore can be undone.
  await addVersion(c.env.DB, row.id, row.version, row.content, t)
  await c.env.DB.prepare('UPDATE sites SET content = ?, version = version + 1, updated_at = ?, last_snapshot_at = ? WHERE id = ?').bind(v.content, t, t, row.id).run()
  return c.json({ version: row.version + 1, content: JSON.parse(v.content) })
})

// ---- Media ----
sites.get('/:id/media', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const { results } = await c.env.DB.prepare('SELECT id, filename, content_type, size, created_at FROM media WHERE site_id = ? ORDER BY created_at DESC').bind(row.id).all()
  return c.json({ media: results.map((m) => ({ id: m.id, filename: m.filename, contentType: m.content_type, size: m.size, url: `/api/media/${m.id}`, createdAt: m.created_at })) })
})

// Upload: the raw image bytes are the request body; the file name goes in ?name=.
sites.post('/:id/media', async (c) => {
  const user = c.get('user')
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const plan = planFor(user)

  const declared = Number(c.req.header('content-length') || 0)
  if (declared > plan.maxImageBytes) {
    return c.json({ error: `Images can be up to ${Math.round(plan.maxImageBytes / 1048576)} MB on your plan`, code: 'image_too_large' }, 413)
  }
  if (!(await hit(c.env, `upload:${user.id}`, UPLOADS_PER_HOUR, 3600))) {
    return c.json({ error: 'Too many uploads. Try again later.' }, 429)
  }
  const bytes = await c.req.arrayBuffer()
  if (bytes.byteLength === 0) return c.json({ error: 'The file is empty' }, 400)
  if (bytes.byteLength > plan.maxImageBytes) {
    return c.json({ error: `Images can be up to ${Math.round(plan.maxImageBytes / 1048576)} MB on your plan`, code: 'image_too_large' }, 413)
  }
  const kind = sniffImage(bytes)
  if (!kind) return c.json({ error: 'Only PNG, JPEG, GIF and WebP images are allowed' }, 415)

  const u = await usage(c, user)
  if (u.storageBytes + bytes.byteLength > plan.storageBytes) {
    return c.json({ error: 'You have run out of image storage. Delete some images or upgrade.', code: 'storage_limit' }, 403)
  }

  const id = crypto.randomUUID()
  const key = `u/${user.id}/${row.id}/${id}.${kind.ext}`
  const filename = (c.req.query('name') || `image.${kind.ext}`).replace(/[^\w.\- ]+/g, '_').slice(0, 100)
  await c.env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.type } })
  await c.env.DB.prepare('INSERT INTO media (id, site_id, user_id, r2_key, filename, content_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, row.id, user.id, key, filename, kind.type, bytes.byteLength, now()).run()
  return c.json({ media: { id, filename, contentType: kind.type, size: bytes.byteLength, url: `/api/media/${id}` } }, 201)
})

sites.delete('/:id/media/:mediaId', async (c) => {
  const row = await ownedSite(c)
  if (!row) return notFound(c)
  const m = await c.env.DB.prepare('SELECT r2_key FROM media WHERE id = ? AND site_id = ?').bind(c.req.param('mediaId'), row.id).first()
  if (!m) return c.json({ error: 'Image not found' }, 404)
  await c.env.MEDIA.delete(m.r2_key)
  await c.env.DB.prepare('DELETE FROM media WHERE id = ?').bind(c.req.param('mediaId')).run()
  return c.json({ ok: true })
})

export default sites
