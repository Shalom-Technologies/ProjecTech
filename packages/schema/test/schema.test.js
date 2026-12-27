import { describe, it, expect } from 'vitest'
import { siteSchema, createBlankSite, createSection, createBlock, blockTypes, sectionPresets, safeUrl } from '../src/index.js'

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
