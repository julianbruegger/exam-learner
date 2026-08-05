-- Migration: admin panel support.
-- Adds an admin role flag, a login-history table, and a per-answer event log
-- (used for learning-curve charts and per-question failure counts in /admin).
-- Apply once against the existing database:
--
--   mysql -u <user> -p <dbname> < migrations/002_add_admin.sql

-- 1. Role flag. 0 = normal user, 1 = admin (can reach /admin, promote/demote).
ALTER TABLE users
  ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0 AFTER email_verified;

-- 2. Login history — one row per successful sign-in, for "times of login".
CREATE TABLE IF NOT EXISTS login_events (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  ip          VARCHAR(45)  NULL,          -- IPv4/IPv6, best-effort
  user_agent  VARCHAR(255) NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_time (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Answer event log — one row every time a question is answered, so the
-- admin dashboard can plot a learning curve over time and count how often a
-- user failed each question. The `progress` table keeps only the latest state;
-- this keeps the full history.
CREATE TABLE IF NOT EXISTS answer_events (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  exam_code     VARCHAR(50)  NOT NULL,
  question_url  VARCHAR(255) NOT NULL,
  status        ENUM('correct', 'incorrect') NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_time (user_id, created_at),
  KEY idx_user_exam (user_id, exam_code),
  KEY idx_question (exam_code, question_url),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Seed the first admin. EDIT the username below to your account, then this
-- line makes you an admin so you can promote others from the UI afterwards.
UPDATE users SET is_admin = 1 WHERE username = 'CHANGE_ME';
