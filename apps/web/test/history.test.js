import { describe, it, expect } from 'vitest'
import { initHistory, applyUpdate, undo, redo, MAX_HISTORY } from '../src/editor/history.js'

const start = () => initHistory({ n: 0, name: 'a' })
const setN = (n) => (d) => { d.n = n }

describe('history', () => {
  it('undoes and redoes edits in order', () => {
    let s = start()
    s = applyUpdate(s, setN(1), null, 0)
    s = applyUpdate(s, setN(2), null, 5000)
    expect(s.content.n).toBe(2)
    s = undo(s); expect(s.content.n).toBe(1)
    s = undo(s); expect(s.content.n).toBe(0)
    s = undo(s); expect(s.content.n).toBe(0) // nothing left
    s = redo(s); expect(s.content.n).toBe(1)
    s = redo(s); expect(s.content.n).toBe(2)
    s = redo(s); expect(s.content.n).toBe(2)
  })

  it('merges quick edits with the same key into one step', () => {
    let s = start()
    for (let i = 1; i <= 5; i++) s = applyUpdate(s, setN(i), 'typing', i * 100)
    expect(s.past).toHaveLength(1)
    expect(undo(s).content.n).toBe(0)
  })

  it('starts a new step after a pause or a different key', () => {
    let s = start()
    s = applyUpdate(s, setN(1), 'typing', 0)
    s = applyUpdate(s, setN(2), 'typing', 5000) // pause
    s = applyUpdate(s, (d) => { d.name = 'b' }, 'other', 5100) // other field
    expect(s.past).toHaveLength(3)
  })

  it('clears redo history after a new edit', () => {
    let s = start()
    s = applyUpdate(s, setN(1), null, 0)
    s = undo(s)
    expect(s.future).toHaveLength(1)
    s = applyUpdate(s, setN(9), null, 9000)
    expect(s.future).toHaveLength(0)
  })

  it('ignores edits that change nothing and caps its size', () => {
    let s = start()
    expect(applyUpdate(s, () => {}, null, 0)).toBe(s)
    for (let i = 1; i <= MAX_HISTORY + 20; i++) s = applyUpdate(s, setN(i), null, i * 5000)
    expect(s.past).toHaveLength(MAX_HISTORY)
  })

  it('returns to the very same object after undo (so "unsaved" can be detected)', () => {
    const s0 = start()
    const s1 = applyUpdate(s0, setN(1), null, 0)
    expect(undo(s1).content).toBe(s0.content)
  })
})
