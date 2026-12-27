import { z } from 'zod'

const uid = () => crypto.randomUUID()

export const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/|#)/i
// Links and image sources must be web, mail, phone, relative or anchor links. Never javascript: or data:.
export const safeUrl = (url) => (typeof url === 'string' && SAFE_URL.test(url.trim()) ? url.trim() : '#')

const align = z.enum(['left', 'center', 'right'])
const color = z.string().regex(/^(#[0-9a-fA-F]{6})?$/) // '' means "use the theme"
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
    defaults: { text: 'Write something about your business here.', align: 'left' },
    schema: z.object({ text: z.string().max(5000), align }),
  },
  image: {
    label: 'Image',
    defaults: { src: '', alt: '', rounded: true },
    schema: z.object({ src: url, alt: z.string().max(200), rounded: z.boolean() }),
  },
  button: {
    label: 'Button',
    defaults: { text: 'Contact us', href: '#', variant: 'solid', align: 'left' },
    schema: z.object({ text: z.string().max(80), href: url, variant: z.enum(['solid', 'outline']), align }),
  },
  card: {
    label: 'Card',
    defaults: { title: 'Feature', text: 'Describe it in a sentence or two.', src: '' },
    schema: z.object({ title: z.string().max(120), text: z.string().max(1000), src: url }),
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
  background: color,
  color,
  paddingY: z.enum(['s', 'm', 'l', 'xl']),
  align,
  columns: z.number().int().min(1).max(4),
})

const sectionDefaults = { background: '', color: '', paddingY: 'l', align: 'left', columns: 1 }

const B = (type, props) => ({ type, props })

// Section presets. Phase 8 expands this into a full library.
export const sectionPresets = {
  hero: {
    label: 'Hero',
    props: { paddingY: 'xl', align: 'center' },
    blocks: () => [
      B('heading', { text: 'Welcome to your business', level: 1, align: 'center' }),
      B('text', { text: 'Tell visitors what you do and why they should choose you.', align: 'center' }),
      B('button', { text: 'Get in touch', href: '#contact', variant: 'solid', align: 'center' }),
    ],
  },
  content: {
    label: 'Text section',
    props: { paddingY: 'l' },
    blocks: () => [B('heading', { text: 'About us', level: 2 }), B('text', {})],
  },
  features: {
    label: 'Features',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [
      B('card', { title: 'Quality', text: 'Say what makes your work stand out.' }),
      B('card', { title: 'Service', text: 'Tell people how you look after them.' }),
      B('card', { title: 'Value', text: 'Explain what they get for their money.' }),
    ],
  },
  gallery: {
    label: 'Image gallery',
    props: { paddingY: 'l', columns: 3 },
    blocks: () => [B('image', {}), B('image', {}), B('image', {})],
  },
  contact: {
    label: 'Contact',
    props: { paddingY: 'l', align: 'center' },
    blocks: () => [
      B('heading', { text: 'Get in touch', level: 2, align: 'center' }),
      B('text', { text: 'Call us, message us on WhatsApp, or send an email.', align: 'center' }),
      B('button', { text: 'Email us', href: 'mailto:hello@example.com', variant: 'solid', align: 'center' }),
    ],
  },
  footer: {
    label: 'Footer',
    props: { paddingY: 's', align: 'center', background: '#0a1330', color: '#ffffff' },
    blocks: () => [B('text', { text: '\u00a9 Your business. All rights reserved.', align: 'center' })],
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
