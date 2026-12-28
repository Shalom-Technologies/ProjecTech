import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Mail, Phone, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import '../styles/dashboard.css'

const when = (t) => new Date(t * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Chart({ days }) {
  const max = Math.max(1, ...days.map((d) => d.views))
  return (
    <div className="ac-chart" role="img" aria-label={`Visits per day for the last ${days.length} days`}>
      {days.map((d) => <i key={d.day} title={`${d.day}: ${d.views}`} style={{ height: `${Math.max(2, (d.views / max) * 100)}%` }} />)}
    </div>
  )
}

function Top({ title, rows }) {
  return (
    <div className="ac-top">
      <h4>{title}</h4>
      {rows.length === 0 ? <p className="muted">Nothing yet</p> : rows.map((r) => <div key={r.key}><span>{r.key}</span><b>{r.count}</b></div>)}
    </div>
  )
}

export default function Activity() {
  const { id } = useParams()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [site, setSite] = useState(null)
  const [msgs, setMsgs] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [s, m, st] = await Promise.all([api(`/sites/${id}`), api(`/sites/${id}/messages`), api(`/sites/${id}/stats`)])
      setSite(s.site); setMsgs(m); setStats(st)
    } catch (e) { setError(e.message) }
  }, [id])
  useEffect(() => { load() }, [load])

  const mark = async (m, read) => {
    setMsgs((cur) => ({ ...cur, unread: cur.unread + (read ? -1 : 1) * (m.read === read ? 0 : 1), messages: cur.messages.map((x) => (x.id === m.id ? { ...x, read } : x)) }))
    try { await api(`/sites/${id}/messages/${m.id}`, { method: 'PATCH', body: { read } }) } catch (e) { setError(e.message); load() }
  }
  const remove = async (m) => {
    if (!window.confirm(`Delete the message from ${m.name}? This cannot be undone.`)) return
    try { await api(`/sites/${id}/messages/${m.id}`, { method: 'DELETE' }); load() } catch (e) { setError(e.message) }
  }

  return (
    <div className="dash">
      <header className="dash-bar">
        <Logo to="/dashboard" />
        <div className="dash-bar-r">
          <span>{user.email}</span>
          <button className="btn" onClick={async () => { await logout(); navigate('/login') }}>Log out</button>
        </div>
      </header>
      <main className="dash-main">
        <Link to="/dashboard" className="back"><ArrowLeft size={16} /> My sites</Link>
        <h1>{site ? `${site.name}: messages and visits` : 'Messages and visits'}</h1>
        {error && <p role="alert" className="alert alert-error">{error}</p>}

        {msgs && (
          <section className="panel">
            <h3>Messages {msgs.unread > 0 && <span className="dash-live">{msgs.unread} new</span>}</h3>
            {msgs.messages.length === 0 ? (
              <p className="muted">No messages yet. Add a Contact form to your site and publish it, and what visitors send will show up here (and in your email).</p>
            ) : msgs.messages.map((m) => (
              <article key={m.id} className={`ac-msg ${m.read ? '' : 'unread'}`}>
                <header>
                  <b>{m.name}</b>
                  <small>{when(m.createdAt)}</small>
                </header>
                <p className="ac-contact">
                  <a href={`mailto:${m.email}`}><Mail size={14} /> {m.email}</a>
                  {m.phone && <a href={`tel:${m.phone}`}><Phone size={14} /> {m.phone}</a>}
                </p>
                <p className="ac-text">{m.message}</p>
                <div className="ac-actions">
                  <button className="btn btn-sm" onClick={() => mark(m, !m.read)}>{m.read ? 'Mark as new' : 'Mark as read'}</button>
                  <button className="btn btn-sm" onClick={() => remove(m)} aria-label={`Delete message from ${m.name}`}><Trash2 size={14} /></button>
                </div>
              </article>
            ))}
            <small className="muted">Your plan takes up to {msgs.monthlyLimit.toLocaleString()} messages a month. The newest 200 are shown.</small>
          </section>
        )}

        {stats && (
          <section className="panel">
            <h3>Visits in the last 30 days</h3>
            {stats.locked ? (
              <p>Visitor stats come with the Starter plan. We are already counting visits to your site, so when you upgrade you will see the history. <Link to="/plans" className="plans-link">See plans</Link></p>
            ) : (
              <>
                <p className="ac-total"><b>{stats.total.toLocaleString()}</b> page views</p>
                <Chart days={stats.days} />
                <div className="ac-tops"><Top title="Most viewed pages" rows={stats.pages} /><Top title="Where visitors came from" rows={stats.referrers} /></div>
                <small className="muted">Counted without cookies, and nothing about your visitors is stored. Robots and search engines are left out.</small>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
