import { getPlan, fontStack } from '@sitebuilder/schema'
import { fontsHref } from '@sitebuilder/renderer/document'
import { hit } from './ratelimit.js'
import { sendEmail } from './email.js'

// Drops control characters (keeping tabs and line breaks), trims, and caps the length.
const clean = (v, max) =>
  [...String(v ?? '')].filter((ch) => { const c = ch.charCodeAt(0); return c === 9 || c === 10 || c === 13 || (c >= 32 && c !== 127) }).join('').trim().slice(0, max)
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const HEX = /^#[0-9a-f]{6}$/i
const DEFAULT_THEME = { primary: '#2563eb', background: '#ffffff', text: '#111827', heading: 'system-ui, sans-serif', body: 'system-ui, sans-serif', fonts: '' }

// The site's own colours and fonts, so the reply page feels like part of the site. Falls back to a neutral look.
async function themeOf(env, siteId) {
  try {
    const row = await env.DB.prepare('SELECT content FROM sites WHERE id = ?').bind(siteId).first()
    const t = JSON.parse(row.content).theme
    const c = t.colors
    if (![c.primary, c.background, c.text].every((x) => HEX.test(x))) return DEFAULT_THEME
    return { primary: c.primary, background: c.background, text: c.text, heading: fontStack(t.fonts.heading), body: fontStack(t.fonts.body), fonts: fontsHref(t) }
  } catch {
    return DEFAULT_THEME
  }
}

const ICON = {
  ok: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  no: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v6M12 17h.01"/></svg>',
}

