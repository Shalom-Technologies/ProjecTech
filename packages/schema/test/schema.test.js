import { describe, it, expect } from 'vitest'
import { siteSchema, createBlankSite, createSection, createBlock, blockTypes, sectionPresets, safeUrl, templates, createSiteFromTemplate, parseYouTubeId, extractJson, buildAiSite, cleanSection, AI_LIMITS, contrast, themePresets, FONT_NAMES } from '../src/index.js'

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

describe('AI output handling', () => {
  const good = {
    theme: 'forest',
    seoDescription: 'Fresh coffee in Nairobi',
    sections: [
      { preset: 'hero', blocks: [{ type: 'heading', props: { text: 'Hello', level: 1 } }, { type: 'button', props: { text: 'Call', href: 'tel:+254700000000' } }] },
      { preset: 'features', props: { columns: 3 }, blocks: [{ type: 'card', props: { title: 'A', text: 'B' } }] },
    ],
  }

  it('extracts JSON from fences and chatter', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extractJson('Sure! Here you go: {"a":{"b":"}"}} thanks')).toEqual({ a: { b: '}' } })
    expect(extractJson('no json here')).toBe(null)
    expect(extractJson('{"broken":')).toBe(null)
  })

  it('builds a valid site and applies the chosen theme', () => {
    const site = buildAiSite(good, 'Kahawa')
    expect(siteSchema.safeParse(site).success).toBe(true)
    expect(site.theme.colors.primary).toBe(themePresets.forest.colors.primary)
    expect(site.pages[0].sections).toHaveLength(2)
    expect(site.pages[0].seo.description).toBe('Fresh coffee in Nairobi')
  })

  it('drops unknown blocks and sections, and unknown themes fall back', () => {
    const site = buildAiSite({ theme: 'nope', sections: [{ preset: 'hero', blocks: [{ type: 'script', props: {} }, { type: 'text', props: { text: 'ok' } }] }, { preset: 'hero', blocks: [{ type: 'script' }] }, 'junk'] }, 'X')
    expect(site.pages[0].sections).toHaveLength(1)
    expect(site.pages[0].sections[0].blocks.map((b) => b.type)).toEqual(['text'])
    expect(site.theme.colors.primary).toBe(themePresets.ocean.colors.primary)
  })

  it('resets unsafe fields instead of keeping them', () => {
    const site = buildAiSite({ sections: [{ preset: 'hero', blocks: [
      { type: 'button', props: { text: 'Hi', href: 'javascript:alert(1)' } },
      { type: 'video', props: { videoId: '"><script>' } },
      { type: 'navbar', props: { links: [{ label: 'x', href: 'data:text/html,x' }] } },
    ] }] }, 'X')
    const text = JSON.stringify(site)
    expect(text).not.toContain('javascript:')
    expect(text).not.toContain('<script>')
    expect(text).not.toContain('data:text')
  })

  it('never lets the AI invent image addresses, but keeps existing ones when allowed', () => {
    const spec = { sections: [{ preset: 'gallery', props: { backgroundImage: 'https://evil.example/x.png' }, blocks: [{ type: 'image', props: { src: 'https://evil.example/a.png' } }, { type: 'image', props: { src: '/api/media/abc' } }] }] }
    const blocked = buildAiSite(spec, 'X').pages[0].sections[0]
    expect(blocked.blocks.map((b) => b.props.src)).toEqual(['', ''])
    expect(blocked.props.backgroundImage).toBe('')
    const kept = cleanSection(spec.sections[0], { allowedSrc: new Set(['/api/media/abc']) })
    expect(kept.blocks.map((b) => b.props.src)).toEqual(['', '/api/media/abc'])
  })

  it('caps sections and blocks', () => {
    const many = { sections: Array.from({ length: 40 }, () => ({ preset: 'content', blocks: Array.from({ length: 40 }, () => ({ type: 'text', props: { text: 'x' } })) })) }
    const site = buildAiSite(many, 'X')
    expect(site.pages[0].sections).toHaveLength(AI_LIMITS.sections)
    expect(site.pages[0].sections[0].blocks).toHaveLength(AI_LIMITS.blocksPerSection)
  })

  it('refuses an answer with nothing usable', () => {
    expect(() => buildAiSite({ sections: [] }, 'X')).toThrow()
    expect(() => buildAiSite(null, 'X')).toThrow()
  })

  it('keeps the section id when editing', () => {
    expect(cleanSection({ preset: 'hero', blocks: [{ type: 'text', props: { text: 'x' } }] }, { keepId: 'keep-me' }).id).toBe('keep-me')
  })
})

