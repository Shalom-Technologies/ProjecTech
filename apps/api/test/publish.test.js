import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { setup } from './helpers.js'

let t, owner, site
const json = (r) => r.json()
const visit = (sub, path = '/', opts = {}) => t.call(path, { method: 'GET', host: `${sub}.localhost:8787`, ...opts })
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

async function verified(email) {
  const cookie = await t.signup(email)
  await t.env.DB.prepare('UPDATE users SET email_verified = 1 WHERE email = ?').bind(email).run()
  return cookie
}

beforeAll(async () => {
  t = await setup()
  owner = await verified('pub-owner@example.com')
  site = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Kahawa Corner', templateId: 'cafe' } }))).site
})
afterAll(() => t.dispose())

describe('publishing', () => {
  it('needs a verified email', async () => {
    const cookie = await t.signup('pub-unverified@example.com')
    const s = (await json(await t.call('/api/sites', { cookie, body: { name: 'Nope' } }))).site
    const res = await t.call(`/api/sites/${s.id}/publish`, { cookie })
    expect(res.status).toBe(403)
    expect((await json(res)).code).toBe('email_unverified')
  })

  it('is invisible until published', async () => {
    const res = await visit(site.subdomain)
    expect(res.status).toBe(404)
    expect(await res.text()).toContain('Page not found')
  })

  it('publishes and serves the page to anyone', async () => {
    const res = await t.call(`/api/sites/${site.id}/publish`, { cookie: owner })
    expect(res.status).toBe(200)
    const out = await json(res)
    expect(out.url).toBe(`http://${site.subdomain}.localhost:8787`)
    const page = await visit(site.subdomain)
    expect(page.status).toBe(200)
    expect(page.headers.get('content-type')).toContain('text/html')
    const html = await page.text()
    expect(html).toContain('<title>Kahawa Corner</title>')
    expect(html).toContain('Kahawa Corner')
    expect(html).not.toContain('contenteditable=')
    expect(html).toContain('Made with ProjecTech') // free plan
    expect(html).not.toContain('pt-badge-->')
  })

  it('sends strict security headers', async () => {
    const res = await visit(site.subdomain)
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(res.headers.get('content-security-policy')).not.toContain('script-src')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
  })

  it('drops the badge on a paid plan straight away', async () => {
    await t.env.DB.prepare("UPDATE users SET plan = 'starter' WHERE email = 'pub-owner@example.com'").run()
    expect(await (await visit(site.subdomain)).text()).not.toContain('Made with ProjecTech')
    await t.env.DB.prepare("UPDATE users SET plan = 'free' WHERE email = 'pub-owner@example.com'").run()
    expect(await (await visit(site.subdomain)).text()).toContain('Made with ProjecTech')
  })

  it('serves robots.txt, a sitemap, and answers HEAD', async () => {
    expect(await (await visit(site.subdomain, '/robots.txt')).text()).toContain('Sitemap: http://')
    expect(await (await visit(site.subdomain, '/sitemap.xml')).text()).toContain('<urlset')
    const head = await visit(site.subdomain, '/', { method: 'HEAD' })
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
  })

  it('404s on unknown pages and odd paths', async () => {
    for (const path of ['/nope', '/a/b', '/%2e%2e/etc', '/UPPER', '/x.html']) {
      expect((await visit(site.subdomain, path)).status, path).toBe(404)
    }
  })

  it('only answers GET and HEAD', async () => {
    const res = await visit(site.subdomain, '/', { method: 'POST', body: {} })
    expect(res.status).toBe(405)
  })

  it('serves pictures through the site address', async () => {
    const up = await t.call(`/api/sites/${site.id}/media?name=a.png`, { cookie: owner, raw: PNG, type: 'image/png' })
    const { media } = await json(up)
    const res = await visit(site.subdomain, media.url)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/png')
  })

  it('leaves reserved and unknown names to the app', async () => {
    expect((await visit('www', '/api/health')).status).toBe(200)
    expect((await visit('api', '/api/health')).status).toBe(200)
    expect((await visit('no-such-site')).status).toBe(404)
  })

  it('publishes a multi-page site, and republishing changes what visitors see', async () => {
    const pro = await verified('pub-pro@example.com')
    await t.env.DB.prepare("UPDATE users SET plan = 'pro' WHERE email = 'pub-pro@example.com'").run()
    const s = (await json(await t.call('/api/sites', { cookie: pro, body: { name: 'Two Pages' } }))).site
    const full = (await json(await t.call(`/api/sites/${s.id}`, { method: 'GET', cookie: pro }))).site
    const content = structuredClone(full.content)
    content.pages.push({ id: 'p2', title: 'About us', slug: 'about', seo: { description: 'All about us' }, sections: structuredClone(content.pages[0].sections) })
    expect((await t.call(`/api/sites/${s.id}`, { method: 'PUT', cookie: pro, body: { content, baseVersion: full.version } })).status).toBe(200)
    await t.call(`/api/sites/${s.id}/publish`, { cookie: pro })
    const about = await (await visit(s.subdomain, '/about')).text()
    expect(about).toContain('<title>About us | Two Pages</title>')
    expect(about).toContain('content="All about us"')
    expect(await (await visit(s.subdomain, '/sitemap.xml')).text()).toContain('/about')

    // Edits are not live until published again.
    content.pages[0].sections[0].blocks[0].props.text = 'Brand new headline'
    await t.call(`/api/sites/${s.id}`, { method: 'PUT', cookie: pro, body: { content, baseVersion: full.version + 1 } })
    expect(await (await visit(s.subdomain)).text()).not.toContain('Brand new headline')
    await t.call(`/api/sites/${s.id}/publish`, { cookie: pro })
    expect(await (await visit(s.subdomain)).text()).toContain('Brand new headline')

    const listed = (await json(await t.call('/api/sites', { method: 'GET', cookie: pro }))).sites[0]
    expect(listed.published).toBe(true)
    expect(listed.publishedVersion).toBe(full.version + 2)
    expect(listed.version).toBe(full.version + 2)
  })

  it('renders again when the address changes', async () => {
    const res = await t.call(`/api/sites/${site.id}`, { method: 'PATCH', cookie: owner, body: { subdomain: 'kahawa-moved' } })
    expect(res.status).toBe(200)
    expect((await visit(site.subdomain)).status).toBe(404)
    const html = await (await visit('kahawa-moved')).text()
    expect(html).toContain('href="http://kahawa-moved.localhost:8787/"')
    site.subdomain = 'kahawa-moved'
  })

  it('cannot publish or unpublish someone else\'s site', async () => {
    const other = await verified('pub-other@example.com')
    expect((await t.call(`/api/sites/${site.id}/publish`, { cookie: other })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}/unpublish`, { cookie: other })).status).toBe(404)
    expect((await visit(site.subdomain)).status).toBe(200)
  })

  it('unpublishing takes the site offline, and deleting removes its pages', async () => {
    expect((await t.call(`/api/sites/${site.id}/unpublish`, { cookie: owner })).status).toBe(200)
    expect((await visit(site.subdomain)).status).toBe(404)
    await t.call(`/api/sites/${site.id}/publish`, { cookie: owner })
    expect((await visit(site.subdomain)).status).toBe(200)
    await t.call(`/api/sites/${site.id}`, { method: 'DELETE', cookie: owner })
    expect((await visit(site.subdomain)).status).toBe(404)
    const left = await t.env.DB.prepare('SELECT COUNT(*) n FROM published_pages WHERE site_id = ?').bind(site.id).first()
    expect(left.n).toBe(0)
  })
})
