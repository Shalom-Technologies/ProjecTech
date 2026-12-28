const RESERVED = new Set([
  'www', 'api', 'app', 'admin', 'mail', 'ftp', 'blog', 'status', 'help', 'support', 'dashboard',
  'login', 'signup', 'assets', 'static', 'cdn', 'dev', 'staging', 'test', 'sites', 'projectech',
  'billing', 'docs', 'smtp', 'imap', 'ns1', 'ns2', 'media', 'img', 'images',
  // Names people could use to impersonate someone: payment services, banks, big brands, government and "security" words.
  'mpesa', 'm-pesa', 'safaricom', 'airtel', 'telkom', 'kcb', 'equity', 'coop', 'cooperative', 'absa', 'stanbic', 'ncba', 'dtb', 'familybank',
  'paypal', 'stripe', 'paystack', 'flutterwave', 'visa', 'mastercard', 'google', 'gmail', 'facebook', 'instagram', 'whatsapp', 'tiktok',
  'twitter', 'amazon', 'apple', 'microsoft', 'netflix', 'cloudflare', 'anthropic', 'claude', 'secure', 'security', 'verify', 'verification',
  'account', 'accounts', 'payment', 'payments', 'pay', 'bank', 'banking', 'wallet', 'official', 'kra', 'ecitizen', 'nhif', 'nssf', 'sha',
  'gov', 'government', 'police', 'court', 'hr', 'abuse', 'postmaster', 'webmaster', 'root', 'noreply', 'no-reply', 'info', 'sales', 'contact',
])

export const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/

export function isValidSubdomain(s) {
  return SUBDOMAIN_RE.test(s) && !RESERVED.has(s) && !s.includes('--')
}

export function slugify(name) {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '')
  return base.length >= 3 ? base : 'site'
}

// Finds a free subdomain based on the name, adding a short random suffix if needed.
export async function uniqueSubdomain(db, name) {
  const base = slugify(name)
  for (let i = 0; i < 6; i++) {
    const suffix = i === 0 ? '' : '-' + Math.random().toString(36).slice(2, 6)
    const candidate = (base + suffix).slice(0, 30)
    if (!isValidSubdomain(candidate)) continue
    const taken = await db.prepare('SELECT 1 FROM sites WHERE subdomain = ?').bind(candidate).first()
    if (!taken) return candidate
  }
  return 'site-' + crypto.randomUUID().slice(0, 8)
}
