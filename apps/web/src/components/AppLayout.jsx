import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { SUPPORT_EMAIL } from '../pages/landing/content.js'
import { Wordmark } from './PublicLayout.jsx'
import '../styles/pt.css'
import '../styles/app.css'

// The header, spacing and footer shared by every screen after sign in: sites, new site, plans, account.
export default function AppLayout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [pathname])
  const out = async () => { await logout(); navigate('/login') }
  return (
    <div className="pt">
      <header className="pt-head">
        <div className="pt-wrap">
          <Wordmark to="/dashboard" />
          <nav className="pt-nav" aria-label="Your account">
            <NavLink to="/dashboard" end>My sites</NavLink>
            <NavLink to="/plans">Plans</NavLink>
            <NavLink to="/account">Account</NavLink>
          </nav>
          <div className="pt-head-r">
            <span className="app-email">{user.email}</span>
            <button type="button" className="btn" onClick={out}>Log out</button>
          </div>
          <button type="button" className="pt-menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={28} strokeWidth={1.75} /> : <Menu size={28} strokeWidth={1.75} />}
          </button>
        </div>
      </header>
      {open && (
        <div className="pt-panel" role="dialog" aria-label="Menu">
          <Link to="/dashboard">My sites</Link>
          <Link to="/sites/new">New site</Link>
          <Link to="/plans">Plans</Link>
          <Link to="/account">Account</Link>
          <button type="button" className="btn" style={{ marginTop: 16 }} onClick={out}>Log out</button>
          <div className="pt-panel-foot"><p>{user.email}</p></div>
        </div>
      )}
      <div className="app-body">{children}</div>
      <footer className="app-foot">
        <div className="pt-wrap">
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/acceptable-use">Acceptable use</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </div>
      </footer>
    </div>
  )
}
