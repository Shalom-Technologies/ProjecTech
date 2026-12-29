import { Link } from 'react-router-dom'
import { PLANS } from '@sitebuilder/schema/plans'
import PublicLayout from '../components/PublicLayout.jsx'
import useTitle from '../components/useTitle.js'
import { Address } from './landing/parts.jsx'

const CONNECT = [
  ['Buy the domain', 'Buy it from any registrar, in your own name. Safaricom, Truehost, Namecheap, GoDaddy and Porkbun all sell them, and so do many others. A .co.ke or .com is the usual choice.'],
  ['Tell us the name', 'Open your site in My sites, then Settings and images. Under Your own domain, type the name, for example www.mybusiness.co.ke, and press Connect domain.'],
  ['Add one record', 'We show you one DNS record: a type, a name and a value, each with a copy button. Open the DNS settings at your registrar and add it exactly as shown.'],
  ['Wait for it to go live', 'It usually takes a few minutes and can take a few hours. The page checks by itself and shows you where it has got to. We set up the secure padlock for you.'],
]

const FACTS = [
  ['Who owns the domain', 'You do. It is registered in your name at your registrar, and you renew it there. If you ever leave, the domain goes with you.'],
  ['What we charge', `Nothing for the domain itself. The registrar charges you for the name each year. Connecting it to a site needs the Starter plan (KSh ${PLANS.starter.priceKes.toLocaleString()} for 30 days) or Pro.`],
  ['Security padlock', 'Every connected domain is served over HTTPS at no extra cost.'],
  ['www or no www', 'A name that starts with www works at every registrar. A bare name such as mybusiness.co.ke needs a registrar that lets you point the bare name at another address, and some do not. If you connect one, we can also send the other form to it.'],
  ['If your plan ends', 'Your site stays online at its free yourname.projectech.dev address, and visitors to your domain are sent there. The domain is still yours. Renew the plan and it goes live again.'],
  ['What we do not do', 'We do not sell domains, so we cannot search for names or tell you whether one is taken. We do not host email addresses such as you@mybusiness.co.ke either. Your registrar or an email provider does that.'],
]

const QA = [
  ['What is a DNS record?', 'A line in your domain\'s settings that says where the name should point. You add one, we show you exactly what to type, and nothing else on your domain changes.'],
  ['I added the record and nothing happened.', 'Give it a few hours, as some registrars are slow to publish. If the page still says it is waiting, check that the name, type and value match what we showed, and that you saved the change at the registrar. If it says it needs attention, remove the domain and add it again. Still stuck? Write to us.'],
  ['Can I use one domain on two sites?', 'No. A domain connects to one site at a time. Remove it from the first site before you connect it to another.'],
  ['Can I change the free address?', 'Yes. In Settings and images you can pick another yourname.projectech.dev, if nobody has it.'],
]

export default function Domains() {
  useTitle('Domains')
  return (
    <PublicLayout>
      <main>
        <section className="pt-s96">
          <div className="pt-wrap">
            <h1 className="pt-page-h1">Your web address</h1>
            <p className="pt-lead">Every site comes with a free address on ours. When you want your own, like mybusiness.co.ke, you buy the name yourself and connect it. It takes four steps and no technical knowledge.</p>
          </div>
        </section>

        <section className="pt-surface pt-s96 pt-domain" aria-labelledby="h-two">
          <div className="pt-wrap">
            <h2 className="pt-h2" id="h-two">Two kinds of address</h2>
            <Address name="" />
          </div>
        </section>

        <section className="pt-s128" aria-labelledby="h-connect">
          <div className="pt-wrap pt-grid">
            <div className="pt-col-5"><h2 className="pt-h2" id="h-connect">Connecting your own domain</h2><p className="pt-lead">Needs the Starter or Pro plan to go live. You can set it up before you pay.</p></div>
            <div className="pt-col-7b">
              <ol className="pt-steps">
                {CONNECT.map(([h, p], k) => <li key={h}><b aria-hidden="true">{k + 1}</b><div><h3>{h}</h3><p>{p}</p></div></li>)}
              </ol>
            </div>
          </div>
        </section>

        <section className="pt-surface pt-s96" aria-labelledby="h-facts">
          <div className="pt-wrap pt-grid">
            <h2 className="pt-h2 pt-col-4" id="h-facts">The details</h2>
            <dl className="pt-spec pt-col-7b">
              {FACTS.map(([h, p]) => <div key={h}><dt>{h}</dt><dd>{p}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="pt-s96" aria-labelledby="h-qa">
          <div className="pt-wrap pt-grid">
            <h2 className="pt-h2 pt-col-4" id="h-qa">Questions</h2>
            <div className="pt-col-7b pt-faq">
              {QA.map(([q, a]) => <details key={q}><summary>{q}</summary><div className="pt-ans"><p>{a}</p></div></details>)}
            </div>
          </div>
        </section>

        <section className="pt-surface pt-s96">
          <div className="pt-wrap">
            <h2 className="pt-h2">Start with the free address</h2>
            <p className="pt-lead">Build and publish first. Connect your own domain whenever you are ready.</p>
            <p><Link className="btn btn-primary" to="/signup">Build my site</Link> <Link className="btn" to="/prices">See prices</Link></p>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
