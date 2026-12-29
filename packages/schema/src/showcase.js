import { createBlock, createSection } from './blocks.js'

// Sample sites made by ProjecTech for imagined businesses, to show what the builder can make.
// They are built in the same flat, restrained style as ProjecTech's own site: one accent colour, sharp corners,
// outlines instead of shadows, left-aligned type. None of these businesses is real, so none uses a real phone
// number, address or customer quote.
const sec = (type, { props = {}, blocks = [] } = {}) => {
  const s = createSection(type)
  Object.assign(s.props, props)
  s.blocks = blocks.map(([t, p]) => createBlock(t, p))
  return s
}
const nav = (brand, links, buttonText = '', buttonHref = '#contact') =>
  sec('navbar', { blocks: [['navbar', { brand, links, buttonText, buttonHref }]] })
const kicker = (text) => ['text', { text, style: 'kicker' }]
const h2 = (text) => ['heading', { text, level: 2 }]
const foot = (text, background) => sec('footer', { props: { paddingY: 'm', background, color: '' }, blocks: [['text', { text, align: 'left' }]] })

const FLAT = { kit: '', corners: 'sharp', cards: 'outline', buttons: 'square', headings: 'plain', density: 'balanced', edges: 'straight', texture: 'none', signature: 'none' }
const fonts = { heading: 'Familjen Grotesk', body: 'Wix Madefor Text' }
const label = 'A sample site made by ProjecTech. The business is imagined.'

