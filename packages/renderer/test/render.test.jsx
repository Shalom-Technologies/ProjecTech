import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createBlankSite, createSection, createBlock } from '@sitebuilder/schema'
import { SiteView } from '../src/index.js'

const page = (site) => site.pages[0].id

describe('SiteView', () => {
  it('renders the starter hero text', () => {
    const site = createBlankSite('Demo')
    const html = renderToStaticMarkup(<SiteView site={site} pageId={page(site)} />)
    expect(html).toContain('Welcome to your business')
    expect(html).toContain('<h1')
    expect(html).not.toContain('contenteditable')
  })

  it('renders every section preset without errors', () => {
    for (const type of ['hero', 'content', 'features', 'gallery', 'contact', 'footer']) {
      const site = createBlankSite('Demo')
      site.pages[0].sections = [createSection(type)]
      expect(() => renderToStaticMarkup(<SiteView site={site} pageId={page(site)} />), type).not.toThrow()
    }
  })

  it('never outputs javascript: links, even if one slips into the data', () => {
    const site = createBlankSite('Demo')
    const sec = createSection('content')
    sec.blocks = [createBlock('button', { text: 'Click', href: 'javascript:alert(1)' }), createBlock('image', { src: 'data:text/html,x' })]
    site.pages[0].sections = [sec]
    const html = renderToStaticMarkup(<SiteView site={site} pageId={page(site)} />)
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('data:text')
    expect(html).toContain('href="#"')
  })

  it('escapes text instead of treating it as HTML', () => {
    const site = createBlankSite('Demo')
    const sec = createSection('content')
    sec.blocks = [createBlock('text', { text: '<script>alert(1)</script>' })]
    site.pages[0].sections = [sec]
    const html = renderToStaticMarkup(<SiteView site={site} pageId={page(site)} />)
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('makes text editable only in edit mode and marks the selection', () => {
    const site = createBlankSite('Demo')
    const block = site.pages[0].sections[0].blocks[0]
    const edit = { selected: { kind: 'block', id: block.id }, onSelect() {}, onText() {} }
    const html = renderToStaticMarkup(<SiteView site={site} pageId={page(site)} edit={edit} />)
    expect(html).toContain('contentEditable')
    expect(html).toContain('sv-selected')
    expect(html).toContain('Heading')
  })

  it('shows an empty-page hint in the editor only', () => {
    const site = createBlankSite('Demo')
    site.pages[0].sections = []
    const edit = { selected: null, onSelect() {}, onText() {} }
    expect(renderToStaticMarkup(<SiteView site={site} pageId={page(site)} edit={edit} />)).toContain('This page is empty')
    expect(renderToStaticMarkup(<SiteView site={site} pageId={page(site)} />)).not.toContain('This page is empty')
  })
})
