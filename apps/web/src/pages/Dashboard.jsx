import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { timeAgo } from '../components/format.js'
import AppLayout from '../components/AppLayout.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [msg, setMsg] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await api('/sites'))
    } catch (e) {
      setError(e.message)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const resend = async () => {
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setMsg('Verification email sent. Check your inbox.')
    } catch (e) {
      setMsg(e.message)
    }
  }

  const remove = async (site) => {
    if (!window.confirm(`Delete "${site.name}" and all its images? This cannot be undone.`)) return
    try {
      await api(`/sites/${site.id}`, { method: 'DELETE' })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const atLimit = data && data.usage.sites >= data.usage.limits.sites

  return (
    <AppLayout>
      <main className="dash-main">
        <h1>Hi, {user.name}</h1>
        <p className="dash-sub">Open a site to change it, or start a new one.</p>

        {!user.emailVerified && (
          <div className="alert alert-info dash-verify">
            Please verify your email address. We sent you a link when you signed up.
            <button className="btn" onClick={resend}>Resend verification email</button>
            {msg && <span>{msg}</span>}
          </div>
        )}
        {error && <p role="alert" className="alert alert-error">{error}</p>}

        <div className="dash-head">
          <h2 className="dash-h2">My sites</h2>
          {data && <small className="dash-count">{data.usage.sites} of {data.usage.limits.sites} used ({data.usage.plan} plan)</small>}
        </div>

        {data && data.sites.length === 0 && (
          <div className="dash-empty">
            <button className="dash-plus" aria-label="New site" onClick={() => navigate('/sites/new')}><Plus size={26} /></button>
            <h3>No sites yet</h3>
            <p>Create your first site to get started.</p>
          </div>
        )}

        <div className="dash-grid">
          {data?.sites.map((s) => (
            <div className="dash-card" key={s.id}>
              <Link to={`/sites/${s.id}/edit`} className="dash-card-main">
                <h3>{s.name}</h3>
                <span className="dash-status">{s.published ? <span className="dash-live">Live</span> : <span className="dash-draft">Not published</span>}</span>
                <small>{s.subdomain}.projectech.dev</small>
                <small>Edited {timeAgo(s.updatedAt)}</small>
              </Link>
              {s.published && <a href={s.url} target="_blank" rel="noreferrer" className="dash-card-settings">View live site</a>}
              <Link to={`/sites/${s.id}/activity`} className="dash-card-settings">Messages and visits{s.unread > 0 && <span className="dash-live dash-new-badge">{s.unread} new</span>}</Link>
              <Link to={`/sites/${s.id}`} className="dash-card-settings">Settings and images</Link>
              <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => remove(s)}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>

        <button className="btn btn-primary" disabled={!data || atLimit} onClick={() => navigate('/sites/new')}>
          <Plus size={16} /> New site
        </button>
        {atLimit && <p className="dash-limit">Your plan includes {data.usage.limits.sites} site{data.usage.limits.sites === 1 ? '' : 's'}. <Link to="/plans">See plans</Link></p>}
      </main>
    </AppLayout>
  )
}
