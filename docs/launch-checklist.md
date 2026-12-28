# Launch checklist

Tick these off in order. Anything marked **you** is something only the owner of the accounts can do.

## 1. Put the site on projectech.dev
- [ ] **you** Cloudflare dashboard, projectech.dev, DNS, Add record: type **A**, name **@**, IPv4 **192.0.2.1**, **Proxied** (orange cloud).
      (`192.0.2.1` goes nowhere on purpose. The Worker route `*/*` catches the traffic before it would.)
- [ ] Open https://projectech.dev and https://www.projectech.dev (the second should jump to the first).
- [ ] Run the browser tests against the live site: `E2E_BASE_URL=https://projectech.dev E2E_REMOTE=1 npm run e2e`

## 2. Real emails (sign-up verification and password resets)
- [ ] **you** Create a free account at resend.com and add the domain **projectech.dev**. Resend shows a few DNS records (SPF, DKIM, and a return path);
      add them in Cloudflare DNS exactly as shown, then press Verify.
- [ ] **you** Create an API key in Resend (sending access only) and store it yourself. Never paste it into a chat:
      `cd apps/api` then `npx wrangler secret put RESEND_API_KEY`
- [ ] Sign up with a real address on the live site and check that the verification email arrives and its link works.

## 3. Abuse protection (Cloudflare dashboard)

Do these in the Cloudflare dashboard with `projectech.dev` selected. Menus move around now and then, so if a name differs slightly use the search box at the top.

**3a. One address for everything: Email Routing**
1. Open **Email** (or **Compute > Email Service**), then **Email Routing**, and press **Get started** or **Enable Email Routing**.
2. If it says "Existing non-Cloudflare MX records conflict", open **DNS > Records**, find the old **MX** record named `projectech.dev` (value `receive-euw1.forge.rmta.net`), delete it, and try again.
   Cloudflare then lists DNS records it will add (some MX records and a TXT record for SPF). Choose **Add records and enable**.
3. Under **Destination addresses**, add the inbox you really read, then open the email Cloudflare sends there and click **Verify email address**.
4. Under **Routing rules**, press **Create address**: custom address `support`, action **Send to an email**, destination the address you just verified.
5. Test it by sending an email to `support@projectech.dev` from another account.

**3b. A flood guard on sign-in: one rate-limiting rule**
The free plan allows one rule, and it can only count over 10 seconds, so this is a shield against floods, not the main protection. The app already limits attempts per email and per address.
1. Open **Security**, then **Security rules** (older menus: **Security > WAF > Rate limiting rules**). Press **Create rule**, then **Rate limiting rule**.
2. Name: `Sign-in flood guard`.
3. If incoming requests match: **URI Path**, operator **starts with**, value `/api/auth/`.
4. Same characteristics: **IP**. Requests: **30**. Period: **10 seconds**.
5. Action: **Block**, duration **10 seconds** (the free plan's only option).
6. Press **Deploy**. Many phone customers in Kenya share one address, so keep the number at 30 or above.

**3c. Bot Fight Mode**
1. Open **Security > Settings**, filter by **Bot traffic** (or open **Security > Bots**), and switch **Bot Fight Mode** on.
2. Afterwards, run the browser tests against the live site (section 1) and watch the hourly uptime check. If either starts failing with a 403 or a challenge page, switch it off again.

## 4. Tidy the Cloudflare account
- [ ] **you** Open **Analytics & Logs > Web analytics** (or **Web Analytics** in the left menu). If `projectech.dev` is listed with automatic setup on, open it and choose **Disable** or **Delete**.
      The Worker already stops Cloudflare adding its script to pages, so this only removes a leftover.

## 5. Legal pages
- [x] Terms, Privacy and Acceptable Use are written (`apps/web/src/pages/Legal.jsx`), with the operator and contact address near the top of the file.
- [ ] **you** Have a Kenyan lawyer read them. (ODPC registration: your lawyer says it is not needed until the business passes a certain net income. Revisit if it does.)
- [x] Paystack is named in the Privacy Policy. When paid plans open, check the refund wording in the Terms.

## 6. Automatic deploys (optional, needs GitHub)
- [ ] **you** In GitHub, repository Settings, Secrets and variables, Actions: add `CLOUDFLARE_API_TOKEN` (permissions: Workers Scripts Edit, D1 Edit, Workers KV Storage Edit, Workers R2 Storage Edit, Zone Workers Routes Edit)
      and `CLOUDFLARE_ACCOUNT_ID` (`350f858749820c188354265f7169d2a0`).
- [ ] Merge to `main`. The CI workflow tests, builds, applies database changes and deploys. A second workflow checks every hour that the site answers.

## 7. Still to build
- [ ] Paid plans (Paystack). Until then the Plans page lets nobody pay, and the Starter and Pro limits can only be tried with the test switch.
- [ ] Revisit how different the AI-generated sites look from each other.

## Deploying by hand
```
npm run deploy
```
builds the website, rebuilds the shared styles and deploys the Worker with the website inside it. Database changes are separate:
`cd apps/api` then `npx wrangler d1 migrations apply projectech-db --remote`.
