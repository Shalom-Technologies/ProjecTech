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

## Deploying

`npm run deploy` from the project folder builds the website and the Worker together and publishes them. The website is served by the
same Worker as the API, so one deploy updates both. Published sites keep working during a deploy. See `docs/launch-checklist.md`.

## Tests

- `npm test` runs the unit and API tests (fast, no browser).
- `npm run e2e` runs the real-browser tests (Chrome): the whole sign-up, build, publish, visitor and delete journey, plus
  accessibility scans of every main screen. It starts the local servers itself and cleans up the test accounts it makes.
