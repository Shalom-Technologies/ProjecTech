import { useCallback, useMemo, useState } from 'react'
import { produce } from 'immer'
import { createBlock, createSection } from '@sitebuilder/schema'
import * as ops from './ops.js'

// All editor state in one place. Every change goes through `update`, which is where
// undo/redo and autosave will plug in (Phase 7).
export function useEditor(initial) {
  const [content, setContent] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [selection, setSelection] = useState(null)
  const [pageId, setPageId] = useState(initial.pages[0].id)

  const update = useCallback((recipe) => setContent((prev) => produce(prev, recipe)), [])

  const page = content.pages.find((p) => p.id === pageId) || content.pages[0]
  const selected = useMemo(() => ops.locate(content, selection), [content, selection])

  const actions = {
    select: setSelection,
    setPageId: (id) => { setPageId(id); setSelection(null) },
    markSaved: (c) => setSaved(c),
    setProps: (sel, patch) => update((c) => ops.setProps(c, sel, patch)),
    setText: (blockId, prop, value) => update((c) => ops.setProps(c, { kind: 'block', id: blockId }, { [prop]: value })),
    addSection(type) {
      const section = createSection(type)
      // After the selected section when there is one, else at the end of the page.
      const at = selection && ops.locate(content, selection)
      const index = at ? at.si + 1 : undefined
      update((c) => ops.insertSection(c, page.id, section, index))
      setSelection({ kind: 'section', id: section.id })
    },
    addBlock(type) {
      const at = selection && ops.locate(content, selection)
      const section = at?.section || page.sections[page.sections.length - 1]
      if (!section) return
      const block = createBlock(type)
      const index = at?.block ? at.bi + 1 : undefined
      update((c) => ops.insertBlock(c, section.id, block, index))
      setSelection({ kind: 'block', id: block.id })
    },
    remove(sel = selection) {
      if (!sel || !ops.locate(content, sel)) return
      update((c) => ops.removeItem(c, sel))
      setSelection(null)
    },
    move: (delta, sel = selection) => update((c) => ops.moveItem(c, sel, delta)),
    duplicate(sel = selection) {
      const at = ops.locate(content, sel)
      if (!at) return
      const copy = ops.cloneWithNewIds(at.block || at.section)
      update((c) => ops.insertAfter(c, sel, copy))
      setSelection({ kind: sel.kind, id: copy.id })
    },
    addPage() {
      const id = ops.newId()
      let n = content.pages.length + 1
      while (content.pages.some((p) => p.slug === `page-${n}`)) n++
      update((c) => { c.pages.push({ id, title: `Page ${n}`, slug: `page-${n}`, seo: { description: '' }, sections: [createSection('content')] }) })
      setPageId(id)
      setSelection({ kind: 'page', id })
    },
    removePage(id) {
      if (content.pages.length < 2) return
      update((c) => { c.pages = c.pages.filter((p) => p.id !== id) })
      if (pageId === id) setPageId(content.pages.find((p) => p.id !== id).id)
      setSelection(null)
    },
    setPage: (id, patch) => update((c) => Object.assign(ops.findPage(c, id), patch)),
    setSeo: (id, description) => update((c) => { ops.findPage(c, id).seo.description = description }),
    setTheme: (path, value) => update((c) => { c.theme[path[0]][path[1]] = value }),
    canMove: (delta) => ops.canMove(content, selection, delta),
  }

  return { content, page, selection, selected, dirty: content !== saved, actions }
}
