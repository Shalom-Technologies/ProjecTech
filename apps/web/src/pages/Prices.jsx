import PublicLayout from '../components/PublicLayout.jsx'
import { PriceTable, Faq } from './landing/parts.jsx'

export default function Prices() {
  return (
    <PublicLayout>
      <main>
        <section className="pt-s96">
          <div className="pt-wrap">
            <h1 className="pt-h2" style={{ fontSize: 56, lineHeight: '60px' }}>Prices</h1>
            <p className="pt-lead">Start free. Pay only when you want your own domain, more pages or more AI.</p>
            <PriceTable />
            <p style={{ marginTop: 24 }}>You pay for 30 days at a time with M-Pesa or a card, through Paystack. Plans do not renew by themselves, and we email you a few days before one ends. Prices are in Kenya shillings.</p>
          </div>
        </section>
        <section className="pt-surface pt-s96">
          <div className="pt-wrap pt-grid">
            <h2 className="pt-h2" style={{ gridColumn: '1 / span 4' }}>Questions</h2>
            <div style={{ gridColumn: '6 / -1' }}><Faq /></div>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
