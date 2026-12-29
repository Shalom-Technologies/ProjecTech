// Free (no AI): turns the sites made by variety-sheet.mjs into pages, a contact sheet, and a "how alike are they" score.
// Compares: OLD (one-shot) and V1 (page-shape recipes) from compare-results/variety, and V2 (the AI plans the sections) from variety-v2.
//   npx vite-node scripts/variety-render.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { renderDocument } from '../../../packages/renderer/src/document.jsx'
import { DEFAULT_STYLE, STYLE_OPTIONS } from '@sitebuilder/schema'

const DIR = 'compare-results/variety-v2'
const load = (dir) => readdirSync(dir).filter((f) => f.endsWith('.json') && !['index.json', 'report.json'].includes(f)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')))
const v1 = Object.fromEntries(load('compare-results/variety').map((i) => [i.name, i]))
const items = load(DIR).map((i) => ({ ...i, old: v1[i.name]?.old, v1: v1[i.name]?.new }))
const common = items.filter((i) => i.old && i.v1 && i.new) // the 12 businesses all three flows built
const prevDir = 'compare-results/variety-v2a'
const prev = existsSync(prevDir) ? Object.fromEntries(load(prevDir).map((i) => [i.name, i.new])) : {}

const hue = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  if (!d) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
const fingerprint = (site) => {
  const secs = site.pages[0].sections
  const types = secs.map((s) => s.type)
  const bigrams = new Set(types.slice(1).map((t, i) => `${types[i]}>${t}`))
  const variants = secs.map((s) => s.props.variant || '').filter(Boolean)
  return { types: new Set(types), bigrams, count: secs.length, style: { ...DEFAULT_STYLE, ...site.theme.style }, font: site.theme.fonts.heading, hue: hue(site.theme.colors.primary), bg: site.theme.colors.background, variants }
}
const jaccard = (a, b) => { const i = [...a].filter((x) => b.has(x)).length; const u = new Set([...a, ...b]).size; return u ? i / u : 1 }
// 0 = nothing alike, 1 = the same site in different words. Mixes page shape (40%), style settings (30%), fonts (15%) and colour (15%).
function similarity(x, y) {
  const shape = 0.5 * jaccard(x.types, y.types) + 0.5 * jaccard(x.bigrams, y.bigrams)
  const keys = Object.keys(STYLE_OPTIONS)
  const style = keys.filter((k) => x.style[k] === y.style[k]).length / keys.length
  const font = x.font === y.font ? 1 : 0
  const dh = Math.abs(x.hue - y.hue); const colour = Math.min(dh, 360 - dh) < 30 && x.bg === y.bg ? 1 : Math.min(dh, 360 - dh) < 30 ? 0.6 : 0
  return 0.4 * shape + 0.3 * style + 0.15 * font + 0.15 * colour
}
function meanSimilarity(sites) {
  const f = sites.map(fingerprint)
  let sum = 0, n = 0
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { sum += similarity(f[i], f[j]); n++ }
  return { mean: sum / n, n: f.length }
}
const sets = { old: common.map((i) => i.old), v1: common.map((i) => i.v1), v2a: common.map((i) => prev[i.name]).filter(Boolean), v2: common.map((i) => i.new) }
const allV2 = items.map((i) => i.new).filter(Boolean)
const presence = (sites, type) => sites.filter((x) => x.pages[0].sections.some((s) => s.type === type)).length
const types = (sites) => new Set(sites.flatMap((x) => x.pages[0].sections.map((s) => s.type)))
const stat = (sites) => ({
  sites: sites.length,
  sameness: +meanSimilarity(sites).mean.toFixed(3),
  distinctStyleSettings: distinct(sites, (s) => JSON.stringify(s.theme.style || '')),
  distinctHeadingFonts: distinct(sites, (s) => s.theme.fonts.heading),
  distinctOpeningSections: distinct(sites, (s) => s.pages[0].sections[0].type),
  distinctFirstThree: distinct(sites, (s) => s.pages[0].sections.slice(0, 3).map((x) => x.type).join('>')),
  distinctSectionTypesUsed: types(sites).size,
  sectionCount: `${Math.min(...sites.map((s) => s.pages[0].sections.length))}-${Math.max(...sites.map((s) => s.pages[0].sections.length))}`,
  withSteps: presence(sites, 'steps'), withCta: presence(sites, 'cta'), withContact: presence(sites, 'contact'), withFooter: presence(sites, 'footer'),
  withRowsOrStats: presence(sites, 'rows') + presence(sites, 'stats') - sites.filter((x) => x.pages[0].sections.some((s) => s.type === 'rows') && x.pages[0].sections.some((s) => s.type === 'stats')).length,
  usesRowsBlock: sites.filter((x) => x.pages[0].sections.some((s) => s.blocks.some((b) => b.type === 'rows'))).length,
})
function distinct(sites, pick) { return new Set(sites.map(pick)).size }
const report = { sameBusinesses: common.length, old: stat(sets.old), v1: stat(sets.v1), v2a: stat(sets.v2a), v2: stat(sets.v2), v2AllBusinesses: stat(allV2) }
console.log(JSON.stringify(report, null, 1))
writeFileSync(`${DIR}/report.json`, JSON.stringify(report, null, 2))

const browser = await chromium.launch({ channel: 'chrome' })
const shot = async (site, file) => {
  const html = renderDocument({ site, page: site.pages[0], origin: 'https://x.test' })
  writeFileSync(`${DIR}/${file}.html`, typeof html === 'string' ? html : html.html)
  const p = await browser.newPage({ viewport: { width: 1000, height: 1500 } })
  await p.goto(pathToFileURL(path.resolve(`${DIR}/${file}.html`)).href)
  await p.waitForTimeout(300)
  await p.screenshot({ path: `${DIR}/${file}.png`, fullPage: false })
  await p.close()
}
const rows = []
for (const it of items) {
  const slug = it.name.replace(/\W+/g, '-')
  const cells = []
  for (const [label, site] of [['OLD', it.old], ['V1', it.v1], ['V2', it.new]]) {
    if (!site) { cells.push(`<figure><i>${label}: none</i></figure>`); continue }
    await shot(site, `${slug}-${label.toLowerCase()}`)
    cells.push(`<figure><img src="${slug}-${label.toLowerCase()}.png"><figcaption>${label}: ${site.pages[0].sections.map((x) => x.type).join(' > ')}</figcaption></figure>`)
  }
  rows.push(`<section><h3>${it.name}${it.plan ? ` <small>plan: ${it.plan.sections.map((x) => x.name).join(' / ')}</small>` : ''}</h3><div>${cells.join('')}</div></section>`)
}
writeFileSync(`${DIR}/sheet.html`, `<!doctype html><meta charset=utf-8><style>body{font:14px system-ui;margin:12px;background:#222;color:#eee}section{margin-bottom:18px}h3{margin:0 0 6px}small{opacity:.6;font-weight:400}div{display:flex;gap:10px}figure{margin:0;width:320px}img{width:320px;border:1px solid #555;display:block}figcaption{font-size:10px;opacity:.65;line-height:1.3}</style>${rows.join('')}`)
await browser.close()
console.log('contact sheet: ' + DIR + '/sheet.html')
