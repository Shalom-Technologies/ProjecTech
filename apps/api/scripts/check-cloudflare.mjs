// Checks that a Cloudflare API token can manage custom hostnames, without ever showing or saving the token.
//   node scripts/check-cloudflare.mjs <zone id>
// It asks for the token with the typing hidden, tests it, and forgets it.
const zone = process.argv[2]
if (!/^[a-f0-9]{32}$/i.test(zone || '')) {
  console.error('Usage: node scripts/check-cloudflare.mjs <zone id>   (the 32-character Zone ID from the Cloudflare overview page)')
  process.exit(1)
}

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

const token = await askHidden('Paste the API token (nothing will show as you paste), then press Enter: ')
const call = async (path) => {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: { Authorization: `Bearer ${token}` } })
  return { status: res.status, json: await res.json().catch(() => ({})) }
}

const verify = await call('/user/tokens/verify')
console.log(verify.json.success && verify.json.result?.status === 'active' ? 'OK    The token is valid and active.' : `FAIL  The token was not accepted (${verify.json.errors?.[0]?.message || verify.status}).`)

const list = await call(`/zones/${zone}/custom_hostnames?per_page=1`)
console.log(list.json.success ? 'OK    It can manage custom hostnames on this zone.' : `FAIL  It cannot manage custom hostnames here: ${list.json.errors?.[0]?.message || list.status}. Check the permission and that Cloudflare for SaaS is switched on.`)

const fb = await call(`/zones/${zone}/custom_hostnames/fallback_origin`)
if (fb.json.success) console.log(`OK    Fallback origin: ${fb.json.result?.origin || '(none set)'} (${fb.json.result?.status || 'unknown'})`)
else console.log(`FAIL  Could not read the fallback origin: ${fb.json.errors?.[0]?.message || fb.status}`)
