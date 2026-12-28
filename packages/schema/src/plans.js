// The plans, in one place. The API enforces these, and the plans page and landing page show them.
// Every number here can be changed freely; nothing else needs touching.
const MB = 1024 * 1024

export const PLAN_ORDER = ['free', 'starter', 'pro']

export const PLANS = {
  free: {
    key: 'free', name: 'Free', priceKes: 0, priceUsd: 0,
    sites: 1, pages: 1, storageBytes: 25 * MB, maxImageBytes: 3 * MB,
    ai: { generate: 1, edit: 10 },
    forms: 20, analytics: false,
    badge: true, customDomain: false,
  },
  starter: {
    key: 'starter', name: 'Starter', priceKes: 650, priceUsd: 5,
    sites: 3, pages: 10, storageBytes: 1024 * MB, maxImageBytes: 8 * MB,
    ai: { generate: 10, edit: 200 },
    forms: 500, analytics: true,
    badge: false, customDomain: true,
  },
  pro: {
    key: 'pro', name: 'Pro', priceKes: 1550, priceUsd: 12,
    sites: 10, pages: 30, storageBytes: 5120 * MB, maxImageBytes: 10 * MB,
    ai: { generate: 30, edit: 600 },
    forms: 3000, analytics: true,
    badge: false, customDomain: true,
  },
}

export const getPlan = (key) => PLANS[key] || PLANS.free

const size = (bytes) => (bytes >= 1024 * MB ? `${bytes / (1024 * MB)} GB` : `${Math.round(bytes / MB)} MB`)
const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

// The lines shown on a plan card.
export function planFeatures(key) {
  const p = getPlan(key)
  return [
    `${n(p.sites, 'site')}, up to ${n(p.pages, 'page')} each`,
    p.customDomain ? 'Your own domain, or a free yourname.projectech.dev address' : 'A free yourname.projectech.dev address',
    p.badge ? 'A small "Made with ProjecTech" badge' : 'No ProjecTech badge',
    `${n(p.ai.generate, 'AI-built site')} and ${n(p.ai.edit, 'AI edit')} a month`,
    `${size(p.storageBytes)} of images`,
    `${p.forms.toLocaleString()} contact-form messages a month`,
    p.analytics ? 'Visitor stats' : null,
  ].filter(Boolean)
}
