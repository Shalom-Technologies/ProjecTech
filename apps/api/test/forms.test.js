import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { setup } from './helpers.js'

let t, owner, site
const json = (r) => r.json()
const HOST = (s) => `${s}.localhost:8787`
const visit = (sub, path = '/', opts = {}) => t.call(path, { method: 'GET', host: HOST(sub), ...opts })
const post = (fields, opts = {}) =>
  t.call('/_form', {
    host: HOST(site.subdomain),
    raw: new TextEncoder().encode(new URLSearchParams(fields).toString()),
    type: 'application/x-www-form-urlencoded',
    ...opts,
  })
const good = { f: 'abc', name: 'Wanjiru', email: 'wanjiru@example.com', phone: '0700 000 000', message: 'Do you deliver to Nakuru?' }

beforeAll(async () => {
  t = await setup()
  owner = await t.signup('forms-owner@example.com')
  await t.env.DB.prepare("UPDATE users SET email_verified = 1 WHERE email = 'forms-owner@example.com'").run()
  site = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Kahawa' } }))).site
  await t.call(`/api/sites/${site.id}/publish`, { cookie: owner })
})
afterAll(() => t.dispose())

describe('contact forms', () => {
  it('publishes a real form that posts back to the site', async () => {
    // The blank site's contact section holds a form block; add one the simple way by editing content.
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie: owner }))).site
    const content = structuredClone(full.content)
    content.pages[0].sections.push({ id: 's-contact', type: 'contact', props: {}, blocks: [{ id: 'form1', type: 'form', props: { buttonText: 'Send it', showPhone: true } }] })
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie: owner, body: { content, baseVersion: full.version } })).status).toBe(200)
    await t.call(`/api/sites/${site.id}/publish`, { cookie: owner })
    const html = await (await visit(site.subdomain)).text()
    expect(html).toMatch(/<form class="sv-form"[^>]*action="\/_form"/)
    expect(html).toMatch(/<form class="sv-form"[^>]*method="post"/)
    expect(html).toContain('name="f" value="form1"')
    expect(html).toContain('Send it')
    expect(html).not.toMatch(/<script/i)
  })

  it('stores a message and shows it to the owner only', async () => {
    const res = await post(good)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('Thank you!')
    expect(html).toContain('Back to Kahawa')
    expect(html).toContain('<svg')
    expect(html).not.toMatch(/<script/i)
    const inbox = await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))
    expect(inbox.unread).toBe(1)
    expect(inbox.messages[0]).toMatchObject({ name: 'Wanjiru', email: 'wanjiru@example.com', message: 'Do you deliver to Nakuru?', read: false })
    const other = await t.signup('forms-other@example.com')
    expect((await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: other })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}/messages`, { method: 'GET' })).status).toBe(401)
  })

  it('marks messages read and deletes them', async () => {
    const m = (await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))).messages[0]
    await t.call(`/api/sites/${site.id}/messages/${m.id}`, { method: 'PATCH', cookie: owner, body: { read: true } })
    expect((await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))).unread).toBe(0)
    await t.call(`/api/sites/${site.id}/messages/${m.id}`, { method: 'DELETE', cookie: owner })
    expect((await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))).messages).toHaveLength(0)
  })

  it('rejects bad input and robots, and keeps nothing from them', async () => {
    expect((await post({ ...good, email: 'nope' })).status).toBe(400)
    expect((await post({ ...good, name: '   ' })).status).toBe(400)
    expect((await post({ ...good, message: '' })).status).toBe(400)
    const robot = await post({ ...good, website: 'http://spam.example' })
    expect(robot.status).toBe(200) // looks like it worked, so the robot moves on
    expect((await t.call('/_form', { host: HOST(site.subdomain), raw: new TextEncoder().encode('{"a":1}'), type: 'application/json' })).status).toBe(400)
    expect((await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))).messages).toHaveLength(0)
  })

  it('stores hostile text as plain text', async () => {
    await post({ ...good, name: '<script>alert(1)</script>', message: '<img src=x onerror=alert(1)>' })
    const m = (await json(await t.call(`/api/sites/${site.id}/messages`, { method: 'GET', cookie: owner }))).messages[0]
    expect(m.name).toBe('<script>alert(1)</script>') // stored as typed; the app shows it as text, never as markup
    await t.env.DB.prepare('DELETE FROM submissions').run()
  })

  it('cannot post to an unpublished or unknown site', async () => {
    const res = await t.call('/_form', { host: HOST('nobody-here'), raw: new TextEncoder().encode(new URLSearchParams(good).toString()), type: 'application/x-www-form-urlencoded' })
    expect(res.status).toBe(404)
  })

  it('slows down a flood from one address', async () => {
    let last
    for (let i = 0; i < 7; i++) last = await post(good, { ip: '9.9.9.9' })
    expect([200, 429]).toContain(last.status)
    const statuses = []
    for (let i = 0; i < 3; i++) statuses.push((await post(good, { ip: '9.9.9.9' })).status)
    expect(statuses).toContain(429)
    await t.env.DB.prepare('DELETE FROM submissions').run()
  })

  it('stops storing when the plan allowance is used up', async () => {
    await t.env.DB.prepare('DELETE FROM rate_limits').run()
    const now = Math.floor(Date.now() / 1000)
    for (let i = 0; i < 20; i++) {
      await t.env.DB.prepare('INSERT INTO submissions (id, site_id, form_id, name, email, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(`x${i}`, site.id, 'f', 'n', 'a@b.co', '', 'm', now).run()
    }
    const res = await post(good, { ip: '8.8.4.4' })
    expect(res.status).toBe(403)
    expect(await res.text()).toContain('cannot take any more messages')
    await t.env.DB.prepare("UPDATE users SET plan = 'starter' WHERE email = 'forms-owner@example.com'").run()
    expect((await post(good, { ip: '8.8.4.5' })).status).toBe(200)
    await t.env.DB.prepare("UPDATE users SET plan = 'free' WHERE email = 'forms-owner@example.com'").run()
    await t.env.DB.prepare('DELETE FROM submissions').run()
  })
})

describe('visit counts', () => {
  it('counts page views without cookies, ignores robots, and shows stats from Starter up', async () => {
    await t.env.DB.prepare('DELETE FROM view_stats').run()
    const h = { headers: { 'user-agent': 'Mozilla/5.0', referer: 'https://www.google.com/search?q=kahawa' } }
    const res = await visit(site.subdomain, '/', h)
    expect(res.headers.get('set-cookie')).toBeNull()
    await visit(site.subdomain, '/', { headers: { 'user-agent': 'Mozilla/5.0' } })
    await visit(site.subdomain, '/', { headers: { 'user-agent': 'Googlebot/2.1' } })
    await visit(site.subdomain, '/', { method: 'HEAD', headers: { 'user-agent': 'Mozilla/5.0' } })
    expect((await json(await t.call(`/api/sites/${site.id}/stats`, { method: 'GET', cookie: owner }))).locked).toBe(true)
    await t.env.DB.prepare("UPDATE users SET plan = 'starter' WHERE email = 'forms-owner@example.com'").run()
    const s = await json(await t.call(`/api/sites/${site.id}/stats`, { method: 'GET', cookie: owner }))
    expect(s.locked).toBe(false)
    expect(s.total).toBe(2)
    expect(s.days).toHaveLength(30)
    expect(s.pages[0]).toEqual({ key: '/', count: 2 })
    expect(s.referrers).toEqual(expect.arrayContaining([{ key: 'google.com', count: 1 }, { key: '(direct)', count: 1 }]))
    await t.env.DB.prepare("UPDATE users SET plan = 'free' WHERE email = 'forms-owner@example.com'").run()
  })
})
