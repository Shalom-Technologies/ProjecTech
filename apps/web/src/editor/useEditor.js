import { useCallback, useMemo, useState } from 'react'
import { createBlock, createSection } from '@sitebuilder/schema'
import * as ops from './ops.js'
import { initHistory, applyUpdate, undo, redo } from './history.js'

// All editor state in one place. Every change goes through `update`, which records undo history.
export function useEditor(initial) {
  const [h, setH] = useState(() => initHistory(initial))
  const [saved, setSaved] = useState(initial)
  const [selection, setSelection] = useState(null)
  const [pageId, setPageId] = useState(initial.pages[0].id)
  const content = h.content

  const update = useCallback((recipe, key) => setH((s) => applyUpdate(s, recipe, key)), [])

  const page = content.pages.find((p) => p.id === pageId) || content.pages[0]
  const selected = useMemo(() => ops.locate(content, selection), [content, selection])

  const actions = {
    select: setSelection,
    setPageId: (id) => { setPageId(id); setSelection(null) },
    markSaved: setSaved,
    undo: () => setH(undo),
    redo: () => setH(redo),
    setProps: (sel, patch) => update((c) => ops.setProps(c, sel, patch), `props:${sel.id}:${Object.keys(patch).join()}`),
    setText: (blockId, prop, value) => update((c) => ops.setProps(c, { kind: 'block', id: blockId }, { [prop]: value }), `text:${blockId}:${prop}`),
    addSection(type) {
      const section = createSection(type)
      const at = selection && ops.locate(content, selection)
      update((c) => ops.insertSection(c, page.id, section, at ? at.si + 1 : undefined))
      setSelection({ kind: 'section', id: section.id })
    },
    addBlock(type) {
      const at = selection && ops.locate(content, selection)
      const section = at?.section || page.sections[page.sections.length - 1]
      if (!section) return
      const block = createBlock(type)
      update((c) => ops.insertBlock(c, section.id, block, at?.block ? at.bi + 1 : undefined))
      setSelection({ kind: 'block', id: block.id })
    },
    // From the AI: swap a section for its rewritten version, or add a section it wrote.
    replaceSection(section) {
      update((c) => ops.replaceSection(c, section))
      setSelection({ kind: 'section', id: section.id })
    },
    insertSectionObject(section) {
      const at = selection && ops.locate(content, selection)
      update((c) => ops.insertSection(c, page.id, section, at ? at.si + 1 : undefined))
      setSelection({ kind: 'section', id: section.id })
    },
    // Used by drag and drop.
    insertSectionAt(type, index) {
      const section = createSection(type)
      update((c) => ops.insertSection(c, page.id, section, index))
      setSelection({ kind: 'section', id: section.id })
    },
    insertBlockAt(type, sectionId, index) {
      const block = createBlock(type)
      update((c) => ops.insertBlock(c, sectionId, block, index))
      setSelection({ kind: 'block', id: block.id })
    },
    relocate(sel, target) {
      update((c) => ops.relocate(c, sel, target))
      setSelection(sel)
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
    setPage: (id, patch) => update((c) => Object.assign(ops.findPage(c, id), patch), `page:${id}:${Object.keys(patch).join()}`),
    setSeo: (id, description) => update((c) => { ops.findPage(c, id).seo.description = description }, `seo:${id}`),
    applyTheme: (t) => update((c) => { c.theme = { colors: { ...t.colors }, fonts: { ...t.fonts } } }, 'theme:preset'),
    setTheme: (path, value) => update((c) => { c.theme[path[0]][path[1]] = value }, `theme:${path.join('.')}`),
    canMove: (delta) => ops.canMove(content, selection, delta),
  }

  return { content, page, selection, selected, dirty: content !== saved, canUndo: h.past.length > 0, canRedo: h.future.length > 0, actions }
}
