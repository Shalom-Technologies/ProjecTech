import { Link } from 'react-router-dom'
import { PLANS } from '@sitebuilder/schema/plans'
import PublicLayout from '../components/PublicLayout.jsx'
import useTitle from '../components/useTitle.js'
import { CONTENT, SUPPORT_EMAIL } from './landing/content.js'

const MB = 1024 * 1024
const imageMb = (k) => `${PLANS[k].maxImageBytes / MB} MB`

// Every answer below describes something the product really does. Change one here when the product changes.
const TOPICS = [
  {
    id: 'start', title: 'Getting started',
    items: [
      ['How do I make my first site?', <>Sign up, then press New site. Type the name and a few lines about your business, answer the questions (skip any you like), and pick the look you prefer from the three offered. You can also start from one of the <Link to="/examples">examples</Link> or from a blank page.</>],
      ['Do I need to confirm my email address?', <>Yes, to publish a site and to use the AI. We send a link when you sign up. If you cannot find it, press Resend verification email on the My sites page, or go to Account and press Send me a new link.</>],
      ['I forgot my password.', <>On the <Link to="/login">log in page</Link> press Forgot your password and enter your email. We send a link to choose a new one. If you are logged in, you can change it under Account.</>],
      ['Do I need a computer?', <>You can describe your business and read the first draft on a phone. Editing by dragging sections is easier on a computer or a tablet.</>],
    ],
  },
  {
    id: 'edit', title: 'Changing your site',
    items: [
      ['How do I change the words and pictures?', <>Open the site from My sites. Click a line on the page and type. The panels beside the page show the structure of the page and the settings of whatever you have selected, such as colours, fonts and the picture.</>],
      ['How do I move a section?', <>Drag it by its handle, or use the Move up and Move down buttons. Duplicate and Delete are there too. Undo and Redo, at the top, take back the last changes.</>],
      ['Does my work save by itself?', <>Yes. The editor saves as you go and shows the state at the top. Press Save now if you want to be sure before closing. If the same site is open in two tabs, saving stops in the older one so nothing is overwritten, and it tells you.</>],
      ['How does the AI help me edit?', <>Select a section and press Ask AI to change this section, then say what you want. Or press Ask AI to write a section to add a new one. Each plan includes a number of AI edits a month: {PLANS.free.ai.edit} on Free, {PLANS.starter.ai.edit} on Starter and {PLANS.pro.ai.edit} on Pro. The AI can get facts wrong, so read what it writes.</>],
      ['Can I change how the page is laid out?', <>Yes. Choose a section and change its layout, or press Remix layout to try a different arrangement of the same words.</>],
      ['I made a mistake and want an earlier version back.', <>We keep the last 20 saved versions. Go to My sites, open Settings and images for the site, and find Saved versions. Press Restore next to the one you want. What was there before is kept as another version, so you can undo it. Your live site changes only when you press Publish.</>],
    ],
  },
  {
    id: 'publish', title: 'Publishing',
    items: [
      ['How do I put my site online?', <>Press Publish at the top of the editor. Your site is live at yourname.projectech.dev. After you change something, the button says Publish changes, and the live site stays as it was until you press it.</>],
      ['How do I take my site offline?', <>Go to My sites, open Settings and images for the site, and press Take it offline under Publishing. You can publish again whenever you like.</>],
      ['Can I change my web address?', <>Yes. In Settings and images you can pick another yourname.projectech.dev if nobody has it. To use your own domain, see <Link to="/domains">Domains</Link>.</>],
    ],
  },
  {
    id: 'messages', title: 'Messages and images',
    items: [
      ['Where do contact-form messages go?', <>They arrive in your dashboard, under Messages and visits on the site, and we email each one to you as well. Free allows {PLANS.free.forms} a month, Starter {PLANS.starter.forms.toLocaleString()} and Pro {PLANS.pro.forms.toLocaleString()}.</>],
      ['Can I see how many people visit?', <>Yes, on Starter and Pro. Messages and visits shows how many people came and which pages they looked at.</>],
      ['How do I add pictures?', <>Upload them in Settings and images, or choose a picture on the page. A single image can be up to {imageMb('free')} on Free, {imageMb('starter')} on Starter and {imageMb('pro')} on Pro. Total space for images is {PLANS.free.storageBytes / MB} MB, {PLANS.starter.storageBytes / MB / 1024} GB and {PLANS.pro.storageBytes / MB / 1024} GB. Delete pictures you no longer use to free space.</>],
    ],
  },
  {
    id: 'pay', title: 'Plans and payment',
    items: [
      ['How do I pay?', <>Open Plans, choose Starter or Pro and pay with M-Pesa or a card through Paystack. You pay for 30 days at a time. A plan does not renew by itself, and we email you a few days before it ends.</>],
      ['What happens when my 30 days run out?', <>Your plan goes back to Free. Your sites are not deleted. Features that need a paid plan, such as your own domain, stop until you pay again, and you cannot add things beyond the Free limits.</>],
      ['I see a message about a limit.', <>Each plan has limits on sites, pages, AI use, images and messages. When you reach one we say so and link to <Link to="/prices">the plans</Link>. We never block work you have already done.</>],
      ['My payment went through but the plan has not changed.', <>It can take a minute. Wait on the page that says it is checking. If your plan has not changed after a few minutes, write to us with the time you paid and the M-Pesa message, and we will sort it out.</>],
    ],
  },
  {
    id: 'account', title: 'Your account',
    items: [
      ['How do I delete my account?', <>Go to Account and press Delete my account. This removes your sites, pictures, messages and connected domains for good, and your sites go offline straight away.</>],
      ['Someone has put something on a ProjecTech site that should not be there.', <>Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with the address of the page. The <Link to="/acceptable-use">Acceptable Use policy</Link> says what is not allowed.</>],
    ],
  },
]

