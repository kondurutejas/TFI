CREATE TABLE rate_events (bucket TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX rate_bucket ON rate_events(bucket, expires);
CREATE INDEX rate_expiry ON rate_events(expires);
CREATE TABLE online_visitors (visitor TEXT PRIMARY KEY, member INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX online_expiry ON online_visitors(expires);
