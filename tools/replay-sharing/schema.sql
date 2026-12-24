PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_owner ON sessions(owner);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS oauth (
  digest TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS oauth_expiry ON oauth(expires);

CREATE TABLE IF NOT EXISTS replays (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  credit INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL, -- zero is an explicitly public replay
  duration INTEGER NOT NULL,
  clip INTEGER NOT NULL,
  start INTEGER NOT NULL,
  payload TEXT,
  size_bytes INTEGER,
  ready INTEGER NOT NULL DEFAULT 0,
  CHECK (expires = 0 OR credit = 0),
  CHECK (expires > 0 OR length(title) > 0)
);
CREATE INDEX IF NOT EXISTS replay_owner ON replays(owner, created DESC);
CREATE INDEX IF NOT EXISTS replay_public ON replays(expires, ready, created DESC, id);
CREATE INDEX IF NOT EXISTS replay_pending ON replays(ready, created);

-- A deletion frees space immediately, but doesn't refund an upload. Keep only
-- the account and original upload time until the rolling day has passed.
CREATE TABLE IF NOT EXISTS deleted_uploads (
  owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS deleted_owner ON deleted_uploads(owner, created);
CREATE INDEX IF NOT EXISTS deleted_time ON deleted_uploads(created);
CREATE TRIGGER IF NOT EXISTS count_deleted_upload BEFORE DELETE ON replays
WHEN OLD.ready=1 AND EXISTS (SELECT 1 FROM accounts WHERE id=OLD.owner)
BEGIN
  INSERT INTO deleted_uploads(owner,created) VALUES(OLD.owner,OLD.created);
END;
