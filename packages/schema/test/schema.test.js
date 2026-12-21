import { describe, it, expect } from 'vitest'
import { siteSchema, createBlankSite } from '../src/index.js'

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
