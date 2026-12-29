import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo.jsx'
import '../styles/legal.css'

const OPERATOR = 'Hannah Muthoni Hailu'
const PLACE = 'Nairobi, Kenya'
const EMAIL = 'support@projectech.dev'
const UPDATED = '28 December 2026'

const Mail = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>

function Doc({ title, children }) {
  return (
    <div className="lg">
      <header className="lg-bar">
        <Logo />
        <Link to="/" className="back"><ArrowLeft size={16} /> Back to ProjecTech</Link>
      </header>
      <main className="lg-main">
        <h1>{title}</h1>
        <p className="lg-updated">Last updated {UPDATED}</p>
        {children}
      </main>
      <footer className="lg-foot">
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/acceptable-use">Acceptable use</Link>
      </footer>
    </div>
  )
}

export function Terms() {
  return (
    <Doc title="Terms of Service">
      <p>
        These terms are the agreement between you and {OPERATOR} of {PLACE} ("we", "us", "our"), who runs ProjecTech at projectech.dev
        ("ProjecTech", "the service"). ProjecTech lets you build, publish and manage websites, with help from an AI assistant. By creating an
        account or using the service you agree to these terms, our <Link to="/privacy">Privacy Policy</Link> and our{' '}
        <Link to="/acceptable-use">Acceptable Use Policy</Link>. If you do not agree, please do not use the service.
      </p>

      <h2>1. Your account</h2>
      <ul>
        <li>You must be at least 18 years old and able to enter into a binding contract.</li>
        <li>You must give us a real email address and keep it up to date. You must verify it before you can publish a site or use AI features.</li>
        <li>Keep your password private. You are responsible for everything done through your account. Tell us at once if you think someone else has used it.</li>
        <li>One person or business may not run many accounts to get around the limits of a plan.</li>
      </ul>

      <h2>2. What the service gives you</h2>
      <p>
        You can build websites in our editor, publish them at a free address ending in <b>.projectech.dev</b>, and (on plans that include it) connect a
        domain name you own. Each plan has limits, such as the number of sites and pages, storage, AI requests, and messages from your contact forms.
        The current limits are shown on the Plans page. We may change plans and limits in future. If we make a change that affects you, we will tell you
        beforehand, and we will not delete your existing work only because a limit has changed.
      </p>

      <h2>3. Your content</h2>
      <p>
        "Your content" means the text, pictures, designs and other material you put on your sites. You keep all rights in it. You give us a licence to
        store it, copy it as needed to run the service, and show it to the public on your behalf. That licence is worldwide and free of charge, and it
        lasts only while your content is on the service.
      </p>
      <p>
        You promise that you own your content or have permission to use it, that it does not break the law or anyone's rights, and that it follows our{' '}
        <Link to="/acceptable-use">Acceptable Use Policy</Link>. You are responsible for your sites, including what they say and what visitors
        can do on them.
      </p>

      <h2>4. AI features</h2>
      <p>
        The AI assistant writes drafts of site content and layouts from what you tell it. To do this, the text you type is sent to our AI provider,
        Anthropic. AI can make mistakes or invent details, and it can produce similar results for different people. Check everything before you
        publish, especially names, prices, addresses, opening hours and claims about your business. You are responsible for what you publish,
        including text the AI wrote. Do not put passwords, payment details or other sensitive personal information into AI prompts.
      </p>

      <h2>5. Messages from your visitors</h2>
      <p>
        If you add a contact form to a site, what visitors send is stored for you and emailed to you. For that information you are the one deciding
        why and how it is used, and we only process it for you. You are responsible for using it lawfully, including following the data protection law
        that applies to you, and for telling your visitors how you will use it.
      </p>

      <h2>6. Your own domain</h2>
      <p>
        If you connect a domain, you must own it or have the owner's permission, and you must set the DNS records we show you. We do not sell domain names
        and are not responsible for your registrar. If your plan no longer includes custom domains, or a domain stops working because of its DNS settings,
        visitors may be sent to your free <b>.projectech.dev</b> address instead.
      </p>

      <h2>7. Paid plans and payments</h2>
      <p>
        Paid plans are prices in Kenyan shillings, shown on the Plans page before you pay. You pay for 30 days at a time, in advance, with M-Pesa or a
        card, through our payment provider Paystack. <b>A paid plan does not renew by itself</b> and we never charge you again without you choosing to pay.
        We email you a few days before your plan ends so you can renew. Paying again before it ends adds 30 days to the end date.
      </p>
      <p>
        If you move to a bigger plan while one is running, the value of the days you have left is taken off the price of the new plan, and the new plan
        runs for 30 days from the day you pay. You cannot switch to a cheaper plan until the one you have paid for ends.
      </p>
      <p>
        When a paid plan ends, your account moves to the free plan. Nothing is deleted. Your sites stay online, but you cannot add more than the free plan
        allows, a connected domain sends visitors to your free <b>.projectech.dev</b> address, and the ProjecTech badge returns.
      </p>
      <p>
        Payments are for a period of service that starts when you pay, so they are not refundable once paid, unless the law requires it or we made a
        mistake, for example charging you twice. If something went wrong with a payment, email <Mail /> with the reference shown on your Plans page and we
        will put it right. We keep a record of each payment, and a receipt is emailed to you. We may change our prices for future payments, and a change never
        affects a period you have already paid for.
      </p>

      <h2>8. Ending your use</h2>
      <p>
        You can stop using the service, and delete your account at any time from the Account page. Deleting your account removes your sites, pictures,
        visitor messages and connected domains. This cannot be undone, so keep your own copy of anything you need.
      </p>
      <p>
        We may suspend or remove a site or an account, with or without notice, if we reasonably believe it breaks these terms or the Acceptable Use
        Policy, is used for fraud or harm, or puts the service or other people at risk. Where we can and it is safe to do so, we will tell you why and give
        you a chance to fix it. We may also end the service or part of it, and if we do we will give you reasonable notice and time to take your content.
      </p>

      <h2>9. Our property</h2>
      <p>
        The service itself, including its software, design, templates, name and logo, belongs to us or our licensors. These terms do not give you any
        right in them, other than the right to use the service as described here. Templates and layouts we provide may be used for your own sites.
      </p>

      <h2>10. Intellectual property complaints</h2>
      <p>
        If you believe something published through ProjecTech infringes your copyright or trademark, email <Mail /> with the web address, what
        you own, and your contact details. We will review it and may remove the material, and we may pass your notice to the site owner.
      </p>

      <h2>11. The service is provided as it is</h2>
      <p>
        We work hard to keep ProjecTech running and your work safe, but we do not promise that it will always be available, error-free, or suitable for
        a particular purpose. It may be interrupted for maintenance, by problems with our providers, or by events outside our control. Keep your own copy
        of anything important.
      </p>

      <h2>12. Limits on our responsibility</h2>
      <p>
        To the extent the law allows, we are not responsible for indirect or consequential loss, loss of profit, loss of business or loss of data, or for
        what is published on sites by our users. Our total responsibility to you for any claim relating to the service is limited to the amount you paid us
        in the 12 months before the claim arose, or KES 5,000 if you paid nothing. Nothing in these terms limits any responsibility that the law does not
        allow to be limited, including for fraud.
      </p>

      <h2>13. If a claim is made against us because of your content</h2>
      <p>
        You agree to cover the reasonable costs and losses we suffer if a third party makes a claim against us because of your content or because you broke
        these terms.
      </p>

      <h2>14. Changes to these terms</h2>
      <p>
        We may update these terms from time to time. For important changes, we will tell you by email or in the app before they take effect. If you keep
        using the service after a change takes effect, you accept the new terms. If you do not accept them, you can delete your account.
      </p>

      <h2>15. Law, disputes and general terms</h2>
      <p>
        These terms are governed by the laws of Kenya. If a disagreement arises, please contact us first at <Mail /> so we can try to resolve it. If we
        cannot, the courts of Kenya will have jurisdiction. If any part of these terms is found to be unenforceable, the rest stays in force. If we do not
        enforce a right straight away, we have not given it up. These terms, together with the Privacy Policy and Acceptable Use Policy, are the whole
        agreement between us about the service. You may not transfer your rights under them to anyone else without our permission.
      </p>

      <h2>16. Contact</h2>
      <p>{OPERATOR}, {PLACE}. Email <Mail />.</p>
    </Doc>
  )
}

