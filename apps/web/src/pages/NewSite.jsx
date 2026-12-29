import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { SiteView } from '@sitebuilder/renderer'
import '@sitebuilder/renderer/site.css'
import { templates, createSiteFromTemplate } from '@sitebuilder/schema'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import PlansLink from '../components/PlansLink.jsx'
import AiWizard from '../components/AiWizard.jsx'
import { takeStart } from './landing/content.js'
import '../styles/dashboard.css'

// Its own screen for starting a new site: pick how to start, then (for the AI) answer a few questions and choose a look.
export default function NewSite() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [name, setName] = useState('')
  const [templateId, setTemplateId] = useState('ai')
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [wizard, setWizard] = useState(false)
  const [ai, setAi] = useState(null)
  const [usage, setUsage] = useState(null)

  useEffect(() => { api('/ai/usage').then(setAi).catch(() => {}) }, [])
  // Whatever was typed or chosen on the home page carries over.
  useEffect(() => {
    const s = takeStart()
    if (!s) return
    if (s.name) setName(s.name)
    if (s.prompt) setPrompt(s.prompt)
    if (s.template && (s.template === 'blank' || templates[s.template])) setTemplateId(s.template)
  }, [])
  useEffect(() => { api('/sites').then((d) => setUsage(d.usage)).catch(() => {}) }, [])
  // The AI choice is not offered when AI is switched off, so fall back to a blank site.
  useEffect(() => { if (ai && !ai.configured) setTemplateId((t) => (t === 'ai' ? 'blank' : t)) }, [ai])

  const create = async (e, extra = {}) => {
    e?.preventDefault()
    setError('')
    setErrorCode('')
    // With AI, the first press of the button opens the questions and design choices. The build comes after.
    if (templateId === 'ai' && !wizard) { setWizard(true); return }
    setBusy(true)
    const withAi = templateId === 'ai'
    try {
      // Building a site with AI takes a while, so wait longer than usual.
      const { site } = await api('/sites', { method: 'POST', body: { name, templateId, prompt: withAi ? prompt : undefined, ...extra }, timeout: withAi ? 120000 : 15000 })
      navigate(withAi ? `/sites/${site.id}/edit` : `/sites/${site.id}`)
    } catch (err) {
      setError(err.message)
      setErrorCode(err.code || '')
      setBusy(false)
    }
  }

  const atLimit = usage && usage.sites >= usage.limits.sites

  return (
    <div className="dash">
      <header className="dash-bar">
        <Logo to="/dashboard" />
        <div className="dash-bar-r">
          <Link to="/account" className="dash-email" title="Your account">{user.email}</Link>
          <button className="btn" onClick={async () => { await logout(); navigate('/login') }}>Log out</button>
        </div>
      </header>
      <main className="dash-main new-main">
        <Link to="/dashboard" className="back-link"><ArrowLeft size={16} /> My sites</Link>
        <h1>{wizard ? 'Design your site' : 'Create a new site'}</h1>
        <p className="dash-sub">{wizard ? 'A few quick questions, then pick the look you like best.' : 'Describe your business and we will build a first draft, or start from a template.'}</p>
        {error && !wizard && <p role="alert" className="alert alert-error">{error}<PlansLink code={errorCode} /></p>}
        {atLimit && (
          <p className="alert alert-info">Your plan includes {usage.limits.sites} site{usage.limits.sites === 1 ? '' : 's'}, and you have used {usage.sites === 1 ? 'it' : 'them all'}. <Link to="/plans">See plans</Link></p>
        )}

        {wizard ? (
          <div className="dash-new">
            <AiWizard name={name} description={prompt} busy={busy} error={error} errorCode={errorCode} onBack={() => setWizard(false)} onBuild={(extra) => create(null, extra)} />
          </div>
        ) : (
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
              <button className="btn btn-primary" disabled={busy || atLimit}>{busy ? 'Creating...' : templateId === 'ai' ? 'Continue' : 'Create site'}</button>
              <Link to="/dashboard" className="btn">Cancel</Link>
            </div>
          </form>
        )}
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
