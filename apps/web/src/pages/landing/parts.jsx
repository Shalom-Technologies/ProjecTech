import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { PLANS, PLAN_ORDER } from '@sitebuilder/schema/plans'
import { useAuth } from '../../auth.jsx'
import { CONTENT, SUPPORT_EMAIL, TRADES, slugOf, saveStart, saveTemplate } from './content.js'

export const useMedia = (query) => {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const f = () => setOn(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [query])
  return on
}

// A real, working site drawn inside a frame that shows only its web address.
// The site itself (renderer, templates, fonts) loads after the first screen has been drawn, so the headline is not kept waiting.
const Frame = lazy(() => import('./SiteFrame.jsx'))
const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 300))
let framesReady = false // once one site has been drawn, the next ones (switching trade, play again) appear at once
export function SiteFrame(props) {
  const box = useRef(null)
  const [go, setGo] = useState(framesReady)
  useEffect(() => {
    if (framesReady) return undefined
    let io
    const h = idle(() => {
      if (!('IntersectionObserver' in window)) { framesReady = true; setGo(true); return }
      io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { framesReady = true; setGo(true); io.disconnect() } }, { rootMargin: '600px' })
      if (box.current) io.observe(box.current)
    })
    return () => { io?.disconnect(); if (window.cancelIdleCallback) window.cancelIdleCallback(h); else window.clearTimeout(h) }
  }, [])
  // Until then an invisible box of the same size holds the place, so nothing moves when the site arrives.
  const holder = (
    <div ref={box} className="pt-frame pt-frame-wait" aria-hidden="true">
      <div className="pt-frame-bar">{props.address}</div>
      <div className="pt-frame-view" />
    </div>
  )
  return go ? <Suspense fallback={holder}><Frame {...props} /></Suspense> : holder
}

// "I run a ___ called ___ in ___" gives the AI what it needs and is easier to answer than an empty box.
export function Sentence({ value, onChange, idp, children }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value })
  const go = (e) => {
    e.preventDefault()
    saveStart(value)
    navigate(user ? '/sites/new' : '/signup')
  }
  return (
    <form onSubmit={go}>
      <p className="pt-sentence">
        I run a{' '}
        <label htmlFor={`${idp}-trade`}>Kind of business</label>
        <select id={`${idp}-trade`} value={value.trade} onChange={set('trade')}>{TRADES.map((t) => <option key={t.id} value={t.id}>{t.kind}</option>)}</select>
        {' '}called{' '}
        <label htmlFor={`${idp}-name`}>Business name</label>
        <input id={`${idp}-name`} value={value.name} onChange={set('name')} maxLength={60} placeholder="your name" autoComplete="organization" />
        {' '}in{' '}
        <label htmlFor={`${idp}-town`}>Town</label>
        <input id={`${idp}-town`} className="wide" value={value.town} onChange={set('town')} maxLength={40} placeholder="your town" autoComplete="address-level2" />
      </p>
      {children}
    </form>
  )
}

