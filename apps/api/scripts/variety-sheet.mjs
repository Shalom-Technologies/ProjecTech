// Builds businesses with the current flow, to see whether sites really differ from one another:
//   interview -> three concepts -> PLAN (the AI decides the sections itself) -> build with the chosen concept.
// The first 12 businesses are the same ones used for the earlier OLD (one-shot) and v1 (page-shape recipes) results in
// compare-results/variety, so variety-render.mjs can put all three side by side. Results go to compare-results/variety-v2.
// This spends real money on the Anthropic API. Every call is metered, and the running total is kept in
// compare-results/variety-spend.json so that repeated runs share one budget. It stops before the cap is passed.
//   node scripts/variety-sheet.mjs            (budget: 1.00 USD in total, the hard maximum)
//   node scripts/variety-sheet.mjs 0.5        (a smaller budget)
// Then free, no AI: npx vite-node scripts/variety-render.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { buildAiSite } from '@sitebuilder/schema'
import { ask, generateSystem, generateUser, GENERATE_MAX_TOKENS } from '../src/lib/ai.js'
import {
  interviewSystem, interviewUser, parseInterview, conceptsSystem, conceptsUser, parseConcepts, makeSeeds, buildExtra, conceptDirection,
  planSystem, planUser, parsePlan, planText, openingOf,
} from '../src/lib/design.js'
import { extractJson } from '@sitebuilder/schema'

const MODEL = 'claude-haiku-5-5'
const PRICE = { in: 0.1, out: 0.5 } // USD per million tokens (Haiku 5.5, prompts up to 100K tokens)
const HARD_MAX = 1.0
const cap = Math.min(HARD_MAX, Number(process.argv[2]) || HARD_MAX)
const LEDGER = 'compare-results/variety-spend.json'
const OUT = 'compare-results/variety-v2' // (an earlier planning round without a binding plan is kept in variety-v2a)

const PROMPTS = [
  ['Mama Njeri Salon', 'A hair salon in Eastlands, Nairobi. We do braids, weaves, relaxers and kids hair. Walk-ins welcome, bookings on WhatsApp.'],
  ['Kahawa Corner', 'A small cafe in Westlands serving Kenyan coffee, mandazi, breakfast and lunch. Free wifi. Open every day.'],
  ['Baraka Plumbing', 'Plumbing and water tank installation across Kiambu and Nairobi. Emergency repairs, 24 hours. Call or WhatsApp for a quote.'],
  ['Safari Wheels', 'Car hire and airport transfers in Mombasa. Saloon cars, vans and safari vehicles, with or without a driver.'],
  ['Zawadi Gifts', 'An online gift shop in Nakuru selling handmade beaded jewellery, baskets and kitenge items. Orders by WhatsApp, delivery countrywide.'],
  ['Dr. Achieng Dental', 'A family dental clinic in Kisumu. Check-ups, fillings, braces, whitening. Insurance accepted.'],
  ['Jenga Builders', 'Residential construction and renovation in Thika. House plans, building, tiling and roofing.'],
  ['Mwangaza Tuition', 'After-school tuition for primary and high school students in Eldoret. Maths, English and sciences. Small classes.'],
  ['Pwani Fresh Fish', 'Fresh fish and seafood supplier in Malindi for hotels and homes. Daily deliveries.'],
  ['Lulu Photography', 'A wedding and events photographer in Nairobi. Packages for weddings, graduations and family shoots.'],
  ['Grace Chapel', 'A community church in Kakamega. Sunday services, youth group, a weekly food drive and a choir.'],
  ['Shamba Fresh Farm', 'A family farm near Nyeri selling vegetables, eggs and milk, with weekly delivery boxes to Nairobi.'],
  // extra business types, only in this round
  ['Fundi Fix Tailors', 'A tailoring shop in Githurimai making school uniforms, suits and kitenge dresses. Alterations while you wait.'],
  ['Wanjiru Law Chambers', 'An advocate in Nairobi CBD handling land disputes, succession, contracts and small business registration.'],
  ['Mkulima Hope Initiative', 'A youth group in Kitale training young farmers, running a seed bank, and raising funds for school fees.'],
  ['Moto Moto Grill', 'A nyama choma restaurant on Ngong Road. Goat, beef, ugali, kachumbari. Weekend live music and bookings for parties.'],
  ['Boda Safe Riders', 'A boda boda and parcel delivery service in Kisumu. Fixed prices by zone, trained riders, helmets provided.'],
  ['Tumaini Dispensary', 'A small private clinic in Embu: general consultations, lab tests, antenatal care, child immunisation. Open 7am to 9pm.'],
]

