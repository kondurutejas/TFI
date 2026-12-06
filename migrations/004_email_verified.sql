-- 004: remember whether an account's email was proven (by Google) or only typed in.
-- A typed-in email can't block the real owner from signing up with Google.
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
-- Google-only accounts got their email from Google's verified address.
UPDATE users SET email_verified = 1 WHERE google_sub IS NOT NULL AND password_hash IS NULL AND email IS NOT NULL;