export default function Help() {
  useTitle('Help')
  return (
    <PublicLayout>
      <main>
        <section className="pt-s96">
          <div className="pt-wrap pt-grid">
            <div className="pt-col-7">
              <h1 className="pt-page-h1">Help</h1>
              <p className="pt-lead">Answers to the questions people ask most. If yours is not here, write to us and a person will read it.</p>
              <p><a className="btn btn-primary" href={`mailto:${SUPPORT_EMAIL}`}>Write to {SUPPORT_EMAIL}</a></p>
            </div>
            <dl className="pt-spec pt-col-5b">
              <div style={{ gridTemplateColumns: '1fr' }}><dt>Email</dt><dd><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></dd></div>
              {CONTENT.phone && <div style={{ gridTemplateColumns: '1fr' }}><dt>Phone</dt><dd><a href={`tel:${CONTENT.phone.replace(/\s/g, '')}`}>{CONTENT.phone}</a></dd></div>}
              {CONTENT.whatsapp && <div style={{ gridTemplateColumns: '1fr' }}><dt>WhatsApp</dt><dd><a href={CONTENT.whatsapp}>Send a message</a></dd></div>}
              {CONTENT.hours && <div style={{ gridTemplateColumns: '1fr' }}><dt>Hours</dt><dd>{CONTENT.hours}</dd></div>}
              <div style={{ gridTemplateColumns: '1fr' }}><dt>Languages</dt><dd>English and Swahili</dd></div>
            </dl>
          </div>
        </section>

        <section className="pt-surface pt-s64" aria-label="Topics">
          <div className="pt-wrap">
            <ul className="pt-topics">
              {TOPICS.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.title}</a></li>)}
            </ul>
          </div>
        </section>

        {TOPICS.map((t, k) => (
          <section key={t.id} id={t.id} className={`pt-s64 ${k % 2 === 1 ? 'pt-surface' : ''}`} aria-labelledby={`h-${t.id}`}>
            <div className="pt-wrap pt-grid">
              <h2 className="pt-h2 pt-col-4" id={`h-${t.id}`}>{t.title}</h2>
              <div className="pt-col-7b pt-faq">
                {t.items.map(([q, a]) => <details key={q}><summary>{q}</summary><div className="pt-ans"><p>{a}</p></div></details>)}
              </div>
            </div>
          </section>
        ))}

        <section className="pt-s96">
          <div className="pt-wrap">
            <h2 className="pt-h2">Still stuck?</h2>
            <p className="pt-lead">Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Tell us which site and what you saw, and a screenshot helps.</p>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