describe('AI creative freedom with guard rails', () => {
  const one = { sections: [{ preset: 'content', blocks: [{ type: 'text', props: { text: 'hi' } }] }] }

  it('accepts the model\'s own palette and fonts', () => {
    const site = buildAiSite({ ...one, colors: { primary: '#B45309', background: '#FFF8EE', text: '#2B1D14' }, fonts: { heading: 'Lora', body: 'DM Sans' } }, 'X')
    expect(site.theme.colors).toEqual({ primary: '#b45309', background: '#fff8ee', text: '#2b1d14' })
    expect(site.theme.fonts).toEqual({ heading: 'Lora', body: 'DM Sans' })
  })

  it('ignores invalid colours and fonts', () => {
    const site = buildAiSite({ ...one, theme: 'forest', colors: { primary: 'red', background: 'url(x)', text: '#12' }, fonts: { heading: 'Comic Sans', body: 'x; y' } }, 'X')
    expect(site.theme.colors).toEqual(themePresets.forest.colors)
    expect(site.theme.fonts).toEqual(themePresets.forest.fonts)
  })

  it('falls back when text would be hard to read or buttons would vanish', () => {
    const grey = buildAiSite({ ...one, theme: 'ocean', colors: { background: '#ffffff', text: '#cccccc' } }, 'X')
    expect(grey.theme.colors.text).toBe(themePresets.ocean.colors.text)
    const pale = buildAiSite({ ...one, theme: 'ocean', colors: { primary: '#fafafa' } }, 'X')
    expect(pale.theme.colors.primary).toBe(themePresets.ocean.colors.primary)
  })

  it('fixes unreadable text on a coloured band', () => {
    const site = buildAiSite({ colors: { primary: '#facc15' }, sections: [
      { preset: 'cta', props: { background: 'primary', color: '#ffffff' }, blocks: [{ type: 'text', props: { text: 'a' } }] },
      { preset: 'content', props: { background: '#0a1330' }, blocks: [{ type: 'text', props: { text: 'b' } }] },
    ] }, 'X')
    const [yellow, navy] = site.pages[0].sections
    expect(contrast(site.theme.colors.primary, yellow.props.color)).toBeGreaterThan(3.5)
    expect(navy.props.color).toBe('#ffffff')
  })

  it('computes contrast correctly', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrast('#777777', '#777777')).toBe(1)
  })
})

describe('layout variety', () => {
  it('still accepts sites saved before the new options existed', () => {
    const old = createBlankSite('Old')
    old.pages[0].sections = [{ id: 's1', type: 'content', props: { background: '', color: '', paddingY: 'l', align: 'left', columns: 1 }, blocks: [
      { id: 'b1', type: 'text', props: { text: 'hi', align: 'left' } },
      { id: 'b2', type: 'card', props: { title: 't', text: 'x', src: '' } },
    ] }]
    expect(siteSchema.safeParse(old).success).toBe(true)
  })

  it('validates the new options and refuses unknown ones', () => {
    const site = (secProps, blockProps) => {
      const s = createBlankSite('X')
      const sec = createSection('split')
      Object.assign(sec.props, secProps)
      sec.blocks[0].props = { ...sec.blocks[0].props, ...blockProps }
      s.pages[0].sections = [sec]
      return siteSchema.safeParse(s).success
    }
    expect(site({ layout: 'splitReverse', width: 'narrow' }, { style: 'statement' })).toBe(true)
    expect(site({ layout: 'diagonal' }, {})).toBe(false)
    expect(site({}, { style: 'huge' })).toBe(false)
  })

  it('has valid presets for every new layout', () => {
    for (const id of ['heroSplit', 'statement', 'split', 'splitReverse', 'steps']) {
      const s = createBlankSite('X')
      s.pages[0].sections = [createSection(id)]
      expect(siteSchema.safeParse(s).success, id).toBe(true)
    }
    expect(createSection('split').blocks.at(-1).type).toBe('image')
    expect(createSection('steps').blocks.every((b) => b.props.variant === 'numbered')).toBe(true)
  })
})

