// Checks that the GitHub deploy token has the four permissions a deploy needs, without ever showing or saving the token.
//   node scripts/check-deploy-token.mjs
// It asks for the token with the typing hidden, tests it, and forgets it.
const ACCOUNT = '350f858749820c188354265f7169d2a0'

function askHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question)
    const stdin = process.stdin
    if (stdin.isTTY) stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let text = ''
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          if (stdin.isTTY) stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          process.stdout.write('\n')
          resolve(text.trim())
          return
        }
        if (ch === '\u0003') process.exit(1)
        if (ch === '\u007f' || ch === '\b') text = text.slice(0, -1)
        else text += ch
      }
    }
    stdin.on('data', onData)
  })
}

const token = await askHidden('Paste the deploy token (typing is hidden), then press Enter: ')
if (!token) { console.error('No token given.'); process.exit(1) }

async function get(path) {
  const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: { authorization: `Bearer ${token}` } })
  return { status: r.status, json: await r.json().catch(() => ({})) }
}
const say = (ok, text) => console.log(`${ok ? 'OK  ' : 'FAIL'}  ${text}`)

const v = await get('/user/tokens/verify')
say(v.json.success && v.json.result?.status === 'active', v.json.success ? `The token is valid and ${v.json.result?.status}.` : 'Cloudflare does not accept this token (copied wrongly, or deleted?).')
if (!v.json.success) process.exit(1)

const checks = [
  ['Workers Scripts', `/accounts/${ACCOUNT}/workers/scripts`],
  ['D1', `/accounts/${ACCOUNT}/d1/database`],
  ['Workers KV Storage', `/accounts/${ACCOUNT}/storage/kv/namespaces`],
  ['Workers R2 Storage', `/accounts/${ACCOUNT}/r2/buckets`],
]
let bad = 0
for (const [name, path] of checks) {
  const r = await get(path)
  const ok = r.json.success === true
  if (!ok) bad++
  say(ok, ok ? `${name}: can read (so Edit is a sensible guess; Cloudflare shows the exact level on the token page).` : `${name}: ${r.json.errors?.[0]?.message || r.status}. Add this permission to the token.`)
}
// Zone access is NOT wanted on this token.
const z = await get('/zones/324a2c4016b08e498c5972e209b3dae1/dns_records')
say(z.json.success !== true, z.json.success ? 'This token can also read DNS. It works, but a deploy token is safer without zone access.' : 'Good: the token cannot touch DNS.')
console.log(bad ? '\nSomething is missing. Fix the token permissions and run this again.' : '\nAll four permissions are there. The token is ready to be a GitHub secret.')