// A small, friendly reply page. `ok` picks the check mark or the alert mark.
function page({ title, message, status = 200, ok = status < 400, theme = DEFAULT_THEME, siteName = '' }) {
  const back = siteName ? `Back to ${esc(siteName)}` : 'Back to the site'
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>${theme.fonts ? `<link rel="stylesheet" href="${esc(theme.fonts)}">` : ''}<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font:17px/1.6 ${theme.body};color:${theme.text};background:${theme.background};background-image:radial-gradient(circle at 18% 12%,${theme.primary}22,transparent 46%),radial-gradient(circle at 85% 90%,${theme.primary}1a,transparent 42%)}
main{width:100%;max-width:460px;text-align:center;background:#fff;color:#1f2937;border-radius:22px;padding:42px 32px 34px;box-shadow:0 24px 60px -24px ${theme.primary}66,0 2px 8px rgba(0,0,0,.06)}
.mark{width:72px;height:72px;margin:0 auto 20px;border-radius:50%;display:grid;place-items:center;color:#fff;background:${ok ? theme.primary : '#b45309'};box-shadow:0 10px 24px -8px ${ok ? theme.primary : '#b45309'}aa}
h1{margin:0 0 10px;font:700 clamp(26px,6vw,32px)/1.15 ${theme.heading};color:#111827}
p{margin:0 0 26px;color:#4b5563}
a.btn{display:inline-block;padding:12px 28px;border-radius:999px;background:${theme.primary};color:#fff;font-weight:600;text-decoration:none}
a.btn:hover{filter:brightness(1.08)}a.btn:focus-visible{outline:3px solid ${theme.primary}88;outline-offset:3px}
small{display:block;margin-top:22px;font-size:13px;color:#6b7280}
</style></head><body><main><div class="mark">${ok ? ICON.ok : ICON.no}</div><h1>${esc(title)}</h1><p>${esc(message)}</p><a class="btn" href="/">${back}</a><small>Sent through a ProjecTech website</small></main></body></html>`
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  })
}

// A visitor posting the contact form on a published site. Always answers with a small page, never an error dump.
export async function handleForm(request, env, ctx, site) {
  const type = request.headers.get('content-type') || ''
  if (!type.startsWith('application/x-www-form-urlencoded')) return page({ title: 'Message not sent', message: 'Something was wrong with that form. Please go back and try again.', status: 400 })
  if (Number(request.headers.get('content-length') || 0) > 10_000) return page({ title: 'Message too long', message: 'That message is too long. Please shorten it and try again.', status: 413 })

  const ip = request.headers.get('cf-connecting-ip') || 'local'
  if (!(await hit(env, `form-ip:${site.id}:${ip}`, 5, 3600)) || !(await hit(env, `form-site:${site.id}`, 100, 3600))) {
    return page({ title: 'Please wait a little', message: 'Too many messages were sent in a short time. Please try again in a while.', status: 429 })
  }

  const theme = await themeOf(env, site.id)
  const view = (o) => page({ ...o, theme, siteName: site.name })
  let data
  try { data = new URLSearchParams(await request.text()) } catch { return view({ title: 'Message not sent', message: 'Something was wrong with that form. Please go back and try again.', status: 400 }) }
  // The hidden "website" box is for robots. A person never fills it. Pretend it worked and keep nothing.
  if (data.get('website')) return view({ title: 'Thank you!', message: 'Your message is on its way. We will get back to you soon.' })

  const name = clean(data.get('name'), 100)
  const email = clean(data.get('email'), 200)
  const phone = clean(data.get('phone'), 40)
  const message = clean(data.get('message'), 2000)
  const formId = clean(data.get('f'), 40).replace(/[^\w-]/g, '')
  if (!name || !message || !EMAIL.test(email)) return view({ title: 'Almost there', message: 'Please fill in your name, a valid email address and a message, then go back and try again.', status: 400 })

  // Monthly allowance for this site's plan. Messages over it are not stored.
  const monthStart = Math.floor(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1) / 1000)
  const used = await env.DB.prepare('SELECT COUNT(*) n FROM submissions WHERE site_id = ? AND created_at >= ?').bind(site.id, monthStart).first()
  if (used.n >= getPlan(site.plan).forms) {
    return view({ title: 'Not taking messages right now', message: 'This form cannot take any more messages at the moment. Please contact the business another way.', status: 403 })
  }

  const t = Math.floor(Date.now() / 1000)
  await env.DB.prepare('INSERT INTO submissions (id, site_id, form_id, name, email, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), site.id, formId, name, email, phone, message, t).run()

  // Tell the owner. Failure to email never loses the message: it is already in the inbox.
  const subject = `New message on ${clean(site.name, 60).replace(/[\r\n]+/g, ' ')}`
  const text = `${name} <${email}>${phone ? `\nPhone: ${phone}` : ''}\n\n${message}\n\nSee all messages in your ProjecTech dashboard.`
  const send = sendEmail(env, { to: site.owner_email, subject, text }).catch((e) => console.error('[form] email failed', e.message))
  if (ctx?.waitUntil) ctx.waitUntil(send); else await send
  return view({ title: 'Thank you!', message: 'Your message is on its way. We will get back to you soon.' })
}

const BOT = /bot|crawl|spider|slurp|preview|monitor|facebookexternalhit|curl|wget|headless|lighthouse/i

// Visit counts are collected in memory and written together every few seconds. A busy site would otherwise use up
// the free database's daily write allowance (100,000), which the whole platform shares.
const pending = new Map() // "site|day|kind|key" -> number of visits not yet saved
let flushScheduled = false

async function flush(env) {
  flushScheduled = false
  if (!pending.size) return
  const rows = [...pending]
  pending.clear()
  const stmt = env.DB.prepare('INSERT INTO view_stats (site_id, day, kind, key, count) VALUES (?, ?, ?, ?, ?) ON CONFLICT(site_id, day, kind, key) DO UPDATE SET count = count + excluded.count')
  try {
    for (let i = 0; i < rows.length; i += 50) {
      await env.DB.batch(rows.slice(i, i + 50).map(([k, n]) => { const [site, day, kind, key] = k.split('|'); return stmt.bind(site, day, kind, key, n) }))
    }
  } catch (e) { console.error('[stats]', e.message) }
}

// Counts one visit: which page and which website sent the person. No cookies, no IP, nothing about the visitor is kept.
export function countVisit(env, ctx, site, slug, request) {
  if (BOT.test(request.headers.get('user-agent') || '')) return
  const day = new Date().toISOString().slice(0, 10)
  let ref = ''
  try {
    const r = request.headers.get('referer')
    if (r) {
      const host = new URL(r).hostname.replace(/^www\./, '').slice(0, 80)
      if (host && host !== new URL(request.url).hostname) ref = host
    }
  } catch { /* an unreadable referrer is just "direct" */ }
  const clean = (v) => v.replace(/\|/g, '')
  for (const [kind, key] of [['page', slug || '/'], ['ref', ref || '(direct)']]) {
    const k = `${site.id}|${day}|${kind}|${clean(key)}`
    pending.set(k, (pending.get(k) || 0) + 1)
  }
  const wait = Number(env.STATS_FLUSH_MS ?? 15000)
  if (flushScheduled && wait > 0) return
  flushScheduled = true
  // waitUntil keeps the Worker alive for up to 30 seconds after the reply, enough for the delay.
  const job = (wait > 0 ? new Promise((r) => setTimeout(r, wait)) : Promise.resolve()).then(() => flush(env))
  if (ctx?.waitUntil) ctx.waitUntil(job)
}
