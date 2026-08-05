-- Migration: add email + email confirmation + password-reset support.
-- Apply once against an existing database that predates these columns.
--
--   mysql -u <user> -p <dbname> < migrations/001_add_email_auth.sql

-- Email is nullable here (unlike a fresh setup.sql install) so pre-existing
-- rows without an address are still valid; MySQL allows multiple NULLs under a
-- UNIQUE key. New sign-ups always supply an email at the application layer.
ALTER TABLE users
  ADD COLUMN email          VARCHAR(255) NULL UNIQUE AFTER username,
  ADD COLUMN email_verified TINYINT(1)   NOT NULL DEFAULT 0 AFTER password_hash;

-- Grandfather every account that existed before email confirmation was
-- introduced, otherwise they would be locked out by the new login check.
UPDATE users SET email_verified = 1;

CREATE TABLE IF NOT EXISTS email_tokens (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  type        ENUM('verify', 'reset') NOT NULL,
  token_hash  CHAR(64)  NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  used_at     TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_token_hash (token_hash),
  KEY idx_user_type (user_id, type),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
