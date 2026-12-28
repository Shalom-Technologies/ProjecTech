import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import '../styles/dashboard.css'

export default function Account() {
  const { user, logout, refresh } = useAuth()
  const navigate = useNavigate()
  const [pw, setPw] = useState({ current: '', next: '' })
  const [pwMsg, setPwMsg] = useState(null) // { ok, text }
  const [verifyMsg, setVerifyMsg] = useState('')
  const [del, setDel] = useState({ open: false, password: '', error: '' })
  const [busy, setBusy] = useState('')

  const changePassword = async (e) => {
    e.preventDefault()
    setBusy('pw')
    setPwMsg(null)
    try {
      await api('/auth/change-password', { method: 'POST', body: { current: pw.current, password: pw.next } })
      setPw({ current: '', next: '' })
      setPwMsg({ ok: true, text: 'Your password was changed. Your other devices were signed out.' })
    } catch (err) {
      setPwMsg({ ok: false, text: err.message })
    }
    setBusy('')
  }

  const resend = async () => {
    setBusy('verify')
    try { await api('/auth/resend-verification', { method: 'POST' }); setVerifyMsg('We sent you a new link. Check your email.') } catch (err) { setVerifyMsg(err.message) }
    setBusy('')
  }

  const deleteAccount = async (e) => {
    e.preventDefault()
    setBusy('del')
    setDel((d) => ({ ...d, error: '' }))
    try {
      await api('/auth/account', { method: 'DELETE', body: { password: del.password } })
      await refresh()
      navigate('/')
    } catch (err) {
      setDel((d) => ({ ...d, error: err.message }))
      setBusy('')
    }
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
        <h1>Your account</h1>

        <section className="panel">
          <h3>Details</h3>
          <p><b>{user.name}</b><br />{user.email}</p>
          {user.emailVerified ? (
            <p className="muted">Your email address is verified.</p>
          ) : (
            <>
              <p>Your email address is not verified yet. You need to verify it to publish sites and use the AI assistant.</p>
              <button className="btn" onClick={resend} disabled={busy === 'verify'}>Send me a new link</button>
              {verifyMsg && <p role="status" className="muted">{verifyMsg}</p>}
            </>
          )}
        </section>

        <form className="panel" onSubmit={changePassword}>
          <h3>Change your password</h3>
          <label className="field">Current password
            <input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
          </label>
          <label className="field">New password
            <input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
          </label>
          <small className="muted">At least 8 characters. A few words put together is strong and easy to remember.</small>
          {pwMsg && <p role={pwMsg.ok ? 'status' : 'alert'} className={`alert ${pwMsg.ok ? 'alert-info' : 'alert-error'}`}>{pwMsg.text}</p>}
          <div><button className="btn btn-primary" disabled={busy === 'pw'}>Change password</button></div>
        </form>

        <section className="panel acct-danger">
          <h3>Delete your account</h3>
          <p>This permanently removes your account and everything in it: your sites, pictures, messages from visitors, and connected domains. It cannot be undone, and your sites go offline straight away.</p>
          {!del.open ? (
            <button className="btn" onClick={() => setDel({ open: true, password: '', error: '' })}>Delete my account...</button>
          ) : (
            <form onSubmit={deleteAccount}>
              <label className="field">Type your password to confirm
                <input type="password" autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} required autoFocus />
              </label>
              {del.error && <p role="alert" className="alert alert-error">{del.error}</p>}
              <div className="acct-row">
                <button className="btn btn-danger" disabled={busy === 'del'}>{busy === 'del' ? 'Deleting...' : 'Yes, delete everything'}</button>
                <button type="button" className="btn" onClick={() => setDel({ open: false, password: '', error: '' })}>Keep my account</button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  )
}