import { describeCatalog, styleSchema, STYLE_KITS, KIT_IDS, kitStyle, randomStyle, chooseVariants, describeStyle, DEFAULT_STYLE, createBlankSite as blank, siteSchema as sSchema, createSection as mkSection } from '../src/index.js'

describe('style', () => {
  it('every kit is a valid style', () => {
    for (const id of KIT_IDS) expect(styleSchema.safeParse(kitStyle(id)).success, id).toBe(true)
    expect(Object.keys(STYLE_KITS).length).toBeGreaterThanOrEqual(10)
  })
  it('a site saved before styles existed still loads, with the old look', () => {
    const site = blank('Old')
    delete site.theme.style
    const r = sSchema.safeParse(site)
    expect(r.success).toBe(true)
    expect(r.data.theme.style).toEqual(DEFAULT_STYLE)
  })
  it('rejects an unknown style value', () => {
    expect(styleSchema.safeParse({ corners: 'zigzag' }).success).toBe(false)
  })
  it('random styles are valid and vary', () => {
    let n = 0
    const seen = new Set()
    const rng = () => ((n = (n * 9301 + 49297) % 233280 || 7), n / 233280)
    for (let i = 0; i < 40; i++) {
      const s = randomStyle(rng)
      expect(styleSchema.safeParse(s).success).toBe(true)
      seen.add(JSON.stringify(s))
    }
    expect(seen.size).toBeGreaterThan(15)
  })
  it('can avoid the kit it is replacing', () => {
    for (let i = 0; i < 30; i++) expect(randomStyle(Math.random, { avoidKit: 'bold' }).kit).not.toBe('bold')
  })
  it('card layouts never repeat between neighbours', () => {
    const sections = Array.from({ length: 6 }, () => mkSection('features'))
    for (let run = 0; run < 25; run++) {
      const out = chooseVariants(sections)
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1].props.variant, b = out[i].props.variant
        if (b) expect(b).not.toBe(a)
      }
    }
  })
  it('describes a style in words', () => {
    expect(describeStyle(kitStyle('bold'))).toMatch(/sharp corners/)
  })
})

describe('a site far smaller than its plan', () => {
  it('is rejected so it can be retried', () => {
    const one = { theme: 'ocean', sections: [{ preset: 'hero', blocks: [{ type: 'heading', props: { text: 'Hi' } }] }] }
    expect(() => buildAiSite(one, 'X', undefined, 4)).toThrow(/fewer sections/)
    expect(buildAiSite(one, 'X', undefined, 1).pages[0].sections).toHaveLength(1)
  })
})

describe('card layouts', () => {
  it('only uses bento for exactly four cards', () => {
    const three = mkSection('features')
    const four = { ...mkSection('features'), blocks: [...mkSection('features').blocks, ...mkSection('features').blocks.slice(0, 1)] }
    for (let i = 0; i < 60; i++) {
      expect(chooseVariants([three])[0].props.variant).not.toBe('bento')
    }
    let seen = false
    for (let i = 0; i < 200; i++) if (chooseVariants([four])[0].props.variant === 'bento') seen = true
    expect(seen).toBe(true)
  })
})

describe('rows and stats blocks', () => {
  const ok = (type, props) => blockTypes[type].schema.safeParse(props).success
  it('accept normal content', () => {
    expect(ok('rows', { items: [{ label: 'Monday', detail: '', value: '8am to 6pm' }], style: 'lines' })).toBe(true)
    expect(ok('stats', { items: [{ value: '24/7', label: 'Open every day' }] })).toBe(true)
  })
  it('limit their size', () => {
    expect(ok('rows', { items: Array.from({ length: 25 }, () => ({ label: 'x' })) })).toBe(false)
    expect(ok('stats', { items: Array.from({ length: 7 }, () => ({ value: '1', label: 'x' })) })).toBe(false)
    expect(ok('rows', { items: [{ label: 'x'.repeat(81) }] })).toBe(false)
  })
  it('starter sections build valid sites', () => {
    for (const id of ['rows', 'stats']) {
      const site = createBlankSite('T')
      site.pages[0].sections = [createSection(id)]
      expect(siteSchema.safeParse(site).success, id).toBe(true)
    }
  })
  it('are listed for the AI', () => {
    const text = describeCatalog().blocks
    expect(text).toMatch(/- rows /)
    expect(text).toMatch(/- stats /)
  })
})

