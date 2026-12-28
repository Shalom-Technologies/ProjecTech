-- Paid plans. A plan lasts until plan_expires_at (seconds). When it passes, the person is on the free plan again.
-- A paid plan with no end date is a plan granted by hand or by the local test switch.
ALTER TABLE users ADD COLUMN plan_expires_at INTEGER;
-- The end date a renewal reminder was already sent for, so each period gets one reminder.
ALTER TABLE users ADD COLUMN plan_reminded_for INTEGER;

-- One row per attempt to pay. Kept after an account is deleted, because tax records must be kept (user_id is then emptied).
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  status TEXT NOT NULL DEFAULT 'pending',
  channel TEXT,
  provider_id TEXT,
  created_at INTEGER NOT NULL,
  paid_at INTEGER,
  expires_at INTEGER
);
CREATE INDEX payments_user ON payments (user_id, created_at);
CREATE INDEX payments_status ON payments (status, created_at);
