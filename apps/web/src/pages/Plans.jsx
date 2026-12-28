import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ArrowLeft } from 'lucide-react'
import { PLANS, PLAN_ORDER, planFeatures } from '@sitebuilder/schema'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import '../styles/dashboard.css'

const mb = (b) => (b >= 1024 * 1048576 ? `${(b / (1024 * 1048576)).toFixed(1)} GB` : `${(b / 1048576).toFixed(b < 10 * 1048576 ? 1 : 0)} MB`)

function Meter({ label, used, limit, format = String }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0
  return (
    <div className="pl-meter">
      <div><span>{label}</span><b>{format(used)} of {format(limit)}</b></div>
      <div className="pl-bar" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}><i style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

export default function Plans() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(() => api('/plan').then(setData).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])

  const choose = async (plan) => {
    setBusy(plan)
    setError('')
    try { setData(await api('/plan', { method: 'POST', body: { plan } })) } catch (e) { setError(e.message) }
    setBusy('')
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
        <h1>Plans</h1>
        {error && <p role="alert" className="alert alert-error">{error}</p>}
        {data && (
          <>
            <p className="dash-sub">You are on the <b>{PLANS[data.plan]?.name || 'Free'}</b> plan.</p>
            {data.switchEnabled && <p className="alert alert-info">Test mode: switching plans is free and instant here, so you can try everything. Real payments are added last, before launch.</p>}

            <section className="panel">
              <h3>Your use</h3>
              <Meter label="Sites" used={data.usage.sites} limit={data.limits.sites} />
              <Meter label="Image storage" used={data.usage.storageBytes} limit={data.limits.storageBytes} format={mb} />
              <Meter label="AI-built sites this month" used={data.ai.generate.used} limit={data.ai.generate.limit} />
              <Meter label="AI edits this month" used={data.ai.edit.used} limit={data.ai.edit.limit} />
              <small className="muted">AI allowances reset at the start of each month. If you move to a smaller plan, nothing you have made is removed or locked. You just cannot add beyond the smaller limits.</small>
            </section>

            <div className="pl-plans">
              {PLAN_ORDER.map((key) => {
                const p = PLANS[key]
                const current = data.plan === key
                return (
                  <div key={key} className={`pl-plan ${current ? 'current' : ''}`}>
                    <h3>{p.name}</h3>
                    <div className="pl-price">{p.priceKes === 0 ? 'KES 0' : `KES ${p.priceKes.toLocaleString()}`}<small> {p.priceKes === 0 ? 'forever' : 'per month'}</small></div>
                    <ul>{planFeatures(key).map((f) => <li key={f}><Check size={15} /> {f}</li>)}</ul>
                    {current ? (
                      <button className="btn" disabled>Your plan</button>
                    ) : data.switchEnabled ? (
                      <button className="btn btn-primary" disabled={!!busy} onClick={() => choose(key)}>{busy === key ? 'Switching...' : `Switch to ${p.name} (test)`}</button>
                    ) : (
                      <button className="btn" disabled>Coming soon</button>
                    )}
                  </div>
                )
              })}
            </div>
            {!data.switchEnabled && <p className="muted">Paid plans open soon. You will be able to upgrade here, and you only ever pay for what you use.</p>}
          </>
        )}
      </main>
    </div>
  )
}
