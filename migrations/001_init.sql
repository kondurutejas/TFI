-- 001: fans, messages, reports, daily votes
CREATE TABLE fans (
  id          TEXT PRIMARY KEY,           -- sha256 of the session cookie value; raw token never stored
  alias       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  room        TEXT NOT NULL,              -- e.g. club:nani, fight:jr-ntr~ram-charan:entry-scene, adda:cinema-adda
  fan_id      TEXT NOT NULL REFERENCES fans(id),
  alias       TEXT NOT NULL,              -- alias at time of posting
  body        TEXT NOT NULL,
  side        TEXT,                       -- hero slug the fan is backing (rivalry rooms)
  parent_id   INTEGER REFERENCES messages(id),
  created_at  INTEGER NOT NULL,
  deleted_at  INTEGER,                    -- author deleted
  hidden_at   INTEGER                     -- moderator hid
);
CREATE INDEX idx_messages_room ON messages(room, id);

CREATE TABLE reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id  INTEGER NOT NULL REFERENCES messages(id),
  fan_id      TEXT NOT NULL REFERENCES fans(id),
  reason      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  resolved_at INTEGER,
  resolution  TEXT,
  UNIQUE (message_id, fan_id)
);

CREATE TABLE votes (
  poll_key    TEXT NOT NULL,              -- IST date + poll id
  fan_id      TEXT NOT NULL REFERENCES fans(id),
  choice      INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (poll_key, fan_id)
);
