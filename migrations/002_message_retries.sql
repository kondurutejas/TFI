ALTER TABLE messages ADD COLUMN request_id TEXT;
CREATE UNIQUE INDEX idx_message_request ON messages(request_id) WHERE request_id IS NOT NULL;
