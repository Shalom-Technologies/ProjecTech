import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { setup } from './helpers.js'
import { weakPassword } from '../src/lib/passwords.js'
import { runMaintenance } from '../src/lib/maintenance.js'
import { isValidSubdomain } from '../src/lib/slug.js'

let t
const json = (r) => r.json()
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))
beforeAll(async () => { t = await setup() })
afterAll(() => t.dispose())

describe('API hygiene', () => {
  it('marks every answer as data, not a page', async () => {
    const res = await t.call('/api/health', { method: 'GET' })
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
  })
  it('no longer offers setup-time routes to strangers', async () => {
    expect((await t.call('/api/infra-check', { method: 'GET' })).status).toBe(404)
    expect((await t.call('/api/sample-site', { method: 'GET' })).status).toBe(404)
  })
  it('refuses oversized requests before reading them', async () => {
    const res = await t.call('/api/auth/login', { body: { email: 'a@b.co', password: 'x' }, headers: { 'content-length': String(3 * 1024 * 1024) } })
    expect(res.status).toBe(413)
    const big = await t.call('/api/sites/x/media', { raw: new Uint8Array(4), type: 'image/png', headers: { 'content-length': String(12 * 1024 * 1024) } })
    expect(big.status).toBe(413)
  })
  it('still refuses another website posting for a logged-in user', async () => {
    const cookie = await t.signup('csrf@example.com')
    const res = await t.call('/api/sites', { cookie, body: { name: 'Evil' }, headers: { origin: 'https://evil.example' } })
    expect(res.status).toBe(403)
  })
})

describe('passwords', () => {
  it('rejects the easiest ones', () => {
    for (const p of ['password123', 'Password123', '12345678', 'qwertyuiop', 'aaaaaaaa', 'mpesa123']) expect(weakPassword(p), p).toBeTruthy()
    expect(weakPassword('sam@example.com', 'sam@example.com')).toBeTruthy()
    expect(weakPassword('tumbleweed-orbit-47')).toBe('')
  })
  it('applies at signup and reset', async () => {
    const res = await t.call('/api/auth/signup', { body: { name: 'W', email: 'weak@example.com', password: 'password123' } })
    expect(res.status).toBe(400)
    expect((await json(res)).code).toBe('weak_password')
  })
})

