import { Link } from 'react-router-dom'
import { createSiteFromTemplate, templates } from '@sitebuilder/schema'
import PublicLayout from '../components/PublicLayout.jsx'
import useTitle from '../components/useTitle.js'
import { CONTENT, TRADES, saveTemplate } from './landing/content.js'
import { SiteFrame } from './landing/parts.jsx'

// What each kind of section is called in plain words.
const PARTS = {
  hero: 'An opening headline and a button',
  features: 'A few things you offer, side by side',
  gallery: 'A photo gallery',
  pricing: 'A price list',
  testimonials: 'A place for customer comments',
  faq: 'Questions and answers',
  cta: 'A closing call to action',
  contact: 'A contact form',
  content: 'A section of plain text',
}
const partsOf = (id) => {
  const types = createSiteFromTemplate(id, 'x').pages[0].sections.map((s) => s.type)
  return [...new Set(types)].map((t) => PARTS[t]).filter(Boolean)
}

// Written for the trade, not copied from the template, because one template serves more than one trade.
const BLURB = {
  salon: 'Bold and modern, with a price list and booking questions.',
  cafe: 'Warm and inviting, with a menu, a gallery and opening hours.',
  shop: 'Friendly and colourful, for selling products and taking orders on WhatsApp.',
  services: 'Plain and trustworthy, for garages, repairs, clinics and anyone who sells their time and skill.',
  portfolio: 'Clean and image-led, to show the work of a photographer, tailor or artist.',
}

export default function Examples() {
  useTitle('Examples')
  return (
    <PublicLayout>
      <main>
        <section className="pt-s96">
          <div className="pt-wrap">
            <h1 className="pt-page-h1">Examples</h1>
            <p className="pt-lead">Five starting points, one for each kind of business we build for. Each is a real working site, so you are looking at what you would get, with sample words that you replace.</p>
            <p style={{ maxWidth: 'none' }}>You can also describe your business and let the AI write the site from scratch. <Link to="/signup">Start with the AI</Link>.</p>
          </div>
        </section>

        {CONTENT.examples && CONTENT.examples.length > 0 && (
          <section className="pt-surface pt-s96" aria-labelledby="h-real">
            <div className="pt-wrap">
              <h2 className="pt-h2" id="h-real">Sites our customers made</h2>
              <ul className="pt-real">
                {CONTENT.examples.map((x) => (
                  <li key={x.address}>
                    <img src={x.image} alt={x.alt} loading="lazy" />
                    <a href={`https://${x.address}`}>{x.name}</a>
                    <span>{x.trade}, {x.town}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {TRADES.map((t, k) => (
          <section key={t.id} className={`${k % 2 === 0 ? 'pt-surface' : ''} pt-s96`} aria-labelledby={`h-${t.id}`}>
            <div className="pt-wrap pt-grid">
              <div className="pt-ex-text">
                <h2 className="pt-h2" id={`h-${t.id}`}>{t.list}</h2>
                <p className="pt-lead">{BLURB[t.id]}</p>
                <h3 className="pt-ex-h3">On the page</h3>
                <ul className="pt-ex-list">{partsOf(t.id).map((x) => <li key={x}>{x}</li>)}</ul>
                <p><Link className="btn btn-primary" to="/signup" onClick={() => saveTemplate(t.id)}>Start with this one</Link></p>
              </div>
              <div className="pt-ex-view">
                <SiteFrame template={t.id} name={t.sample} address={`${t.sample}.projectech.dev`} />
                <p className="pt-cap pt-trade-cap">Built from the {templates[t.id].name.toLowerCase()} template. Every word, picture and colour can be changed.</p>
              </div>
            </div>
          </section>
        ))}

        <section className="pt-s96">
          <div className="pt-wrap">
            <h2 className="pt-h2">Not on the list?</h2>
            <p className="pt-lead">Describe your business to the AI, in English or Swahili, and it will write the pages and offer three looks to choose from. Or start from a blank page.</p>
            <p><Link className="btn btn-primary" to="/signup">Build my site</Link></p>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
