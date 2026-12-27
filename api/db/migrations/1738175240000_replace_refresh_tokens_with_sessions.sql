-- Up Migration
CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_sessions_account_id ON sessions(account_id);
COMMENT ON TABLE sessions IS 'Server sessions, one per login, keyed by the SHA-256 hash of the session ID';
DROP TABLE refresh_tokens;

-- Down Migration
DROP TABLE sessions;
CREATE TABLE refresh_tokens (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  family_id UUID NOT NULL,
  rotated_at TIMESTAMPTZ NULL
);
CREATE INDEX idx_refresh_tokens_account_id ON refresh_tokens(account_id);
CREATE INDEX idx_refresh_tokens_family_id ON refresh_tokens(family_id);
COMMENT ON TABLE refresh_tokens IS '30-day refresh tokens - one family per login, rotated with reuse detection';
