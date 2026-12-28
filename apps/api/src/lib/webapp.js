// The ProjecTech website itself (landing page, dashboard, editor), served from the files built by `npm run build`.

// The app runs only its own scripts, loads pictures and fonts from safe places, and cannot be shown inside another site.
const APP_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' https: data: blob:",
  'frame-src https://www.youtube-nocookie.com',
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

// Returns the response for a page of the app, or null when there are no built files (for example in tests).
export async function serveApp(request, env) {
  if (!env.ASSETS || (request.method !== 'GET' && request.method !== 'HEAD')) return null
  const res = await env.ASSETS.fetch(request)
  const out = new Response(res.body, res)
  out.headers.set('X-Content-Type-Options', 'nosniff')
  out.headers.set('Referrer-Policy', 'no-referrer')
  if ((out.headers.get('content-type') || '').includes('text/html')) {
    out.headers.set('Content-Security-Policy', APP_CSP)
    out.headers.set('Cache-Control', 'no-cache, no-transform') // no-transform stops Cloudflare adding its own scripts; always check for a new version, so updates reach people at once
    out.headers.set('Strict-Transport-Security', 'max-age=31536000')
  }
  return out
}
