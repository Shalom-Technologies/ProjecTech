-- Lets an administrator switch off an abusive account. The account's sites stop being served and its API access is refused.
ALTER TABLE users ADD COLUMN suspended INTEGER NOT NULL DEFAULT 0;
