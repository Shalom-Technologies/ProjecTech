import { z } from 'zod'

// "Style" is how a site is built, apart from its colours and fonts: corners, cards, buttons, headings, spacing,
// the edge between sections, a background texture and one signature touch. The page's CSS reads these settings.
// Code (not the AI) can pick them, so sites really differ, and an owner can shuffle them with one click.

export const STYLE_OPTIONS = {
  corners: [['sharp', 'Sharp'], ['soft', 'Soft'], ['round', 'Very round']],
  cards: [['tint', 'Tinted'], ['outline', 'Outlined'], ['shadow', 'Lifted'], ['flat', 'Colour wash']],
  buttons: [['pill', 'Pill'], ['rounded', 'Rounded'], ['square', 'Square']],
  headings: [['plain', 'Plain'], ['caps', 'Capitals'], ['bar', 'Accent bar'], ['tight', 'Heavy and tight']],
  density: [['airy', 'Airy'], ['balanced', 'Balanced'], ['tight', 'Compact']],
  edges: [['straight', 'Straight'], ['slant', 'Slanted'], ['curve', 'Curved'], ['wave', 'Wavy']],
  texture: [['none', 'None'], ['dots', 'Dots'], ['grid', 'Grid'], ['grain', 'Paper grain']],
  signature: [['none', 'None'], ['scribble', 'Hand-drawn underline'], ['arch', 'Arched pictures'], ['offset', 'Offset picture shadow'], ['bignum', 'Big outlined numbers']],
}

export const STYLE_LABELS = {
  corners: 'Corners', cards: 'Cards', buttons: 'Buttons', headings: 'Headings', density: 'Spacing', edges: 'Section edges', texture: 'Texture', signature: 'Signature touch',
}

const values = (key) => STYLE_OPTIONS[key].map(([v]) => v)
const field = (key) => z.enum(values(key))

// The look every site had before styles existed. Old sites keep it until their owner changes it.
export const DEFAULT_STYLE = { kit: '', corners: 'soft', cards: 'tint', buttons: 'pill', headings: 'plain', density: 'balanced', edges: 'straight', texture: 'none', signature: 'none' }

export const styleSchema = z.object({
  kit: z.string().max(30).default(''),
  corners: field('corners').default('soft'),
  cards: field('cards').default('tint'),
  buttons: field('buttons').default('pill'),
  headings: field('headings').default('plain'),
  density: field('density').default('balanced'),
  edges: field('edges').default('straight'),
  texture: field('texture').default('none'),
  signature: field('signature').default('none'),
})

