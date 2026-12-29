-- A fingerprint of each AI-built site's look (no names, no text), so the next ones can steer away from it
-- and sites stay different from one another. The newest rows are the ones that matter.
CREATE TABLE ai_designs (
  id TEXT PRIMARY KEY,
  kit TEXT NOT NULL,
  brief TEXT NOT NULL,
  heading_font TEXT NOT NULL,
  primary_color TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_ai_designs_time ON ai_designs (created_at);
