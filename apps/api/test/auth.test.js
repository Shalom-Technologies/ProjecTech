import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { getPlatformProxy } from 'wrangler'
import app from '../src/index.js'
import { hashPassword, verifyPassword } from '../src/lib/crypto.js'

let env, dispose
const sent = []

beforeAll(async () => {
  const proxy = await getPlatformProxy({ configPath: new URL('../wrangler.toml', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), persist: false })
  env = proxy.env
  dispose = proxy.dispose
  const sql = readFileSync(new URL('../migrations/0001_auth.sql', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
  for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
    await env.DB.prepare(stmt).run()
  }
  vi.spyOn(console, 'log').mockImplementation((msg) => sent.push(String(msg)))
})
afterAll(async () => {
  vi.restoreAllMocks()
  await dispose()
})

const pending = []
const settle = () => Promise.all(pending.splice(0))
const ctx = { waitUntil: (p) => pending.push(p), passThroughOnException() {} }
function call(path, { method = 'POST', body, cookie } = {}) {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4' }
  if (cookie) headers.cookie = cookie
  return app.fetch(
    new Request(`http://localhost:8787${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }),
    env,
    ctx,
  )
}
const sessionCookie = (res) => res.headers.get('set-cookie')?.split(';')[0]
const lastToken = async () => {
  await settle()
  return sent.at(-1).match(/token=([\w-]+)/)[1]
}

describe('password hashing', () => {
  it('verifies the right password only', async () => {
    const h = await hashPassword('correct horse')
    expect(await verifyPassword('correct horse', h)).toBe(true)
    expect(await verifyPassword('wrong', h)).toBe(false)
  })
})

describe('auth flow', () => {
  const creds = { name: 'Amina', email: 'Amina@Example.com', password: 'supersecret1' }
  let cookie

  it('rejects weak input', async () => {
    expect((await call('/api/auth/signup', { body: { ...creds, password: 'short' } })).status).toBe(400)
    expect((await call('/api/auth/signup', { body: { ...creds, email: 'nope' } })).status).toBe(400)
  })

  it('signs up, logs in with a cookie and sends a verification email', async () => {
    const res = await call('/api/auth/signup', { body: creds })
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.user.email).toBe('amina@example.com')
    expect(json.user.emailVerified).toBe(false)
    expect(json.user.password_hash).toBeUndefined()
    cookie = sessionCookie(res)
    expect(res.headers.get('set-cookie')).toMatch(/HttpOnly/i)
    await settle()
    expect(sent.at(-1)).toContain('verify-email?token=')
  })

  it('refuses duplicate emails', async () => {
    expect((await call('/api/auth/signup', { body: creds })).status).toBe(409)
  })

  it('returns the user for a valid session only', async () => {
    const ok = await (await call('/api/auth/me', { method: 'GET', cookie })).json()
    expect(ok.user.email).toBe('amina@example.com')
    const anon = await (await call('/api/auth/me', { method: 'GET' })).json()
    expect(anon.user).toBeNull()
  })

  it('verifies email once, with the emailed token', async () => {
    const token = await lastToken()
    expect((await call('/api/auth/verify-email', { body: { token } })).status).toBe(200)
    expect((await call('/api/auth/verify-email', { body: { token } })).status).toBe(400)
    const me = await (await call('/api/auth/me', { method: 'GET', cookie })).json()
    expect(me.user.emailVerified).toBe(true)
  })

  it('logs out', async () => {
    await call('/api/auth/logout', { cookie })
    expect((await (await call('/api/auth/me', { method: 'GET', cookie })).json()).user).toBeNull()
  })

  it('rejects a wrong password and accepts the right one', async () => {
    expect((await call('/api/auth/login', { body: { email: creds.email, password: 'wrongwrong' } })).status).toBe(401)
    expect((await call('/api/auth/login', { body: { email: 'ghost@example.com', password: 'wrongwrong' } })).status).toBe(401)
    const res = await call('/api/auth/login', { body: { email: creds.email, password: creds.password } })
    expect(res.status).toBe(200)
    cookie = sessionCookie(res)
  })

  it('resets the password and logs out other sessions', async () => {
    const res = await call('/api/auth/forgot-password', { body: { email: creds.email } })
    expect(res.status).toBe(200)
    const token = await lastToken()
    // Unknown emails get the same answer and send nothing.
    const before = sent.length
    expect((await call('/api/auth/forgot-password', { body: { email: 'ghost@example.com' } })).status).toBe(200)
    await settle()
    expect(sent.length).toBe(before)

    expect((await call('/api/auth/reset-password', { body: { token, password: 'brandnewpass1' } })).status).toBe(200)
    expect((await call('/api/auth/reset-password', { body: { token, password: 'brandnewpass1' } })).status).toBe(400)
    expect((await (await call('/api/auth/me', { method: 'GET', cookie })).json()).user).toBeNull()
    expect((await call('/api/auth/login', { body: { email: creds.email, password: creds.password } })).status).toBe(401)
    expect((await call('/api/auth/login', { body: { email: creds.email, password: 'brandnewpass1' } })).status).toBe(200)
  })

  it('blocks cross-site writes and non-JSON bodies', async () => {
    const bad = await app.fetch(
      new Request('http://localhost:8787/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
        body: '{}',
      }),
      env,
      ctx,
    )
    expect(bad.status).toBe(403)
    const form = await app.fetch(
      new Request('http://localhost:8787/api/auth/login', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }),
      env,
      ctx,
    )
    expect(form.status).toBe(415)
  })

  it('rate limits repeated login attempts', async () => {
    let status
    for (let i = 0; i < 12; i++) {
      status = (await call('/api/auth/login', { body: { email: 'victim@example.com', password: 'guessguess' } })).status
    }
    expect(status).toBe(429)
  })
})
