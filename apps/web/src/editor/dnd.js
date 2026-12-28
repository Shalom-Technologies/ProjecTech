// Works out where a dragged section or block would land, from the pointer position.
// Reads element positions from the page (every section and block carries data-sv-id).

const rectOf = (el) => el.getBoundingClientRect()
const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom

// kind: 'section' | 'block' (what is being dragged). Returns null when there is no valid spot.
// Result: { sectionId?, index, line: { top, left, width, height } } with the line in viewport coordinates.
export function computeDrop(root, content, pageId, kind, point) {
  const page = content.pages.find((p) => p.id === pageId) || content.pages[0]
  const sections = page.sections.map((s) => ({ s, el: root.querySelector(`.sv-section[data-sv-id="${s.id}"]`) })).filter((x) => x.el)
  const frame = rectOf(root)
  if (!inside({ left: frame.left - 40, right: frame.right + 40, top: frame.top - 40, bottom: frame.bottom + 40 }, point.x, point.y)) return null

  if (kind === 'section') {
    let index = sections.length
    for (let i = 0; i < sections.length; i++) {
      const r = rectOf(sections[i].el)
      if (point.y < r.top + r.height / 2) { index = i; break }
    }
    let y
    if (sections.length === 0) y = frame.top + 8
    else if (index === sections.length) y = rectOf(sections[index - 1].el).bottom
    else y = rectOf(sections[index].el).top
    return { index, line: { top: y - 2, left: frame.left, width: frame.width, height: 4 } }
  }

  // Block: find the section under the pointer (or the nearest one vertically).
  let target = sections.find(({ el }) => inside(rectOf(el), point.x, point.y))
  if (!target && sections.length) {
    target = sections.reduce((best, cur) => {
      const r = rectOf(cur.el)
      const d = Math.min(Math.abs(point.y - r.top), Math.abs(point.y - r.bottom))
      return !best || d < best.d ? { ...cur, d } : best
    }, null)
  }
  if (!target) return null
  const sRect = rectOf(target.el)
  const blocks = target.s.blocks.map((b) => ({ b, el: target.el.querySelector(`.sv-block[data-sv-id="${b.id}"]`) })).filter((x) => x.el)
  if (blocks.length === 0) {
    return { sectionId: target.s.id, index: 0, line: { top: sRect.top + sRect.height / 2 - 2, left: sRect.left + 24, width: sRect.width - 48, height: 4 } }
  }
  // Nearest block by distance to its centre. Before it if the pointer is above/left of centre.
  let best = null
  blocks.forEach(({ el }, i) => {
    const r = rectOf(el)
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const d = Math.hypot(point.x - cx, point.y - cy)
    if (!best || d < best.d) best = { i, r, cx, cy, d }
  })
  const columns = (target.s.props.columns || 1) > 1
  const before = columns ? point.x < best.cx : point.y < best.cy
  const index = best.i + (before ? 0 : 1)
  const line = columns
    ? { top: best.r.top, left: (before ? best.r.left : best.r.right) - 2, width: 4, height: best.r.height }
    : { top: (before ? best.r.top : best.r.bottom) - 2, left: best.r.left, width: best.r.width, height: 4 }
  return { sectionId: target.s.id, index, line }
}