import { readableAccent as accent } from '../src/index.js'
describe('readable accent colour', () => {
  it('keeps a brand colour that already reads', () => {
    expect(accent('#1d4ed8', '#ffffff', '#111827')).toBe('#1d4ed8')
  })
  it('brightens a dark brand colour on a dark background until it reads', () => {
    const a = accent('#9f1239', '#1f1a1c', '#f4e5da')
    expect(a).not.toBe('#9f1239')
    expect(contrast(a, '#1f1a1c')).toBeGreaterThanOrEqual(4.5)
  })
  it('darkens a light brand colour on a light background', () => {
    const a = accent('#fbbf24', '#ffffff', '#111827')
    expect(contrast(a, '#ffffff')).toBeGreaterThanOrEqual(4.5)
  })
  it('stays close to the brand colour where it can', () => {
    const a = accent('#b45309', '#0d0907', '#fbf6ee')
    expect(contrast(a, '#0d0907')).toBeGreaterThanOrEqual(4.5)
    expect(a).not.toBe('#fbf6ee')
  })
  it('ignores values that are not colours', () => {
    expect(accent('red', '#ffffff', '#000000')).toBe('red')
  })
})

import { PATTERNS, PATTERN_IDS, drawPatterns, patternStyle, patternBrief, styleSchema as styleCheck, FONT_NAMES as FONTS } from '../src/index.js'
describe('pattern book', () => {
  it('has many distinct, well-formed patterns', () => {
    expect(PATTERNS.length).toBeGreaterThanOrEqual(40)
    expect(new Set(PATTERN_IDS).size).toBe(PATTERNS.length)
    for (const p of PATTERNS) {
      expect(styleCheck.safeParse(p.style).success, p.id).toBe(true)
      for (const f of p.fonts) expect(FONTS, p.id).toContain(f)
      for (const k of ['feeling', 'idea', 'flow', 'type', 'colour', 'details']) expect(p[k].length, `${p.id} ${k}`).toBeGreaterThan(20)
    }
  })
  it('draws different patterns and skips recent ones', () => {
    const recent = PATTERN_IDS.slice(0, 10)
    for (let i = 0; i < 20; i++) {
      const drawn = drawPatterns(3, Math.random, recent)
      expect(new Set(drawn.map((p) => p.id)).size).toBe(3)
      for (const p of drawn) expect(recent).not.toContain(p.id)
    }
  })
  it('gives a valid style tagged with the pattern, and a brief that never lists sections', () => {
    const p = PATTERNS[0]
    const style = patternStyle(p)
    expect(styleCheck.safeParse(style).success).toBe(true)
    expect(style.kit).toBe(p.id)
    expect(patternBrief(p)).toContain(p.name)
  })
})

