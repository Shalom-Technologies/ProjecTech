// Identify an image from its first bytes. The client-supplied content type is never trusted.
// SVG is not accepted: it can carry scripts.
export function sniffImage(bytes) {
  const b = new Uint8Array(bytes.slice(0, 16))
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: 'image/png', ext: 'png' }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { type: 'image/gif', ext: 'gif' }
  const riff = String.fromCharCode(...b.slice(0, 4))
  const webp = String.fromCharCode(...b.slice(8, 12))
  if (riff === 'RIFF' && webp === 'WEBP') return { type: 'image/webp', ext: 'webp' }
  return null
}
