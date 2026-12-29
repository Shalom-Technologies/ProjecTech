import { z } from 'zod'

const uid = () => crypto.randomUUID()

export const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/|#)/i
// Links and image sources must be web, mail, phone, relative or anchor links. Never javascript: or data:.
export const safeUrl = (url) => (typeof url === 'string' && SAFE_URL.test(url.trim()) ? url.trim() : '#')

export const SOCIAL_KINDS = ['whatsapp', 'instagram', 'facebook', 'x', 'tiktok', 'linkedin', 'youtube', 'email', 'phone']
const align = z.enum(['left', 'center', 'right'])
const color = z.string().regex(/^(#[0-9a-fA-F]{6})?$/) // '' means "use the theme"
const bgColor = z.string().regex(/^(#[0-9a-fA-F]{6}|primary)?$/) // 'primary' = the theme's main colour
const url = z.string().max(500).refine((v) => v === '' || SAFE_URL.test(v.trim()), 'Link must start with https://, mailto:, tel:, / or #')

// One entry per block type: label, default props and a validator for the props.
export const blockTypes = {
  heading: {
    label: 'Heading',
    defaults: { text: 'Your heading', level: 2, align: 'left' },
    schema: z.object({ text: z.string().max(300), level: z.number().int().min(1).max(3), align }),
  },
  text: {
    label: 'Text',
    defaults: { text: 'Write something about your business here.', align: 'left', style: 'normal' },
    // kicker = small label above a heading, lead = larger intro paragraph, statement = big display line
    schema: z.object({ text: z.string().max(5000), align, style: z.enum(['normal', 'kicker', 'lead', 'statement']).default('normal') }),
  },
  image: {
    label: 'Image',
    // creditName and creditUrl are set when the photo came from Pixabay, so the page can credit the photographer.
    defaults: { src: '', alt: '', rounded: true, creditName: '', creditUrl: '' },
    schema: z.object({ src: url, alt: z.string().max(200), rounded: z.boolean(), creditName: z.string().max(100).default(''), creditUrl: url.default('') }),
  },
  button: {
    label: 'Button',
    defaults: { text: 'Contact us', href: '#', variant: 'solid', align: 'left' },
    schema: z.object({ text: z.string().max(80), href: url, variant: z.enum(['solid', 'outline']), align }),
  },
  card: {
    label: 'Card',
    defaults: { title: 'Feature', text: 'Describe it in a sentence or two.', src: '', variant: 'soft' },
    // numbered shows 01, 02, 03 (good for steps), accent fills the card with the main colour
    schema: z.object({ title: z.string().max(120), text: z.string().max(1000), src: url, variant: z.enum(['soft', 'outlined', 'plain', 'numbered', 'accent']).default('soft') }),
  },
  navbar: {
    label: 'Menu bar',
    defaults: { brand: 'My Business', links: [{ label: 'Home', href: '#' }, { label: 'Contact', href: '#contact' }], buttonText: '', buttonHref: '#contact' },
    schema: z.object({ brand: z.string().max(60), links: z.array(z.object({ label: z.string().max(40), href: url })).max(8), buttonText: z.string().max(40), buttonHref: url }),
  },
  list: {
    label: 'List',
    defaults: { items: ['First point', 'Second point', 'Third point'], style: 'checks' },
    schema: z.object({ items: z.array(z.string().max(200)).max(12), style: z.enum(['bullets', 'checks']) }),
  },
  quote: {
    label: 'Testimonial',
    defaults: { text: 'A short, honest quote from a happy customer.', author: 'Customer name' },
    schema: z.object({ text: z.string().max(600), author: z.string().max(80) }),
  },
  pricing: {
    label: 'Price card',
    defaults: { name: 'Standard', price: 'KES 1,000', period: '', features: ['What is included'], buttonText: 'Choose', href: '#contact', highlight: false },
    schema: z.object({
      name: z.string().max(60), price: z.string().max(40), period: z.string().max(30),
      features: z.array(z.string().max(120)).max(10), buttonText: z.string().max(40), href: url, highlight: z.boolean(),
    }),
  },
  faq: {
    label: 'Questions',
    defaults: { items: [{ q: 'A common question?', a: 'A clear, short answer.' }] },
    schema: z.object({ items: z.array(z.object({ q: z.string().max(200), a: z.string().max(1000) })).max(12) }),
  },
  // A general list of rows: each has a name, an optional detail line and an optional value on the right.
  // It fits a menu, a price list, opening hours, a timetable, a team, delivery areas or payment details.
  rows: {
    label: 'Rows (list with values)',
    defaults: { items: [{ label: 'Item', detail: '', value: '' }], style: 'lines' },
    schema: z.object({
      items: z.array(z.object({ label: z.string().max(80), detail: z.string().max(200).default(''), value: z.string().max(40).default('') })).max(24),
      style: z.enum(['lines', 'plain']).default('lines'),
    }),
  },
  // A strip of big numbers or short facts, e.g. "24/7" and "Open every day".
  stats: {
    label: 'Big numbers',
    defaults: { items: [{ value: '24/7', label: 'Open every day' }] },
    schema: z.object({ items: z.array(z.object({ value: z.string().max(20), label: z.string().max(80) })).max(6) }),
  },
  video: {
    label: 'YouTube video',
    defaults: { videoId: '' },
    schema: z.object({ videoId: z.string().regex(/^([\w-]{11})?$/) }),
  },
  social: {
    label: 'Social links',
    defaults: { links: [{ kind: 'whatsapp', url: 'https://wa.me/254700000000' }], align: 'center' },
    schema: z.object({
      links: z.array(z.object({ kind: z.enum(SOCIAL_KINDS), url })).max(8),
      align,
    }),
  },
  // A contact form. Published pages post it back to the site itself (no scripts); messages land in the owner's inbox.
  form: {
    label: 'Contact form',
    defaults: { buttonText: 'Send message', showPhone: true },
    schema: z.object({ buttonText: z.string().max(40), showPhone: z.boolean().default(true) }),
  },
  spacer: {
    label: 'Spacer',
    defaults: { height: 32 },
    schema: z.object({ height: z.number().int().min(8).max(240) }),
  },
  divider: {
    label: 'Divider',
    defaults: {},
    schema: z.object({}),
  },
}

export const sectionPropsSchema = z.object({
  background: bgColor,
  color,
  backgroundImage: url,
  overlay: z.number().int().min(0).max(80), // darkness over a background image, in percent
  paddingY: z.enum(['s', 'm', 'l', 'xl']),
  align,
  columns: z.number().int().min(1).max(4),
  // split puts all blocks but the last beside the last one when it is an image or video (splitReverse swaps the sides)
  // rail: the opening text sits in a narrow left column, the rest on the right (sticky keeps that column in view while scrolling)
  // asym: everything but the last block in a wide left column, the last block in a narrow right one
  // bleed: pictures run edge to edge; indent: content set in from the left behind a thin rule
  layout: z.enum(['stack', 'split', 'splitReverse', 'rail', 'sticky', 'asym', 'bleed', 'indent']).default('stack'),
  width: z.enum(['normal', 'narrow']).default('normal'),
  // the part after # in a link that jumps to this section, e.g. "menu" for #menu. Empty = the section's type.
  anchor: z.string().regex(/^[a-z0-9-]{0,40}$/).default(''),
  // how a row of cards is laid out: '' (grid), list, lines, bento or stagger
  variant: z.enum(['', 'list', 'lines', 'bento', 'stagger']).default(''),
})

const sectionDefaults = { background: '', color: '', backgroundImage: '', overlay: 0, paddingY: 'l', align: 'left', columns: 1, layout: 'stack', width: 'normal', anchor: '', variant: '' }

const B = (type, props) => ({ type, props })

// Section presets, grouped for the "Add section" menu.
export const sectionPresets = {
  navbar: {
    label: 'Menu bar', group: 'Top and bottom',
    props: { paddingY: 's', columns: 1 },
    blocks: () => [B('navbar', {})],
  },
  hero: {
    label: 'Hero', group: 'Top and bottom',
    props: { paddingY: 'xl', align: 'center' },
    blocks: () => [
      B('heading', { text: 'Welcome to your business', level: 1, align: 'center' }),
      B('text', { text: 'Tell visitors what you do and why they should choose you.', align: 'center' }),
      B('button', { text: 'Get in touch', href: '#contact', variant: 'solid', align: 'center' }),
    ],
  },
  heroSplit: {
    label: 'Hero with image beside', group: 'Top and bottom',
    props: { paddingY: 'xl', layout: 'split' },
    blocks: () => [
      B('text', { text: 'A SHORT LABEL', style: 'kicker' }),
      B('heading', { text: 'A headline that says what you do', level: 1 }),
      B('text', { text: 'One or two sentences about who it is for and why it is good.', style: 'lead' }),
      B('button', { text: 'Get in touch', href: '#contact', variant: 'solid' }),
      B('image', {}),
    ],
  },
  statement: {
    label: 'Big statement', group: 'Content',
    props: { paddingY: 'xl', align: 'center', width: 'narrow' },
    blocks: () => [
      B('text', { text: 'One bold sentence that says what makes you different.', style: 'statement', align: 'center' }),
      B('button', { text: 'Learn more', href: '#contact', variant: 'outline', align: 'center' }),
    ],
  },
  split: {
    label: 'Text with image beside', group: 'Content',
    props: { paddingY: 'l', layout: 'split' },
    blocks: () => [
      B('text', { text: 'OUR STORY', style: 'kicker' }),
      B('heading', { text: 'A heading for this section', level: 2 }),
      B('text', {}),
      B('image', {}),
    ],
  },
  splitReverse: {
    label: 'Image with text beside', group: 'Content',
    props: { paddingY: 'l', layout: 'splitReverse' },
    blocks: () => [
      B('heading', { text: 'A heading for this section', level: 2 }),
      B('text', {}),
      B('button', { text: 'Find out more', href: '#contact', variant: 'outline' }),
      B('image', {}),
    ],
  },
  steps: {
    label: 'Numbered steps', group: 'Content',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [
      B('card', { title: 'First step', text: 'What happens first.', variant: 'numbered' }),
      B('card', { title: 'Second step', text: 'What happens next.', variant: 'numbered' }),
      B('card', { title: 'Third step', text: 'How it ends.', variant: 'numbered' }),
    ],
  },
  heroPhoto: {
    label: 'Hero with photo', group: 'Top and bottom',
    props: { paddingY: 'xl', align: 'center', background: '#0a1330', color: '#ffffff', overlay: 50 },
    blocks: () => [
      B('heading', { text: 'Your headline goes here', level: 1, align: 'center' }),
      B('text', { text: 'Add a photo in the section settings to fill the background.', align: 'center' }),
      B('button', { text: 'Get in touch', href: '#contact', variant: 'solid', align: 'center' }),
    ],
  },
  footer: {
    label: 'Footer', group: 'Top and bottom',
    props: { paddingY: 'm', align: 'center', background: '#0a1330', color: '#ffffff' },
    blocks: () => [
      B('social', {}),
      B('text', { text: '\u00a9 Your business. All rights reserved.', align: 'center' }),
    ],
  },
  content: {
    label: 'Text section', group: 'Content',
    props: { paddingY: 'l' },
    blocks: () => [B('heading', { text: 'About us', level: 2 }), B('text', {})],
  },
  about: {
    label: 'About with images', group: 'Content',
    props: { paddingY: 'l', columns: 2 },
    blocks: () => [
      B('card', { title: 'Our story', text: 'Share how you started and what you care about.' }),
      B('card', { title: 'What we do', text: 'Describe your work in a few friendly sentences.' }),
    ],
  },
  features: {
    label: 'Features', group: 'Content',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [
      B('card', { title: 'Quality', text: 'Say what makes your work stand out.' }),
      B('card', { title: 'Service', text: 'Tell people how you look after them.' }),
      B('card', { title: 'Value', text: 'Explain what they get for their money.' }),
    ],
  },
  gallery: {
    label: 'Image gallery', group: 'Content',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [B('image', {}), B('image', {}), B('image', {})],
  },
  pricing: {
    label: 'Prices', group: 'Content',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [
      B('pricing', { name: 'Basic', price: 'KES 500', features: ['One thing included', 'Another thing included'] }),
      B('pricing', { name: 'Standard', price: 'KES 1,000', features: ['Everything in Basic', 'Plus something extra'], highlight: true }),
      B('pricing', { name: 'Premium', price: 'KES 2,000', features: ['Everything in Standard', 'The full works'] }),
    ],
  },
  testimonials: {
    label: 'Testimonials', group: 'Content',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [B('quote', {}), B('quote', {}), B('quote', {})],
  },
  rows: {
    label: 'List with values (prices, menu, hours)', group: 'Content',
    props: { paddingY: 'l', width: 'narrow' },
    blocks: () => [
      B('heading', { text: 'Prices', level: 2 }),
      B('rows', { items: [{ label: 'First item', detail: 'A short description', value: 'KES 500' }, { label: 'Second item', detail: 'A short description', value: 'KES 800' }, { label: 'Third item', detail: '', value: 'KES 1,200' }] }),
    ],
  },
  stats: {
    label: 'Big numbers', group: 'Content',
    props: { paddingY: 'l', align: 'center', columns: 1 },
    blocks: () => [B('stats', { items: [{ value: '[Add]', label: 'A short fact' }, { value: '[Add]', label: 'Another fact' }, { value: '[Add]', label: 'One more' }] })],
  },
  faq: {
    label: 'Questions', group: 'Content',
    props: { paddingY: 'l' },
    blocks: () => [
      B('heading', { text: 'Common questions', level: 2 }),
      B('faq', { items: [{ q: 'How do I book?', a: 'Call or message us on WhatsApp.' }, { q: 'Where are you?', a: 'Add your address and opening hours here.' }] }),
    ],
  },
  video: {
    label: 'Video', group: 'Content',
    props: { paddingY: 'l', align: 'center' },
    blocks: () => [B('heading', { text: 'See it in action', level: 2, align: 'center' }), B('video', {})],
  },
  cta: {
    label: 'Call to action', group: 'Action',
    props: { paddingY: 'l', align: 'center', background: 'primary', color: '#ffffff' },
    blocks: () => [
      B('heading', { text: 'Ready to get started?', level: 2, align: 'center' }),
      B('text', { text: 'Tell people exactly what to do next.', align: 'center' }),
      B('button', { text: 'Contact us', href: '#contact', variant: 'outline', align: 'center' }),
    ],
  },
  contact: {
    label: 'Contact', group: 'Action',
    props: { paddingY: 'l', align: 'center' },
    blocks: () => [
      B('heading', { text: 'Get in touch', level: 2, align: 'center' }),
      B('text', { text: 'Send us a message, or reach us on WhatsApp.', align: 'center' }),
      B('form', {}),
      B('social', {}),
    ],
  },
}

export function createBlock(type, props = {}) {
  const def = blockTypes[type]
  if (!def) throw new Error(`Unknown block type: ${type}`)
  return { id: uid(), type, props: { ...def.defaults, ...props } }
}

export function createSection(type = 'content') {
  const preset = sectionPresets[type] || sectionPresets.content
  return {
    id: uid(),
    type,
    props: { ...sectionDefaults, ...preset.props },
    blocks: preset.blocks().map((b) => createBlock(b.type, b.props)),
  }
}

export { sectionDefaults }

// Accepts a YouTube link (watch, youtu.be, embed, shorts) or a bare 11-character id. Returns '' if unrecognised.
export function parseYouTubeId(input) {
  const text = String(input || '').trim()
  if (/^[\w-]{11}$/.test(text)) return text
  try {
    const u = new URL(text.startsWith('http') ? text : `https://${text}`)
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '')
    let id = ''
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || ''
      else id = (u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/) || [])[1] || ''
    }
    return /^[\w-]{11}$/.test(id) ? id : ''
  } catch {
    return ''
  }
}
