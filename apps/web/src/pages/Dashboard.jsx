import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'
import '../styles/dashboard.css'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [msg, setMsg] = useState('')

  const resend = async () => {
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setMsg('Verification email sent. Check your inbox.')
    } catch (e) {
      setMsg(e.message)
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
        <h1>Hi, {user.name}</h1>
        <p className="dash-sub">Welcome to ProjecTech. This is where your websites will live.</p>

        {!user.emailVerified && (
          <div className="alert alert-info dash-verify">
            Please verify your email address. We sent you a link when you signed up.
            <button className="btn" onClick={resend}>Resend verification email</button>
            {msg && <span>{msg}</span>}
          </div>
        )}

        <h2 className="dash-h2">My sites</h2>
        <div className="dash-empty">
          <span className="dash-plus"><Plus size={26} /></span>
          <h3>No sites yet</h3>
          <p>Creating sites is coming soon. You're all set up and ready.</p>
        </div>
      </main>
    </div>
  )
}
