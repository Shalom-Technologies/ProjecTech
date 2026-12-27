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
