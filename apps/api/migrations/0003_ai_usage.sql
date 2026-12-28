-- One row per AI request. A row is reserved before the model is called (so parallel requests
-- cannot beat the monthly limit) and removed again if the request fails.
CREATE TABLE ai_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,            -- 'generate' (a whole site) or 'edit' (one section)
  model TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_ai_usage_user ON ai_usage (user_id, kind, created_at);
CREATE INDEX idx_ai_usage_day ON ai_usage (created_at);
