import { renderToStaticMarkup } from 'react-dom/server'
import { FONTS } from '@sitebuilder/schema'
import SiteView from './SiteView.jsx'
import { siteCss } from './siteCss.generated.js'

// Everything needed to turn a saved site into the pages visitors see: full HTML documents with SEO tags,
// plus robots.txt and sitemap.xml. Pure functions, no network, so they run in the Worker and in tests.

export const BADGE_MARKER = '<!--pt-badge-->'

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Web fonts for the theme's fonts. System fonts need nothing.
export function fontsHref(theme) {
  const names = [...new Set([theme.fonts.heading, theme.fonts.body])].filter((n) => FONTS.find((f) => f.name === n && !f.kind.startsWith('System')))
  if (!names.length) return ''
  return `https://fonts.googleapis.com/css2?${names.map((n) => `family=${n.replace(/ /g, '+')}:wght@400;600;700`).join('&')}&display=swap`
}

export const pagePath = (page) => (page.slug ? `/${page.slug}` : '/')

// The first picture on the page, as a full address, for link previews on WhatsApp, Facebook and so on.
function firstImage(page, origin) {
  let found = ''
  const walk = (v) => {
    if (found) return
    if (typeof v === 'string' && v.startsWith('/api/media/')) found = origin + v
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(page.sections)
  return found
}

const BADGE_CSS = '.pt-wrap{position:fixed;right:12px;bottom:12px;z-index:50;display:flex;gap:6px;align-items:center}.pt-badge,.pt-report{background:#0a1330;color:#fff;font:600 13px system-ui,sans-serif;padding:8px 14px;border-radius:999px;text-decoration:none;box-shadow:0 4px 18px rgba(0,0,0,.25)}.pt-report{font-weight:500;font-size:12px;color:#c3cce6;padding:8px 12px}.pt-badge:hover,.pt-report:hover{background:#2563eb;color:#fff}'
export const badgeHtml = (appUrl) => `<div class="pt-wrap"><a class="pt-report" href="${esc(appUrl)}/acceptable-use#report" rel="noopener">Report abuse</a><a class="pt-badge" href="${esc(appUrl)}" rel="noopener">Made with ProjecTech</a></div>`

// origin: the public address of the site with no trailing slash, e.g. https://kahawa.projectech.dev
export function renderDocument({ site, page, origin }) {
  const isHome = !page.slug
  const title = isHome ? site.name : `${page.title} | ${site.name}`
  const description = page.seo?.description || ''
  const url = origin + pagePath(page)
  const image = firstImage(page, origin)
  const fonts = fontsHref(site.theme)
  const body = renderToStaticMarkup(<SiteView site={site} pageId={page.id} />)
  const bg = site.theme.colors.background
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">\n` : ''}<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="data:,">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
${description ? `<meta property="og:description" content="${esc(description)}">\n` : ''}<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n` : ''}<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
${fonts ? `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${esc(fonts)}">\n` : ''}<style>html{scroll-behavior:smooth}body{margin:0;background:${esc(bg)}}${siteCss}${BADGE_CSS}</style>
</head>
<body>
${body}
${BADGE_MARKER}
</body>
</html>`
}

export const robotsTxt = (origin) => `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`

export function sitemapXml(origin, slugs, lastmod) {
  const day = new Date((lastmod || Date.now() / 1000) * 1000).toISOString().slice(0, 10)
  const urls = slugs.map((s) => `  <url><loc>${esc(origin + (s ? `/${s}` : '/'))}</loc><lastmod>${day}</lastmod></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
