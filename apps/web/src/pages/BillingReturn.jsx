import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { PLANS } from '@sitebuilder/schema'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import '../styles/dashboard.css'

const fullDate = (sec) => new Date(sec * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Paystack sends people back here after they pay (or give up). We ask the server, which asks Paystack, what happened.
export default function BillingReturn() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const reference = params.get('reference') || params.get('trxref') || ''
  const [state, setState] = useState({ phase: reference ? 'checking' : 'missing' })
  const [again, setAgain] = useState(0)

  useEffect(() => {
    if (!reference) return undefined
    let cancelled = false
    ;(async () => {
      setState({ phase: 'checking' })
      try {
        // M-Pesa can take a few seconds to confirm, so look a few times before saying it is still waiting.
        for (let i = 0; i < 8; i++) {
          const r = await api('/billing/verify', { method: 'POST', body: { reference } })
          if (cancelled) return
          if (r.status === 'success') return setState({ phase: 'success', plan: r.plan, expiresAt: r.expiresAt })
          if (r.status !== 'pending') return setState({ phase: r.status === 'rejected' ? 'rejected' : 'failed' })
          await wait(3000)
        }
        if (!cancelled) setState({ phase: 'pending' })
      } catch (e) {
        if (!cancelled) setState({ phase: 'error', message: e.message })
      }
    })()
    return () => { cancelled = true }
  }, [reference, again])

  const s = state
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
        <div className="bill-box" role="status" aria-live="polite">
          {s.phase === 'checking' && (<><Clock size={40} aria-hidden="true" /><h1>Checking your payment...</h1><p>This usually takes a few seconds. Please do not close this page.</p></>)}
          {s.phase === 'success' && (
            <>
              <CheckCircle2 size={40} className="ok" aria-hidden="true" />
              <h1>Payment received. Thank you!</h1>
              <p>You are on the <b>{PLANS[s.plan]?.name}</b> plan until <b>{fullDate(s.expiresAt)}</b>. We have emailed you a receipt.</p>
              <div className="bill-actions"><Link to="/dashboard" className="btn btn-primary">Go to my sites</Link><Link to="/plans" className="btn">See my plan</Link></div>
            </>
          )}
          {s.phase === 'pending' && (
            <>
              <Clock size={40} aria-hidden="true" />
              <h1>Still waiting for confirmation</h1>
              <p>We have not heard back about this payment yet. If you approved it on your phone, your plan will switch on by itself as soon as it arrives, and we will email you.</p>
              <div className="bill-actions"><button className="btn btn-primary" onClick={() => setAgain((n) => n + 1)}>Check again</button><Link to="/plans" className="btn">Back to plans</Link></div>
            </>
          )}
          {(s.phase === 'failed' || s.phase === 'rejected') && (
            <>
              <XCircle size={40} className="bad" aria-hidden="true" />
              <h1>{s.phase === 'rejected' ? 'We could not accept this payment' : 'The payment was not completed'}</h1>
              <p>{s.phase === 'rejected' ? 'The amount did not match your order, so we did not switch on a plan. If money left your account, write to support@projectech.dev with the reference below.' : 'You have not been charged, or any charge will be returned by Paystack. You can try again whenever you are ready.'}</p>
              <p><small>Reference: <code>{reference}</code></small></p>
              <div className="bill-actions"><Link to="/plans" className="btn btn-primary">Back to plans</Link></div>
            </>
          )}
          {s.phase === 'error' && (
            <>
              <XCircle size={40} className="bad" aria-hidden="true" />
              <h1>We could not check your payment</h1>
              <p>{s.message}</p>
              <div className="bill-actions"><button className="btn btn-primary" onClick={() => setAgain((n) => n + 1)}>Try again</button><Link to="/plans" className="btn">Back to plans</Link></div>
            </>
          )}
          {s.phase === 'missing' && (
            <>
              <XCircle size={40} className="bad" aria-hidden="true" />
              <h1>Nothing to check</h1>
              <p>This page needs a payment reference. Go back to the plans page to start a payment.</p>
              <div className="bill-actions"><Link to="/plans" className="btn btn-primary">Back to plans</Link></div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
