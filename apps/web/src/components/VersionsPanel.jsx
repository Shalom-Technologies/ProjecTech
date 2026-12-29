import { useCallback, useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { api } from '../api.js'

// The last saved versions of a site, each one restorable. Restoring keeps the current content as a version too, so it can be undone.
export default function VersionsPanel({ siteId, onRestored }) {
  const [versions, setVersions] = useState(null)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const load = useCallback(() => api(`/sites/${siteId}/versions`).then((d) => setVersions(d.versions)).catch((e) => setError(e.message)), [siteId])
  useEffect(() => { load() }, [load])

  const restore = async (v) => {
    if (!window.confirm('Go back to this saved version? What is in the editor now is kept as another saved version, so you can undo this. Your live site does not change until you press Publish.')) return
    setBusy(v.id)
    setError('')
    setDone(false)
    try {
      await api(`/sites/${siteId}/versions/${v.id}/restore`, { method: 'POST', body: {} })
      setDone(true)
      await load()
      onRestored?.()
    } catch (e) { setError(e.message) }
    setBusy(0)
  }

  return (
    <section className="panel">
      <h3><History size={16} aria-hidden="true" /> Saved versions</h3>
      <p>We keep the last 20 versions of this site. Go back to one if a change went wrong.</p>
      {error && <p role="alert" className="alert alert-error">{error}</p>}
      {done && <p role="status" className="alert alert-info">Restored. Open the editor to see it, and press Publish when you want it live.</p>}
      {versions && versions.length === 0 && <p>No saved versions yet. One is saved as you edit.</p>}
      {versions && versions.length > 0 && (
        <ul className="ver-list">
          {versions.map((v) => (
            <li key={v.id}>
              <span>{new Date(v.createdAt * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
              <button type="button" className="btn" disabled={busy !== 0} onClick={() => restore(v)}>{busy === v.id ? 'Restoring...' : 'Restore'}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
