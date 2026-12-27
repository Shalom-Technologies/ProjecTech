import { siteSchema } from '@sitebuilder/schema'
import { renderDocument } from '@sitebuilder/renderer/document'

const MAX_PAGE_BYTES = 1_000_000

// Where a site is reachable. Locally that is name.localhost:8787, online name.projectech.dev.
export function publicOrigin(env, requestUrl, subdomain) {
  const u = new URL(requestUrl)
  if (u.hostname === 'localhost' || u.hostname.endsWith('.localhost') || u.hostname === '127.0.0.1') {
    return `http://${subdomain}.localhost${u.port ? `:${u.port}` : ''}`
  }
  return `https://${subdomain}.${env.SITES_DOMAIN || 'projectech.dev'}`
}

// Renders every page of a saved site and makes it live. Throws a plain Error with a user-safe message.
export async function publishSite(env, row, origin) {
  const parsed = siteSchema.safeParse(JSON.parse(row.content))
  if (!parsed.success) throw new Error('This site has a problem and cannot be published. Open the editor, save it again and retry.')
  const site = parsed.data
  const pages = site.pages.map((page) => ({ slug: page.slug, html: renderDocument({ site, page, origin }) }))
  for (const p of pages) {
    if (new TextEncoder().encode(p.html).length > MAX_PAGE_BYTES) throw new Error('A page is too large to publish. Remove some content and try again.')
  }
  const t = Math.floor(Date.now() / 1000)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM published_pages WHERE site_id = ?').bind(row.id),
    ...pages.map((p) => env.DB.prepare('INSERT INTO published_pages (site_id, slug, html) VALUES (?, ?, ?)').bind(row.id, p.slug, p.html)),
    env.DB.prepare('UPDATE sites SET published_at = ?, published_version = ? WHERE id = ?').bind(t, row.version, row.id),
  ])
  return { publishedAt: t, publishedVersion: row.version, pages: pages.length }
}

export async function unpublishSite(env, siteId) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM published_pages WHERE site_id = ?').bind(siteId),
    env.DB.prepare('UPDATE sites SET published_at = NULL, published_version = NULL WHERE id = ?').bind(siteId),
  ])
}
