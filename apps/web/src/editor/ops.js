// Pure editing operations on a site's content. Each takes an immer draft and changes it in place.
// New items are built by the caller (so their ids are known) and passed in.
export const newId = () => crypto.randomUUID()

export const findPage = (c, id) => c.pages.find((p) => p.id === id)

// Finds where a selected section or block lives.
export function locate(c, sel) {
  if (!sel) return null
  for (const page of c.pages) {
    for (let si = 0; si < page.sections.length; si++) {
      const section = page.sections[si]
      if (sel.kind === 'section' && section.id === sel.id) return { page, section, si, list: page.sections, index: si }
      for (let bi = 0; bi < section.blocks.length; bi++) {
        if (sel.kind === 'block' && section.blocks[bi].id === sel.id) {
          return { page, section, si, block: section.blocks[bi], bi, list: section.blocks, index: bi }
        }
      }
    }
  }
  return null
}

export function insertSection(c, pageId, section, index) {
  const page = findPage(c, pageId)
  page.sections.splice(index ?? page.sections.length, 0, section)
}

export function replaceSection(c, section) {
  for (const page of c.pages) {
    const i = page.sections.findIndex((x) => x.id === section.id)
    if (i !== -1) return void (page.sections[i] = section)
  }
}

export function insertBlock(c, sectionId, block, index) {
  for (const page of c.pages) {
    const s = page.sections.find((x) => x.id === sectionId)
    if (s) return void s.blocks.splice(index ?? s.blocks.length, 0, block)
  }
}

export function removeItem(c, sel) {
  const at = locate(c, sel)
  if (at) at.list.splice(at.index, 1)
}

export function moveItem(c, sel, delta) {
  const at = locate(c, sel)
  if (!at) return
  const to = at.index + delta
  if (to < 0 || to >= at.list.length) return
  const [item] = at.list.splice(at.index, 1)
  at.list.splice(to, 0, item)
}

export function setProps(c, sel, patch) {
  const at = locate(c, sel)
  if (!at) return
  Object.assign((at.block || at.section).props, patch)
}

// Copies an item with fresh ids for it and everything inside it.
export function cloneWithNewIds(item) {
  const copy = JSON.parse(JSON.stringify(item))
  copy.id = newId()
  if (copy.blocks) copy.blocks.forEach((b) => { b.id = newId() })
  return copy
}

export function insertAfter(c, sel, item) {
  const at = locate(c, sel)
  if (at) at.list.splice(at.index + 1, 0, item)
}

export function canMove(c, sel, delta) {
  const at = locate(c, sel)
  if (!at) return false
  const to = at.index + delta
  return to >= 0 && to < at.list.length
}

// Moves a section or block to a new place. `target` is { sectionId?, index } (sectionId for blocks).
// `index` counts positions in the list as it was before the move.
export function relocate(c, sel, target) {
  const at = locate(c, sel)
  if (!at) return
  const item = at.list[at.index]
  let dest
  if (sel.kind === 'section') dest = findPage(c, at.page.id).sections
  else {
    for (const page of c.pages) {
      const s = page.sections.find((x) => x.id === target.sectionId)
      if (s) dest = s.blocks
    }
  }
  if (!dest) return
  let index = target.index
  if (dest === at.list && at.index < index) index -= 1
  at.list.splice(at.index, 1)
  dest.splice(Math.max(0, Math.min(index, dest.length)), 0, item)
}
