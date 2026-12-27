import { describe, it, expect } from 'vitest'
import { produce } from 'immer'
import { createBlankSite, createSection, createBlock, siteSchema } from '@sitebuilder/schema'
import * as ops from '../src/editor/ops.js'

const base = () => createBlankSite('Ops')

describe('editor operations', () => {
  it('inserts, moves, duplicates and removes sections while keeping the site valid', () => {
    let c = base()
    const pageId = c.pages[0].id
    const extra = createSection('features')
    c = produce(c, (d) => ops.insertSection(d, pageId, extra))
    expect(c.pages[0].sections.map((s) => s.type)).toEqual(['hero', 'features'])

    c = produce(c, (d) => ops.moveItem(d, { kind: 'section', id: extra.id }, -1))
    expect(c.pages[0].sections[0].id).toBe(extra.id)

    const copy = ops.cloneWithNewIds(extra)
    expect(copy.id).not.toBe(extra.id)
    expect(copy.blocks[0].id).not.toBe(extra.blocks[0].id)
    c = produce(c, (d) => ops.insertAfter(d, { kind: 'section', id: extra.id }, copy))
    expect(c.pages[0].sections).toHaveLength(3)

    c = produce(c, (d) => ops.removeItem(d, { kind: 'section', id: copy.id }))
    expect(c.pages[0].sections).toHaveLength(2)
    expect(siteSchema.safeParse(c).success).toBe(true)
  })

  it('adds, edits and removes blocks', () => {
    let c = base()
    const section = c.pages[0].sections[0]
    const block = createBlock('text', { text: 'Hello' })
    c = produce(c, (d) => ops.insertBlock(d, section.id, block, 0))
    expect(c.pages[0].sections[0].blocks[0].id).toBe(block.id)
    c = produce(c, (d) => ops.setProps(d, { kind: 'block', id: block.id }, { text: 'Changed' }))
    expect(ops.locate(c, { kind: 'block', id: block.id }).block.props.text).toBe('Changed')
    c = produce(c, (d) => ops.removeItem(d, { kind: 'block', id: block.id }))
    expect(ops.locate(c, { kind: 'block', id: block.id })).toBeNull()
  })

  it('does not move past the ends', () => {
    const c = base()
    const id = c.pages[0].sections[0].id
    expect(ops.canMove(c, { kind: 'section', id }, -1)).toBe(false)
    expect(ops.canMove(c, { kind: 'section', id }, 1)).toBe(false)
  })

  it('does not change the original content (immutability)', () => {
    const c = base()
    const before = JSON.stringify(c)
    produce(c, (d) => ops.setProps(d, { kind: 'section', id: c.pages[0].sections[0].id }, { paddingY: 'm' }))
    expect(JSON.stringify(c)).toBe(before)
  })
})

describe('relocate (drag and drop moves)', () => {
  const build = () => {
    const c = base()
    const pageId = c.pages[0].id
    const a = createSection('content')
    const b = createSection('features')
    return { c: produce(c, (d) => { ops.insertSection(d, pageId, a); ops.insertSection(d, pageId, b) }), a, b, pageId }
  }
  const order = (c) => c.pages[0].sections.map((s) => s.id)

  it('moves a section later without off-by-one errors', () => {
    const { c, a, b } = build() // hero, a, b
    const hero = c.pages[0].sections[0].id
    // Drop the hero after b: index counts the list before the move (3 = end).
    const moved = produce(c, (d) => ops.relocate(d, { kind: 'section', id: hero }, { index: 3 }))
    expect(order(moved)).toEqual([a.id, b.id, hero])
  })

  it('moves a section earlier', () => {
    const { c, a, b } = build()
    const hero = c.pages[0].sections[0].id
    const moved = produce(c, (d) => ops.relocate(d, { kind: 'section', id: b.id }, { index: 0 }))
    expect(order(moved)).toEqual([b.id, hero, a.id])
  })

  it('moves a block into another section', () => {
    const { c, a } = build()
    const hero = c.pages[0].sections[0]
    const block = hero.blocks[0]
    const moved = produce(c, (d) => ops.relocate(d, { kind: 'block', id: block.id }, { sectionId: a.id, index: 1 }))
    expect(moved.pages[0].sections[0].blocks.map((x) => x.id)).not.toContain(block.id)
    expect(moved.pages[0].sections[1].blocks[1].id).toBe(block.id)
    expect(siteSchema.safeParse(moved).success).toBe(true)
  })

  it('reorders blocks inside one section', () => {
    const { c } = build()
    const [b0, b1, b2] = c.pages[0].sections[0].blocks.map((x) => x.id)
    const moved = produce(c, (d) => ops.relocate(d, { kind: 'block', id: b0 }, { sectionId: c.pages[0].sections[0].id, index: 3 }))
    expect(moved.pages[0].sections[0].blocks.map((x) => x.id)).toEqual([b1, b2, b0])
  })

  it('does nothing for an unknown item', () => {
    const { c } = build()
    const same = produce(c, (d) => ops.relocate(d, { kind: 'block', id: 'nope' }, { sectionId: 'x', index: 0 }))
    expect(same).toBe(c)
  })
})
