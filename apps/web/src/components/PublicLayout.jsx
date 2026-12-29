import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useAuth } from '../auth.jsx'
import { CONTENT, SUPPORT_EMAIL } from '../pages/landing/content.js'
import '../styles/pt.css'

export const Wordmark = ({ to = '/' }) => <Link to={to} className="pt-logo" aria-label="ProjecTech home">ProjecTech</Link>

const LINKS = [['Examples', '/examples'], ['Domains', '/domains'], ['Prices', '/prices'], ['Help', '/help']]

// The header, footer and spacing shared by every public page.
export default function PublicLayout({ children }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [heroGone, setHeroGone] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setOpen(false) }, [pathname])
  // The header button turns accent once the one on the page has scrolled out of view.
  useEffect(() => {
    const el = document.getElementById('hero-cta')
    if (!el || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(([e]) => setHeroGone(!e.isIntersecting), { threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  }, [pathname])
  const build = user ? '/sites/new' : '/signup'
  return (
    <div className="pt">
      <header className="pt-head">
        <div className="pt-wrap">
          <Wordmark />
          <nav className="pt-nav" aria-label="Main">{LINKS.map(([t, h]) => <NavLink key={t} to={h}>{t}</NavLink>)}</nav>
          <div className="pt-head-r">
            <Link className="pt-login" to={user ? '/dashboard' : '/login'}>{user ? 'My sites' : 'Log in'}</Link>
            <Link to={build} className={`btn ${heroGone ? 'is-accent' : ''}`}>Build my site</Link>
          </div>
          <button type="button" className="pt-menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={28} strokeWidth={1.75} /> : <Menu size={28} strokeWidth={1.75} />}
          </button>
        </div>
      </header>
      {open && (
        <div className="pt-panel" role="dialog" aria-label="Menu">
          {LINKS.map(([t, h]) => <Link key={t} to={h}>{t}</Link>)}
          <Link to={user ? '/dashboard' : '/login'}>{user ? 'My sites' : 'Log in'}</Link>
          <Link to={build} className="btn btn-primary" style={{ marginTop: 16 }}>Build my site</Link>
          <div className="pt-panel-foot">
            {CONTENT.phone && <p><a href={`tel:${CONTENT.phone.replace(/\s/g, '')}`}>{CONTENT.phone}</a></p>}
            {CONTENT.whatsapp && <p><a href={CONTENT.whatsapp}>WhatsApp us</a></p>}
            <p><a href={`mailto:${SUPPORT_EMAIL}`} style={{ fontSize: 17, fontFamily: 'inherit', fontWeight: 400, lineHeight: '26px' }}>{SUPPORT_EMAIL}</a></p>
          </div>
        </div>
      )}
      {children}
      <footer className="pt-foot">
        <div className="pt-wrap">
          <div className="pt-foot-cols">
            <div><h4>ProjecTech</h4><ul><li><Link to="/examples">Examples</Link></li><li><Link to="/domains">Domains</Link></li><li><Link to="/prices">Prices</Link></li><li><Link to="/help">Help</Link></li></ul></div>
            <div><h4>Your account</h4><ul><li><Link to="/login">Log in</Link></li><li><Link to="/signup">Create an account</Link></li></ul></div>
            <div><h4>Rules</h4><ul><li><Link to="/terms">Terms</Link></li><li><Link to="/privacy">Privacy</Link></li><li><Link to="/acceptable-use">Acceptable use</Link></li></ul></div>
            <div><h4>Contact</h4><ul>
              <li><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></li>
              {CONTENT.phone && <li><a href={`tel:${CONTENT.phone.replace(/\s/g, '')}`}>{CONTENT.phone}</a></li>}
              {CONTENT.hours && <li>{CONTENT.hours}</li>}
            </ul></div>
          </div>
          <p className="pt-foot-legal">ProjecTech is run by Hannah Muthoni Hailu, Nairobi, Kenya.</p>
        </div>
      </footer>
    </div>
  )
}
