import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createSiteFromTemplate, createSection, createBlankSite } from '@sitebuilder/schema'
import { renderDocument, robotsTxt, sitemapXml, fontsHref, BADGE_MARKER } from '../src/document.jsx'
import { siteCss } from '../src/siteCss.generated.js'

const origin = 'https://kahawa.projectech.dev'

describe('published pages', () => {
  it('keeps the generated stylesheet in step with site.css', () => {
    expect(siteCss).toBe(readFileSync(new URL('../src/site.css', import.meta.url), 'utf8'))
  })

  it('builds a complete page with SEO tags', () => {
    const site = createSiteFromTemplate('cafe', 'Kahawa Corner')
    site.pages[0].seo.description = 'Coffee & mandazi in "Westlands"'
    const html = renderDocument({ site, page: site.pages[0], origin })
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<title>Kahawa Corner</title>')
    expect(html).toContain('content="Coffee &amp; mandazi in &quot;Westlands&quot;"')
    expect(html).toContain(`<link rel="canonical" href="${origin}/">`)
    expect(html).toContain('property="og:title"')
    expect(html).toContain('twitter:card')
    expect(html).toContain(BADGE_MARKER)
    expect(html).toContain('fonts.googleapis.com')
    expect(html).toContain('id="contact"')
    expect(html).not.toMatch(/contenteditable=/)
  })

  it('titles other pages and links them correctly', () => {
    const site = createBlankSite('Shop')
    site.pages.push({ id: 'p2', title: 'About us', slug: 'about', seo: { description: '' }, sections: [createSection('content')] })
    const html = renderDocument({ site, page: site.pages[1], origin })
    expect(html).toContain('<title>About us | Shop</title>')
    expect(html).toContain(`href="${origin}/about"`)
  })

  it('cannot be broken out of by hostile names or descriptions', () => {
    const site = createBlankSite('</title><script>alert(1)</script>')
    site.pages[0].seo.description = '"><script>alert(2)</script>'
    const html = renderDocument({ site, page: site.pages[0], origin })
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('uses the first uploaded picture for link previews', () => {
    const site = createBlankSite('Pic')
    const s = createSection('split')
    s.blocks.at(-1).props.src = '/api/media/abc'
    site.pages[0].sections = [s]
    const html = renderDocument({ site, page: site.pages[0], origin })
    expect(html).toContain(`og:image" content="${origin}/api/media/abc"`)
    expect(html).toContain('summary_large_image')
  })

  it('asks for web fonts only when the theme uses them', () => {
    expect(fontsHref({ fonts: { heading: 'Georgia', body: 'Arial' } })).toBe('')
    expect(fontsHref({ fonts: { heading: 'Lora', body: 'Lora' } })).toContain('family=Lora:wght@400;600;700')
  })

  it('builds robots.txt and a sitemap', () => {
    expect(robotsTxt(origin)).toContain(`Sitemap: ${origin}/sitemap.xml`)
    const xml = sitemapXml(origin, ['', 'about'], 1_700_000_000)
    expect(xml).toContain(`<loc>${origin}/</loc>`)
    expect(xml).toContain(`<loc>${origin}/about</loc>`)
    expect(xml).toContain('2023-11-1')
  })
})
