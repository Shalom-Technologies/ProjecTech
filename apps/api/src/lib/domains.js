import { getPlan } from '@sitebuilder/schema'
import { publicOrigin } from './publish.js'

// ---- Which names are allowed ----

// Lower-cases, strips "https://", paths and ports, and checks the shape. Returns { hostname } or { error }.
export function normalizeHostname(input, env) {
  let h = String(input || '').trim().toLowerCase()
  h = h.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.$/, '')
  if (!h) return { error: 'Enter your domain, for example www.mybusiness.co.ke' }
  if (h.length > 253) return { error: 'That domain name is too long' }
  const labels = h.split('.')
  const simulate = env.CF_SIMULATE === 'true'
  if (labels.length < 2) return { error: 'That does not look like a full domain name. It needs an ending such as .com or .co.ke' }
  if (!labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return { error: 'Domains can only use letters, numbers and hyphens' }
  if (/^\d+(\.\d+)*$/.test(h)) return { error: 'Enter a domain name, not an IP address' }
  const ours = (env.SITES_DOMAIN || 'projectech.dev').toLowerCase()
  if (h === ours || h.endsWith(`.${ours}`)) return { error: 'That is one of our own addresses. Enter a domain you bought somewhere else.' }
  if (h.endsWith('.workers.dev') || h.endsWith('.pages.dev')) return { error: 'Enter a domain you bought, not a free hosting address' }
  if (h === 'localhost' || h.endsWith('.localhost')) {
    if (!simulate) return { error: 'Enter a real domain name' }
  } else if (!/^[a-z]{2,63}$|^xn--[a-z0-9-]+$/.test(labels[labels.length - 1])) {
    return { error: 'That domain ending is not valid' }
  }
  return { hostname: h }
}

// "kahawa.co.ke" <-> "www.kahawa.co.ke". Only offered when the name really is plain apex or plain www.
export function counterpart(hostname) {
  if (hostname.startsWith('www.')) return hostname.slice(4)
  const labels = hostname.split('.')
  // Two labels (example.com), or a common two-part ending (example.co.ke).
  const second = ['co', 'com', 'org', 'net', 'ac', 'go', 'or', 'ne', 'sc', 'me', 'info']
  if (labels.length === 2 || (labels.length === 3 && second.includes(labels[1]) && labels[2].length === 2)) return `www.${hostname}`
  return null
}

// ---- Talking to Cloudflare ----

export const domainsConfigured = (env) => env.CF_SIMULATE === 'true' || !!env.CF_MOCK || !!(env.CF_API_TOKEN && env.CF_ZONE_ID)

// Turns Cloudflare's answer into { id, status, detail }.
export function interpret(h) {
  if (!h) return { status: 'pending', detail: 'Waiting for Cloudflare' }
  const ssl = h.ssl?.status
  if (h.status === 'active' && ssl === 'active') return { id: h.id, status: 'active', detail: 'Live' }
  if (['blocked', 'moved', 'deleted'].includes(h.status) || ['validation_timed_out', 'issuance_timed_out', 'deployment_timed_out'].includes(ssl)) {
    return { id: h.id, status: 'failed', detail: 'This did not work. Check the record you added, then remove the domain and add it again.' }
  }
  if (h.status === 'active' || ssl === 'pending_issuance' || ssl === 'pending_deployment') {
    return { id: h.id, status: 'pending', detail: 'Your record was found. We are setting up the secure padlock, which can take a few minutes.' }
  }
  return { id: h.id, status: 'pending', detail: 'Waiting for the record you added. This can take from a few minutes to a few hours.' }
}

async function cf(env, method, path, body) {
  if (env.CF_MOCK) return env.CF_MOCK(method, path, body)
  const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${env.CF_ZONE_ID}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!json.success) {
    console.error('[cloudflare]', method, path, res.status, JSON.stringify(json.errors || []).slice(0, 300))
    const e = new Error(json.errors?.[0]?.message || 'Cloudflare could not do that')
    e.status = res.status
    throw e
  }
  return json.result
}

export const addHostname = async (env, hostname) => {
  if (env.CF_SIMULATE === 'true' && !env.CF_MOCK) return { id: `sim-${crypto.randomUUID().slice(0, 8)}`, status: 'pending', ssl: { status: 'pending_validation' } }
  return cf(env, 'POST', '/custom_hostnames', { hostname, ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } } })
}
export const readHostname = (env, row) => {
  if (env.CF_SIMULATE === 'true' && !env.CF_MOCK) {
    // Pretend the person added their record: becomes live ten seconds after being added.
    const live = Math.floor(Date.now() / 1000) - row.created_at >= 10
    return { id: row.cf_id, status: live ? 'active' : 'pending', ssl: { status: live ? 'active' : 'pending_validation' } }
  }
  return cf(env, 'GET', `/custom_hostnames/${row.cf_id}`)
}
export const removeHostname = async (env, row) => {
  if (!row.cf_id || row.cf_id.startsWith('sim-') || !domainsConfigured(env)) return
  try { await cf(env, 'DELETE', `/custom_hostnames/${row.cf_id}`) } catch (e) { if (e.status !== 404) throw e }
}

// The records a customer adds at their registrar.
export function recordsFor(env, hostname) {
  const target = env.CNAME_TARGET || 'sites.projectech.dev'
  const bare = counterpart(hostname)?.startsWith('www.') // true when hostname is the bare domain, such as kahawa.co.ke
  const labels = hostname.split('.')
  // At most we can say "www" or the first label; registrars show the rest themselves.
  const name = bare ? '@' : hostname.startsWith('www.') ? 'www' : labels[0]
  return [{ type: 'CNAME', name, value: target }]
}

// ---- What the Worker and the publisher need ----

// Where a site really lives: its own domain when one is live and the plan allows, else name.projectech.dev.
export async function liveOrigin(env, requestUrl, row, planKey) {
  if (getPlan(planKey).customDomain) {
    const d = await env.DB.prepare("SELECT hostname FROM domains WHERE site_id = ? AND status = 'active' AND redirect_to IS NULL").bind(row.id).first()
    if (d) return `https://${d.hostname}`
  }
  return publicOrigin(env, requestUrl, row.subdomain)
}

// Asks Cloudflare how a domain is doing and saves the answer. Returns the updated row.
export async function refreshDomain(env, row) {
  if (row.status === 'active' || !row.cf_id) return row
  let h
  try { h = await readHostname(env, row) } catch (e) {
    console.error('[domains] refresh failed', e.message)
    return row
  }
  const next = interpret(h)
  const t = Math.floor(Date.now() / 1000)
  await env.DB.prepare('UPDATE domains SET status = ?, detail = ?, checked_at = ? WHERE id = ?').bind(next.status, next.detail, t, row.id).run()
  return { ...row, status: next.status, detail: next.detail, checked_at: t }
}
