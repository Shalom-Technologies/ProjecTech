import { blockTypes, sectionPresets, sectionDefaults, sectionPropsSchema, createBlock } from './blocks.js'
import { themePresets } from './themes.js'
import { FONT_NAMES } from './fonts.js'
import { siteSchema, createBlankSite } from './index.js'
import { chooseVariants } from './style.js'
import { harmonise } from './rhythm.js'

// Helpers for AI-written sites. The model only ever returns a plain JSON description; everything it
// says is checked and rebuilt here, so a bad or hostile answer can never put anything unsafe in a site.

export const AI_LIMITS = { sections: 14, blocksPerSection: 12, prompt: 1500 }

// Pulls the first JSON object out of a model reply (it may be wrapped in a code fence or a sentence).
export function extractJson(text) {
  const s = String(text || '')
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fence ? fence[1] : s
  const start = body.indexOf('{')
  if (start === -1) return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < body.length; i++) {
    const ch = body[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
    } else if (ch === '"') inStr = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) {
      try { return JSON.parse(body.slice(start, i + 1)) } catch { return null }
    }
  }
  return null
}

// A description of every block and section the model may use, built from the real definitions
// so it can never drift from what the editor supports.
export function describeCatalog() {
  const blocks = Object.entries(blockTypes)
    .map(([type, def]) => `- ${type} (${def.label}): ${JSON.stringify(def.defaults)}`)
    .join('\n')
  const sections = Object.entries(sectionPresets)
    .map(([id, p]) => `- ${id} (${p.label}, ${p.group}): usual props ${JSON.stringify(p.props)}`)
    .join('\n')
  const themes = Object.entries(themePresets).map(([id, t]) => `- ${id}: ${t.label}, heading font ${t.fonts.heading}, main colour ${t.colors.primary}`).join('\n')
  return { blocks, sections, themes }
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)

// Contrast (WCAG): 1 is no contrast, 21 is black on white. Used so a bold palette can never make text unreadable.
const HEX = /^#[0-9a-fA-F]{6}$/
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
// The brand colour, made readable as small text on `bg`: kept as it is when it already is, otherwise mixed toward `text`
// a little at a time until it is. (The palette check only guarantees the brand colour stands out from the background,
// which is enough for a button but not for small text.)
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
export function readableAccent(primary, bg, text, min = 4.5) {
  if (!HEX.test(primary) || !HEX.test(bg) || contrast(primary, bg) >= min) return primary
  const target = HEX.test(text) && contrast(text, bg) >= min ? text : contrast('#ffffff', bg) >= contrast('#111827', bg) ? '#ffffff' : '#111827'
  for (let t = 0.1; t < 1; t += 0.1) { const c = mix(primary, target, t); if (contrast(c, bg) >= min) return c }
  return target
}
const readableOn = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#111827') ? '#ffffff' : '#111827')

// Takes the model's own colours and fonts if they are safe, otherwise keeps the preset's.
export function chooseTheme(spec) {
  const preset = themePresets[spec.theme] || themePresets.ocean
  const colors = { ...preset.colors }
  const asked = isObj(spec.colors) ? spec.colors : {}
  for (const k of ['primary', 'background', 'text']) if (typeof asked[k] === 'string' && HEX.test(asked[k])) colors[k] = asked[k].toLowerCase()
  // Body text must be easy to read, and buttons (white text on the main colour) must be too.
  if (contrast(colors.background, colors.text) < 4.5) { colors.background = preset.colors.background; colors.text = preset.colors.text }
  if (contrast(colors.primary, '#ffffff') < 3 || contrast(colors.primary, colors.background) < 1.8) colors.primary = preset.colors.primary
  const fonts = { ...preset.fonts }
  const wanted = isObj(spec.fonts) ? spec.fonts : {}
  for (const k of ['heading', 'body']) if (FONT_NAMES.includes(wanted[k])) fonts[k] = wanted[k]
  return { colors, fonts }
}

