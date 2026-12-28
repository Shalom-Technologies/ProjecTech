// Builds the same sample sites with two Claude models and prints a side-by-side summary, so you can
// choose which model builds sites. This spends real money (about 1 to 2 US dollars for 10 prompts).
//   node scripts/compare-models.mjs                       (compares Sonnet 5.6 with Haiku 5.5)
//   node scripts/compare-models.mjs claude-sonnet-5-6 claude-haiku-5-5
// Then, with `npm run dev:web` running, open http://localhost:5173/dev/compare to see the sites side by side.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { extractJson, buildAiSite } from '@sitebuilder/schema'
import { generateSystem, generateUser, GENERATE_MAX_TOKENS } from '../src/lib/ai.js'

const PRICE = { 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-6': [4, 20] } // USD per million tokens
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
]

const key = process.env.ANTHROPIC_API_KEY || (existsSync('.dev.vars') && /^ANTHROPIC_API_KEY=(.+)$/m.exec(readFileSync('.dev.vars', 'utf8'))?.[1]?.trim())
if (!key) { console.error('Put ANTHROPIC_API_KEY in apps/api/.dev.vars first.'); process.exit(1) }
const models = process.argv.slice(2).length ? process.argv.slice(2) : ['claude-sonnet-5-6', 'claude-haiku-5-5']
const client = new Anthropic({ apiKey: key, timeout: 180_000, maxRetries: 1 })
mkdirSync('compare-results', { recursive: true })

const index = { models, items: [] }
const summary = {}
for (const model of models) summary[model] = { ok: 0, sections: 0, seconds: 0, input: 0, output: 0 }
for (const [name, about] of PROMPTS) {
  const item = { name, about, slug: name.replace(/\W+/g, '-'), results: {} }
  index.items.push(item)
  for (const model of models) {
    const t0 = Date.now()
    const s = summary[model]
    try {
      const res = await client.messages.create({
        model, max_tokens: GENERATE_MAX_TOKENS, output_config: { effort: 'medium' },
        system: [{ type: 'text', text: generateSystem(), cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: generateUser(name, about) }],
      })
      s.input += res.usage.input_tokens + (res.usage.cache_read_input_tokens || 0) + (res.usage.cache_creation_input_tokens || 0)
      s.output += res.usage.output_tokens
      const site = buildAiSite(extractJson(res.content.filter((b) => b.type === 'text').map((b) => b.text).join('')), name)
      s.ok++
      s.sections += site.pages[0].sections.length
      const file = `${model}__${item.slug}.json`
      writeFileSync(`compare-results/${file}`, JSON.stringify(site, null, 2))
      const [pi, po] = PRICE[model] || [0, 0]
      item.results[model] = { file, tokensIn: res.usage.input_tokens, tokensOut: res.usage.output_tokens, cost: (res.usage.input_tokens * pi + res.usage.output_tokens * po) / 1e6, seconds: (Date.now() - t0) / 1000 }
      const hero = site.pages[0].sections.find((x) => x.blocks.some((b) => b.type === 'heading'))?.blocks.find((b) => b.type === 'heading')?.props.text
      console.log(`${model.padEnd(18)} ${name.padEnd(20)} ok  ${site.pages[0].sections.length} sections  headline: ${hero}`)
    } catch (e) {
      item.results[model] = { error: e.message }
      console.log(`${model.padEnd(18)} ${name.padEnd(20)} FAILED: ${e.message}`)
    }
    s.seconds += (Date.now() - t0) / 1000
  }
}
writeFileSync('compare-results/index.json', JSON.stringify(index, null, 2))
console.log('\nSummary (per site):')
for (const [model, s] of Object.entries(summary)) {
  const [pi, po] = PRICE[model] || [0, 0]
  const cost = (s.input * pi + s.output * po) / 1e6
  console.log(`${model}: valid ${s.ok}/${PROMPTS.length}, avg ${(s.seconds / PROMPTS.length).toFixed(0)}s, avg ${(s.sections / Math.max(1, s.ok)).toFixed(1)} sections, about $${(cost / PROMPTS.length).toFixed(3)} per site`)
}
console.log('\nTo see them side by side: run `npm run dev:web` and open http://localhost:5173/dev/compare')
