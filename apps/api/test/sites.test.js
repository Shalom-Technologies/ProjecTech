import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { setup } from './helpers.js'

let t, alice, bob
// 1x1 PNG
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

beforeAll(async () => {
  t = await setup()
  alice = await t.signup('alice@example.com')
  bob = await t.signup('bob@example.com')
})
afterAll(() => t.dispose())

const json = async (res) => res.json()

describe('sites', () => {
  let site

  it('requires login', async () => {
    expect((await t.call('/api/sites', { method: 'GET' })).status).toBe(401)
  })

  it('creates a site with a subdomain and blank content', async () => {
    const res = await t.call('/api/sites', { cookie: alice, body: { name: 'Kahawa Corner' } })
    expect(res.status).toBe(201)
    site = (await json(res)).site
    expect(site.subdomain).toBe('kahawa-corner')
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: alice }))).site
    expect(full.content.pages).toHaveLength(1)
    expect(full.version).toBe(1)
  })

  it('enforces the free plan site limit', async () => {
    const res = await t.call('/api/sites', { cookie: alice, body: { name: 'Second' } })
    expect(res.status).toBe(403)
    expect((await json(res)).code).toBe('site_limit')
  })

  it('hides sites from other users', async () => {
    expect((await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: bob })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: bob, body: {} })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}`, { method: 'DELETE', cookie: bob })).status).toBe(404)
    const list = await json(await t.call('/api/sites', { method: 'GET', cookie: bob }))
    expect(list.sites).toHaveLength(0)
  })

  it('gives a second user with the same name a different subdomain', async () => {
    const res = await t.call('/api/sites', { cookie: bob, body: { name: 'Kahawa Corner' } })
    const s = (await json(res)).site
    expect(s.subdomain).not.toBe('kahawa-corner')
    expect(s.subdomain.startsWith('kahawa-corner-')).toBe(true)
  })

  it('saves content and bumps the version', async () => {
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: alice }))).site
    full.content.name = 'Kahawa Corner v2'
    const res = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: alice, body: { content: full.content, baseVersion: 1 } })
    expect(res.status).toBe(200)
    expect((await json(res)).version).toBe(2)
  })

  it('rejects a stale save with a conflict', async () => {
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: alice }))).site
    const res = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: alice, body: { content: full.content, baseVersion: 1 } })
    expect(res.status).toBe(409)
    expect((await json(res)).code).toBe('conflict')
  })

  it('rejects invalid content and oversized content', async () => {
    const bad = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: alice, body: { content: { nope: true }, baseVersion: 2 } })
    expect(bad.status).toBe(400)
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: alice }))).site
    full.content.pages[0].sections = [{ id: 'x', type: 'text', props: { body: 'a'.repeat(600 * 1024) }, blocks: [] }]
    const big = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: alice, body: { content: full.content, baseVersion: 2 } })
    expect(big.status).toBe(413)
  })

  it('renames and changes the subdomain, with validation', async () => {
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PATCH', cookie: alice, body: { subdomain: 'www' } })).status).toBe(400)
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PATCH', cookie: alice, body: { subdomain: 'Bad Name!' } })).status).toBe(400)
    const taken = (await json(await t.call('/api/sites', { method: 'GET', cookie: bob }))).sites[0].subdomain
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PATCH', cookie: alice, body: { subdomain: taken } })).status).toBe(409)
    const ok = await t.call(`/api/sites/${site.id}`, { method: 'PATCH', cookie: alice, body: { name: 'Kahawa', subdomain: 'kahawa' } })
    expect(ok.status).toBe(200)
    expect((await json(ok)).site.subdomain).toBe('kahawa')
  })
})

describe('templates', () => {
  it('creates a site from a template with the business name filled in', async () => {
    const cookie = await t.signup('tpl@example.com')
    const res = await t.call('/api/sites', { cookie, body: { name: 'Kahawa Corner', templateId: 'cafe' } })
    expect(res.status).toBe(201)
    const { site } = await json(res)
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie }))).site
    const text = JSON.stringify(full.content)
    expect(text).toContain('Kahawa Corner')
    expect(text).not.toContain('{{name}}')
    expect(full.content.pages[0].sections.length).toBeGreaterThan(4)
    // The saved site can be saved again unchanged (it passes the same validation).
    const save = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content: full.content, baseVersion: full.version } })
    expect(save.status).toBe(200)
  })

  it('rejects unknown templates', async () => {
    const cookie = await t.signup('tpl2@example.com')
    expect((await t.call('/api/sites', { cookie, body: { name: 'X', templateId: 'nope' } })).status).toBe(400)
  })
})

describe('plan page limit', () => {
  it('refuses more pages than the plan allows', async () => {
    const cookie = await t.signup('pages@example.com')
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Pages' } }))).site
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie })))
    expect(full.limits.pages).toBe(1)
    const content = full.site.content
    content.pages.push({ id: 'p2', title: 'About', slug: 'about', seo: { description: '' }, sections: [] })
    const res = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content, baseVersion: 1 } })
    expect(res.status).toBe(403)
    expect((await json(res)).code).toBe('page_limit')
  })
})

describe('versions', () => {
  it('snapshots on save, then restores an older version and keeps the replaced one', async () => {
    const cookie = await t.signup('versions@example.com')
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'History' } }))).site
    // Make the last snapshot look old so the next save takes one.
    await t.env.DB.prepare('UPDATE sites SET last_snapshot_at = 0 WHERE id = ?').bind(site.id).run()
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie }))).site
    full.content.name = 'Changed'
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content: full.content, baseVersion: 1 } })).status).toBe(200)

    const versions = (await json(await t.call(`/api/sites/${site.id}/versions`, { method: 'GET', cookie }))).versions
    expect(versions).toHaveLength(1)

    const restored = await t.call(`/api/sites/${site.id}/versions/${versions[0].id}/restore`, { cookie, body: {} })
    expect(restored.status).toBe(200)
    expect((await json(restored)).version).toBe(3)
    const after = (await json(await t.call(`/api/sites/${site.id}/versions`, { method: 'GET', cookie }))).versions
    expect(after.length).toBe(2) // the snapshot plus the content that was replaced
  })
})

describe('media', () => {
  let cookie, site, media
  beforeAll(async () => {
    cookie = await t.signup('media@example.com')
    site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Pics' } }))).site
  })
  const upload = (body, type = 'image/png', ck = cookie) => t.call(`/api/sites/${site.id}/media?name=my%20photo.png`, { cookie: ck, raw: body, type })

  it('uploads a real image and serves it publicly', async () => {
    const res = await upload(PNG)
    expect(res.status).toBe(201)
    media = (await json(res)).media
    expect(media.contentType).toBe('image/png')
    const served = await t.call(media.url, { method: 'GET' }) // no cookie: public
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(served.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG)
  })

  it('rejects files that only claim to be images', async () => {
    const res = await upload(new TextEncoder().encode('<script>alert(1)</script>'))
    expect(res.status).toBe(415)
    const svg = await upload(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/svg+xml')
    expect(svg.status).toBe(415)
  })

  it('rejects empty and too-large files', async () => {
    expect((await upload(new Uint8Array(0))).status).toBe(400)
    const big = new Uint8Array(4 * 1024 * 1024)
    big.set(PNG)
    expect((await upload(big)).status).toBe(413)
  })

  it('stops uploads when storage is full', async () => {
    await t.env.DB.prepare("UPDATE media SET size = ? WHERE id = ?").bind(25 * 1024 * 1024 - 10, media.id).run()
    const res = await upload(PNG)
    expect(res.status).toBe(403)
    expect((await json(res)).code).toBe('storage_limit')
    await t.env.DB.prepare('UPDATE media SET size = ? WHERE id = ?').bind(PNG.length, media.id).run()
  })

  it('lists, forbids other users, and deletes', async () => {
    const list = (await json(await t.call(`/api/sites/${site.id}/media`, { method: 'GET', cookie }))).media
    expect(list).toHaveLength(1)
    expect((await t.call(`/api/sites/${site.id}/media/${media.id}`, { method: 'DELETE', cookie: bob })).status).toBe(404)
    expect((await upload(PNG, 'image/png', bob)).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}/media/${media.id}`, { method: 'DELETE', cookie })).status).toBe(200)
    expect((await t.call(media.url, { method: 'GET' })).status).toBe(404)
  })

  it('removes images from storage when the site is deleted', async () => {
    const up = (await json(await upload(PNG))).media
    const row = await t.env.DB.prepare('SELECT r2_key FROM media WHERE id = ?').bind(up.id).first()
    expect(await t.env.MEDIA.get(row.r2_key)).not.toBeNull()
    expect((await t.call(`/api/sites/${site.id}`, { method: 'DELETE', cookie })).status).toBe(200)
    expect(await t.env.MEDIA.get(row.r2_key)).toBeNull()
    expect(await t.env.DB.prepare('SELECT COUNT(*) n FROM media WHERE id = ?').bind(up.id).first()).toEqual({ n: 0 })
  })

  it('rejects non-image uploads and wrong content types', async () => {
    const s2 = (await json(await t.call('/api/sites', { cookie, body: { name: 'Again' } }))).site
    const res = await t.call(`/api/sites/${s2.id}/media`, { cookie, raw: 'hello', type: 'text/plain' })
    expect(res.status).toBe(415)
  })
})