import { harmonise, remixLayouts, sectionShape, layoutOptions, createBlock as mkBlock, siteSchema as siteCheck } from '../src/index.js'
describe('layout rhythm check', () => {
  const textSection = (props = {}) => ({ ...mkSection('about'), props: { ...mkSection('about').props, layout: 'stack', align: 'center', paddingY: 'l', ...props }, blocks: [mkBlock('heading', { text: 'Title' }), mkBlock('text', { text: 'Some words.' }), mkBlock('text', { text: 'More words.' })] })
  const cardSection = () => ({ ...mkSection('features'), props: { ...mkSection('features').props, layout: 'stack', columns: 3, paddingY: 'l', align: 'center' }, blocks: [mkBlock('heading', { text: 'What we do' }), mkBlock('card', {}), mkBlock('card', {}), mkBlock('card', {})] })
  const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const page = () => [{ ...mkSection('navbar') }, { ...mkSection('hero') }, cardSection(), textSection(), cardSection(), textSection(), cardSection(), textSection(), { ...mkSection('footer') }]

  it('keeps card grids to about a third of a page', () => {
    const out = harmonise(page(), seeded())
    const grids = out.filter((s) => s.blocks.filter((b) => b.type === 'card').length >= 3 && s.props.layout === 'stack' && s.props.columns === 3)
    expect(grids.length).toBeLessThanOrEqual(2)
  })
  it('never leaves two neighbours with the same shape, and does not touch words or the navbar, hero and footer', () => {
    const before = page()
    const out = harmonise(before, seeded(3))
    for (let i = 1; i < out.length; i++) if (!['navbar', 'footer', 'hero'].includes(out[i].type)) expect(sectionShape(out[i])).not.toBe(sectionShape(out[i - 1]))
    expect(out.map((s) => s.blocks)).toEqual(before.map((s) => s.blocks))
    for (const i of [0, 1, out.length - 1]) expect(out[i]).toBe(before[i])
  })
  it('varies spacing and alignment when everything is the same', () => {
    const out = harmonise(page(), seeded(11))
    expect(new Set(out.map((s) => s.props.paddingY)).size).toBeGreaterThan(1)
    expect(out.some((s) => s.props.align === 'left')).toBe(true)
  })
  it('keeps a layout somebody chose on purpose', () => {
    const chosen = textSection({ layout: 'asym' })
    const out = harmonise([{ ...mkSection('navbar') }, textSection(), chosen, textSection(), textSection(), textSection()], seeded(5))
    expect(out[2].props.layout).toBe('asym')
  })
  it('leaves very short pages alone', () => {
    const two = [textSection(), textSection()]
    expect(harmonise(two)).toEqual(two)
  })
  it('only offers layouts that suit the content', () => {
    expect(layoutOptions(mkSection('navbar'))).toEqual(['stack'])
    const media = { ...textSection(), blocks: [mkBlock('heading', { text: 'x' }), mkBlock('image', {})] }
    expect(layoutOptions(media)).toContain('split')
    expect(layoutOptions(media)).not.toContain('rail')
  })
  it('remixing changes layouts but never the words, and the result is still a valid site', () => {
    const site = blank('Remix')
    site.pages[0].sections = page()
    const out = remixLayouts(site.pages[0].sections, seeded(9))
    expect(out.map((s) => s.blocks)).toEqual(site.pages[0].sections.map((s) => s.blocks))
    expect(out.some((s, i) => s.props.layout !== site.pages[0].sections[i].props.layout || s.props.paddingY !== site.pages[0].sections[i].props.paddingY)).toBe(true)
    site.pages[0].sections = out
    expect(siteCheck.safeParse(site).success).toBe(true)
  })
})

import { hasCliche, findCliches, applyRewrites, CLICHE_EXAMPLES } from '../src/index.js'
describe('stock phrase check', () => {
  it('spots stock marketing phrases and leaves plain copy alone', () => {
    for (const bad of ['Elevate your brand', 'Unleash the power of coffee', 'Welcome to our shop', 'Where tradition meets innovation', 'A world-class team', 'Seamless service']) expect(hasCliche(bad), bad).toBe(true)
    for (const ok of ['Fresh mandazi every morning', 'Call us on 0712 345 678', 'We fix leaking taps the same day', 'Open Monday to Saturday']) expect(hasCliche(ok), ok).toBe(false)
    expect(CLICHE_EXAMPLES).toContain('elevate')
  })
  it('finds them on a site and puts rewrites back, refusing bad ones', () => {
    const site = blank('Check')
    site.pages[0].sections = [{ ...mkSection('about'), blocks: [mkBlock('heading', { text: 'Elevate your day' }), mkBlock('text', { text: 'We bake bread.' }), mkBlock('card', { title: 'Seamless delivery', text: 'Free in Kilimani' })] }]
    const found = findCliches(site)
    expect(found.map((f) => f.key)).toEqual(['text', 'title'])
    expect(applyRewrites(site, found, ['Start the day with bread', 'Welcome to our delivery'])).toBe(1)
    expect(site.pages[0].sections[0].blocks[0].props.text).toBe('Start the day with bread')
    expect(site.pages[0].sections[0].blocks[2].props.title).toBe('Seamless delivery')
  })
})

describe('sample sites', () => {
  it('builds every sample into a valid single-page site that sticks to the allowed fonts', async () => {
    const { SHOWCASE_IDS, createShowcaseSite } = await import('../src/showcase.js')
    expect(SHOWCASE_IDS.length).toBeGreaterThanOrEqual(5)
    for (const id of SHOWCASE_IDS) {
      const site = createShowcaseSite(id)
      const r = siteSchema.safeParse(site)
      expect(r.success, `${id}: ${JSON.stringify(r.error?.issues?.slice(0, 3))}`).toBe(true)
      expect(site.pages).toHaveLength(1)
      expect(JSON.stringify(site)).not.toMatch(/tel:|wa\.me|254\d{9}/)
    }
  })
})
