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

const fullDate = (sec) => new Date(sec * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const kes = (n) => `KES ${n.toLocaleString()}`
const STATUS = { success: 'Paid', pending: 'Waiting', failed: 'Not completed', abandoned: 'Not completed', rejected: 'Rejected' }

export default function Plans() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [bill, setBill] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(
    () => Promise.all([api('/plan'), api('/billing')]).then(([plan, billing]) => { setData(plan); setBill(billing) }).catch((e) => setError(e.message)),
    [],
  )
  useEffect(() => { load() }, [load])

  // Sends the person to Paystack's own page, where they pay with M-Pesa or a card.
  const pay = async (plan) => {
    setBusy(`pay-${plan}`)
    setError('')
    try {
      const { url } = await api('/billing/checkout', { method: 'POST', body: { plan } })
      window.location.assign(url)
    } catch (e) {
      setError(e.message)
      setBusy('')
    }
  }

  const choose = async (plan) => {
    setBusy(plan)
    setError('')
    try { setData(await api('/plan', { method: 'POST', body: { plan } })); setBill(await api('/billing')) } catch (e) { setError(e.message) }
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
            <p className="dash-sub">
              You are on the <b>{PLANS[data.plan]?.name || 'Free'}</b> plan.
              {bill?.expiresAt && <> It is active until <b>{fullDate(bill.expiresAt)}</b>. It does not renew by itself, so we email you three days before it ends.</>}
            </p>
            {data.switchEnabled && <p className="alert alert-info">Test mode: the small "test switch" buttons change plans for free, on this computer only.</p>}
            {bill?.testMode && <p className="alert alert-info" role="note"><b>Test payments.</b> No real money is taken here. On Paystack's page, use the test card or test M-Pesa number from Paystack's test-payments guide.</p>}
            {bill?.enabled && <p className="muted">You pay for 30 days at a time with M-Pesa or a card, on Paystack's secure page. We never see your card or M-Pesa details.</p>}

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
                const q = bill?.quotes?.[key]
                return (
                  <div key={key} className={`pl-plan ${current ? 'current' : ''}`}>
                    <h3>{p.name}</h3>
                    <div className="pl-price">{p.priceKes === 0 ? 'KES 0' : `KES ${p.priceKes.toLocaleString()}`}<small> {p.priceKes === 0 ? 'forever' : 'per month'}</small></div>
                    <ul>{planFeatures(key).map((f) => <li key={f}><Check size={15} /> {f}</li>)}</ul>
                    {key === 'free' ? (
                      <button className="btn" disabled>{current ? 'Your plan' : 'Where you land if a plan ends'}</button>
                    ) : bill?.enabled && q && !q.unavailable ? (
                      <>
                        <button className="btn btn-primary" disabled={!!busy} onClick={() => pay(key)}>
                          {busy === `pay-${key}` ? 'Opening Paystack...' : q.kind === 'renewal' ? `Add 30 days: ${kes(q.amount)}` : q.kind === 'upgrade' ? `Upgrade: ${kes(q.amount)}` : `Pay ${kes(q.amount)} for 30 days`}
                        </button>
                        {q.kind === 'upgrade' && <small className="muted">Includes a credit of {kes(q.credit)} for the days left on your current plan.</small>}
                      </>
                    ) : bill?.enabled && q?.unavailable ? (
                      <>
                        <button className="btn" disabled>{current ? 'Your plan' : 'Not available now'}</button>
                        {!current && <small className="muted">{q.unavailable}</small>}
                      </>
                    ) : (
                      <button className="btn" disabled>{current ? 'Your plan' : 'Coming soon'}</button>
                    )}
                    {data.switchEnabled && !current && (
                      <button className="btn btn-sm" disabled={!!busy} onClick={() => choose(key)}>{busy === key ? 'Switching...' : `Test switch to ${p.name}`}</button>
                    )}
                  </div>
                )
              })}
            </div>
            {bill && !bill.enabled && !data.switchEnabled && <p className="muted">Paid plans open soon. You will be able to upgrade here.</p>}

            {bill?.payments?.length > 0 && (
              <section className="panel">
                <h3>Your payments</h3>
                <div className="pl-table" role="region" aria-label="Your payments" tabIndex={0}>
                  <table>
                    <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
                    <tbody>
                      {bill.payments.map((x) => (
                        <tr key={x.reference}>
                          <td>{fullDate(x.paid_at || x.created_at)}</td>
                          <td>{PLANS[x.plan]?.name || x.plan}</td>
                          <td>{kes(x.amount)}</td>
                          <td>{STATUS[x.status] || x.status}</td>
                          <td><code>{x.reference}</code></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <small className="muted">Quote the reference if you ever write to us about a payment.</small>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
