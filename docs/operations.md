# Running ProjecTech: day-to-day guide

All commands run from `apps/api`. Add `--remote` to act on the live database, or `--local` for your own machine.

## Switch off an abusive account (phishing, scams, illegal content)

Their sites stop being served at once (visitors see "Page not found"), their pictures stop loading, forms stop working, and they
cannot use the app. Nothing is deleted, so you can switch them back on.

```
npx wrangler d1 execute projectech-db --remote --command "UPDATE users SET suspended = 1 WHERE email = 'person@example.com'"
```

Find who owns a reported address (`shop` in `shop.projectech.dev`, or a custom domain):

```
npx wrangler d1 execute projectech-db --remote --command "SELECT u.email, s.name, s.subdomain FROM sites s JOIN users u ON u.id = s.user_id WHERE s.subdomain = 'shop'"
npx wrangler d1 execute projectech-db --remote --command "SELECT u.email, d.hostname FROM domains d JOIN sites s ON s.id = d.site_id JOIN users u ON u.id = s.user_id WHERE d.hostname = 'www.example.com'"
```

Switch back on: set `suspended = 0`. To remove the account for good, the person can delete it themselves under Account.

## Look at what is happening

```
npx wrangler tail            # live log of the deployed Worker (errors, daily clean-up, failed emails)
npx wrangler d1 execute projectech-db --remote --command "SELECT COUNT(*) AS users FROM users"
```

Watch for the error code **1102** ("Worker exceeded CPU time"). It means a request used more processor time than the free
plan allows. Publishing a site of 30 pages worked in testing, but if 1102 shows up, the Workers Paid plan ($5 a month) removes the limit.

## Things that run by themselves

- **Every day at 03:17 UTC**: removes expired sessions and email links, old rate-limit counters, visit counts older than
  400 days, AI usage records older than 400 days, and domains that were added but never set up for 7 days.
- **Visit counts** are saved in batches every 15 seconds to protect the free database's 100,000 writes a day.

## Free-plan ceilings to keep an eye on

| What | Free allowance | What uses it |
| --- | --- | --- |
| Worker requests | 100,000 a day | Every page view of every published site, plus all app/API calls |
| D1 writes | 100,000 a day | Saves, logins, form messages, visit counts, rate limits |
| D1 reads | 5 million a day | Every page view reads a few rows |
| R2 storage | 10 GB | Customers' pictures |
| Custom domains | first 100 free | The app stops at 90 on purpose (`DOMAINS_GLOBAL_CAP`) |
| AI | your Anthropic credit | Capped at 300 requests a day for everyone (`AI_DAILY_CAP`) |

When the Worker request count gets near the limit, move to the Workers Paid plan.

## Give someone a paid plan without paying

For testers, friends or a goodwill gesture. The plan shows on their Plans page and ends on the date you set. Change `starter` to `pro`
and the number of days (here 30) as you like. The reminder and "plan ended" emails work for these too.

```
npx wrangler d1 execute projectech-db --remote --command "UPDATE users SET plan = 'starter', plan_expires_at = unixepoch() + 30*86400 WHERE email = 'person@example.com'"
```

Leave `plan_expires_at` empty (`SET plan = 'pro', plan_expires_at = NULL`) for a plan that never ends. Take it away with `SET plan = 'free', plan_expires_at = NULL`.

## Payments

- Payments are in the table `payments` (status `success` is paid). Look one up by the reference the person quotes:
  `npx wrangler d1 execute projectech-db --remote --command "SELECT * FROM payments WHERE reference = 'pt_...'"`
- A payment stuck on `pending` after the person says they paid: ask them to open the Plans page and press the payment's return link again,
  or check it in the Paystack dashboard. The webhook normally fixes it by itself within a minute.
- Refunds are done in the Paystack dashboard. After a refund, take the plan away by hand with the command above.
- The Plans page shows a blue "Test payments" notice when the live site is using a Paystack **test** key. In that mode **anyone** who uses
  Paystack's test card gets a paid plan for nothing, so only use it while trusted testers are on the site.

## Deploying

`npm run deploy` from the project folder builds the website and the Worker together and publishes them. The website is served by the
same Worker as the API, so one deploy updates both. Published sites keep working during a deploy. See `docs/launch-checklist.md`.

## Tests

- `npm test` runs the unit and API tests (fast, no browser).
- `npm run e2e` runs the real-browser tests (Chrome): the whole sign-up, build, publish, visitor and delete journey, plus
  accessibility scans of every main screen. It starts the local servers itself and cleans up the test accounts it makes.
