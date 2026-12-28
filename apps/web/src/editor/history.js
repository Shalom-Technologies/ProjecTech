import { produce } from 'immer'

// Undo/redo as plain functions on a state object: { content, past, future, key, at }.
// Immer shares unchanged parts between versions, so keeping 100 states is cheap.
export const MAX_HISTORY = 100
export const COALESCE_MS = 1000

export const initHistory = (content) => ({ content, past: [], future: [], key: null, at: 0 })

// Applies an edit. Edits with the same `key` made within a second of each other (typing, dragging a
// slider) become one undo step.
export function applyUpdate(state, recipe, key = null, now = Date.now()) {
  const next = produce(state.content, recipe)
  if (next === state.content) return state
  const merge = key !== null && key === state.key && now - state.at < COALESCE_MS
  return {
    content: next,
    past: merge ? state.past : [...state.past, state.content].slice(-MAX_HISTORY),
    future: [],
    key,
    at: now,
  }
}

export function undo(state) {
  if (!state.past.length) return state
  return { content: state.past[state.past.length - 1], past: state.past.slice(0, -1), future: [state.content, ...state.future], key: null, at: 0 }
}

export function redo(state) {
  if (!state.future.length) return state
  return { content: state.future[0], past: [...state.past, state.content], future: state.future.slice(1), key: null, at: 0 }
}
