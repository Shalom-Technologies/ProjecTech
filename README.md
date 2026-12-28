# Site Builder

AI website builder. React (Vite) frontend, JavaScript Cloudflare Worker (Hono) backend, shared site schema.

- `apps/web` React editor and dashboard
- `apps/api` Cloudflare Worker API
- `packages/schema` shared site JSON schema (zod)

## Commands
- `npm install`
- `npm run dev:api` (http://localhost:8787)
- `npm run dev:web` (http://localhost:5173, proxies /api to the Worker)
- `npm test`, `npm run lint`, `npm run build`
