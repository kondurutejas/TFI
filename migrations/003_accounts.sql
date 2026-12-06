-- 003: optional fan accounts (email/password, Google, X), sessions and profile settings
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  fan_id        TEXT NOT NULL UNIQUE REFERENCES fans(id), -- the fan identity whose posts and votes this account owns
  handle        TEXT NOT NULL UNIQUE,                      -- lowercase, a-z 0-9 _
  display_name  TEXT NOT NULL,
  email         TEXT UNIQUE,                               -- lowercase; null for X-only accounts
  password_hash TEXT,                                      -- scrypt; null for social-only accounts
  bio           TEXT NOT NULL DEFAULT '',
  location      TEXT NOT NULL DEFAULT '',
  fav_hero      TEXT,                                      -- hero slug
  google_sub    TEXT UNIQUE,
  x_id          TEXT UNIQUE,
  x_username    TEXT,
  show_activity INTEGER NOT NULL DEFAULT 1,               -- show recent posts on public profile
  reduce_motion INTEGER NOT NULL DEFAULT 0,
  blur_spoilers INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL
);

CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,           -- sha256 of the utfi_auth cookie value
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_messages_fan ON messages(fan_id, id);
