// Small fetch wrapper: JSON in/out, cookies included, errors thrown with a readable message.
export async function api(path, { method = 'GET', body, keepalive = false, timeout = 15000 } = {}) {
  // Give up after 15s (longer for AI requests) so forms show an error instead of spinning forever.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: body ? JSON.stringify(body) : method === 'GET' ? undefined : '{}',
      keepalive,
      signal: controller.signal,
    })
  } catch {
    throw Object.assign(new Error('Cannot reach the server. Check your connection and try again.'), { network: true })
  } finally {
    clearTimeout(timer)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status, code: data.code })
  return data
}

// Uploads one image file as the raw request body.
export async function uploadImage(path, file) {
  const res = await fetch(`/api${path}?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    credentials: 'same-origin',
    body: file,
  }).catch(() => { throw new Error('Cannot reach the server. Check your connection and try again.') })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Upload failed')
  return data
}
