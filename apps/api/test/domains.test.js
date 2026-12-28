import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setup } from './helpers.js'
import { normalizeHostname, counterpart, recordsFor, interpret } from '../src/lib/domains.js'

let t, owner, site, calls, hostState
const json = (r) => r.json()
const api = (path, o = {}) => t.call(`/api/sites/${site.id}/domain${path}`, { cookie: owner, ...o })
const asDomain = (host, path = '/', o = {}) => t.call(path, { method: 'GET', host, ...o })

// A stand-in for Cloudflare. hostState decides what it says each hostname is doing.
function fakeCloudflare(method, path) {
  calls.push(`${method} ${path}`)
  if (method === 'POST') {
    const id = `cf-${calls.length}`
    hostState[id] = { status: 'pending', ssl: 'pending_validation' }
    return { id, status: 'pending', ssl: { status: 'pending_validation' } }
  }
  const id = path.split('/').pop()
  if (method === 'GET') return { id, status: hostState[id].status, ssl: { status: hostState[id].ssl } }
  return {}
}
const goLive = () => { for (const k of Object.keys(hostState)) hostState[k] = { status: 'active', ssl: 'active' } }

beforeAll(async () => {
  t = await setup()
  owner = await t.signup('dom-owner@example.com')
  await t.env.DB.prepare("UPDATE users SET email_verified = 1, plan = 'starter' WHERE email = 'dom-owner@example.com'").run()
  site = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Kahawa Corner' } }))).site
  await t.call(`/api/sites/${site.id}/publish`, { cookie: owner })
})
afterAll(() => t.dispose())
beforeEach(() => { t.env.CF_MOCK = fakeCloudflare; t.env.CF_SIMULATE = ''; calls = []; hostState = hostState || {} })

describe('domain names', () => {
  const env = { SITES_DOMAIN: 'projectech.dev' }
  it('cleans up what people paste', () => {
    expect(normalizeHostname('  HTTPS://WWW.Kahawa.co.ke/menu?x=1 ', env).hostname).toBe('www.kahawa.co.ke')
    expect(normalizeHostname('kahawa.co.ke:8080', env).hostname).toBe('kahawa.co.ke')
  })
  it('refuses things that are not a bought domain', () => {
    for (const bad of ['', 'kahawa', 'a b.com', '-x.com', 'x_y.com', '12.34.56.78', 'projectech.dev', 'shop.projectech.dev', 'mine.workers.dev', 'localhost', 'x.localhost', 'a.c', 'x'.repeat(260) + '.com']) {
      expect(normalizeHostname(bad, env).error, bad).toBeTruthy()
    }
  })
  it('knows the www and bare twins', () => {
    expect(counterpart('www.kahawa.co.ke')).toBe('kahawa.co.ke')
    expect(counterpart('kahawa.co.ke')).toBe('www.kahawa.co.ke')
    expect(counterpart('kahawa.com')).toBe('www.kahawa.com')
    expect(counterpart('shop.kahawa.com')).toBeNull()
  })
  it('says which record to add', () => {
    expect(recordsFor({}, 'www.kahawa.co.ke')).toEqual([{ type: 'CNAME', name: 'www', value: 'sites.projectech.dev' }])
    expect(recordsFor({}, 'kahawa.co.ke')[0].name).toBe('@')
    expect(recordsFor({}, 'shop.kahawa.com')[0].name).toBe('shop')
  })
  it('turns Cloudflare statuses into plain ones', () => {
    expect(interpret({ id: 'a', status: 'active', ssl: { status: 'active' } }).status).toBe('active')
    expect(interpret({ id: 'a', status: 'pending', ssl: { status: 'pending_validation' } }).status).toBe('pending')
    expect(interpret({ id: 'a', status: 'active', ssl: { status: 'pending_deployment' } }).detail).toMatch(/padlock/)
    expect(interpret({ id: 'a', status: 'blocked' }).status).toBe('failed')
  })
})

