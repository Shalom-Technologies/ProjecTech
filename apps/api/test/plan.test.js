import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { setup } from './helpers.js'

let t
const json = (r) => r.json()
beforeAll(async () => { t = await setup() })
afterAll(() => t.dispose())

describe('plans', () => {
  it('needs login and shows the free plan to a new user', async () => {
    expect((await t.call('/api/plan', { method: 'GET' })).status).toBe(401)
    const cookie = await t.signup('plan1@example.com')
    const out = await json(await t.call('/api/plan', { method: 'GET', cookie }))
    expect(out.plan).toBe('free')
    expect(out.limits.sites).toBe(1)
    expect(out.usage).toEqual({ sites: 0, storageBytes: 0 })
    expect(out.ai.generate.limit).toBe(1)
  })

  it('cannot switch plans without test mode', async () => {
    t.env.ALLOW_PLAN_SWITCH = ''
    const cookie = await t.signup('plan2@example.com')
    const res = await t.call('/api/plan', { cookie, body: { plan: 'pro' } })
    expect(res.status).toBe(403)
    expect((await json(res)).code).toBe('billing_unavailable')
    expect((await json(await t.call('/api/plan', { method: 'GET', cookie }))).plan).toBe('free')
  })

  it('never turns test mode on by itself in the deployed settings', () => {
    expect(readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')).not.toMatch(/ALLOW_PLAN_SWITCH/)
  })

  it('switches plans in test mode and the limits follow at once', async () => {
    t.env.ALLOW_PLAN_SWITCH = 'true'
    const cookie = await t.signup('plan3@example.com')
    await t.call('/api/sites', { cookie, body: { name: 'One' } })
    expect((await t.call('/api/sites', { cookie, body: { name: 'Two' } })).status).toBe(403)
    const up = await json(await t.call('/api/plan', { cookie, body: { plan: 'starter' } }))
    expect(up.plan).toBe('starter')
    expect(up.limits.sites).toBe(3)
    expect((await t.call('/api/sites', { cookie, body: { name: 'Two' } })).status).toBe(201)
    expect((await t.call('/api/plan', { cookie, body: { plan: 'platinum' } })).status).toBe(400)
    t.env.ALLOW_PLAN_SWITCH = ''
  })

  it('never locks or deletes existing work when downgrading', async () => {
    t.env.ALLOW_PLAN_SWITCH = 'true'
    const cookie = await t.signup('plan4@example.com')
    await t.call('/api/plan', { cookie, body: { plan: 'starter' } })
    const site = (await json(await t.call('/api/sites', { cookie, body: { name: 'Big' } }))).site
    const full = (await json(await t.call(`/api/sites/${site.id}`, { method: 'GET', cookie }))).site
    const content = structuredClone(full.content)
    for (const slug of ['about', 'menu']) content.pages.push({ id: slug, title: slug, slug, seo: { description: '' }, sections: structuredClone(content.pages[0].sections) })
    expect((await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content, baseVersion: full.version } })).status).toBe(200)

    await t.call('/api/plan', { cookie, body: { plan: 'free' } })
    // Three pages on a one-page plan: still editable and saveable...
    content.pages[0].sections[0].blocks[0].props.text = 'Edited after downgrade'
    const save = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content, baseVersion: full.version + 1 } })
    expect(save.status).toBe(200)
    // ...but no more pages can be added.
    content.pages.push({ id: 'extra', title: 'extra', slug: 'extra', seo: { description: '' }, sections: structuredClone(content.pages[0].sections) })
    const more = await t.call(`/api/sites/${site.id}`, { method: 'PUT', cookie, body: { content, baseVersion: full.version + 2 } })
    expect(more.status).toBe(403)
    expect((await json(more)).code).toBe('page_limit')
    t.env.ALLOW_PLAN_SWITCH = ''
  })
})