const key = process.env.ANTHROPIC_API_KEY || (existsSync('.dev.vars') && /^ANTHROPIC_API_KEY=(.+)$/m.exec(readFileSync('.dev.vars', 'utf8'))?.[1]?.trim())
if (!key) { console.error('Put ANTHROPIC_API_KEY in apps/api/.dev.vars first.'); process.exit(1) }
const env = { ANTHROPIC_API_KEY: key }
mkdirSync(OUT, { recursive: true })
const ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : { spent: 0, calls: 0 }
const save = () => writeFileSync(LEDGER, JSON.stringify(ledger, null, 2))

class OverBudget extends Error {}
// One metered request. Refuses to start if the worst case for this request could take the total past the cap.
async function call(kind, system, user, maxTokens) {
  const worst = ((system.length + user.length) / 3 * 1.3 * PRICE.in + maxTokens * PRICE.out) / 1e6
  if (ledger.spent + worst > cap) throw new OverBudget(`stopping: ${ledger.spent.toFixed(4)} spent, and the next request could cost up to ${worst.toFixed(4)}, over the ${cap.toFixed(2)} cap`)
  const out = await ask(env, { kind, model: MODEL, system, user, maxTokens })
  const u = out.usage || {}
  const cost = (((u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 0.25) * PRICE.in + (u.output_tokens || 0) * PRICE.out) / 1e6 + ((u.cache_read_input_tokens || 0) * PRICE.in * 0.1) / 1e6
  ledger.spent += cost
  ledger.calls++
  save()
  const json = extractJson(out.text)
  if (!json) { writeFileSync(`${OUT}/raw-failure-${ledger.calls}.txt`, `${out.text.length} chars\n\n${out.text}`); console.log(`  (could not read the answer: ${out.text.length} chars, saved as raw-failure-${ledger.calls}.txt)`) }
  return { json, cost }
}

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const recent = [] // looks already built in this run, newest first: what the real server would remember
const index = []
console.log(`budget ${cap.toFixed(2)} USD, already spent ${ledger.spent.toFixed(4)} in earlier runs`)

try {
  for (const [name, about] of PROMPTS) {
    if (existsSync(`${OUT}/${name.replace(/\W+/g, '-')}.json`)) { console.log(`${name}: done earlier, skipped`); index.push(name); continue }
    const item = { name, about }
    const before = ledger.spent
    try {
      const iv = parseInterview((await call('interview', interviewSystem(), interviewUser(name, about), 2500)).json)
      item.questions = iv.questions.map((q) => q.text)
      // chips are picked as an owner would; open questions are left empty so test wording cannot leak into the copy
      const answers = iv.questions.map((q, i) => ({ q: q.text, a: q.options.length ? q.options[(hash(name) + i) % q.options.length] : '' })).filter((x) => x.a)
      const seeds = makeSeeds(recent)
      const concepts = parseConcepts((await call('concepts', conceptsSystem(), conceptsUser({ name, description: about, answers, brandColor: '', seeds, recent }), 3000)).json, seeds)
      const concept = concepts[hash(name) % 3]
      let plan = ''
      try {
        const p = parsePlan((await call('plan', planSystem(), planUser({ name, description: about, answers, concept, recentOpenings: recent.map((r) => r.opening) }), 2500)).json)
        item.plan = p
        plan = planText(p)
      } catch (e) { if (e instanceof OverBudget) throw e; item.planError = e.message }
      const { json } = await call('generate', generateSystem(), generateUser(name, about, conceptDirection(concept), buildExtra({ answers, concept }) + plan), GENERATE_MAX_TOKENS)
      item.new = buildAiSite(json, name, concept, item.plan ? Math.max(2, item.plan.sections.length - 3) : 1)
      item.concept = { name: concept.name, kit: concept.style.kit }
      recent.unshift({ kit: concept.style.kit, opening: openingOf(item.new), heading_font: concept.fonts.heading, primary_color: concept.colors.primary })
    } catch (e) { if (e instanceof OverBudget) throw e; item.newError = e.message }
    const mid = before
    item.cost = { new: +(ledger.spent - mid).toFixed(4) }
    writeFileSync(`${OUT}/${name.replace(/\W+/g, '-')}.json`, JSON.stringify(item))
    index.push(name)
    console.log(`${name}: ${item.new ? item.new.pages[0].sections.length + ' sections' : 'FAILED ' + item.newError}${item.planError ? ' (plan failed: ' + item.planError + ')' : ''} ($${item.cost.new}) | total $${ledger.spent.toFixed(4)}`)
  }
} catch (e) {
  if (!(e instanceof OverBudget)) throw e
  console.log(e.message)
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(index))
console.log(`\ntotal spent so far: $${ledger.spent.toFixed(4)} of $${cap.toFixed(2)} (${ledger.calls} requests)`)
