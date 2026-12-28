import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { api } from '../api.js'
import PlansLink from '../components/PlansLink.jsx'

// A small "tell the AI what you want" box. It never saves anything itself: the result goes to
// onApply, which makes it an ordinary editor change (so it can be undone).
export default function AskAi({ siteId, mode, section, pageTitle, onApply }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [done, setDone] = useState('')
  const [usage, setUsage] = useState(null)
  useEffect(() => { api('/ai/usage').then(setUsage).catch(() => {}) }, [])

  const left = usage ? usage.edit.limit - usage.edit.used : null
  const off = usage && !usage.configured
  const editing = mode === 'edit'

  const submit = async (e) => {
    e.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true)
    setError('')
    setDone('')
    try {
      const r = await api(`/ai/sites/${siteId}/section`, {
        method: 'POST',
        timeout: 90000,
        body: { mode, instruction: text, section: editing ? section : undefined, pageTitle },
      })
      onApply(r.section)
      setUsage(r.usage)
      setText('')
      setDone(editing ? 'Done. Not what you wanted? Press Undo.' : 'Added. Press Undo if you do not like it.')
    } catch (err) {
      setError(err.message)
      setErrorCode(err.code || '')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="ask-ai" onSubmit={submit}>
      <label>
        <span><Sparkles size={14} /> {editing ? 'Ask AI to change this section' : 'Ask AI to write a section'}</span>
        <textarea className="input" rows={3} maxLength={600} value={text} disabled={busy || off}
          placeholder={editing ? 'e.g. Make it shorter and friendlier, and mention we deliver' : 'e.g. A section with our opening hours and a map link'}
          onChange={(e) => setText(e.target.value)} />
      </label>
      <button className="btn btn-primary" disabled={busy || off || text.trim().length < 3}>{busy ? 'Working...' : editing ? 'Change section' : 'Add section'}</button>
      {off && <small className="muted">AI is not switched on yet.</small>}
      {left !== null && !off && <small className="muted">{left > 0 ? `${left} of ${usage.edit.limit} AI edits left this month.` : 'No AI edits left this month. They reset next month.'}</small>}
      {busy && <small className="muted">This can take up to a minute. You can keep this tab open.</small>}
      {error && <small role="alert" className="ask-err">{error}<PlansLink code={errorCode} /></small>}
      {done && <small className="ask-done" role="status">{done}</small>}
    </form>
  )
}