const builders = {
  salon: () => ({
    name: 'Wanjiku Hair', colors: { primary: '#b4432a', background: '#f6f3ee', text: '#1d1a17' }, style: { ...FLAT, signature: 'offset' },
    description: 'Braids, relaxers and cuts in Kilimani, by appointment.',
    sections: [
      nav('Wanjiku Hair', [{ label: 'Prices', href: '#prices' }, { label: 'Hours', href: '#hours' }, { label: 'Book', href: '#contact' }], 'Book a seat'),
      sec('hero', { props: { paddingY: 'xl', width: 'narrow' }, blocks: [kicker('Kilimani, Nairobi'), ['heading', { text: 'Your hair, done properly, and out by lunch.', level: 1 }], ['text', { text: 'Braids, relaxers, cuts and treatments. Four chairs, one owner, and we start when we say we will.', style: 'lead' }], ['button', { text: 'Book a seat', href: '#contact', variant: 'solid' }]] }),
      sec('prices', { props: { anchor: 'prices', layout: 'rail', background: '#ebe5da' }, blocks: [kicker('Prices'), h2('What it costs'), ['rows', { style: 'lines', items: [{ label: 'Box braids', detail: 'Hair included, 4 to 6 hours', value: 'KSh 3,500' }, { label: 'Cornrows', detail: 'Plain or with a pattern', value: 'KSh 1,200' }, { label: 'Relaxer and style', detail: 'Includes a wash and blow-dry', value: 'KSh 2,000' }, { label: 'Cut and shape', detail: 'Women and children', value: 'KSh 800' }, { label: 'Deep treatment', detail: 'Add to any service', value: 'KSh 700' }] }]] }),
      sec('hours', { props: { anchor: 'hours', layout: 'asym' }, blocks: [h2('Opening hours'), ['rows', { style: 'plain', items: [{ label: 'Tuesday to Friday', value: '8am to 7pm' }, { label: 'Saturday', value: '7am to 8pm' }, { label: 'Sunday', value: '10am to 5pm' }, { label: 'Monday', value: 'Closed' }] }], ['text', { text: 'Walk-ins are welcome when a chair is free. To be sure of one, book.' }]] }),
      sec('contact', { props: { anchor: 'contact', layout: 'rail', background: 'primary' }, blocks: [kicker('Book'), h2('Tell us what you want done'), ['text', { text: 'Say the style, the day you would like and a number we can reach you on. We reply the same day.' }], ['form', { buttonText: 'Send request', showPhone: true }]] }),
      foot(label, '#ebe5da'),
    ],
  }),
  cafe: () => ({
    name: 'Kahawa Corner', colors: { primary: '#2f6b4f', background: '#f3f5f0', text: '#17201a' }, style: { ...FLAT, headings: 'caps', texture: 'grain' },
    description: 'Breakfast, lunch and good coffee near the bus stage.',
    sections: [
      nav('Kahawa Corner', [{ label: 'Menu', href: '#menu' }, { label: 'Find us', href: '#contact' }], 'Reserve a table'),
      sec('hero', { props: { layout: 'asym', paddingY: 'xl', background: '#e5ebe0' }, blocks: [['heading', { text: 'Coffee first. Then whatever you came hungry for.', level: 1 }], ['text', { text: 'Open at six for the people who start early. Chapati, eggs, nyama choma by noon, and coffee that has not been sitting around.', style: 'lead' }], ['stats', { items: [{ value: '6am', label: 'we open' }, { value: '10pm', label: 'last order' }] }]] }),
      sec('menu', { props: { anchor: 'menu', layout: 'sticky' }, blocks: [kicker('The menu'), h2('Three things we do well'), ['rows', { style: 'lines', items: [{ label: 'Full breakfast', detail: 'Eggs, sausage, chapati, fruit, tea or coffee', value: 'KSh 550' }, { label: 'Chapati and beans', detail: 'The one the regulars order', value: 'KSh 250' }, { label: 'Nyama choma plate', detail: 'Half a kilo, kachumbari, ugali', value: 'KSh 900' }, { label: 'Pilau on Fridays', detail: 'Until it runs out', value: 'KSh 400' }, { label: 'Cappuccino', detail: 'Kenyan beans, roasted in Ruiru', value: 'KSh 250' }, { label: 'Fresh juice', detail: 'Passion, mango or tree tomato', value: 'KSh 200' }] }]] }),
      sec('faq', { props: { layout: 'rail', background: '#e5ebe0' }, blocks: [h2('Before you come'), ['faq', { items: [{ q: 'Can I book for a group?', a: 'Yes, from six people. Send us a message the day before and we will put tables together.' }, { q: 'Do you take M-Pesa?', a: 'Till number at the counter. Cash and card too.' }, { q: 'Is there parking?', a: 'Six spaces behind the building. After that, the street.' }] }]] }),
      sec('contact', { props: { anchor: 'contact', layout: 'indent' }, blocks: [h2('Find us'), ['text', { text: 'Next to the bus stage, with the green door. Open every day.' }], ['form', { buttonText: 'Send a message', showPhone: false }]] }),
      foot(label, '#e5ebe0'),
    ],
  }),
  shop: () => ({
    name: 'Mama Mboga Fresh', colors: { primary: '#d9480f', background: '#f7f4ea', text: '#201c14' }, style: { ...FLAT, corners: 'soft', cards: 'flat', signature: 'bignum' },
    description: 'Vegetables and fruit from Kiambu farms, delivered in Nairobi.',
    sections: [
      nav('Mama Mboga Fresh', [{ label: 'This week', href: '#week' }, { label: 'How it works', href: '#how' }, { label: 'Order', href: '#contact' }], 'Order'),
      sec('hero', { props: { layout: 'split', paddingY: 'xl' }, blocks: [kicker('Kiambu to your door'), ['heading', { text: 'Vegetables picked yesterday, at your gate today.', level: 1 }], ['text', { text: 'We buy straight from the farmers we know and deliver across Nairobi, Tuesday to Saturday.', style: 'lead' }], ['button', { text: 'See this week', href: '#week', variant: 'solid' }], ['image', { src: '/photos/hero-market-mombasa-1000.jpg', alt: 'Mangoes, limes, coconuts and cassava on a market stall', rounded: false, creditName: 'RoDobby', creditUrl: 'https://pixabay.com/photos/market-mombasa-fruit-vegetables-280134/' }]] }),
      sec('how', { props: { anchor: 'how', layout: 'stack', background: '#ece6d3' }, blocks: [h2('How it works'), ['card', { title: 'Pick', text: 'Message us your list, or take the weekly box.', variant: 'numbered' }], ['card', { title: 'We buy', text: 'We collect from the farms the same morning.', variant: 'numbered' }], ['card', { title: 'You pay', text: 'M-Pesa when it arrives. Not before.', variant: 'numbered' }]], }),
      sec('week', { props: { anchor: 'week', layout: 'rail' }, blocks: [kicker('This week'), h2('On the stall now'), ['rows', { style: 'lines', items: [{ label: 'Sukuma wiki', detail: 'Big bunch', value: 'KSh 40' }, { label: 'Tomatoes', detail: 'Per kilo', value: 'KSh 120' }, { label: 'Onions', detail: 'Per kilo', value: 'KSh 130' }, { label: 'Spinach', detail: 'Per bunch', value: 'KSh 50' }, { label: 'Mangoes', detail: 'Six, ripe', value: 'KSh 300' }, { label: 'Weekly family box', detail: 'Eight vegetables, two fruits', value: 'KSh 1,500' }] }]] }),
      sec('contact', { props: { anchor: 'contact', layout: 'rail', background: 'primary' }, blocks: [h2('Order for this week'), ['text', { text: 'Send your list and your estate. We confirm the price and the time.' }], ['form', { buttonText: 'Send my list', showPhone: true }]] }),
      foot(label, '#ece6d3'),
    ],
  }),
  services: () => ({
    name: 'Fundi Works Garage', colors: { primary: '#1d4ed8', background: '#f2f3f5', text: '#14151a' }, style: { ...FLAT, cards: 'flat', headings: 'tight', density: 'tight', edges: 'slant', texture: 'grid' },
    description: 'Servicing, brakes and diagnostics on Mombasa Road.',
    sections: [
      nav('Fundi Works', [{ label: 'Services', href: '#services' }, { label: 'Questions', href: '#faq' }, { label: 'Book', href: '#contact' }], 'Book a service'),
      sec('hero', { props: { layout: 'bleed', paddingY: 'xl' }, blocks: [['heading', { text: 'Told what is wrong, and what it costs, before we start.', level: 1 }], ['text', { text: 'A garage on Mombasa Road. We show you the old part and write the price down first.', style: 'lead' }], ['button', { text: 'Book a service', href: '#contact', variant: 'solid' }]] }),
      sec('services-intro', { props: { anchor: 'services', paddingY: 'm' }, blocks: [h2('What we fix')] }),
      sec('services', { props: { paddingY: 'm', columns: 3, variant: 'lines' }, blocks: [['card', { title: 'Full service', text: 'Oil, filters, plugs and a 20-point check. Two hours.', variant: 'outlined' }], ['card', { title: 'Brakes', text: 'Pads, discs and fluid. Tested on the road before you pay.', variant: 'outlined' }], ['card', { title: 'Diagnostics', text: 'Warning light on? We read it and tell you in plain words.', variant: 'outlined' }]] }),
      sec('stats', { props: { paddingY: 'm', background: 'primary' }, blocks: [['stats', { items: [{ value: '2 hrs', label: 'typical service' }, { value: '30 days', label: 'on every repair' }, { value: 'Quote first', label: 'in writing' }] }]] }),
      sec('faq', { props: { anchor: 'faq', layout: 'rail' }, blocks: [h2('Questions'), ['faq', { items: [{ q: 'Do you work on all makes?', a: 'Most Japanese and European cars. If we cannot do it well, we will say so.' }, { q: 'Can I wait while it is done?', a: 'Yes. Tea is free and the seats are comfortable.' }, { q: 'What if the problem returns?', a: 'Come back within 30 days and we fix it without charge.' }] }]] }),
      sec('contact', { props: { anchor: 'contact', layout: 'asym', background: '#e4e6ea' }, blocks: [h2('Book a service'), ['text', { text: 'Tell us the car and what it is doing.' }], ['form', { buttonText: 'Request a slot', showPhone: true }]] }),
      foot(label, '#e4e6ea'),
    ],
  }),
  portfolio: () => ({
    name: 'Zawadi Studio', colors: { primary: '#6d28d9', background: '#f5f2f7', text: '#1a1520' }, style: { ...FLAT, corners: 'sharp', headings: 'tight', density: 'airy', signature: 'arch' },
    description: 'Wedding and portrait photography in Nairobi.',
    sections: [
      nav('Zawadi Studio', [{ label: 'Work', href: '#work' }, { label: 'Packages', href: '#packages' }, { label: 'Enquire', href: '#contact' }]),
      sec('statement', { props: { paddingY: 'xl', width: 'narrow', align: 'left' }, blocks: [kicker('Photography, Nairobi'), ['text', { text: 'Pictures you will still want on the wall in twenty years.', style: 'statement', align: 'left' }], ['text', { text: 'Weddings, families and portraits. One photographer, no rush, and every photo edited by hand.', style: 'lead', align: 'left' }]] }),
      sec('packages-intro', { props: { anchor: 'packages', paddingY: 'm', layout: 'indent' }, blocks: [h2('Packages')] }),
      sec('packages', { props: { paddingY: 'm', columns: 3 }, blocks: [['pricing', { name: 'Portrait', price: 'KSh 8,000', period: 'one hour', features: ['25 edited photos', 'One location', 'Ready in a week'], buttonText: 'Enquire', href: '#contact', highlight: false }], ['pricing', { name: 'Family', price: 'KSh 15,000', period: 'two hours', features: ['50 edited photos', 'Two locations', 'A printed album'], buttonText: 'Enquire', href: '#contact', highlight: true }], ['pricing', { name: 'Wedding', price: 'KSh 90,000', period: 'full day', features: ['400 edited photos', 'Second photographer', 'Online gallery for a year'], buttonText: 'Enquire', href: '#contact', highlight: false }]] }),
      sec('faq', { props: { layout: 'rail', background: '#ebe6f0' }, blocks: [h2('How it goes'), ['faq', { items: [{ q: 'How far ahead should I book?', a: 'Weddings, three months. Portraits, a week or two.' }, { q: 'Do you travel?', a: 'Yes. Outside Nairobi we add the cost of the trip.' }] }]] }),
      sec('contact', { props: { anchor: 'contact', layout: 'stack', width: 'narrow' }, blocks: [h2('Enquire'), ['text', { text: 'Tell us the date, the place and what you have in mind.' }], ['form', { buttonText: 'Send enquiry', showPhone: true }]] }),
      foot(label, '#ebe6f0'),
    ],
  }),
}

export const SHOWCASE_IDS = Object.keys(builders)
export const showcases = Object.fromEntries(SHOWCASE_IDS.map((id) => [id, true]))

export function createShowcaseSite(id) {
  const b = builders[id]
  if (!b) throw new Error(`Unknown sample site: ${id}`)
  const d = b()
  return {
    version: 1,
    name: d.name,
    theme: { colors: d.colors, fonts: { ...fonts }, style: d.style },
    pages: [{ id: crypto.randomUUID(), title: 'Home', slug: '', seo: { description: d.description }, sections: d.sections }],
  }
}
