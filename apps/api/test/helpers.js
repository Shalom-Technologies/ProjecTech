import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'
import app from '../src/index.js'

// Boots an in-memory D1/KV/R2 from wrangler.toml and applies every migration.
export async function setup() {
  const proxy = await getPlatformProxy({ configPath: fileURLToPath(new URL('../wrangler.toml', import.meta.url)), persist: false })
  const dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(new URL(file, dir), 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
    for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await proxy.env.DB.prepare(stmt).run()
  }
  const pending = []
  const ctx = { waitUntil: (p) => pending.push(p), passThroughOnException() {} }
  let n = 0
  // Each call gets a distinct IP so rate limits from one test never leak into another.
  function call(path, { method = 'POST', body, cookie, raw, type, ip, host = 'localhost:8787', headers: extra } = {}) {
    const headers = { 'cf-connecting-ip': ip || `10.0.0.${++n}` }
    if (raw !== undefined) headers['content-type'] = type
    else if (body !== undefined || method !== 'GET') headers['content-type'] = 'application/json'
    if (cookie) headers.cookie = cookie
    Object.assign(headers, extra)
    return app.fetch(
      new Request(`http://${host}${path}`, { method, headers, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined }),
      proxy.env,
      ctx,
    )
  }
  proxy.env.STATS_FLUSH_MS = '0'
  // Signs up and marks the email as verified (as if the person had clicked the link).
  async function signupVerified(email) {
    const cookie = await signup(email)
    await proxy.env.DB.prepare('UPDATE users SET email_verified = 1 WHERE email = ?').bind(email).run()
    return cookie
  }
  const settle = () => Promise.all(pending.splice(0))
  async function signup(email) {
    const res = await call('/api/auth/signup', { body: { name: 'Test', email, password: 'supersecret1' } })
    await Promise.all(pending.splice(0))
    return res.headers.get('set-cookie').split(';')[0]
  }
  return { env: proxy.env, dispose: proxy.dispose, call, signup, signupVerified, settle }
}