describe('your account', () => {
  it('changes the password, keeps this device, signs out the rest', async () => {
    const a = await t.signup('chpw@example.com')
    const login = await t.call('/api/auth/login', { body: { email: 'chpw@example.com', password: 'supersecret1' } })
    const b = login.headers.get('set-cookie').split(';')[0]
    expect((await t.call('/api/auth/change-password', { cookie: a, body: { current: 'wrong-one', password: 'new-password-xyz-9' } })).status).toBe(403)
    expect((await t.call('/api/auth/change-password', { cookie: a, body: { current: 'supersecret1', password: 'password123' } })).status).toBe(400)
    expect((await t.call('/api/auth/change-password', { cookie: a, body: { current: 'supersecret1', password: 'new-password-xyz-9' } })).status).toBe(200)
    expect((await json(await t.call('/api/auth/me', { method: 'GET', cookie: a }))).user).not.toBeNull()
    expect((await json(await t.call('/api/auth/me', { method: 'GET', cookie: b }))).user).toBeNull()
    expect((await t.call('/api/auth/login', { body: { email: 'chpw@example.com', password: 'new-password-xyz-9' } })).status).toBe(200)
    expect((await t.call('/api/auth/login', { body: { email: 'chpw@example.com', password: 'supersecret1' } })).status).toBe(401)
  })

  it('deletes everything when asked, but only with the right password', async () => {
    const cookie = await t.signupVerified('bye@example.com')
    await t.env.DB.prepare("UPDATE users SET plan = 'starter' WHERE email = 'bye@example.com'").run()
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Goodbye' } }))).site
    const { media } = await json(await t.call(`/api/sites/${site.id}/media?name=a.png`, { cookie, raw: PNG, type: 'image/png' }))
    await t.call(`/api/sites/${site.id}/publish`, { cookie })
    await t.env.DB.prepare("INSERT INTO submissions (id, site_id, form_id, name, email, phone, message, created_at) VALUES ('s1', ?, 'f', 'n', 'a@b.co', '', 'm', 1)").bind(site.id).run()
    const released = []
    t.env.CF_MOCK = (m, path) => { released.push(`${m} ${path}`); return { id: 'cf-1', status: 'pending', ssl: { status: 'pending_validation' } } }
    await t.call(`/api/sites/${site.id}/domain`, { cookie, body: { hostname: 'shop.byebye.com' } })
    released.length = 0

    expect((await t.call('/api/auth/account', { method: 'DELETE', cookie, body: { password: 'not-my-password' } })).status).toBe(403)
    expect((await t.call('/api/auth/me', { method: 'GET', cookie })).status).toBe(200)

    const res = await t.call('/api/auth/account', { method: 'DELETE', cookie, body: { password: 'supersecret1' } })
    expect(res.status).toBe(200)
    expect((await json(await t.call('/api/auth/me', { method: 'GET', cookie }))).user).toBeNull()
    const count = async (sql, ...a) => (await t.env.DB.prepare(sql).bind(...a).first()).n
    expect(await count("SELECT COUNT(*) n FROM users WHERE email = 'bye@example.com'")).toBe(0)
    expect(await count('SELECT COUNT(*) n FROM sites WHERE id = ?', site.id)).toBe(0)
    expect(await count('SELECT COUNT(*) n FROM published_pages WHERE site_id = ?', site.id)).toBe(0)
    expect(await count('SELECT COUNT(*) n FROM submissions WHERE site_id = ?', site.id)).toBe(0)
    expect(await count('SELECT COUNT(*) n FROM domains WHERE site_id = ?', site.id)).toBe(0)
    expect(await count('SELECT COUNT(*) n FROM media WHERE id = ?', media.id)).toBe(0)
    expect(released.filter((r) => r.startsWith('DELETE'))).toHaveLength(1) // the domain was released at Cloudflare
    expect((await t.call(media.url, { method: 'GET' })).status).toBe(404)
    t.env.CF_MOCK = undefined
  })
})

describe('AI and email', () => {
  it('keeps the AI for verified email addresses', async () => {
    const cookie = await t.signup('unverified-ai@example.com')
    const a = await t.call('/api/sites', { cookie, body: { name: 'AI Site', templateId: 'ai', prompt: 'A cafe in Nakuru selling coffee and cakes.' } })
    expect(a.status).toBe(403)
    expect((await json(a)).code).toBe('email_unverified')
    const b = await t.call('/api/ai/usage', { method: 'GET', cookie })
    expect(b.status).toBe(403)
  })
})

describe('suspending an account', () => {
  it('switches off the API, the site and its pictures', async () => {
    const cookie = await t.signupVerified('bad@example.com')
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Totally Legit Bank' } }))).site
    const { media } = await json(await t.call(`/api/sites/${site.id}/media?name=a.png`, { cookie, raw: PNG, type: 'image/png' }))
    await t.call(`/api/sites/${site.id}/publish`, { cookie })
    const host = `${site.subdomain}.localhost:8787`
    expect((await t.call('/', { method: 'GET', host })).status).toBe(200)
    expect((await t.call(media.url, { method: 'GET' })).status).toBe(200)

    await t.env.DB.prepare("UPDATE users SET suspended = 1 WHERE email = 'bad@example.com'").run()
    const api = await t.call('/api/sites', { method: 'GET', cookie })
    expect(api.status).toBe(403)
    expect((await json(api)).code).toBe('suspended')
    expect((await t.call('/', { method: 'GET', host })).status).toBe(404)
    const form = await t.call('/_form', { host, raw: new TextEncoder().encode('name=a&email=a%40b.co&message=hi&f=x'), type: 'application/x-www-form-urlencoded' })
    expect(form.status).toBe(404)
    expect((await t.call(media.url, { method: 'GET' })).status).toBe(404)

    await t.env.DB.prepare("UPDATE users SET suspended = 0 WHERE email = 'bad@example.com'").run()
    expect((await t.call('/', { method: 'GET', host })).status).toBe(200)
  })
  it('keeps names that could fool people', () => {
    for (const n of ['mpesa', 'safaricom', 'paypal', 'kcb', 'secure', 'verify', 'ecitizen', 'google']) expect(isValidSubdomain(n), n).toBe(false)
    expect(isValidSubdomain('kahawa-corner')).toBe(true)
  })
})