export function Privacy() {
  return (
    <Doc title="Privacy Policy">
      <p>
        This policy explains what personal information ProjecTech collects, why, who sees it, how long we keep it, and your rights. {OPERATOR} of {PLACE} is
        the data controller for the information about people who use ProjecTech, under Kenya's Data Protection Act, 2019. For messages that visitors
        send to a site through its contact form, the site owner decides how the information is used, and we process it on their behalf.
      </p>

      <h2>1. What we collect</h2>
      <ul>
        <li><b>Your account:</b> your name, your email address, and your password in scrambled (hashed) form. We cannot see or recover your password.</li>
        <li><b>Your websites:</b> the text, pictures, designs and settings you create, the names of your sites, and any domain you connect.</li>
        <li><b>Payments:</b> the plan you bought, the amount, the date, how you paid (such as M-Pesa or card) and a payment reference. Your card or M-Pesa details go straight to Paystack, and we never see or store them.</li>
        <li><b>AI requests:</b> what you type into the AI assistant, and a record of how many requests you have made.</li>
        <li><b>Messages sent through your forms:</b> the name, email address, phone number (if the form asks for it), and message that a visitor to your site types in.</li>
        <li><b>Visit counts for your sites:</b> how many times each page is viewed, and the website that sent the visitor. We do not use cookies for this, and we do not store visitors' IP addresses or anything that identifies them.</li>
        <li><b>Safety and technical data:</b> to stop abuse, we briefly count requests coming from an internet address (kept for up to a few hours). Our hosting provider also keeps standard server logs, which include IP addresses.</li>
        <li><b>Emails we send you:</b> that a verification or password-reset email was sent, so that links expire and can be used only once.</li>
      </ul>

      <h2>2. Cookies and similar technology</h2>
      <p>
        We use one cookie, which keeps you signed in. It is essential to the service, so we do not ask for consent to it. Your published websites do not set
        cookies. We do not use advertising or tracking cookies. Websites built with ProjecTech load their fonts from Google Fonts, so a visitor's browser
        contacts Google, which can see that visitor's IP address. Stock photos on some sites come from Pixabay, but we keep our own copy of each one, so a visitor's browser does not contact Pixabay
        to load them.
      </p>

      <h2>3. Why we use it</h2>
      <ul>
        <li>To provide the service: sign you in, save and publish your sites, connect your domain, and deliver visitors' messages to you.</li>
        <li>To send you emails about your account, such as verification and password resets, and important notices about the service.</li>
        <li>To write drafts for you with AI when you ask for them.</li>
        <li>To keep the service safe: stop spam, fraud and abuse, and enforce our terms.</li>
        <li>To meet our legal duties and to deal with complaints and disputes.</li>
      </ul>
      <p>
        We rely on your agreement to our terms (so we can provide the service you asked for), on our legitimate interest in keeping the service secure, and
        on legal obligations. We do not sell your personal information, and we do not use it for advertising or to build profiles about you.
      </p>

      <h2>4. Who we share it with</h2>
      <p>We share information only with the companies that help us run the service, and only what they need:</p>
      <ul>
        <li><b>Cloudflare:</b> hosts the service, stores the database and pictures, and connects domains.</li>
        <li><b>Anthropic:</b> receives what you type into the AI assistant, to write drafts for you.</li>
        <li><b>Resend:</b> delivers the emails we send, so it sees the recipient address and the message.</li>
        <li><b>Google Fonts:</b> serves fonts to visitors of published sites, as described above.</li>
        <li><b>Pixabay:</b> supplies free stock photos. When you build a site with the AI assistant, we send a short description of the photo wanted (such as "fresh bread on a wooden counter"), never your name or account details.</li>
        <li><b>Paystack:</b> processes payments for paid plans. It receives your payment details (such as card or M-Pesa information) directly, and we never see or store them. We receive your payment status, amount and reference.</li>
      </ul>
      <p>
        We may also share information when the law, a court or a public authority requires it, or when it is needed to protect people from serious harm.
        If our business is ever transferred to someone else, your information may be transferred with it, and we will tell you.
      </p>

      <h2>5. Transfers outside Kenya</h2>
      <p>
        Our providers store and process information in other countries. When information leaves Kenya, we rely on providers that apply appropriate
        safeguards, and we share only what is needed.
      </p>

      <h2>6. How long we keep it</h2>
      <ul>
        <li>Your account, sites, pictures and visitor messages: until you delete them or your account.</li>
        <li>When you delete your account, your sites, pictures, messages and connected domains are removed straight away. Copies in our providers' routine backups and logs are removed on their normal schedules.</li>
        <li>Sign-in sessions, email links and abuse counters: removed automatically soon after they expire, usually within days.</li>
        <li>Visit counts and AI usage records: removed after about 13 months.</li>
        <li>Records of payments: kept after you delete your account, for as long as tax and accounting law requires, and no longer linked to your account.</li>
      </ul>

      <h2>7. Your rights</h2>
      <p>Under the Data Protection Act you have the right to:</p>
      <ul>
        <li>be told how your information is used, and ask for a copy of it;</li>
        <li>ask us to correct information that is wrong or incomplete (you can also edit your details in the app);</li>
        <li>ask us to delete your information (you can delete your account yourself on the Account page);</li>
        <li>object to some uses of your information, or ask us to restrict them; and</li>
        <li>withdraw your agreement where we rely on it.</li>
      </ul>
      <p>
        To use a right, email <Mail />. We will reply within 30 days. If you are not happy with our answer, you can complain to the Office of the Data
        Protection Commissioner of Kenya.
      </p>

      <h2>8. Visitors to websites built with ProjecTech</h2>
      <p>
        If you reached this page because you used a form on someone's website, that site's owner is responsible for what they do with your message. Contact
        them to ask about it. If you are worried about a site, you can report it to us at <Mail />.
      </p>

      <h2>9. Security</h2>
      <p>
        Connections to the service are encrypted. Passwords are stored only in hashed form. Access to data is limited, and unusual activity is
        limited by automatic safeguards. No online service is completely secure. If a breach happens that is likely to harm you, we will tell you and the
        authorities as the law requires.
      </p>

      <h2>10. Children</h2>
      <p>
        ProjecTech is for people aged 18 and over. We do not knowingly collect information from children. If you think a child has given us information,
        email <Mail /> and we will delete it.
      </p>

      <h2>11. Changes to this policy</h2>
      <p>
        We may update this policy. For important changes, we will tell you by email or in the app before they take effect. The date at the top shows when it
        was last changed.
      </p>

      <h2>12. Contact</h2>
      <p>{OPERATOR}, {PLACE}. Email <Mail />.</p>
    </Doc>
  )
}

