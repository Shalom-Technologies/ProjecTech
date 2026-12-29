import { describe, it, expect, afterEach, vi } from 'vitest'
import { fillPhotos } from '../src/lib/photos.js'
import { createBlock, createSection } from '@sitebuilder/schema'

const memory = () => { const m = new Map(); return { get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null), put: async (k, v) => { m.set(k, v) } } }
// A tiny but real JPEG signature is enough: the code only checks what kind of picture the bytes are
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]).buffer
const hit = (id, extra = {}) => ({ id, user: 'Ada Lovelace', user_id: 77, largeImageURL: `https://pixabay.com/get/large-${id}.jpg`, webformatURL: `https://pixabay.com/get/small-${id}.jpg`, ...extra })

function world({ hits = [hit(1)], searchOk = true, imageOk = true } = {}) {
  const stored = []
  const rows = []
  const fetchMock = vi.fn(async (url) => {
    if (String(url).startsWith('https://pixabay.com/api/')) return { ok: searchOk, status: searchOk ? 200 : 429, json: async () => ({ hits }) }
    return { ok: imageOk, status: imageOk ? 200 : 404, arrayBuffer: async () => JPEG }
  })
  vi.stubGlobal('fetch', fetchMock)
  const env = {
    CACHE: memory(), PIXABAY_API_KEY: 'k',
    MEDIA: { put: async (key) => { stored.push(key) } },
    DB: { prepare: () => ({ bind: (...args) => ({ run: async () => { rows.push(args) } }) }) },
  }
  return { env, stored, rows, fetchMock }
}
const siteWith = (...alts) => ({ pages: [{ sections: [{ ...createSection('hero'), blocks: alts.map((alt) => createBlock('image', { alt })) }] }] })
const blocks = (site) => site.pages[0].sections[0].blocks
const ids = { siteId: 's1', userId: 'u1', budget: 10_000_000 }

afterEach(() => vi.unstubAllGlobals())

describe('stock photos', () => {
  it('does nothing without a Pixabay key', async () => {
    const w = world(); delete w.env.PIXABAY_API_KEY
    const site = siteWith('fresh bread')
    expect(await fillPhotos(w.env, site, ids)).toBe(0)
    expect(w.fetchMock).not.toHaveBeenCalled()
  })

  it('copies the photo into our own storage and points the site at the copy', async () => {
    const w = world()
    const site = siteWith('fresh bread on a wooden counter')
    expect(await fillPhotos(w.env, site, ids)).toBe(1)
    const p = blocks(site)[0].props
    expect(p.src).toMatch(/^\/api\/media\/[0-9a-f-]{36}$/)
    expect(p.src).not.toContain('pixabay')
    expect(w.stored[0]).toMatch(/^u\/u1\/s1\/.+\.jpg$/)
    expect(w.rows).toHaveLength(1)
    expect(p.creditName).toBe('Ada Lovelace')
    expect(p.creditUrl).toBe('https://pixabay.com/users/Ada%20Lovelace-77/')
    expect(w.fetchMock.mock.calls[0][0]).toContain('q=fresh%20bread%20on%20a%20wooden%20counter')
    expect(w.fetchMock.mock.calls[0][0]).toContain('safe_search=true')
  })

  it('never uses the same photo twice on one site', async () => {
    const w = world({ hits: [hit(1), hit(2)] })
    const site = siteWith('bread', 'bread rolls')
    expect(await fillPhotos(w.env, site, ids)).toBe(2)
    expect(new Set(blocks(site).map((b) => b.props.src)).size).toBe(2)
    expect(new Set(w.rows.map((r) => r[4])).size).toBe(2)
  })

  it('leaves slots that already have a picture or no description alone', async () => {
    const w = world()
    const site = siteWith('', 'x')
    blocks(site).push(createBlock('image', { src: '/api/media/mine.png', alt: 'my own photo' }))
    expect(await fillPhotos(w.env, site, ids)).toBe(0)
    expect(blocks(site)[2].props.src).toBe('/api/media/mine.png')
    expect(w.fetchMock).not.toHaveBeenCalled()
  })

  it('survives Pixabay being down or a photo that cannot be fetched', async () => {
    expect(await fillPhotos(world({ searchOk: false }).env, siteWith('bread'), ids)).toBe(0)
    const noImage = world({ imageOk: false })
    const site = siteWith('bread')
    expect(await fillPhotos(noImage.env, site, ids)).toBe(0)
    expect(blocks(site)[0].props.src).toBe('')
    expect(noImage.stored).toHaveLength(0)
  })

  it('ignores answers that point anywhere but Pixabay', async () => {
    const w = world({ hits: [hit(1, { largeImageURL: 'https://evil.example/x.jpg', webformatURL: 'https://evil.example/y.jpg' })] })
    expect(await fillPhotos(w.env, siteWith('bread'), ids)).toBe(0)
  })

  it('respects the owner\'s remaining image storage', async () => {
    const w = world()
    expect(await fillPhotos(w.env, siteWith('bread'), { ...ids, budget: 5 })).toBe(0)
    expect(w.stored).toHaveLength(0)
  })

  it('searches once for a repeated description (cached for 24 hours)', async () => {
    const w = world({ hits: [hit(1), hit(2)] })
    await fillPhotos(w.env, siteWith('bread'), ids)
    await fillPhotos(w.env, siteWith('bread'), ids)
    expect(w.fetchMock.mock.calls.filter((c) => String(c[0]).startsWith('https://pixabay.com/api/'))).toHaveLength(1)
  })
})