function cleanBlock(raw, allowedSrc) {
  if (!isObj(raw)) return null
  const def = blockTypes[raw.type]
  if (!def) return null
  let props = { ...def.defaults, ...(isObj(raw.props) ? raw.props : {}) }
  // The model has no pictures to point at. Only keep an image address that was already on the page.
  if ('src' in props) props.src = allowedSrc.has(props.src) ? props.src : ''
  if ('creditName' in props && !props.src) { props.creditName = ''; props.creditUrl = '' }
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = def.schema.safeParse(props)
    if (r.success) return createBlock(raw.type, r.data)
    // Reset only the fields that failed and try again.
    const bad = new Set(r.error.issues.map((i) => i.path[0]).filter((k) => typeof k === 'string'))
    if (!bad.size) return null
    props = { ...props, ...Object.fromEntries([...bad].map((k) => [k, def.defaults[k]])) }
  }
  return null
}

// Turns one section from the model into a valid section, or null if nothing usable is left.
export function cleanSection(raw, { allowedSrc = new Set(), keepId, colors = { primary: '#2563eb', background: '#ffffff', text: '#111827' } } = {}) {
  if (!isObj(raw)) return null
  const preset = sectionPresets[raw.preset] ? raw.preset : 'content'
  const base = { ...sectionDefaults, ...sectionPresets[preset].props }
  let props = { ...base, ...(isObj(raw.props) ? raw.props : {}) }
  const bg = props.backgroundImage
  props.backgroundImage = allowedSrc.has(bg) ? bg : ''
  if (!props.backgroundImage) props.overlay = 0
  const r = sectionPropsSchema.safeParse(props)
  props = r.success ? r.data : { ...base, backgroundImage: '', overlay: 0 }
  // A coloured band needs text that can be read on it.
  const fill = props.background === 'primary' ? colors.primary : props.background
  if (fill && !props.backgroundImage && contrast(fill, props.color || colors.text) < 3.5) props.color = readableOn(fill)
  const blocks = (Array.isArray(raw.blocks) ? raw.blocks : [])
    .slice(0, AI_LIMITS.blocksPerSection)
    .map((b) => cleanBlock(b, allowedSrc))
    .filter(Boolean)
  if (!blocks.length) return null
  return { id: keepId || crypto.randomUUID(), type: preset, props, blocks }
}

// Builds a whole single-page site from the model's description.
// `concept` (optional) is a design the owner picked: its palette, fonts and style win over whatever the model wrote,
// so the finished site matches the card they chose. Neighbouring card sections also get different layouts.
export function buildAiSite(spec, name, concept, minSections = 1) {
  if (!isObj(spec)) throw new Error('The AI did not return a site.')
  const theme = chooseTheme(concept ? { ...spec, colors: concept.colors, fonts: concept.fonts } : spec)
  const sections = (Array.isArray(spec.sections) ? spec.sections : [])
    .slice(0, AI_LIMITS.sections)
    .map((s) => cleanSection(s, { colors: theme.colors }))
    .filter(Boolean)
  if (!sections.length) throw new Error('The AI did not return any usable sections.')
  // A site far smaller than its plan means the answer was cut short or ignored the plan. Better to try again than to keep it.
  if (sections.length < minSections) throw new Error('The AI built far fewer sections than planned.')
  const site = createBlankSite(name)
  site.theme = concept ? { ...theme, style: concept.style } : theme
  site.pages[0].sections = concept ? harmonise(chooseVariants(sections)) : sections
  if (typeof spec.seoDescription === 'string') site.pages[0].seo.description = spec.seoDescription.slice(0, 300)
  const r = siteSchema.safeParse(site)
  if (!r.success) throw new Error('The AI returned a site that did not pass checks.')
  return r.data
}

// Every image address already used in a section, so edits can keep them.
export function imageSources(section) {
  const urls = new Set()
  const walk = (v) => {
    if (typeof v === 'string' && v.startsWith('/api/media/')) urls.add(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (isObj(v)) Object.values(v).forEach(walk)
  }
  walk(section)
  return urls
}