export function AcceptableUse() {
  return (
    <Doc title="Acceptable Use Policy">
      <p>
        ProjecTech is for honest businesses, creators and organisations. To keep it safe for everyone, including the people who visit your site, you must
        not use it for any of the following. This policy is part of our <Link to="/terms">Terms of Service</Link>.
      </p>

      <h2>What is not allowed</h2>
      <ul>
        <li><b>Fraud and impersonation:</b> pretending to be a bank, mobile-money service, government office, shop, or any other person or company, or collecting passwords, card numbers, PINs or M-Pesa details by deception (phishing).</li>
        <li><b>Scams:</b> fake shops, fake jobs or loans, investment or "double your money" schemes, advance-fee requests, fake giveaways, and pyramid schemes.</li>
        <li><b>Illegal content and activity:</b> anything that is illegal in Kenya or where you live, including child sexual abuse material (which we report to the authorities), illegal goods or services, and content that promotes terrorism.</li>
        <li><b>Harm to people:</b> threats, harassment, hate speech, content that encourages violence or self-harm, and sharing private information or intimate images of people without their consent.</li>
        <li><b>Malware and abuse of the service:</b> viruses, hidden downloads, attempts to break into or overload the service, scraping, or creating many accounts to get around limits.</li>
        <li><b>Other people's rights:</b> using pictures, text, logos or names that you have no right to use, or copying another business's website.</li>
        <li><b>Unwanted messages:</b> using a form, an email address, or the service to send spam, or collecting people's details without telling them how they will be used.</li>
        <li><b>Misleading content:</b> false claims about products, prices, qualifications or health, or content made to look like it comes from someone else.</li>
      </ul>

      <h2 id="report">Report a site or an account</h2>
      <p>
        If you see a website built with ProjecTech that breaks these rules, email <Mail /> with the web address and a short description of the problem.
        Reports about phishing, scams, illegal content and risks to people are looked at first. If you are in immediate danger, contact the police first.
      </p>

      <h2>What we do</h2>
      <p>
        We review reports, and we may remove content, switch off a website, or suspend an account without notice when the risk to others is serious.
        For lesser breaches we will usually warn you first. We may give information to the police or other authorities where the law allows or requires
        it. Repeated or serious breaches mean the account is closed for good.
      </p>
    </Doc>
  )
}
