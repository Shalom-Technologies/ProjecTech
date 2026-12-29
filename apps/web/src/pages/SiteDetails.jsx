import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Trash2, Upload } from 'lucide-react'
import { api, uploadImage } from '../api.js'
import { formatBytes } from '../components/format.js'
import DomainPanel from '../components/DomainPanel.jsx'
import AppLayout from '../components/AppLayout.jsx'
import VersionsPanel from '../components/VersionsPanel.jsx'

// Temporary site page. The drag-and-drop editor replaces the middle of this in Phase 6.
export default function SiteDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileRef = useRef(null)
  const [site, setSite] = useState(null)
  const [media, setMedia] = useState([])
  const [usage, setUsage] = useState(null)
  const [name, setName] = useState('')
  const [subdomain, setSubdomain] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [s, m, list] = await Promise.all([api(`/sites/${id}`), api(`/sites/${id}/media`), api('/sites')])
      setSite(s.site)
      setName(s.site.name)
      setSubdomain(s.site.subdomain)
      setMedia(m.media)
      setUsage(list.usage)
    } catch (e) {
      setError(e.message)
    }
  }, [id])
  useEffect(() => { load() }, [load])

  const save = async (e) => {
    e.preventDefault()
    setError(''); setNotice('')
    try {
      await api(`/sites/${id}`, { method: 'PATCH', body: { name, subdomain } })
      setNotice('Saved.')
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const onFiles = async (e) => {
    setError(''); setNotice(''); setBusy(true)
    for (const file of e.target.files) {
      try {
        await uploadImage(`/sites/${id}/media`, file)
      } catch (err) {
        setError(`${file.name}: ${err.message}`)
      }
    }
    e.target.value = ''
    setBusy(false)
    load()
  }

  const removeImage = async (m) => {
    try {
      await api(`/sites/${id}/media/${m.id}`, { method: 'DELETE' })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const unpublish = async () => {
    if (!window.confirm('Take this site offline? Visitors will see a "page not found" message until you publish again.')) return
    try {
      await api(`/sites/${id}/unpublish`, { method: 'POST' })
      setNotice('Your site is offline.')
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const removeSite = async () => {
    if (!window.confirm(`Delete "${site.name}" and all its images? This cannot be undone.`)) return
    await api(`/sites/${id}`, { method: 'DELETE' })
    navigate('/dashboard')
  }

  if (!site) return <AppLayout><main className="dash-main">{error ? <p className="alert alert-error">{error}</p> : <p>Loading...</p>}</main></AppLayout>

  const pct = usage ? Math.min(100, (usage.storageBytes / usage.limits.storageBytes) * 100) : 0
  return (
    <AppLayout>
      <main className="dash-main">
        <Link to="/dashboard" className="back"><ArrowLeft size={16} /> My sites</Link>
        <h1>{site.name}</h1>
        <p className="dash-sub"><Link to={`/sites/${id}/edit`} className="btn btn-primary">Open the editor</Link> <Link to={`/sites/${id}/activity`} className="btn">Messages and visits</Link></p>
        {error && <p role="alert" className="alert alert-error">{error}</p>}
        {notice && <p className="alert alert-info">{notice}</p>}

        <section className="panel">
          <h3>Publishing</h3>
          {site.published ? (
            <>
              <p>Your site is live at <a href={site.url} target="_blank" rel="noreferrer">{site.url.replace(/^https?:\/\//, '')}</a>.</p>
              <button className="btn" type="button" onClick={unpublish}>Take it offline</button>
            </>
          ) : (
            <p>Your site is not online yet. Open the editor and press Publish.</p>
          )}
        </section>

        <DomainPanel siteId={id} published={site.published} />

        <VersionsPanel siteId={id} />

        <form className="panel" onSubmit={save}>
          <h3>Details</h3>
          <label className="field">Site name<input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} /></label>
          <label className="field">Address
            <div className="addr"><input className="input" value={subdomain} onChange={(e) => setSubdomain(e.target.value.toLowerCase())} required /><span>.projectech.dev</span></div>
          </label>
          <button className="btn btn-primary">Save</button>
        </form>

        <section className="panel">
          <div className="panel-head">
            <h3>Images</h3>
            <button className="btn" disabled={busy} onClick={() => fileRef.current.click()}><Upload size={15} /> {busy ? 'Uploading...' : 'Upload images'}</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden onChange={onFiles} />
          </div>
          {usage && (
            <div className="meter" title="Image storage used">
              <div><i style={{ width: `${pct}%` }} /></div>
              <small>{formatBytes(usage.storageBytes)} of {formatBytes(usage.limits.storageBytes)} used. Max {formatBytes(usage.limits.maxImageBytes)} per image.</small>
            </div>
          )}
          {media.length === 0 ? <p className="dash-sub">No images yet. PNG, JPEG, GIF and WebP are supported.</p> : (
            <div className="media-grid">
              {media.map((m) => (
                <figure key={m.id}>
                  <img src={m.url} alt={m.filename} loading="lazy" />
                  <figcaption><span title={m.filename}>{m.filename}</span><small>{formatBytes(m.size)}</small></figcaption>
                  <button className="icon-btn" aria-label={`Delete ${m.filename}`} onClick={() => removeImage(m)}><Trash2 size={15} /></button>
                </figure>
              ))}
            </div>
          )}
        </section>

        <button className="btn danger" onClick={removeSite}>Delete this site</button>
      </main>
    </AppLayout>
  )
}
