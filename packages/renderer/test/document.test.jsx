import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createSiteFromTemplate, createSection, createBlankSite, createBlock } from '@sitebuilder/schema'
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

describe('rows and big numbers', () => {
  const page = (sections) => { const site = createBlankSite('Test'); site.pages[0].sections = sections; return { site, page: site.pages[0] } }

  it('draws a price list and a numbers strip', () => {
    const rows = createSection('rows')
    rows.blocks[1].props.items = [{ label: 'Haircut', detail: 'Includes a wash', value: 'KES 300' }, { label: 'Beard trim', detail: '', value: '' }]
    const html = renderDocument({ ...page([rows, createSection('stats')]), origin })
    expect(html).toContain('sv-rows')
    expect(html).toContain('Haircut')
    expect(html).toContain('Includes a wash')
    expect(html).toContain('KES 300')
    expect(html).toContain('sv-stats')
    expect(html).toContain('sv-stat-value')
    // a row with no value draws no empty value cell
    expect(html.match(/class="sv-row-value"/g)).toHaveLength(1)
  })

  it('escapes whatever is written in them', () => {
    const rows = createSection('rows')
    rows.blocks[1].props.items = [{ label: '<script>alert(1)</script>', detail: '<img src=x onerror=alert(1)>', value: '"><b>' }]
    const html = renderDocument({ ...page([rows]), origin })
    expect(html).not.toContain('<script>alert')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;script&gt;')
  })
})

describe('photo credits', () => {
  const withPhoto = (props) => {
    const site = createBlankSite('Credit test')
    site.pages[0].sections = [{ ...createSection('hero'), blocks: [createBlock('image', { src: '/api/media/abc', alt: 'bread', ...props })] }]
    return renderDocument({ site, page: site.pages[0], origin: 'https://credit.projectech.dev' })
  }
  it('credits Pixabay photographers and links to Pixabay', () => {
    const html = withPhoto({ creditName: 'Ada Lovelace', creditUrl: 'https://pixabay.com/users/ada-1/' })
    expect(html).toContain('Photos by')
    expect(html).toContain('href="https://pixabay.com/users/ada-1/"')
    expect(html).toContain('href="https://pixabay.com"')
  })
  it('shows no credit line for the owner\'s own pictures', () => {
    expect(withPhoto({ src: '/api/media/mine.png' })).not.toContain('Photos by')
  })
  it('does not link a photographer address that is not on Pixabay', () => {
    const html = withPhoto({ creditName: 'Mallory', creditUrl: 'https://evil.example/' })
    expect(html).toContain('Mallory')
    expect(html).not.toContain('evil.example')
  })
})
