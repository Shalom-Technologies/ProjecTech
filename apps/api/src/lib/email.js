// Sends mail through Resend. With no RESEND_API_KEY (local dev) the message is logged instead.
export async function sendEmail(env, { to, subject, text }) {
  if (!env.RESEND_API_KEY) {
    console.log(`[email:dev] to=${to} subject="${subject}"\n${text}`)
    return { ok: true, dev: true }
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
  })
  if (!res.ok) console.error('Resend error', res.status, await res.text())
  return { ok: res.ok }
}
