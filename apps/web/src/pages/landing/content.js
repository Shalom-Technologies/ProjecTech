// Facts the owner supplies. A section that needs one stays hidden until it is filled in,
// so the public site never shows a placeholder or an invented person.
export const CONTENT = {
  hours: 'We answer email 24/7',
  loadTime: null,    // e.g. { seconds: '1.8', date: '12 January 2027' }, measured on a real phone over 4G
  // Not a ProjecTech customer's shop. A photo from Pixabay (free to use), credited because that is fair, not because it is required.
  heroPhoto: {
    src: '/photos/hero-market-mombasa-1000.jpg',
    srcSet: '/photos/hero-market-mombasa-560.jpg 560w, /photos/hero-market-mombasa-1000.jpg 1000w',
    width: 1000, height: 666,
    alt: 'Mangoes, limes, coconuts and cassava piled on a market stall in Mombasa',
    caption: 'A fruit stall at a market in Mombasa.',
    credit: { name: 'RoDobby', url: 'https://pixabay.com/photos/market-mombasa-fruit-vegetables-280134/' },
  },
  examples: null     // real customer sites, with their permission: [{ name, trade, town, address, image, alt }]
}
export const SUPPORT_EMAIL = 'support@projectech.dev'

// Trades shown on the home page. Each one is a real template, so the example site is a real working site.
export const TRADES = [
  { id: 'salon', list: 'Salon and barber', kind: 'salon or barbershop', sample: 'wanjikuhair' },
  { id: 'cafe', list: 'Restaurant and café', kind: 'restaurant or café', sample: 'kahawacorner' },
  { id: 'shop', list: 'Shop and mini-mart', kind: 'shop', sample: 'mamamboga' },
  { id: 'services', list: 'Garage and repairs', kind: 'garage or repair business', sample: 'fundiworks' },
  { id: 'portfolio', list: 'Photographer, tailor and artist', kind: 'studio', sample: 'zawadistudio' },
]

export const slugOf = (name) => (name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 30)

// Carried from the home page through sign up to the new-site screen, so nothing typed is lost.
export function saveStart({ trade, name, town }) {
  const t = TRADES.find((x) => x.id === trade) || TRADES[0]
  const prompt = name.trim() ? `A ${t.kind} called ${name.trim()}${town.trim() ? ` in ${town.trim()}` : ''}, Kenya.` : ''
  try { sessionStorage.setItem('pt:start', JSON.stringify({ name: name.trim(), prompt, template: '' })) } catch { /* private mode: nothing to carry */ }
}
export function saveTemplate(template) {
  try { sessionStorage.setItem('pt:start', JSON.stringify({ name: '', prompt: '', template })) } catch { /* ignore */ }
}
export function takeStart() {
  try {
    const v = JSON.parse(sessionStorage.getItem('pt:start') || 'null')
    sessionStorage.removeItem('pt:start')
    return v
  } catch { return null }
}
