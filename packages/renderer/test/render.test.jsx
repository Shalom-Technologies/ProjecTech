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

describe('new blocks and section options', () => {
  const view = (site) => renderToStaticMarkup(<SiteView site={site} pageId={site.pages[0].id} />)

  it('renders every template without errors, with its theme fonts', async () => {
    const { templates, createSiteFromTemplate } = await import('@sitebuilder/schema')
    for (const id of Object.keys(templates)) {
      const site = createSiteFromTemplate(id, 'Test Business')
      const html = view(site)
      expect(html, id).toContain('Test Business')
      expect(html, id).toContain(site.theme.fonts.heading.split(' ')[0])
    }
  })

  it('only embeds YouTube, from a valid video id', () => {
    const site = createBlankSite('V')
    const sec = createSection('video')
    sec.blocks[1].props.videoId = 'dQw4w9WgXcQ'
    site.pages[0].sections = [sec]
    const html = view(site)
    expect(html).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    sec.blocks[1].props.videoId = ''
    expect(view(site)).not.toContain('<iframe')
  })

  it('cannot break out of a CSS background url', () => {
    const site = createBlankSite('B')
    const sec = createSection('heroPhoto')
    sec.props.backgroundImage = 'https://example.com/a.jpg") ; background: red; x:url("'
    site.pages[0].sections = [sec]
    const html = view(site)
    expect(html).not.toContain('; background: red')
    expect(html).toContain('example.com/a.jpg')
  })

  it('uses the main colour for primary-filled sections and darkens photos', () => {
    const site = createBlankSite('C')
    const cta = createSection('cta')
    const photo = createSection('heroPhoto')
    photo.props.backgroundImage = 'https://example.com/a.jpg'
    photo.props.overlay = 50
    site.pages[0].sections = [cta, photo]
    const html = view(site)
    expect(html).toContain('var(--sv-primary)')
    expect(html).toContain('rgba(0,0,0,0.5)')
    expect(html).toContain('data-bg="primary"')
  })

  it('makes social and menu links safe', () => {
    const site = createBlankSite('S')
    const sec = createSection('navbar')
    sec.blocks[0].props.links = [{ label: 'Bad', href: 'javascript:alert(1)' }]
    const footer = createSection('footer')
    footer.blocks[0].props.links = [{ kind: 'whatsapp', url: 'javascript:alert(1)' }]
    site.pages[0].sections = [sec, footer]
    expect(view(site)).not.toContain('javascript:')
  })
})

describe('layout variety', () => {
  const html = (sections) => {
    const site = createBlankSite('L')
    site.pages[0].sections = sections
    return renderToStaticMarkup(<SiteView site={site} pageId={site.pages[0].id} />)
  }

  it('puts the last block beside the rest in a split layout', () => {
    const s = createSection('split')
    s.blocks.at(-1).props.src = '/api/media/pic'
    const out = html([s])
    expect(out).toContain('sv-split-main')
    expect(out).toContain('sv-split-side')
    expect(html([{ ...s, props: { ...s.props, layout: 'splitReverse' } }])).toContain('sv-split-rev')
  })

  it('falls back to a plain stack when there is no picture yet', () => {
    expect(html([createSection('split')])).not.toContain('sv-split-main')
  })

  it('numbers steps, styles text and narrows sections', () => {
    const out = html([createSection('steps'), createSection('statement')])
    expect(out).toContain('>01<')
    expect(out).toContain('>03<')
    expect(out).toContain('sv-text-statement')
    expect(out).toContain('sv-narrow')
  })
})
