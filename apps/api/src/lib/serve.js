import { BADGE_MARKER, badgeHtml, robotsTxt, sitemapXml } from '@sitebuilder/renderer/document'
import { getPlan } from '@sitebuilder/schema'
import { isValidSubdomain } from './slug.js'
import { publicOrigin } from './publish.js'
import { handleForm, countVisit } from './forms.js'

// Visitors' requests to name.projectech.dev. Returns a Response, or null to let the normal app handle the request.

// A strict policy: pages are static, so nothing needs scripts. Styles are inline, fonts come from Google Fonts,
// pictures from this site, and the only embeds allowed are YouTube.
const CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' https: data:",
  'frame-src https://www.youtube-nocookie.com',
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = (local) => ({
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cache-control': local ? 'no-cache, no-transform' : 'public, max-age=60, no-transform',
})

// "kahawa" from kahawa.projectech.dev (or kahawa.localhost while developing), else null.
export function subdomainOf(requestUrl, env) {
  const host = new URL(requestUrl).hostname.toLowerCase()
  for (const base of [env.SITES_DOMAIN || 'projectech.dev', 'localhost']) {
    if (host.endsWith(`.${base}`)) {
      const sub = host.slice(0, -(base.length + 1))
      return !sub.includes('.') && isValidSubdomain(sub) ? sub : null
    }
  }
  return null
}

// Our own addresses: the app, the API, and the free hosting address. Anything else is a customer's domain.
export function isOwnHost(requestUrl, env) {
  const host = new URL(requestUrl).hostname.toLowerCase()
  const base = (env.SITES_DOMAIN || 'projectech.dev').toLowerCase()
  return host === base || host === `www.${base}` || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost') || host.endsWith('.workers.dev') || host.endsWith(`.${base}`)
}

const notFound = (local, method) =>
  new Response(method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title><meta name="robots" content="noindex"><style>body{font:18px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f1b3a;text-align:center;padding:24px}a{color:#2563eb}</style></head><body><main><h1>Page not found</h1><p>There is nothing here, or this site is not published yet.</p><p><a href="https://projectech.dev">Make your own website with ProjecTech</a></p></main></body></html>`, {
    status: 404,
    headers: { ...securityHeaders(local), 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache, no-transform' },
  })

export async function serveSite(request, env, target, ctx) {
  const url = new URL(request.url)
  const local = url.hostname.endsWith('localhost')
  const isForm = request.method === 'POST' && url.pathname === '/_form'
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isForm) {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } })
  }
  // Pictures are stored by the app and addressed as /api/media/..., so let the app answer those.
  if (url.pathname.startsWith('/api/media/')) return null

  let site
  if (target.sub) {
    site = await env.DB.prepare(
      "SELECT s.id, s.name, s.subdomain, s.published_at, CASE WHEN u.plan_expires_at IS NOT NULL AND u.plan_expires_at < ? THEN 'free' ELSE u.plan END AS plan, u.suspended, u.email AS owner_email FROM sites s JOIN users u ON u.id = s.user_id WHERE s.subdomain = ?",
    ).bind(Math.floor(Date.now() / 1000), target.sub).first()
  } else {
    // A customer's own domain. Only a domain that finished setting up is served.
    const d = await env.DB.prepare(
      "SELECT d.redirect_to, s.id, s.name, s.subdomain, s.published_at, CASE WHEN u.plan_expires_at IS NOT NULL AND u.plan_expires_at < ? THEN 'free' ELSE u.plan END AS plan, u.suspended, u.email AS owner_email FROM domains d JOIN sites s ON s.id = d.site_id JOIN users u ON u.id = s.user_id WHERE d.hostname = ? AND d.status = 'active'",
    ).bind(Math.floor(Date.now() / 1000), target.host).first()
    if (!d) return target.soft ? null : notFound(local, request.method)
    // The other spelling (www or bare) just sends people to the main address.
    if (d.redirect_to) return Response.redirect(`https://${d.redirect_to}${url.pathname}${url.search}`, 301)
    // A domain needs a plan that includes it. If the plan lapsed, visitors are sent to the free address: nothing is lost.
    if (!getPlan(d.plan).customDomain) return Response.redirect(`${publicOrigin(env, request.url, d.subdomain)}${url.pathname}${url.search}`, 302)
    site = d
  }
  // A suspended account's sites look like they do not exist.
  if (!site || !site.published_at || site.suspended) return notFound(local, request.method)
  if (isForm) return handleForm(request, env, ctx, site)

  const origin = `${url.protocol}//${url.host}`
  const send = (body, type) =>
    new Response(request.method === 'HEAD' ? null : body, { headers: { ...securityHeaders(local), 'content-type': type } })

  if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 })
  if (url.pathname === '/robots.txt') return send(robotsTxt(origin), 'text/plain; charset=utf-8')
  if (url.pathname === '/sitemap.xml') {
    const { results } = await env.DB.prepare('SELECT slug FROM published_pages WHERE site_id = ? ORDER BY slug').bind(site.id).all()
    return send(sitemapXml(origin, results.map((r) => r.slug), site.published_at), 'application/xml; charset=utf-8')
  }

  const slug = url.pathname.replace(/^\/+|\/+$/g, '')
  if (!/^[a-z0-9-]*$/.test(slug)) return notFound(local, request.method)
  const page = await env.DB.prepare('SELECT html FROM published_pages WHERE site_id = ? AND slug = ?').bind(site.id, slug).first()
  if (!page) return notFound(local, request.method)

  if (request.method === 'GET') countVisit(env, ctx, site, slug, request)

  // The free plan shows a small "Made with" badge. It is added here, not stored, so changing plan applies at once.
  const html = page.html.replace(BADGE_MARKER, getPlan(site.plan).badge ? badgeHtml(env.APP_URL?.startsWith('http://localhost') ? 'https://projectech.dev' : env.APP_URL || 'https://projectech.dev') : '')
  return send(html, 'text/html; charset=utf-8')
}
