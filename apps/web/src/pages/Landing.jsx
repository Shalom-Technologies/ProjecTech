import { useState } from 'react'
import { Link } from 'react-router-dom'
import PublicLayout from '../components/PublicLayout.jsx'
import { CONTENT, SUPPORT_EMAIL, TRADES, slugOf } from './landing/content.js'
import { SiteFrame, Sentence, Trades, Steps, Address, Hosting, PriceTable, Faq, Story } from './landing/parts.jsx'

export default function Landing() {
  const [v, setV] = useState({ trade: 'salon', name: '', town: '' })
  const [play, setPlay] = useState(0)
  const trade = TRADES.find((t) => t.id === v.trade) || TRADES[0]
  const slug = slugOf(v.name) || 'yourshop'
  return (
    <PublicLayout>
      <main>
        <section className="pt-hero" aria-labelledby="h-hero">
          <div className="pt-wrap pt-grid">
            <div className="pt-hero-text">
              <h1 id="h-hero">Your shop has<br />a sign. Now give<br />it a website.</h1>
              <Sentence value={v} onChange={setV} idp="hero">
                <button className="btn btn-primary" id="hero-cta">Build my site</button>
                <p className="pt-small">Free to start. No card needed.</p>
              </Sentence>
            </div>
            <div className="pt-hero-art">
              {CONTENT.heroPhoto
                ? <figure className="pt-photo" style={{ padding: 0 }}><img src={CONTENT.heroPhoto.src} alt={CONTENT.heroPhoto.alt} style={{ width: '100%', display: 'block' }} /><figcaption className="pt-cap" style={{ padding: '8px 0' }}>{CONTENT.heroPhoto.caption}</figcaption></figure>
                : <figure className="pt-photo"><figcaption>A real shopfront, signboard readable, goes here.</figcaption></figure>}
              <SiteFrame key={play} template={trade.id} name={v.name || undefined} address={`${slug}.projectech.dev`} className="pt-open" />
              <button type="button" className="pt-replay" style={{ position: 'absolute', right: 24, bottom: -32 }} onClick={() => setPlay(play + 1)}>Play again</button>
            </div>
          </div>
        </section>

        <section className="pt-surface pt-s96" id="trades" aria-labelledby="h-trades">
          <div className="pt-wrap">
            <h2 className="pt-h2" id="h-trades">Pick your line of work</h2>
            <Trades />
            <p style={{ marginTop: 32 }}><Link to="/examples">See all five examples</Link></p>
          </div>
        </section>

        <section className="pt-s128" id="how" aria-labelledby="h-how">
          <div className="pt-wrap pt-grid">
            <div style={{ gridColumn: '1 / span 5' }}><h2 className="pt-h2" id="h-how">How your site gets made</h2><p className="pt-lead">Four steps. You can stop after any of them and your answers are kept.</p></div>
            <div style={{ gridColumn: '6 / -1' }}><Steps /><p style={{ marginTop: 24 }}>Prefer to start from a template? <Link to="/signup">Choose one when you sign up.</Link></p></div>
          </div>
        </section>

        <section className="pt-surface pt-s96" aria-labelledby="h-msg">
          <div className="pt-wrap pt-grid">
            <div style={{ gridColumn: '1 / span 5' }}>
              <h2 className="pt-h2" id="h-msg">Get messages the way customers already send them</h2>
              <p>Put a WhatsApp button on your site, so a customer is one tap from your chat. Add a contact form and every message arrives in your dashboard, and in your email.</p>
              <p>Taking orders and M-Pesa payments on the site itself is not built yet. For now you can write your Till or Paybill number on the page as plain text, so customers know where to pay.</p>
            </div>
            <div style={{ gridColumn: '7 / span 5' }}>
              <div className="pt-phone" role="img" aria-label="Example of the messages page on a phone">
                <p className="pt-cap" style={{ margin: '0 0 8px' }}>Messages: an example</p>
                <div className="row"><b>Njeri</b><br />Do you open on Sundays?</div>
                <div className="row"><b>Otieno</b><br />How much for a full service on a Probox?</div>
                <div className="row"><b>Achieng</b><br />Can you deliver to Kisumu town?</div>
              </div>
            </div>
          </div>
        </section>

        <section className="pt-s96 pt-domain" id="address" aria-labelledby="h-addr" style={{ background: 'var(--pt-surface)' }}>
          <div className="pt-wrap">
            <h2 className="pt-h2" id="h-addr">Your web address</h2>
            <Address name={v.name} />
            <p><Link to="/domains">How to connect your own domain</Link></p>
          </div>
        </section>

        <section className="pt-s64" aria-labelledby="h-host">
          <div className="pt-wrap pt-grid">
            <div style={{ gridColumn: '1 / span 4' }}>
              <h2 className="pt-h2" id="h-host">What you get with hosting</h2>
              {CONTENT.loadTime && <p><b className="pt-key" style={{ font: '700 56px/60px var(--pt-head)', display: 'block', color: 'var(--pt-accent)' }}>{CONTENT.loadTime.seconds} seconds</b>to load on a 4G phone. Tested {CONTENT.loadTime.date}.</p>}
            </div>
            <div style={{ gridColumn: '6 / -1' }}><Hosting /></div>
          </div>
        </section>

        <Story />

        <section className="pt-surface pt-s96" id="prices" aria-labelledby="h-prices">
          <div className="pt-wrap">
            <h2 className="pt-h2" id="h-prices">Prices</h2>
            <PriceTable surface />
            <p style={{ marginTop: 24 }}>You pay for 30 days at a time with M-Pesa or a card. Plans do not renew by themselves. Prices are in Kenya shillings.</p>
          </div>
        </section>

        <section className="pt-s96" id="help" aria-labelledby="h-help">
          <div className="pt-wrap pt-grid">
            {CONTENT.supportPhoto && <figure style={{ gridColumn: '1 / span 6', margin: 0 }}><img src={CONTENT.supportPhoto.src} alt={CONTENT.supportPhoto.alt} style={{ width: '100%', display: 'block' }} loading="lazy" /><figcaption className="pt-cap" style={{ marginTop: 8 }}>{CONTENT.supportPhoto.caption}</figcaption></figure>}
            <div style={{ gridColumn: CONTENT.supportPhoto ? '8 / -1' : '1 / span 7' }}>
              <h2 className="pt-h2" id="h-help">People who help</h2>
              {CONTENT.phone && <p className="pt-big-phone"><a href={`tel:${CONTENT.phone.replace(/\s/g, '')}`}>{CONTENT.phone}</a></p>}
              {CONTENT.whatsapp && <p><a href={CONTENT.whatsapp}>Message us on WhatsApp</a></p>}
              <p>Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and a person reads it. {CONTENT.hours ? `${CONTENT.hours}.` : ''}</p>
              <p>We write in English and Swahili. <Link to="/help">Read the help pages</Link>.</p>
            </div>
          </div>
        </section>

        <section className="pt-surface pt-s96" aria-labelledby="h-faq">
          <div className="pt-wrap pt-grid">
            <h2 className="pt-h2" id="h-faq" style={{ gridColumn: '1 / span 4' }}>Questions</h2>
            <div style={{ gridColumn: '6 / -1' }}><Faq /></div>
          </div>
        </section>

        <section className="pt-s128" aria-labelledby="h-close">
          <div className="pt-wrap">
            <h2 className="pt-h2" id="h-close">Ready when you are</h2>
            <Sentence value={v} onChange={setV} idp="close">
              <button className="btn btn-primary">Build my site</button>
            </Sentence>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
