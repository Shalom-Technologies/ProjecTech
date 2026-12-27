import { createBlock, createSection } from './blocks.js'
import { themePresets } from './themes.js'

// Starter sites. Every template is a single page so it fits the Free plan.
// "{{name}}" in any text is replaced with the business name when a site is created from it.
const sec = (type, { props = {}, blocks } = {}) => {
  const s = createSection(type)
  Object.assign(s.props, props)
  if (blocks) s.blocks = blocks.map(([t, p]) => createBlock(t, p))
  return s
}
const nav = (links, buttonText = '', buttonHref = '#contact') =>
  sec('navbar', { blocks: [['navbar', { brand: '{{name}}', links, buttonText, buttonHref }]] })
const foot = (text) =>
  sec('footer', { blocks: [['social', { links: [{ kind: 'whatsapp', url: 'https://wa.me/254700000000' }, { kind: 'instagram', url: 'https://instagram.com/' }] }], ['text', { text, align: 'center' }]] })

export const templates = {
  cafe: {
    name: 'Cafe or restaurant',
    description: 'Warm and inviting, with a menu, gallery and opening hours.',
    theme: 'sunset',
    build: () => [
      nav([{ label: 'Menu', href: '#menu' }, { label: 'Gallery', href: '#gallery' }, { label: 'Visit', href: '#contact' }]),
      sec('heroPhoto', { props: { background: '#2b1d14' }, blocks: [['heading', { text: '{{name}}', level: 1, align: 'center' }], ['text', { text: 'Fresh food, good coffee and a warm welcome, every day.', align: 'center' }], ['button', { text: 'See the menu', href: '#menu', variant: 'solid', align: 'center' }]] }),
      sec('features', { props: { anchor: 'menu' }, blocks: [['card', { title: 'Breakfast', text: 'Eggs, chapati, fresh fruit and our famous mandazi.' }], ['card', { title: 'Lunch', text: 'Hearty plates made with ingredients from local farms.' }], ['card', { title: 'Coffee and tea', text: 'Kenyan beans, roasted close by and brewed to order.' }]] }),
      sec('gallery', { props: { columns: 3, anchor: 'gallery' } }),
      sec('testimonials', { blocks: [['quote', { text: 'The best coffee in town and the friendliest staff.', author: 'Wanjiru' }], ['quote', { text: 'We come here every Saturday. The kids love it.', author: 'Brian' }], ['quote', { text: 'Great food, fair prices, lovely place to work from.', author: 'Aisha' }]] }),
      sec('contact', { blocks: [['heading', { text: 'Come and visit', level: 2, align: 'center' }], ['text', { text: 'Open every day, 7am to 9pm. Add your address here.', align: 'center' }], ['button', { text: 'Call us', href: 'tel:+254700000000', variant: 'solid', align: 'center' }], ['social', {}]] }),
      foot('\u00a9 {{name}}'),
    ],
  },
  salon: {
    name: 'Salon or barbershop',
    description: 'Bold and modern, with a price list and booking questions.',
    theme: 'midnight',
    build: () => [
      nav([{ label: 'Services', href: '#services' }, { label: 'Questions', href: '#faq' }], 'Book now', '#contact'),
      sec('hero', { props: { paddingY: 'xl' }, blocks: [['heading', { text: 'Look sharp. Feel great.', level: 1, align: 'center' }], ['text', { text: '{{name}}: cuts, styling and grooming by people who care about the details.', align: 'center' }], ['button', { text: 'Book on WhatsApp', href: 'https://wa.me/254700000000', variant: 'solid', align: 'center' }]] }),
      sec('pricing', { props: { anchor: 'services' }, blocks: [['pricing', { name: 'Haircut', price: 'KES 300', features: ['Wash and cut', 'Hot towel finish'], buttonText: 'Book', href: 'https://wa.me/254700000000' }], ['pricing', { name: 'Cut and beard', price: 'KES 500', features: ['Haircut', 'Beard shape and trim', 'Hot towel'], highlight: true, buttonText: 'Book', href: 'https://wa.me/254700000000' }], ['pricing', { name: 'Full grooming', price: 'KES 900', features: ['Cut and beard', 'Face treatment', 'Scalp massage'], buttonText: 'Book', href: 'https://wa.me/254700000000' }]] }),
      sec('gallery', { props: { columns: 3 } }),
      sec('faq', { props: { anchor: 'faq' }, blocks: [['heading', { text: 'Before you book', level: 2 }], ['faq', { items: [{ q: 'Do I need an appointment?', a: 'Walk-ins are welcome, but booking guarantees your time.' }, { q: 'How long does a cut take?', a: 'About 30 to 45 minutes.' }, { q: 'Do you accept M-Pesa?', a: 'Yes. Cash and M-Pesa both work.' }] }]] }),
      sec('contact'),
      foot('\u00a9 {{name}}'),
    ],
  },
  portfolio: {
    name: 'Photographer or creative',
    description: 'Clean and image-led, to show your work.',
    theme: 'mono',
    build: () => [
      nav([{ label: 'Work', href: '#work' }, { label: 'About', href: '#about' }, { label: 'Contact', href: '#contact' }]),
      sec('hero', { props: { paddingY: 'l' }, blocks: [['heading', { text: '{{name}}', level: 1, align: 'center' }], ['text', { text: 'Photography and visual stories. Based in Nairobi, available everywhere.', align: 'center' }]] }),
      sec('gallery', { props: { columns: 3, paddingY: 'm', anchor: 'work' }, blocks: Array.from({ length: 6 }, () => ['image', {}]) }),
      sec('content', { props: { anchor: 'about' }, blocks: [['heading', { text: 'About', level: 2 }], ['text', { text: 'Tell your story here: what you shoot, how you work, and what clients can expect when they hire you.' }]] }),
      sec('contact', { blocks: [['heading', { text: 'Let us work together', level: 2, align: 'center' }], ['button', { text: 'Email me', href: 'mailto:hello@example.com', variant: 'solid', align: 'center' }], ['social', {}]] }),
      foot('\u00a9 {{name}}'),
    ],
  },
  services: {
    name: 'Professional services',
    description: 'Trustworthy and clear, for consultants, clinics and agencies.',
    theme: 'ocean',
    build: () => [
      nav([{ label: 'Services', href: '#services' }, { label: 'About', href: '#about' }, { label: 'Contact', href: '#contact' }], 'Get a quote', '#contact'),
      sec('hero', { props: { paddingY: 'xl' }, blocks: [['heading', { text: 'Practical help for your business', level: 1, align: 'center' }], ['text', { text: '{{name}} helps you solve problems, save time and grow with confidence.', align: 'center' }], ['button', { text: 'Book a free call', href: '#contact', variant: 'solid', align: 'center' }]] }),
      sec('features', { props: { anchor: 'services' }, blocks: [['card', { title: 'Advice', text: 'Straight answers from people who have done it before.' }], ['card', { title: 'Delivery', text: 'We do the work, on time and within budget.' }], ['card', { title: 'Support', text: 'We stay in touch after the job is done.' }]] }),
      sec('content', { props: { anchor: 'about' }, blocks: [['heading', { text: 'Why {{name}}', level: 2 }], ['list', { items: ['Years of experience in your industry', 'Clear prices with no surprises', 'A real person answers when you call'], style: 'checks' }]] }),
      sec('testimonials', { blocks: [['quote', { text: 'Professional, fast and easy to work with.', author: 'A happy client' }], ['quote', { text: 'They saved us weeks of work.', author: 'Another client' }], ['quote', { text: 'I would recommend them to anyone.', author: 'A third client' }]] }),
      sec('cta'),
      sec('contact'),
      foot('\u00a9 {{name}}'),
    ],
  },
  shop: {
    name: 'Small shop',
    description: 'Friendly and colourful, for selling products and taking orders on WhatsApp.',
    theme: 'rose',
    build: () => [
      nav([{ label: 'Shop', href: '#shop' }, { label: 'Questions', href: '#faq' }], 'Order', 'https://wa.me/254700000000'),
      sec('hero', { props: { paddingY: 'xl' }, blocks: [['heading', { text: 'Made with care. Delivered to you.', level: 1, align: 'center' }], ['text', { text: 'Browse {{name}} and order in one message on WhatsApp.', align: 'center' }], ['button', { text: 'Order on WhatsApp', href: 'https://wa.me/254700000000', variant: 'solid', align: 'center' }]] }),
      sec('features', { props: { columns: 3, anchor: 'shop' }, blocks: [['card', { title: 'Product one', text: 'A short description and the price, for example KES 1,200.' }], ['card', { title: 'Product two', text: 'What it is, who it is for, and why people love it.' }], ['card', { title: 'Product three', text: 'Add a photo to each card from the settings panel.' }]] }),
      sec('cta', { blocks: [['heading', { text: 'Free delivery within Nairobi', level: 2, align: 'center' }], ['text', { text: 'Order before 2pm and get it the same day.', align: 'center' }], ['button', { text: 'Order now', href: 'https://wa.me/254700000000', variant: 'outline', align: 'center' }]] }),
      sec('faq', { props: { anchor: 'faq' }, blocks: [['heading', { text: 'Questions', level: 2 }], ['faq', { items: [{ q: 'How do I order?', a: 'Send us a WhatsApp message with what you want.' }, { q: 'How do I pay?', a: 'M-Pesa or cash on delivery.' }, { q: 'Do you deliver outside Nairobi?', a: 'Yes, through a courier. Ask us for the price.' }] }]] }),
      sec('contact'),
      foot('\u00a9 {{name}}'),
    ],
  },
}

const fill = (value, name) => {
  if (typeof value === 'string') return value.replaceAll('{{name}}', name)
  if (Array.isArray(value)) return value.map((v) => fill(v, name))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, name)]))
  return value
}

export function createSiteFromTemplate(templateId, name) {
  const t = templates[templateId]
  if (!t) throw new Error(`Unknown template: ${templateId}`)
  const preset = themePresets[t.theme]
  return fill(
    {
      version: 1,
      name,
      theme: { colors: { ...preset.colors }, fonts: { ...preset.fonts } },
      pages: [{ id: crypto.randomUUID(), title: 'Home', slug: '', seo: { description: '' }, sections: t.build() }],
    },
    name,
  )
}
