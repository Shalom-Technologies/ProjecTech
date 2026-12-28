import { Hono } from 'hono'
import { z } from 'zod'
import { sectionSchema, cleanSection, imageSources } from '@sitebuilder/schema'
import { requireUser } from './auth.js'
import { aiUsage, run, AiError, sectionSystem, sectionUser, SECTION_MAX_TOKENS } from '../lib/ai.js'

const ai = new Hono()
ai.use('*', requireUser)
// AI costs real money, so it is for verified email addresses only. This stops throwaway accounts using it up.
ai.use('*', async (c, next) => {
  if (!c.get('user').email_verified) {
    return c.json({ error: 'Please verify your email address to use the AI assistant. We sent you a link when you signed up.', code: 'email_unverified' }, 403)
  }
  await next()
})

ai.get('/usage', async (c) => c.json(await aiUsage(c.env, c.get('user'))))

const body = z.object({
  mode: z.enum(['edit', 'new']),
  instruction: z.string().trim().min(3, 'Tell the AI what you want').max(600),
  section: sectionSchema.optional(),
  pageTitle: z.string().max(100).default('Home'),
})

// Rewrites one section, or writes a new one. Nothing is saved here: the editor applies the result
// as a normal change, so it can be undone and is saved like any other edit.
ai.post('/sites/:id/section', async (c) => {
  const user = c.get('user')
  const site = await c.env.DB.prepare('SELECT content FROM sites WHERE id = ? AND user_id = ?').bind(c.req.param('id'), user.id).first()
  if (!site) return c.json({ error: 'Site not found' }, 404)
  let parsed
  try { parsed = body.safeParse(await c.req.json()) } catch { return c.json({ error: 'Invalid request' }, 400) }
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message || 'Invalid request' }, 400)
  const { mode, instruction, section, pageTitle } = parsed.data
  if (mode === 'edit' && !section) return c.json({ error: 'Pick a section to change' }, 400)

  const theme = JSON.parse(site.content).theme
  try {
    const cleaned = await run(c.env, user, 'edit', {
      system: sectionSystem(),
      user: sectionUser({ mode, instruction, section, theme, pageTitle }),
      maxTokens: SECTION_MAX_TOKENS,
    }, (out) => {
      const s = cleanSection(out.section, { allowedSrc: section ? imageSources(section) : new Set(), keepId: mode === 'edit' ? section.id : undefined, colors: theme.colors })
      if (!s) throw new Error('The AI answer could not be used.')
      return s
    })
    return c.json({ section: cleaned, usage: await aiUsage(c.env, user) })
  } catch (err) {
    if (err instanceof AiError) return c.json({ error: err.message, code: err.code }, err.status)
    throw err
  }
})

export default ai
