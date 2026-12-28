// The Worker is set up to serve the built website from apps/web/dist. On a fresh copy of the project that folder
// does not exist yet and `wrangler dev` refuses to start, so make an empty one. (`npm run build` fills it.)
import { mkdirSync } from 'node:fs'
mkdirSync(new URL('../apps/web/dist', import.meta.url), { recursive: true })
