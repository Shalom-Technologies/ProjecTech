// Real stock photos for AI-built sites, from Pixabay (free licence: commercial use, no credit required).
// Pixabay's rules shape this file:
//  - its picture addresses may not be used permanently, so each photo is copied once into our own image storage and
//    the site points at that copy (like any picture the owner uploads, so it also counts toward their storage);
//  - search answers are cached for 24 hours;
//  - no bulk copying: only the few photos a single new site asks for, one at a time as the site is built.
// Everything here is best effort: with no key, or if Pixabay is slow or down, image slots simply stay empty.
import { sniffImage } from './images.js'

const MAX_PHOTOS = 8
const MAX_BYTES = 1.5 * 1024 * 1024
const CACHE_SECONDS = 24 * 3600
const onPixabay = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === 'pixabay.com' || x.hostname.endsWith('.pixabay.com')) } catch { return false } }

async function search(env, query) {
  const key = `photo:pixabay:${query.toLowerCase().slice(0, 100)}`
  const cached = await env.CACHE.get(key, 'json').catch(() => null)
  if (cached) return cached
  const url = `https://pixabay.com/api/?key=${encodeURIComponent(env.PIXABAY_API_KEY)}&q=${encodeURIComponent(query.slice(0, 100))}&image_type=photo&orientation=horizontal&safe_search=true&per_page=10&lang=en`
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error(`Pixabay answered ${res.status}`)
  const json = await res.json()
  const photos = (json.hits || [])
    .filter((h) => Number.isInteger(h.id) && typeof h.user === 'string' && Number.isInteger(h.user_id) && onPixabay(h.largeImageURL))
    .map((h) => ({ id: h.id, src: h.largeImageURL, small: onPixabay(h.webformatURL) ? h.webformatURL : '', name: h.user.slice(0, 100), link: `https://pixabay.com/users/${encodeURIComponent(h.user)}-${h.user_id}/` }))
  if (photos.length) await env.CACHE.put(key, JSON.stringify(photos), { expirationTtl: CACHE_SECONDS }).catch(() => {})
  return photos
}

// Copies one photo into our storage. Returns { id, size } or null when it cannot be fetched or is not a picture.
async function keep(env, { siteId, userId }, photo, budget) {
  for (const address of [photo.src, photo.small].filter(Boolean)) {
    try {
      const res = await fetch(address, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) continue
      const bytes = await res.arrayBuffer()
      const kind = sniffImage(bytes)
      if (!kind || bytes.byteLength > MAX_BYTES || bytes.byteLength > budget) continue
      const id = crypto.randomUUID()
      const key = `u/${userId}/${siteId}/${id}.${kind.ext}`
      await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.type } })
      await env.DB.prepare('INSERT INTO media (id, site_id, user_id, r2_key, filename, content_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, siteId, userId, key, `pixabay-${photo.id}.${kind.ext}`, kind.type, bytes.byteLength, Math.floor(Date.now() / 1000)).run()
      return { id, size: bytes.byteLength }
    } catch (e) {
      console.warn('[photos] could not keep a photo:', e?.message)
    }
  }
  return null
}

// Fills every empty image block that has a description. The site row must already exist (pictures belong to it).
// `budget` is how many bytes of the owner's image storage are still free. Returns how many photos were placed.
export async function fillPhotos(env, site, { siteId, userId, budget }) {
  if (!env.PIXABAY_API_KEY) return 0
  const slots = []
  for (const page of site.pages) for (const section of page.sections) for (const block of section.blocks) {
    if (block.type === 'image' && !block.props.src && block.props.alt.trim().length >= 3) slots.push(block)
  }
  const wanted = slots.slice(0, MAX_PHOTOS)
  const found = await Promise.all(wanted.map((b) => search(env, b.props.alt.trim()).catch((e) => { console.warn('[photos]', e?.message); return [] })))
  const used = new Set()
  let placed = 0
  for (let i = 0; i < wanted.length; i++) {
    for (const photo of found[i].filter((p) => !used.has(p.id))) {
      const saved = await keep(env, { siteId, userId }, photo, budget)
      if (!saved) continue
      used.add(photo.id)
      budget -= saved.size
      wanted[i].props.src = `/api/media/${saved.id}`
      wanted[i].props.creditName = photo.name
      wanted[i].props.creditUrl = photo.link
      placed++
      break
    }
  }
  return placed
}