describe('connecting a domain', () => {
  it('is off until Cloudflare is set up', async () => {
    t.env.CF_MOCK = undefined
    const res = await api('', { body: { hostname: 'www.kahawa.co.ke' } })
    expect(res.status).toBe(503)
    expect((await json(res)).code).toBe('domains_unavailable')
    expect((await json(await api('', { method: 'GET' }))).available).toBe(false)
  })

  it('needs login, and the site must be yours', async () => {
    expect((await t.call(`/api/sites/${site.id}/domain`, { method: 'GET' })).status).toBe(401)
    const other = await t.signup('dom-other@example.com')
    expect((await t.call(`/api/sites/${site.id}/domain`, { method: 'GET', cookie: other })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}/domain`, { cookie: other, body: { hostname: 'www.x.com' } })).status).toBe(404)
    expect((await t.call(`/api/sites/${site.id}/domain`, { method: 'DELETE', cookie: other })).status).toBe(404)
  })

  it('rejects bad names before calling Cloudflare', async () => {
    const res = await api('', { body: { hostname: 'projectech.dev' } })
    expect(res.status).toBe(400)
    expect(calls).toEqual([])
  })

  it('adds the main address and its www twin, and says what to do', async () => {
    const res = await api('', { body: { hostname: 'WWW.Kahawa.co.ke' } })
    expect(res.status).toBe(201)
    const out = await json(res)
    expect(out.available).toBe(true)
    expect(out.domains.map((d) => [d.hostname, d.main, d.status])).toEqual([['www.kahawa.co.ke', true, 'pending'], ['kahawa.co.ke', false, 'pending']])
    expect(out.domains[0].records).toEqual([{ type: 'CNAME', name: 'www', value: 'sites.projectech.dev' }])
    expect(out.domains[1].redirectsTo).toBe('www.kahawa.co.ke')
    expect(calls.filter((c) => c.startsWith('POST'))).toHaveLength(2)
  })

  it('does not serve a domain before it is live', async () => {
    expect((await asDomain('www.kahawa.co.ke')).status).toBe(404)
  })

  it('keeps one domain per site and one site per domain', async () => {
    const again = await api('', { body: { hostname: 'www.other.com' } })
    expect(again.status).toBe(409)
    expect((await json(again)).code).toBe('domain_exists')
    const site2 = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Second' } }))).site
    const taken = await t.call(`/api/sites/${site2.id}/domain`, { cookie: owner, body: { hostname: 'kahawa.co.ke' } })
    expect(taken.status).toBe(409)
    expect((await json(taken)).code).toBe('domain_taken')
    await t.call(`/api/sites/${site2.id}`, { method: 'DELETE', cookie: owner })
  })

  it('goes live once Cloudflare says so, and then serves the site', async () => {
    expect((await json(await api('', { method: 'GET' }))).domains[0].status).toBe('pending')
    goLive()
    const out = await json(await api('', { method: 'GET' }))
    expect(out.domains.map((d) => d.status)).toEqual(['active', 'active'])
    const res = await asDomain('www.kahawa.co.ke')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('<title>Kahawa Corner</title>')
    // The saved pages were drawn again with the real address.
    expect(html).toContain('rel="canonical" href="https://www.kahawa.co.ke/"')
  })

  it('sends the twin spelling to the main address', async () => {
    const res = await asDomain('kahawa.co.ke', '/about?x=1', { redirect: 'manual' })
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe('https://www.kahawa.co.ke/about?x=1')
  })

  it('does not serve other hosts', async () => {
    expect((await asDomain('www.unknown-shop.com')).status).toBe(404)
  })

  it('takes a lapsed plan to the free address instead of breaking', async () => {
    await t.env.DB.prepare("UPDATE users SET plan = 'free' WHERE email = 'dom-owner@example.com'").run()
    const res = await asDomain('www.kahawa.co.ke', '/', { redirect: 'manual' })
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://kahawa-corner.projectech.dev/')
    expect((await t.call('/', { method: 'GET', host: `${site.subdomain}.localhost:8787` })).status).toBe(200)
    await t.env.DB.prepare("UPDATE users SET plan = 'starter' WHERE email = 'dom-owner@example.com'").run()
  })

  it('stops serving when removed, and releases the names at Cloudflare', async () => {
    const out = await json(await api('', { method: 'DELETE' }))
    expect(out.domains).toEqual([])
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(2)
    expect((await asDomain('www.kahawa.co.ke')).status).toBe(404)
  })

  it('releases domains when the whole site is deleted', async () => {
    const s = (await json(await t.call('/api/sites', { cookie: owner, body: { name: 'Doomed' } }))).site
    await t.call(`/api/sites/${s.id}/domain`, { cookie: owner, body: { hostname: 'shop.doomed.com' } })
    calls = []
    await t.call(`/api/sites/${s.id}`, { method: 'DELETE', cookie: owner })
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(1)
    expect((await t.env.DB.prepare('SELECT COUNT(*) n FROM domains WHERE hostname = ?').bind('shop.doomed.com').first()).n).toBe(0)
  })

  it('undoes everything if Cloudflare refuses', async () => {
    t.env.CF_MOCK = (m) => { if (m === 'POST') throw Object.assign(new Error('Hostname already exists on another zone'), { status: 409 }); return {} }
    const res = await api('', { body: { hostname: 'www.nope.com' } })
    expect(res.status).toBe(422)
    expect((await json(res)).code).toBe('domain_failed')
    expect((await json(await api('', { method: 'GET' }))).domains).toEqual([])
  })

  it('stops adding when near the free allowance', async () => {
    t.env.DOMAINS_GLOBAL_CAP = '1'
    const res = await api('', { body: { hostname: 'www.full.com' } })
    expect(res.status).toBe(503)
    expect((await json(res)).code).toBe('domains_full')
    t.env.DOMAINS_GLOBAL_CAP = ''
  })

  it('can be tried locally with the simulation switch', async () => {
    t.env.CF_MOCK = undefined
    t.env.CF_SIMULATE = 'true'
    const res = await api('', { body: { hostname: 'www.pretend.localhost' } })
    expect(res.status).toBe(201)
    expect((await json(res)).domains[0].status).toBe('pending')
    await t.env.DB.prepare('UPDATE domains SET created_at = created_at - 60').run()
    expect((await json(await api('', { method: 'GET' }))).domains[0].status).toBe('active')
    expect((await asDomain('www.pretend.localhost:8787')).status).toBe(200)
    await api('', { method: 'DELETE' })
    t.env.CF_SIMULATE = ''
  })
})
