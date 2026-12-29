import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Dev only: serves the files that apps/api/scripts/compare-models.mjs writes, for the /dev/compare page.
// They are never part of a build.
const compareFiles = () => ({
  name: 'compare-results',
  configureServer(server) {
    server.middlewares.use('/compare-results', (req, res, next) => {
      const name = decodeURIComponent((req.url || '/').slice(1).split('?')[0])
      if (!/^[\w.-]+\.json$/.test(name)) return next()
      const file = fileURLToPath(new URL(`../api/compare-results/${name}`, import.meta.url))
      if (!existsSync(file)) return next()
      res.setHeader('content-type', 'application/json')
      res.end(readFileSync(file))
    })
  },
})

// The two fonts the headline needs are named in the page itself, so the browser starts fetching them straight away
// instead of waiting until it has drawn the first words.
const preloadFonts = () => ({
  name: 'preload-fonts',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      if (!ctx.bundle) return html
      const tags = Object.keys(ctx.bundle)
        .filter((f) => /(familjen-grotesk|wix-madefor-text)-latin-wght-normal-[\w-]+\.woff2$/.test(f))
        .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${f}` }, injectTo: 'head' }))
      return { html, tags }
    },
  },
})

export default defineConfig({
  plugins: [react(), compareFiles(), preloadFonts()],
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
