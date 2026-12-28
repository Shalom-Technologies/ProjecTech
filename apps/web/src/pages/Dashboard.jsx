import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2, Sparkles } from 'lucide-react'
import { SiteView } from '@sitebuilder/renderer'
import '@sitebuilder/renderer/site.css'
import { templates, createSiteFromTemplate } from '@sitebuilder/schema'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import PlansLink from '../components/PlansLink.jsx'
import { timeAgo } from '../components/format.js'
import '../styles/dashboard.css'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [msg, setMsg] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [templateId, setTemplateId] = useState('ai')
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [ai, setAi] = useState(null)

  const load = useCallback(async () => {
    try {
      setData(await api('/sites'))
    } catch (e) {
      setError(e.message)
    }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => { api('/ai/usage').then(setAi).catch(() => {}) }, [])

  const resend = async () => {
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setMsg('Verification email sent. Check your inbox.')
    } catch (e) {
      setMsg(e.message)
    }
  }

  const create = async (e) => {
    e.preventDefault()
    setError('')
    setErrorCode('')
    setBusy(true)
    const withAi = templateId === 'ai'
    try {
      // Building a site with AI takes a while, so wait longer than usual.
      const { site } = await api('/sites', { method: 'POST', body: { name, templateId, prompt: withAi ? prompt : undefined }, timeout: withAi ? 120000 : 15000 })
      navigate(withAi ? `/sites/${site.id}/edit` : `/sites/${site.id}`)
    } catch (err) {
      setError(err.message)
      setErrorCode(err.code || '')
      setBusy(false)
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
    <div className="dash">
      <header className="dash-bar">
        <Logo to="/dashboard" />
        <div className="dash-bar-r">
          <Link to="/account" className="dash-email" title="Your account">{user.email}</Link>
          <Link to="/plans" className="btn">{data?.usage?.plan ? `${data.usage.plan[0].toUpperCase()}${data.usage.plan.slice(1)} plan` : 'Plans'}</Link>
          <button className="btn" onClick={async () => { await logout(); navigate('/login') }}>Log out</button>
        </div>
      </header>
      <main className="dash-main">
        <h1>Hi, {user.name}</h1>
        <p className="dash-sub">Welcome to ProjecTech. This is where your websites live.</p>

        {!user.emailVerified && (
          <div className="alert alert-info dash-verify">
            Please verify your email address. We sent you a link when you signed up.
            <button className="btn" onClick={resend}>Resend verification email</button>
            {msg && <span>{msg}</span>}
          </div>
        )}
        {error && <p role="alert" className="alert alert-error">{error}<PlansLink code={errorCode} /></p>}

        <div className="dash-head">
          <h2 className="dash-h2">My sites</h2>
          {data && <small className="dash-count">{data.usage.sites} of {data.usage.limits.sites} used ({data.usage.plan} plan)</small>}
        </div>

        {data && data.sites.length === 0 && !creating && (
          <div className="dash-empty">
            <button className="dash-plus" aria-label="New site" onClick={() => setCreating(true)}><Plus size={26} /></button>
            <h3>No sites yet</h3>
            <p>Create your first site to get started.</p>
          </div>
        )}

        <div className="dash-grid">
          {data?.sites.map((s) => (
            <div className="dash-card" key={s.id}>
              <Link to={`/sites/${s.id}/edit`} className="dash-card-main">
                <h3>{s.name}</h3>
                <small>{s.published ? <span className="dash-live">Live</span> : <span className="dash-draft">Not published</span>} {s.subdomain}.projectech.dev</small>
                <small>Edited {timeAgo(s.updatedAt)}</small>
              </Link>
              {s.published && <a href={s.url} target="_blank" rel="noreferrer" className="dash-card-settings">View live site</a>}
              <Link to={`/sites/${s.id}/activity`} className="dash-card-settings">Messages and visits{s.unread > 0 && <span className="dash-live"> {s.unread} new</span>}</Link>
              <Link to={`/sites/${s.id}`} className="dash-card-settings">Settings and images</Link>
              <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => remove(s)}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>

        {creating ? (
          <form className="dash-new" onSubmit={create}>
            <label className="field">Site name
              <input className="input" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kahawa Corner" />
            </label>
            {templateId === 'ai' && (
              <label className="field">Tell us about your business
                <textarea className="input" required minLength={10} maxLength={1500} rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. A small barbershop in Kilimani, Nairobi. We do haircuts, beard trims and kids' cuts. Open Monday to Saturday. Customers book on WhatsApp." />
                <small className="muted">What you do, who it is for, and anything you want people to know. You can change everything afterwards.</small>
              </label>
            )}
            <fieldset className="tpl-pick">
              <legend>Start from</legend>
              <div className="tpl-grid">
                <TemplateCard id="ai" title="Describe it, we build it" text={ai && !ai.configured ? 'AI is not switched on yet.' : ai ? `${Math.max(0, ai.generate.limit - ai.generate.used)} AI site${ai.generate.limit - ai.generate.used === 1 ? '' : 's'} left this month.` : 'Write a few lines and get a first draft.'} selected={templateId === 'ai'} onPick={setTemplateId} disabled={ai && !ai.configured} />
                <TemplateCard id="blank" title="Blank" text="Start with one simple section." selected={templateId === 'blank'} onPick={setTemplateId} />
                {Object.entries(templates).map(([id, t]) => (
                  <TemplateCard key={id} id={id} title={t.name} text={t.description} selected={templateId === id} onPick={setTemplateId} />
                ))}
              </div>
            </fieldset>
            <div className="dash-new-actions">
              <button className="btn btn-primary" disabled={busy}>{busy ? (templateId === 'ai' ? 'Writing your site...' : 'Creating...') : templateId === 'ai' ? 'Build my site' : 'Create site'}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => setCreating(false)}>Cancel</button>
            </div>
            {busy && templateId === 'ai' && <p className="muted" role="status">This usually takes 30 to 60 seconds. Please keep this tab open.</p>}
          </form>
        ) : (
          <button className="btn btn-primary" disabled={!data || atLimit} onClick={() => setCreating(true)}>
            <Plus size={16} /> New site
          </button>
        )}
        {atLimit && <p className="dash-limit">Your plan includes {data.usage.limits.sites} site{data.usage.limits.sites === 1 ? '' : 's'}. Upgrading will be available soon.</p>}
      </main>
    </div>
  )
}

// A small live preview of a template: the real page, drawn at full width then scaled down.
const previews = {}
function TemplateCard({ id, title, text, selected, onPick, disabled }) {
  if (templates[id] && !previews[id]) previews[id] = createSiteFromTemplate(id, 'Your Business')
  const site = previews[id]
  return (
    <label className={`tpl-card ${selected ? 'on' : ''} ${disabled ? 'off' : ''}`}>
      <input type="radio" name="template" value={id} checked={selected} disabled={disabled} onChange={() => onPick(id)} />
      <div className="tpl-thumb" aria-hidden="true" inert>
        {site ? <div className="tpl-scale"><SiteView site={site} pageId={site.pages[0].id} /></div> : id === 'ai' ? <Sparkles size={34} /> : <span>Blank page</span>}
      </div>
      <b>{title}</b>
      <small>{text}</small>
    </label>
  )
}