// Named starting points. Each is a combination that looks good together.
export const STYLE_KITS = {
  classic: { label: 'Classic', ...DEFAULT_STYLE, kit: 'classic' },
  friendly: { label: 'Friendly', kit: 'friendly', corners: 'round', cards: 'tint', buttons: 'pill', headings: 'bar', density: 'airy', edges: 'wave', texture: 'dots', signature: 'scribble' },
  editorial: { label: 'Editorial', kit: 'editorial', corners: 'sharp', cards: 'outline', buttons: 'square', headings: 'caps', density: 'airy', edges: 'straight', texture: 'none', signature: 'offset' },
  modern: { label: 'Modern', kit: 'modern', corners: 'soft', cards: 'shadow', buttons: 'rounded', headings: 'tight', density: 'balanced', edges: 'slant', texture: 'none', signature: 'none' },
  bold: { label: 'Bold', kit: 'bold', corners: 'sharp', cards: 'flat', buttons: 'square', headings: 'tight', density: 'balanced', edges: 'slant', texture: 'grid', signature: 'bignum' },
  luxe: { label: 'Luxe', kit: 'luxe', corners: 'sharp', cards: 'outline', buttons: 'square', headings: 'caps', density: 'airy', edges: 'curve', texture: 'grain', signature: 'arch' },
  playful: { label: 'Playful', kit: 'playful', corners: 'round', cards: 'shadow', buttons: 'pill', headings: 'bar', density: 'balanced', edges: 'wave', texture: 'dots', signature: 'arch' },
  minimal: { label: 'Minimal', kit: 'minimal', corners: 'soft', cards: 'outline', buttons: 'rounded', headings: 'plain', density: 'airy', edges: 'straight', texture: 'none', signature: 'none' },
  warm: { label: 'Warm', kit: 'warm', corners: 'round', cards: 'flat', buttons: 'rounded', headings: 'bar', density: 'balanced', edges: 'curve', texture: 'grain', signature: 'scribble' },
  craft: { label: 'Craft', kit: 'craft', corners: 'soft', cards: 'outline', buttons: 'square', headings: 'tight', density: 'tight', edges: 'slant', texture: 'grain', signature: 'offset' },
  fresh: { label: 'Fresh', kit: 'fresh', corners: 'round', cards: 'shadow', buttons: 'pill', headings: 'plain', density: 'airy', edges: 'curve', texture: 'none', signature: 'arch' },
  industrial: { label: 'Industrial', kit: 'industrial', corners: 'sharp', cards: 'flat', buttons: 'square', headings: 'caps', density: 'tight', edges: 'slant', texture: 'grid', signature: 'bignum' },
}
export const KIT_IDS = Object.keys(STYLE_KITS)
export const kitStyle = (id) => {
  const style = { ...(STYLE_KITS[id] || STYLE_KITS.classic) }
  delete style.label
  return style
}

// How a row of cards is laid out. '' is the usual grid.
export const SECTION_VARIANTS = [['', 'Grid of cards'], ['list', 'Rows with dividers'], ['lines', 'Columns with a side line'], ['bento', 'One big card, others small'], ['stagger', 'Staggered cards']]
export const VARIANT_IDS = SECTION_VARIANTS.map(([v]) => v)

const pick = (list, rng) => list[Math.floor(rng() * list.length) % list.length]

// A whole style chosen at random: a kit, then one or two settings changed so even the same kit rarely repeats.
export function randomStyle(rng = Math.random, { avoidKit = '' } = {}) {
  const kits = KIT_IDS.filter((k) => k !== avoidKit)
  const style = kitStyle(pick(kits, rng))
  const keys = Object.keys(STYLE_OPTIONS)
  const changes = 1 + Math.floor(rng() * 2)
  for (let i = 0; i < changes; i++) {
    const key = pick(keys, rng)
    style[key] = pick(values(key), rng)
  }
  return style
}

// Picks a layout for each section of cards. Neighbouring sections never share one, and some stay as the plain grid.
export function chooseVariants(sections, rng = Math.random) {
  let last = ''
  return sections.map((s) => {
    const cards = s.blocks.filter((b) => b.type === 'card').length
    if (cards < 3 || s.props?.variant) { last = s.props?.variant || last; return s }
    const options = VARIANT_IDS.filter((v) => v !== last && (v !== 'bento' || cards === 4))
    const variant = rng() < 0.35 ? '' : pick(options, rng)
    last = variant
    return { ...s, props: { ...s.props, variant } }
  })
}

// The look of a site as a sentence, for the AI to read.
export function describeStyle(style) {
  const s = { ...DEFAULT_STYLE, ...style }
  const name = (key) => (STYLE_OPTIONS[key].find(([v]) => v === s[key]) || [])[1]?.toLowerCase()
  return `${name('corners')} corners, ${name('cards')} cards, ${name('buttons')} buttons, ${name('headings')} headings, ${name('density')} spacing, ${name('edges')} section edges, texture: ${name('texture')}, signature touch: ${name('signature')}`
}

// A kit id for each of `n` concepts: all different, skipping `avoid` (recent kits) where that still leaves enough.
export function pickKits(n, rng = Math.random, avoid = []) {
  let pool = KIT_IDS.filter((k) => !avoid.includes(k))
  if (pool.length < n) pool = [...KIT_IDS]
  const out = []
  while (out.length < n) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
  return out
}
