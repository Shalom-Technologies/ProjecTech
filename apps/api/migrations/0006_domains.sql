-- Customers' own domains (for example www.kahawa.co.ke) connected to a published site through Cloudflare for SaaS.
CREATE TABLE domains (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL UNIQUE,
  redirect_to TEXT,                       -- NULL for the main address, otherwise visitors are sent to that hostname
  cf_id TEXT,                             -- Cloudflare's id for the custom hostname
  status TEXT NOT NULL DEFAULT 'pending', -- pending | active | failed
  detail TEXT NOT NULL DEFAULT '',        -- a plain-words note on what we are waiting for
  created_at INTEGER NOT NULL,
  checked_at INTEGER
);
CREATE INDEX idx_domains_site ON domains (site_id);
