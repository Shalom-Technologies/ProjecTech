import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, Globe, Loader2, TriangleAlert } from 'lucide-react'
import { api } from '../api.js'

function CopyValue({ text }) {
  const [done, setDone] = useState(false)
  return (
    <span className="dm-copy">
      <code>{text}</code>
      <button type="button" className="btn btn-sm" aria-label={`Copy ${text}`} onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) }}>
        {done ? <Check size={13} /> : <Copy size={13} />}
      </button>
    </span>
  )
}

const BADGE = { active: ['Live', 'dash-live'], pending: ['Setting up', 'dash-draft'], failed: ['Needs attention', 'dm-bad'] }

export default function DomainPanel({ siteId, published }) {
  const [data, setData] = useState(null)
  const [hostname, setHostname] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api(`/sites/${siteId}/domain`).then(setData).catch((e) => setError(e.message)), [siteId])
  useEffect(() => { load() }, [load])

  // While a domain is still being set up, look again every 15 seconds.
  const waiting = data?.domains.some((d) => d.main && d.status === 'pending')
  useEffect(() => {
    if (!waiting) return undefined
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [waiting, load])

  const connect = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { setData(await api(`/sites/${siteId}/domain`, { method: 'POST', body: { hostname } })); setHostname('') } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const remove = async () => {
    if (!window.confirm('Remove this domain from your site? Your site keeps working at its free address.')) return
    setBusy(true)
    setError('')
    try { setData(await api(`/sites/${siteId}/domain`, { method: 'DELETE' })) } catch (err) { setError(err.message) }
    setBusy(false)
  }

  if (!data) return <section className="panel"><h3>Your own domain</h3>{error ? <p role="alert" className="alert alert-error">{error}</p> : <p className="muted">Loading...</p>}</section>

  const main = data.domains.find((d) => d.main)
  const twin = data.domains.find((d) => !d.main)
  const rec = main?.records[0]

  return (
    <section className="panel dm">
      <h3><Globe size={16} /> Your own domain</h3>
      {error && <p role="alert" className="alert alert-error">{error}</p>}

      {!data.available && <p className="muted">Using your own domain is not switched on yet. It is coming soon.</p>}

      {data.available && !main && (
        <>
          <p>Use a domain you bought, like <b>www.mybusiness.co.ke</b>, instead of the free address. Buy one at any registrar (Safaricom, Truehost, Namecheap, GoDaddy, Porkbun, and others), then enter it here.</p>
          <form className="dm-form" onSubmit={connect}>
            <input className="input" value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="www.mybusiness.co.ke" aria-label="Your domain" maxLength={253} required />
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Connecting...' : 'Connect domain'}</button>
          </form>
          <small className="muted">Tip: names starting with <b>www</b> work with every registrar. {!data.allowed && <>Your domain only goes live on the Starter plan. You can set it up now. <Link to="/plans" className="plans-link">See plans</Link></>}</small>
        </>
      )}

      {main && (
        <>
          <p className="dm-head">
            <b>{main.hostname}</b> <span className={BADGE[main.status][1]}>{BADGE[main.status][0]}</span>
            {main.status === 'pending' && <Loader2 size={14} className="dm-spin" aria-hidden="true" />}
          </p>
          <p className="muted">{main.detail}</p>

          {main.status === 'active' && !data.allowed && (
            <p className="alert alert-info"><TriangleAlert size={14} /> Your domain is ready, but it needs the Starter plan to go live. Until then, visitors are sent to your free address. <Link to="/plans" className="plans-link">See plans</Link></p>
          )}
          {main.status === 'active' && data.allowed && !published && <p className="alert alert-info">Your domain is ready. Publish your site from the editor to put it online.</p>}
          {main.status === 'active' && data.allowed && published && (
            <p className="alert alert-info"><a href={`https://${main.hostname}`} target="_blank" rel="noreferrer">Open {main.hostname}</a></p>
          )}

          {main.status !== 'active' && rec && (
            <ol className="dm-steps">
              <li>Sign in to the website where you bought <b>{main.hostname}</b> and open its <b>DNS settings</b> (sometimes called "DNS records" or "Manage DNS").</li>
              <li>Add this record:
                <table className="dm-table"><tbody>
                  <tr><th>Type</th><td><CopyValue text={rec.type} /></td></tr>
                  <tr><th>Name / Host</th><td><CopyValue text={rec.name} /></td></tr>
                  <tr><th>Value / Points to</th><td><CopyValue text={rec.value} /></td></tr>
                </tbody></table>
                <small className="muted">If the registrar already has a record with that name, replace it. Leave "proxy" or "TTL" settings as they are.</small>
              </li>
              <li>Save, then wait. It usually takes a few minutes, but can take a few hours. This page checks by itself, so you can leave it open or come back later.</li>
            </ol>
          )}

          {twin && main.status !== 'active' && (
            <p className="muted"><b>Optional:</b> add the same kind of record for <b>{twin.hostname}</b> too, so that people who type it are sent to <b>{main.hostname}</b>. Some registrars cannot do this for a bare domain, and that is fine to skip.</p>
          )}
          {twin && main.status === 'active' && <p className="muted">{twin.hostname} sends visitors to {main.hostname} once its record is added too.</p>}

          <div className="dm-actions">
            <button className="btn btn-sm" onClick={load} type="button">Check now</button>
            <button className="btn btn-sm" onClick={remove} disabled={busy} type="button">Remove domain</button>
          </div>
        </>
      )}
    </section>
  )
}
