// Talks to Paystack (https://paystack.com/docs/api). Money is always KES, and Paystack counts it in cents.
// Tests replace the network with env.PAYSTACK_MOCK, a function (method, path, body) that returns Paystack's `data`.
const API = 'https://api.paystack.co'

export class PaystackError extends Error {}

export const billingConfigured = (env) => !!(env.PAYSTACK_SECRET_KEY || env.PAYSTACK_MOCK)

async function call(env, method, path, body) {
  if (env.PAYSTACK_MOCK) return env.PAYSTACK_MOCK(method, path, body)
  if (!env.PAYSTACK_SECRET_KEY) throw new PaystackError('Payments are not set up')
  let res
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw new PaystackError('Could not reach Paystack')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.status !== true) {
    console.error('[paystack]', method, path, res.status, json.message)
    throw new PaystackError(json.message || `Paystack answered ${res.status}`)
  }
  return json.data
}

// Starts a payment. Returns { authorization_url, reference }: send the person to authorization_url.
export const initialize = (env, { email, amountKes, reference, callbackUrl, metadata }) =>
  call(env, 'POST', '/transaction/initialize', { email, amount: amountKes * 100, currency: 'KES', reference, callback_url: callbackUrl, metadata })

// Asks Paystack what happened to a payment. Never trust the browser or a webhook body for this: always ask.
export const verify = (env, reference) => call(env, 'GET', `/transaction/verify/${encodeURIComponent(reference)}`)

// Paystack signs each webhook with HMAC-SHA512 of the raw body, using your secret key.
export async function validSignature(env, rawBody, signature) {
  if (!env.PAYSTACK_SECRET_KEY || !signature) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.PAYSTACK_SECRET_KEY), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)))
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('')
  if (expected.length !== signature.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
  return diff === 0
}
