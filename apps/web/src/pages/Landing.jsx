import { Link } from 'react-router-dom'
import { LayoutTemplate, MousePointerClick, Globe, MessageCircle, Mail, BarChart3, ArrowRight, Check } from 'lucide-react'
import { PLANS, PLAN_ORDER, planFeatures } from '@sitebuilder/schema'
import Logo from '../components/Logo.jsx'
import { useAuth } from '../auth.jsx'
import '../styles/landing.css'

function Doodle({ className }) {
  // Hand-drawn style curved arrow.
  return (
    <svg className={className} viewBox="0 0 120 80" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 10 C 40 6, 80 20, 96 58" /><path d="M80 52 L97 60 L104 42" />
    </svg>
  )
}

function Browser() {
  return (
    <div className="lp-browser" aria-hidden="true">
      <div className="lp-chrome"><i /><i /><i /><span>kahawa.projectech.dev</span></div>
      <div className="lp-site-nav"><b>Kahawa Corner</b><span>Menu · About · Visit</span></div>
      <div className="lp-site-hero">
        <h3>Fresh Kenyan coffee, roasted daily</h3>
        <p>Nairobi's friendliest corner café.</p>
        <span>Order on WhatsApp</span>
      </div>
      <div className="lp-site-grid"><div /><div /><div /></div>
    </div>
  )
}

const tiles = [
  [LayoutTemplate, '#2563eb', 'Ready-made sections', 'Heroes, galleries, menus, pricing and contact blocks that already look good.'],
  [MousePointerClick, '#f59e0b', 'Drag and drop', 'Move things around, change text right on the page, undo anything.'],
  [Globe, '#16a34a', 'Your own domain', 'Start on a free address. Connect your .co.ke or .com when you are ready.'],
  [MessageCircle, '#0ea5e9', 'WhatsApp button', 'Let customers message you in one tap. Free on every plan.'],
  [Mail, '#e11d48', 'Contact form', 'Enquiries land in your inbox and in your dashboard.'],
  [BarChart3, '#7c3aed', 'Visitor stats', 'See how many people look at your site and where they come from.'],
]

// Shown from the shared plan definitions, so the numbers here always match what the app enforces.
const plans = PLAN_ORDER.map((key) => [PLANS[key].name, PLANS[key].priceKes === 0 ? 'KES 0' : `KES ${PLANS[key].priceKes.toLocaleString()}`, PLANS[key].priceKes === 0 ? 'forever' : 'per month', planFeatures(key), key === 'starter'])

export default function Landing() {
  const { user } = useAuth()
  return (
    <div className="lp">
      <header className="lp-nav">
        <Logo />
        <nav><a href="#features">Features</a><a href="#how">How it works</a><a href="#pricing">Pricing</a></nav>
        <div className="lp-nav-r">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary">Go to dashboard</Link>
          ) : (
            <><Link to="/login">Sign in</Link><Link to="/signup" className="btn btn-primary">Try it free</Link></>
          )}
        </div>
      </header>

      <div className="lp-hero-wrap">
        <section className="lp-hero">
          <div>
            <h1>Your business deserves a website. <em>Let's get it online.</em></h1>
            <p>Tell us what you do. We write the first draft, you drag things around until it looks right. Pay nothing until you want your own domain.</p>
            <div className="lp-cta">
              <Link to="/signup" className="btn btn-primary btn-lg">Start now. It's free</Link>
              <a href="#how" className="btn btn-lg">See how it works</a>
            </div>
            <small>No card needed. Pay with M-Pesa when you upgrade.</small>
          </div>
          <div className="lp-hero-art">
            <div className="lp-yellow" />
            <span className="lp-note">built in two minutes!</span>
            <Doodle className="lp-doodle" />
            <Browser />
          </div>
        </section>
      </div>

      <section className="lp-section" id="features">
        <h2>Everything a small business needs, in one place</h2>
        <p className="lp-lead">Simple, fast, and priced for real businesses.</p>
        <div className="lp-tiles">
          {tiles.map(([Icon, color, title, text]) => (
            <div className="lp-tile" key={title}>
              <span className="lp-ico" style={{ background: color }}><Icon size={22} color="#fff" /></span>
              <h3>{title}</h3><p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section alt" id="how">
        <h2>Three steps. That's it.</h2>
        <div className="lp-steps">
          {[['1', 'Describe your business', 'A few words is enough. "A barbershop in Westlands with bookings."'], ['2', 'Make it yours', 'Change words, photos and colours by dragging and typing.'], ['3', 'Go live', 'Publish in one click. Add your own domain whenever you like.']].map(([n, t, d]) => (
            <div key={n} className="lp-step"><b>{n}</b><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="lp-section" id="pricing">
        <h2>Simple pricing</h2>
        <p className="lp-lead">Start free. Upgrade only when you need your own domain or more pages.</p>
        <div className="lp-plans">
          {plans.map(([name, price, per, items, hot]) => (
            <div className={`lp-plan ${hot ? 'hot' : ''}`} key={name}>
              {hot && <span className="lp-badge">Most popular</span>}
              <h3>{name}</h3>
              <div className="lp-price">{price}<small> {per}</small></div>
              <Link to="/signup" className={`btn ${hot ? 'btn-primary' : ''}`}>{name === 'Free' ? 'Start free' : `Get ${name}`}</Link>
              <ul>{items.map((i) => <li key={i}><Check size={15} /> {i}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-final">
        <h2>Ready when you are.</h2>
        <Link to="/signup" className="btn btn-primary btn-lg">Create your free website</Link>
      </section>

      <footer className="lp-footer">
        <div><Logo /><p>Websites for businesses everywhere in Kenya.</p></div>
        <div><b>Product</b><span>Features</span><span>How it works</span><span>Pricing</span></div>
        <div><b>Account</b><Link to="/login">Sign in</Link><Link to="/signup">Create account</Link><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/acceptable-use">Acceptable use</Link></div>
        <div><b>Start today</b><Link to="/signup" className="btn btn-primary">Try it free <ArrowRight size={14} /></Link></div>
      </footer>
    </div>
  )
}
