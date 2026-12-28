import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { z } from 'zod'
import { hashPassword, verifyPassword, randomToken, sha256Hex } from '../lib/crypto.js'
import { sendEmail } from '../lib/email.js'
import { effectivePlan } from '../lib/billing.js'
import { hit } from '../lib/ratelimit.js'
import { weakPassword } from '../lib/passwords.js'
import { removeHostname } from '../lib/domains.js'

const SESSION_DAYS = 30
const COOKIE = 'session'
const now = () => Math.floor(Date.now() / 1000)

const emailField = z.string().trim().toLowerCase().email().max(254)
const passwordField = z.string().min(8, 'Password must be at least 8 characters').max(128)

const signupBody = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailField,
  password: passwordField,
})
const loginBody = z.object({ email: emailField, password: z.string().min(1).max(128) })
const emailBody = z.object({ email: emailField })
const tokenBody = z.object({ token: z.string().min(10).max(200) })
const resetBody = z.object({ token: z.string().min(10).max(200), password: passwordField })

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  emailVerified: !!u.email_verified,
})

const ip = (c) => c.req.header('cf-connecting-ip') || 'local'

async function createSession(c, userId) {
  const token = randomToken()
  const expires = now() + SESSION_DAYS * 86400
  await c.env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, expires, now())
    .run()
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  })
}

async function createEmailToken(env, userId, type, ttlSeconds) {
  const token = randomToken()
  // Only the newest token of each type stays valid.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ? AND type = ?').bind(userId, type),
    env.DB.prepare('INSERT INTO email_tokens (id, user_id, type, expires_at) VALUES (?, ?, ?, ?)').bind(
      await sha256Hex(token),
      userId,
      type,
      now() + ttlSeconds,
    ),
  ])
  return token
}

async function consumeEmailToken(env, token, type) {
  const id = await sha256Hex(token)
  const row = await env.DB.prepare(
    'DELETE FROM email_tokens WHERE id = ? AND type = ? RETURNING user_id, expires_at',
  )
    .bind(id, type)
    .first()
  if (!row || row.expires_at < now()) return null
  return row.user_id
}

async function sendVerification(env, user) {
  const token = await createEmailToken(env, user.id, 'verify', 86400)
  await sendEmail(env, {
    to: user.email,
    subject: 'Verify your email',
    text: `Hi ${user.name},\n\nConfirm your email address:\n${env.APP_URL}/verify-email?token=${token}\n\nThis link works for 24 hours.`,
  })
}

// Resolves the logged-in user from the session cookie (or null).
export async function getUser(c) {
  const token = getCookie(c, COOKIE)
  if (!token) return null
  const user = await c.env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(await sha256Hex(token), now())
    .first()
  // A paid plan that has run out counts as the free plan from that moment.
  if (user) user.plan = effectivePlan(user)
  return user
}

export const requireUser = async (c, next) => {
  const user = await getUser(c)
  if (!user) return c.json({ error: 'Not logged in' }, 401)
  if (user.suspended) return c.json({ error: 'This account has been suspended. Please contact support.', code: 'suspended' }, 403)
  c.set('user', user)
  await next()
}

const auth = new Hono()

// Validates JSON bodies and returns a friendly 400 on bad input.
async function body(c, schema) {
  let json
  try {
    json = await c.req.json()
  } catch {
    return { error: c.json({ error: 'Invalid request' }, 400) }
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message || 'Invalid request'
    return { error: c.json({ error: msg === 'Invalid email' ? 'Enter a valid email address' : msg }, 400) }
  }
  return { data: parsed.data }
}

auth.post('/signup', async (c) => {
  if (!(await hit(c.env, `signup:${ip(c)}`, 25, 3600))) {
    return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  }
  const { data, error } = await body(c, signupBody)
  if (error) return error

  const weak = weakPassword(data.password, data.email)
  if (weak) return c.json({ error: weak, code: 'weak_password' }, 400)

  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(data.email).first()
  if (exists) return c.json({ error: 'An account with this email already exists' }, 409)

  const user = {
    id: crypto.randomUUID(),
    email: data.email,
    name: data.name,
    password_hash: await hashPassword(data.password),
    email_verified: 0,
    created_at: now(),
  }
  await c.env.DB.prepare(
    'INSERT INTO users (id, email, name, password_hash, email_verified, created_at) VALUES (?, ?, ?, ?, 0, ?)',
  )
    .bind(user.id, user.email, user.name, user.password_hash, user.created_at)
    .run()

  c.executionCtx.waitUntil(sendVerification(c.env, user))
  await createSession(c, user.id)
  return c.json({ user: publicUser(user) }, 201)
})

// A fixed hash so unknown emails take as long to reject as wrong passwords.
let dummyHash
auth.post('/login', async (c) => {
  const { data, error } = await body(c, loginBody)
  if (error) return error
  if (
    !(await hit(c.env, `login-ip:${ip(c)}`, 120, 900)) ||
    !(await hit(c.env, `login-email:${data.email}`, 10, 900))
  ) {
    return c.json({ error: 'Too many attempts. Try again in a few minutes.' }, 429)
  }
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(data.email).first()
  dummyHash ||= await hashPassword('dummy-password')
  const ok = await verifyPassword(data.password, user ? user.password_hash : dummyHash)
  if (!user || !ok) return c.json({ error: 'Incorrect email or password' }, 401)
  await createSession(c, user.id)
  return c.json({ user: publicUser(user) })
})

