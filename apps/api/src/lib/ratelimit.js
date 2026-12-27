// Fixed-window counter in D1 (KV has only 1,000 free writes a day, too few for this).
export async function hit(env, key, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000)
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN reset_at < ?3 THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at < ?3 THEN ?2 ELSE reset_at END
     RETURNING count`,
  )
    .bind(key, now + windowSeconds, now)
    .first()
  return row.count <= limit
}