export function Trades() {
  const [i, setI] = useState(0)
  const phone = useMedia('(max-width: 767px)')
  const t = TRADES[i]
  const key = (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const n = (i + (e.key === 'ArrowDown' ? 1 : TRADES.length - 1)) % TRADES.length
    setI(n)
    document.getElementById(`trade-${TRADES[n].id}`)?.focus()
  }
  // Wide screens: a list of tabs with the example beside it. Phones: each trade opens its example in place.
  const view = (
    <div role={phone ? undefined : 'tabpanel'} aria-labelledby={phone ? undefined : `trade-${t.id}`}>
      <SiteFrame key={t.id} template={t.id} name={t.sample} address={`${t.sample}.projectech.dev`} className="pt-wipe" />
      <p className="pt-trade-cap pt-cap">An example built from our {t.list.split(' and ')[0].toLowerCase()} template. Every word, picture and colour can be changed.</p>
      <Link to="/signup" onClick={() => saveTemplate(t.id)}>Start with this one</Link>
    </div>
  )
  const listProps = phone ? { 'aria-label': 'Line of work' } : { role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Line of work' }
  const buttonProps = (x, k) => (phone
    ? { 'aria-expanded': k === i }
    : { role: 'tab', 'aria-selected': k === i, tabIndex: k === i ? 0 : -1, onKeyDown: key })
  return (
    <div className="pt-trades">
      <div className="pt-trade-list" {...listProps}>
        {TRADES.map((x, k) => (
          <div key={x.id} className="pt-trade-item" role={phone ? undefined : 'presentation'}>
            <button type="button" id={`trade-${x.id}`} onClick={() => setI(k)} {...buttonProps(x, k)}>{x.list}</button>
            {phone && k === i && <div className="pt-trade-inline">{view}</div>}
          </div>
        ))}
      </div>
      {!phone && <div className="pt-trade-view">{view}</div>}
    </div>
  )
}

const STEPS = [
  ['Describe the business', 'You answer a few questions, in English or Swahili. Skip any you like.'],
  ['Read the first draft', 'Our AI writes the pages and picks three looks for you to choose from. It can get facts wrong, so check every line.'],
  ['Change what is wrong', 'Edit any line by typing on the page, drag sections around, or ask the AI to change one section.'],
  ['Put it online', 'Press publish and your site is live on your free address. Connect your own domain when you are ready.'],
]
export const Steps = () => (
  <ol className="pt-steps">
    {STEPS.map(([h, p], k) => <li key={h}><b aria-hidden="true">{k + 1}</b><div><h3>{h}</h3><p>{p}</p></div></li>)}
  </ol>
)

export function Address({ name }) {
  const slug = slugOf(name) || 'yourshop'
  const [v, setV] = useState('')
  const shown = slugOf(v) || slug
  return (
    <>
      <div className="pt-domain-row">
        <label className="field">Pick the name for your free address
          <input className="input" value={v} onChange={(e) => setV(e.target.value)} placeholder={slug} maxLength={30} />
        </label>
      </div>
      <div className="pt-table-wrap" tabIndex={0} role="region" aria-label="Addresses and what they are">
        <table className="pt-table">
          <thead><tr><th scope="col">Address</th><th scope="col">What it is</th><th scope="col">Plan</th></tr></thead>
          <tbody>
            <tr><th scope="row">{shown}.projectech.dev</th><td>A free address on ours. Your site is live here as soon as you publish.</td><td>Every plan</td></tr>
            <tr><th scope="row">{shown}.co.ke</th><td>Your own domain. You buy it from a registrar of your choice, so the price and the owner name are yours, then connect it in your site settings. We show you the one record to add.</td><td>Starter and Pro</td></tr>
          </tbody>
        </table>
      </div>
      <p style={{ marginTop: 16 }}>We do not sell domains yet, so we cannot tell you whether a name is taken. Your registrar will.</p>
    </>
  )
}

export const Hosting = () => (
  <dl className="pt-spec">
    <div><dt>Where your site runs</dt><dd>On Cloudflare's network, so it is served from a data centre near the person looking at it.</dd></div>
    <div><dt>Security certificate</dt><dd>Every site address, including your own domain, is served over HTTPS at no extra cost.</dd></div>
    <div><dt>Going back</dt><dd>We keep the last 20 saved versions of each site. You can restore any of them.</dd></div>
    <div><dt>Messages</dt><dd>Contact-form messages arrive in your dashboard, and we email each one to you as well.</dd></div>
    <div><dt>Visitor stats</dt><dd>Included on Starter and Pro: how many people visited, and which pages.</dd></div>
    <div><dt>Email addresses</dt><dd>Not included. We do not host mailboxes such as you@yourshop.co.ke.</dd></div>
    <div><dt>Support</dt><dd>Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.{CONTENT.hours ? ` ${CONTENT.hours}.` : ''}</dd></div>
  </dl>
)

const yes = <span className="pt-tick"><Check size={20} strokeWidth={1.75} aria-hidden="true" /><span className="sr">Included</span></span>
const rows = [
  ['Sites', (p) => p.sites],
  ['Pages in each site', (p) => p.pages],
  ['AI-built sites each month', (p) => p.ai.generate],
  ['AI edits each month', (p) => p.ai.edit],
  ['Image storage', (p) => (p.storageBytes >= 1024 ** 3 ? `${p.storageBytes / 1024 ** 3} GB` : `${Math.round(p.storageBytes / 1024 ** 2)} MB`)],
  ['Contact-form messages each month', (p) => p.forms.toLocaleString()],
  ['Your own domain', (p) => (p.customDomain ? yes : 'Not included')],
  ['Without the "Made with ProjecTech" badge', (p) => (p.badge ? 'Not included' : yes)],
  ['Visitor stats', (p) => (p.analytics ? yes : 'Not included')],
]
export function PriceTable({ surface }) {
  const { user } = useAuth()
  const go = user ? '/plans' : '/signup'
  return (
    <div className="pt-table-wrap" tabIndex={0} role="region" aria-label="Plans and what each includes">
      <table className={`pt-table ${surface ? 'on-surface' : ''}`}>
        <caption className="sr">Plans and what each includes</caption>
        <thead>
          <tr><td />{PLAN_ORDER.map((k) => <th key={k} scope="col">{PLANS[k].name}</th>)}</tr>
          <tr>
            <th scope="row" style={{ background: 'transparent' }}>Price for 30 days</th>
            {PLAN_ORDER.map((k) => (
              <td key={k}><span className={`pt-price ${k === 'starter' ? 'pt-key' : ''}`}>{PLANS[k].priceKes === 0 ? 'KSh 0' : `KSh ${PLANS[k].priceKes.toLocaleString()}`}</span></td>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{PLAN_ORDER.map((k) => <td key={k}>{f(PLANS[k])}</td>)}</tr>)}
          <tr><th scope="row"><span className="sr">Choose a plan</span></th>
            {PLAN_ORDER.map((k) => <td key={k}><Link className={`btn ${k === 'starter' ? 'btn-primary' : ''}`} to={go}>{k === 'free' ? 'Start free' : `Get ${PLANS[k].name}`}</Link></td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

const FAQ = [
  ['Can I pay with M-Pesa?', <>Yes. You pay for 30 days at a time with M-Pesa or a card, through Paystack. A plan does not renew by itself, and we email you a few days before it ends.</>],
  ['Who owns the domain and the site?', <>You do. If you connect your own domain, you buy it from a registrar in your own name. The words and pictures you put on your site are yours. The <Link to="/terms">Terms</Link> say exactly what we may and may not do with them.</>],
  ['What happens if I miss a payment?', <>When the days run out your plan goes back to Free. Starter and Pro features such as your own domain stop until you pay again, and we do not delete your sites.</>],
  ['Can I move my site somewhere else?', <>Not with one click yet. You can copy your text and download your images. If you need your site elsewhere, write to us and we will help.</>],
  ['Do I need a computer, or can I do this on my phone?', <>You can describe your business and read the first draft on a phone. Editing by dragging sections is easier on a computer or a tablet.</>],
  ['What does the AI do with my information?', <>What you type is sent to Anthropic, the company that makes Claude, to write your draft. We send no names or contact details with it. The <Link to="/privacy">Privacy Policy</Link> has the full list.</>],
]
export const Faq = () => (
  <div className="pt-faq">
    {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><div className="pt-ans">{a}</div></details>)}
  </div>
)

export function Story() {
  const s = CONTENT.story
  if (!s) return null
  return (
    <section className="pt-s128" aria-label="One customer">
      <div className="pt-wrap">
        <figure style={{ margin: 0 }}><img src={s.image} alt={s.alt} style={{ width: '100%', display: 'block' }} loading="lazy" /><figcaption className="pt-cap" style={{ marginTop: 8 }}>{s.name}, {s.town}</figcaption></figure>
        <div className="pt-grid" style={{ marginTop: 40 }}>
          <blockquote style={{ gridColumn: '1 / span 7', margin: 0, font: '500 26px/36px var(--pt-head)' }}>{s.quote}</blockquote>
          <dl style={{ gridColumn: '9 / span 4', margin: 0 }} className="pt-spec">
            <div style={{ gridTemplateColumns: '1fr' }}><dt>{s.name}</dt><dd>{s.trade}, {s.town}</dd></div>
            <div style={{ gridTemplateColumns: '1fr' }}><dt>Site live since</dt><dd>{s.live}</dd></div>
            <div style={{ gridTemplateColumns: '1fr' }}><dt>Web address</dt><dd><a href={`https://${s.address}`}>{s.address}</a></dd></div>
          </dl>
        </div>
      </div>
    </section>
  )
}