auth.post('/logout', async (c) => {
  const token = getCookie(c, COOKIE)
  if (token) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256Hex(token)).run()
  }
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})

auth.get('/me', async (c) => {
  const user = await getUser(c)
  return c.json({ user: user ? publicUser(user) : null })
})

auth.post('/verify-email', async (c) => {
  const { data, error } = await body(c, tokenBody)
  if (error) return error
  const userId = await consumeEmailToken(c.env, data.token, 'verify')
  if (!userId) return c.json({ error: 'This link is invalid or has expired' }, 400)
  await c.env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').bind(userId).run()
  return c.json({ ok: true })
})

auth.post('/resend-verification', requireUser, async (c) => {
  const user = c.get('user')
  if (user.email_verified) return c.json({ ok: true })
  if (!(await hit(c.env, `resend:${user.id}`, 3, 3600))) {
    return c.json({ error: 'Too many requests. Try again later.' }, 429)
  }
  c.executionCtx.waitUntil(sendVerification(c.env, user))
  return c.json({ ok: true })
})

auth.post('/forgot-password', async (c) => {
  const { data, error } = await body(c, emailBody)
  if (error) return error
  if (
    !(await hit(c.env, `forgot-ip:${ip(c)}`, 30, 3600)) ||
    !(await hit(c.env, `forgot-email:${data.email}`, 3, 3600))
  ) {
    return c.json({ error: 'Too many requests. Try again later.' }, 429)
  }
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(data.email).first()
  if (user) {
    c.executionCtx.waitUntil(
      (async () => {
        const token = await createEmailToken(c.env, user.id, 'reset', 3600)
        await sendEmail(c.env, {
          to: user.email,
          subject: 'Reset your password',
          text: `Hi ${user.name},\n\nReset your password here:\n${c.env.APP_URL}/reset-password?token=${token}\n\nThis link works for 1 hour. If you didn't ask for this, ignore this email.`,
        })
      })(),
    )
  }
  // Same answer whether or not the account exists.
  return c.json({ ok: true })
})

auth.post('/reset-password', async (c) => {
  const { data, error } = await body(c, resetBody)
  if (error) return error
  const weak = weakPassword(data.password)
  if (weak) return c.json({ error: weak, code: 'weak_password' }, 400)
  const userId = await consumeEmailToken(c.env, data.token, 'reset')
  if (!userId) return c.json({ error: 'This link is invalid or has expired' }, 400)
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?').bind(
      await hashPassword(data.password),
      userId,
    ),
    // Log out everywhere after a reset.
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
  ])
  return c.json({ ok: true })
})

// ---- Managing your own account ----

const changeBody = z.object({ current: z.string().min(1).max(128), password: passwordField })
const deleteBody = z.object({ password: z.string().min(1).max(128) })

auth.post('/change-password', requireUser, async (c) => {
  const user = c.get('user')
  const { data, error } = await body(c, changeBody)
  if (error) return error
  if (!(await hit(c.env, `chpw:${user.id}`, 10, 900))) return c.json({ error: 'Too many attempts. Try again in a few minutes.' }, 429)
  if (!(await verifyPassword(data.current, user.password_hash))) return c.json({ error: 'Your current password is not right', code: 'wrong_password' }, 403)
  const weak = weakPassword(data.password, user.email)
  if (weak) return c.json({ error: weak, code: 'weak_password' }, 400)
  const keep = getCookie(c, COOKIE)
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(data.password), user.id),
    // Sign out every other device, keeping this one.
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(user.id, keep ? await sha256Hex(keep) : ''),
  ])
  return c.json({ ok: true })
})

// Permanently removes the account and everything in it: sites, pictures, messages, domains and AI history.
auth.delete('/account', requireUser, async (c) => {
  const user = c.get('user')
  const { data, error } = await body(c, deleteBody)
  if (error) return error
  if (!(await hit(c.env, `delacct:${user.id}`, 5, 900))) return c.json({ error: 'Too many attempts. Try again in a few minutes.' }, 429)
  if (!(await verifyPassword(data.password, user.password_hash))) return c.json({ error: 'Your password is not right', code: 'wrong_password' }, 403)

  // Pictures live in R2 and connected domains at Cloudflare, so they are removed first. The database rows cascade.
  const { results: files } = await c.env.DB.prepare('SELECT r2_key FROM media WHERE user_id = ?').bind(user.id).all()
  for (let i = 0; i < files.length; i += 500) await c.env.MEDIA.delete(files.slice(i, i + 500).map((f) => f.r2_key))
  const { results: doms } = await c.env.DB.prepare('SELECT d.cf_id FROM domains d JOIN sites s ON s.id = d.site_id WHERE s.user_id = ?').bind(user.id).all()
  for (const d of doms) { try { await removeHostname(c.env, d) } catch (e) { console.error('[account] domain release failed', e.message) } }
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run()
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})

export default auth
