-- Contact-form messages sent through published sites, and privacy-friendly visit counts (no cookies, no personal data).
CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  form_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_submissions_site ON submissions (site_id, created_at DESC);

-- One row per site, day, kind ('page' = which page, 'ref' = which website sent the visitor) and key.
CREATE TABLE view_stats (
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  day TEXT NOT NULL,            -- YYYY-MM-DD (UTC)
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (site_id, day, kind, key)
);
