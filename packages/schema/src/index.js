import { z } from 'zod'

// Every element on a page is a block. Blocks live inside sections.
// `props` is free-form per block type; typed per-type schemas arrive in Phase 8.
export const blockSchema = z.object({
  id: z.string(),
  type: z.string(), // e.g. 'heading', 'text', 'image', 'button'
  props: z.record(z.string(), z.any()).default({}),
})

export const sectionSchema = z.object({
  id: z.string(),
  type: z.string(), // e.g. 'hero', 'features', 'footer'
  props: z.record(z.string(), z.any()).default({}),
  blocks: z.array(blockSchema).default([]),
})

export const pageSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string().regex(/^[a-z0-9-]*$/), // '' is the home page
  seo: z.object({ description: z.string().default('') }).default({ description: '' }),
  sections: z.array(sectionSchema).default([]),
})

export const themeSchema = z.object({
  colors: z.object({
    primary: z.string(),
    background: z.string(),
    text: z.string(),
  }),
  fonts: z.object({ heading: z.string(), body: z.string() }),
})

export const siteSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1),
  theme: themeSchema,
  pages: z.array(pageSchema).min(1),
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
    pages: [{ id: uid(), title: 'Home', slug: '', seo: { description: '' }, sections: [] }],
  }
}
