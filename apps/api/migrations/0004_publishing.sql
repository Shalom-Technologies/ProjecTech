-- Publishing: the pages visitors see are rendered once, when the owner presses Publish, and stored here.
ALTER TABLE sites ADD COLUMN published_at INTEGER;
ALTER TABLE sites ADD COLUMN published_version INTEGER;

CREATE TABLE published_pages (
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,            -- '' is the home page
  html TEXT NOT NULL,
  PRIMARY KEY (site_id, slug)
);
