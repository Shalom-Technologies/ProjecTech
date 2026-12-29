import { z } from 'zod'
import { FONT_NAMES } from './fonts.js'
import { blockTypes, sectionPropsSchema, sectionDefaults, createSection } from './blocks.js'
import { styleSchema, DEFAULT_STYLE } from './style.js'

export * from './blocks.js'
export * from './fonts.js'
export * from './themes.js'
export * from './style.js'
export * from './rhythm.js'
export * from './cliches.js'
export * from './patterns.js'
export * from './templates.js'
export * from './showcase.js'
export * from './ai.js'
export * from './plans.js'

// Every element on a page is a block. Blocks live inside sections.
// `props` is free-form per block type; typed per-type schemas arrive in Phase 8.
export const blockSchema = z
  .object({
    id: z.string(),
    type: z.string(), // heading, text, image, button, card, spacer, divider
    props: z.record(z.string(), z.any()).default({}),
  })
  .superRefine((b, ctx) => {
    const def = blockTypes[b.type]
    if (!def) {
      ctx.addIssue({ code: 'custom', message: `Unknown block type "${b.type}"` })
      return
    }
    const r = def.schema.safeParse(b.props)
    if (!r.success) ctx.addIssue({ code: 'custom', message: `${def.label}: ${r.error.issues[0]?.message || 'invalid'}` })
  })

export const sectionSchema = z.object({
  id: z.string(),
  type: z.string(), // e.g. 'hero', 'features', 'footer'
  props: z.record(z.string(), z.any()).default({}),
  blocks: z.array(blockSchema).default([]),
}).superRefine((sec, ctx) => {
  const r = sectionPropsSchema.safeParse({ ...sectionDefaults, ...sec.props })
  if (!r.success) ctx.addIssue({ code: 'custom', message: `Section: ${r.error.issues[0]?.message || 'invalid'}` })
})

export const pageSchema = z.object({
  id: z.string(),
  title: z.string().max(100),
  slug: z.string().max(60).regex(/^[a-z0-9-]*$/), // '' is the home page
  seo: z.object({ description: z.string().max(300).default('') }).default({ description: '' }),
  sections: z.array(sectionSchema).default([]),
})

export const themeSchema = z.object({
  // Colours and font names end up in CSS, so only safe shapes are allowed.
  colors: z.object({
    primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  fonts: z.object({
    heading: z.enum(FONT_NAMES),
    body: z.enum(FONT_NAMES),
  }),
  // How the page is built (corners, cards, buttons, ...). Sites made before this existed get the old look.
  style: styleSchema.default(DEFAULT_STYLE),
})

export const siteSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1),
  theme: themeSchema,
  pages: z.array(pageSchema).min(1).max(50),
}).superRefine((site, ctx) => {
  const slugs = site.pages.map((p) => p.slug)
  if (new Set(slugs).size !== slugs.length) ctx.addIssue({ code: 'custom', message: 'Two pages share the same address' })
})

const uid = () => crypto.randomUUID()

export function createBlankSite(name) {
  return {
    version: 1,
    name,
    theme: {
      colors: { primary: '#2563eb', background: '#ffffff', text: '#111827' },
      fonts: { heading: 'Inter', body: 'Inter' },
    },
    pages: [{ id: uid(), title: 'Home', slug: '', seo: { description: '' }, sections: [createSection('hero')] }],
  }
}