describe('clean-up', () => {
  it('removes what is no longer needed and keeps what is', async () => {
    const now = Math.floor(Date.now() / 1000)
    const db = t.env.DB
    const user = await db.prepare("SELECT id FROM users WHERE email = 'chpw@example.com'").first()
    const owner = await t.signupVerified('keeper@example.com')
    const site = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Keeper' } }))).site
    await db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES ('old-session', ?, ?, ?)").bind(user.id, now - 10, now - 100).run()
    await db.prepare("INSERT INTO email_tokens (id, user_id, type, expires_at) VALUES ('old-token', ?, 'verify', ?)").bind(user.id, now - 10).run()
    await db.prepare("INSERT INTO rate_limits (key, count, reset_at) VALUES ('old-key', 1, ?), ('fresh-key', 1, ?)").bind(now - 7200, now + 600).run()
    await db.prepare("INSERT INTO view_stats (site_id, day, kind, key, count) VALUES (?, '2020-01-01', 'page', '/', 5), (?, ?, 'page', '/', 5)").bind(site.id, site.id, new Date().toISOString().slice(0, 10)).run()
    await db.prepare("INSERT INTO domains (id, site_id, hostname, cf_id, status, created_at) VALUES ('stale', ?, 'stale.example.com', 'sim-1', 'pending', ?), ('fresh', ?, 'fresh.example.com', 'sim-2', 'pending', ?), ('live', ?, 'live.example.com', 'sim-3', 'active', ?)")
      .bind(site.id, now - 8 * 86400, site.id, now - 3600, site.id, now - 30 * 86400).run()

    const report = await runMaintenance(t.env)
    expect(report.stale_domains).toBe(1)
    const has = async (sql) => (await db.prepare(sql).first()).n
    expect(await has("SELECT COUNT(*) n FROM sessions WHERE id = 'old-session'")).toBe(0)
    expect(await has("SELECT COUNT(*) n FROM email_tokens WHERE id = 'old-token'")).toBe(0)
    expect(await has("SELECT COUNT(*) n FROM rate_limits WHERE key = 'old-key'")).toBe(0)
    expect(await has("SELECT COUNT(*) n FROM rate_limits WHERE key = 'fresh-key'")).toBe(1)
    expect(await has("SELECT COUNT(*) n FROM view_stats WHERE day = '2020-01-01'")).toBe(0)
    expect(await has(`SELECT COUNT(*) n FROM view_stats WHERE site_id = '${site.id}' AND day != '2020-01-01'`)).toBe(1)
    expect(await has("SELECT COUNT(*) n FROM domains WHERE id = 'stale'")).toBe(0) // never set up: released
    expect(await has("SELECT COUNT(*) n FROM domains WHERE id IN ('fresh', 'live')")).toBe(2)
    expect((await t.call('/api/auth/me', { method: 'GET', cookie: owner })).status).toBe(200) // real sessions untouched
  })
})

describe('visit counts are saved in batches', () => {
  it('collects many visits and writes them together', async () => {
    const cookie = await t.signupVerified('busy@example.com')
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Busy Cafe' } }))).site
    await t.call(`/api/sites/${site.id}/publish`, { cookie })
    await t.env.DB.prepare('DELETE FROM view_stats').run()
    t.env.STATS_FLUSH_MS = '400'
    const ua = { 'user-agent': 'Mozilla/5.0' }
    await Promise.all(Array.from({ length: 25 }, () => t.call('/', { method: 'GET', host: `${site.subdomain}.localhost:8787`, headers: ua })))
    const rows = async () => (await t.env.DB.prepare("SELECT COALESCE(SUM(count), 0) n FROM view_stats WHERE kind = 'page'").first()).n
    const waiting = await rows()
    await t.settle()
    t.env.STATS_FLUSH_MS = '0'
    expect(waiting).toBe(0) // still waiting to be saved
    expect(await rows()).toBe(25)
    expect((await t.env.DB.prepare("SELECT COUNT(*) n FROM view_stats WHERE kind = 'page'").first()).n).toBe(1) // one row, not 25 writes
  })
})
