import { describe, it, expect } from 'vitest'
import { siteSchema, createBlankSite, createSection, createBlock, blockTypes, sectionPresets, safeUrl, templates, createSiteFromTemplate, parseYouTubeId, themePresets, FONT_NAMES } from '../src/index.js'

describe('site schema', () => {
  it('accepts a blank site', () => {
    expect(siteSchema.safeParse(createBlankSite('Test')).success).toBe(true)
  })
  it('rejects a site with no pages', () => {
    const s = createBlankSite('Test')
    s.pages = []
    expect(siteSchema.safeParse(s).success).toBe(false)
  })
  it('rejects bad slugs', () => {
    const s = createBlankSite('Test')
    s.pages[0].slug = 'Bad Slug'
    expect(siteSchema.safeParse(s).success).toBe(false)
  })
})

describe('blocks and sections', () => {
  it('builds every section preset into a valid site', () => {
    for (const type of Object.keys(sectionPresets)) {
      const site = createBlankSite('Presets')
      site.pages[0].sections = [createSection(type)]
      const r = siteSchema.safeParse(site)
      expect(r.success, `${type}: ${JSON.stringify(r.error?.issues)}`).toBe(true)
    }
  })

  it('has defaults that satisfy every block type', () => {
    for (const type of Object.keys(blockTypes)) {
      const b = createBlock(type)
      expect(blockTypes[type].schema.safeParse(b.props).success, type).toBe(true)
    }
  })

  it('rejects unknown block types and bad props', () => {
    const site = createBlankSite('Bad')
    const sec = createSection('content')
    sec.blocks.push({ id: 'x', type: 'script', props: {} })
    site.pages[0].sections = [sec]
    expect(siteSchema.safeParse(site).success).toBe(false)
    sec.blocks.pop()
    sec.blocks.push({ id: 'y', type: 'heading', props: { text: 'Hi', level: 9, align: 'left' } })
    expect(siteSchema.safeParse(site).success).toBe(false)
  })

  it('rejects javascript: links and bad colours', () => {
    const site = createBlankSite('Unsafe')
    const sec = createSection('hero')
    sec.blocks.find((b) => b.type === 'button').props.href = 'javascript:alert(1)'
    site.pages[0].sections = [sec]
    expect(siteSchema.safeParse(site).success).toBe(false)
    const site2 = createBlankSite('Colours')
    site2.theme.colors.primary = 'red;} body{display:none'
    expect(siteSchema.safeParse(site2).success).toBe(false)
  })

  it('rejects duplicate page addresses', () => {
    const site = createBlankSite('Dupes')
    site.pages.push({ ...site.pages[0], id: 'other' })
    expect(siteSchema.safeParse(site).success).toBe(false)
  })

  it('makes unsafe urls harmless', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('#')
    expect(safeUrl('data:text/html,hi')).toBe('#')
    expect(safeUrl('https://wa.me/254700000000')).toBe('https://wa.me/254700000000')
    expect(safeUrl('/api/media/abc')).toBe('/api/media/abc')
  })
})

describe('templates and themes', () => {
  it('builds every template into a valid, single-page site', () => {
    for (const id of Object.keys(templates)) {
      const site = createSiteFromTemplate(id, 'Kahawa Corner')
      const r = siteSchema.safeParse(site)
      expect(r.success, `${id}: ${JSON.stringify(r.error?.issues?.slice(0, 3))}`).toBe(true)
      expect(site.pages).toHaveLength(1) // fits the Free plan
      expect(JSON.stringify(site)).not.toContain('{{name}}')
      expect(JSON.stringify(site)).toContain('Kahawa Corner')
    }
  })

  it('gives each created site fresh ids', () => {
    const ids = (s) => s.pages[0].sections.flatMap((x) => [x.id, ...x.blocks.map((b) => b.id)])
    const a = ids(createSiteFromTemplate('cafe', 'A'))
    const b = ids(createSiteFromTemplate('cafe', 'B'))
    expect(a.some((id) => b.includes(id))).toBe(false)
    expect(new Set(a).size).toBe(a.length)
  })

  it('keeps names with special characters as plain text', () => {
    const site = createSiteFromTemplate('shop', '<b>Zuri & Sons</b>')
    expect(siteSchema.safeParse(site).success).toBe(true)
    expect(JSON.stringify(site)).toContain('<b>Zuri & Sons</b>')
  })

  it('has theme presets that only use allowed fonts and valid colours', () => {
    for (const [id, t] of Object.entries(themePresets)) {
      expect(FONT_NAMES, id).toContain(t.fonts.heading)
      expect(FONT_NAMES, id).toContain(t.fonts.body)
      const site = createBlankSite('T')
      site.theme = { colors: t.colors, fonts: t.fonts }
      expect(siteSchema.safeParse(site).success, id).toBe(true)
    }
  })

  it('rejects fonts outside the allowed list', () => {
    const site = createBlankSite('T')
    site.theme.fonts.heading = 'Comic Sans; } body { display:none'
    expect(siteSchema.safeParse(site).success).toBe(false)
  })

  it('validates the new block types', () => {
    const ok = (type, props) => blockTypes[type].schema.safeParse({ ...blockTypes[type].defaults, ...props }).success
    expect(ok('video', { videoId: 'dQw4w9WgXcQ' })).toBe(true)
    expect(ok('video', { videoId: 'not-an-id; <script>' })).toBe(false)
    expect(ok('social', { links: [{ kind: 'whatsapp', url: 'javascript:alert(1)' }] })).toBe(false)
    expect(ok('social', { links: [{ kind: 'myspace', url: 'https://example.com' }] })).toBe(false)
    expect(ok('navbar', { links: [{ label: 'Home', href: 'data:text/html,x' }] })).toBe(false)
    expect(ok('pricing', { features: Array(11).fill('x') })).toBe(false)
  })
})

describe('parseYouTubeId', () => {
  it('reads common YouTube link shapes', () => {
    const id = 'dQw4w9WgXcQ'
    for (const u of [`https://www.youtube.com/watch?v=${id}&t=10`, `https://youtu.be/${id}`, `https://m.youtube.com/watch?v=${id}`, `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/shorts/${id}`, `youtube.com/watch?v=${id}`, id]) {
      expect(parseYouTubeId(u), u).toBe(id)
    }
  })
  it('refuses anything else', () => {
    for (const u of ['', 'https://evil.example/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'hello']) {
      expect(parseYouTubeId(u), u).toBe('')
    }
  })
})
