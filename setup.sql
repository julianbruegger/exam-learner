CREATE TABLE IF NOT EXISTS users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  username       VARCHAR(50)  NOT NULL UNIQUE,
  email          VARCHAR(255) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  email_verified TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- Single-use tokens for email confirmation ('verify') and password reset ('reset').
-- Only the SHA-256 hash of the token is stored; the raw token lives only in the
-- emailed link.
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

CREATE TABLE IF NOT EXISTS progress (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  exam_code     VARCHAR(50)  NOT NULL,
  question_url  VARCHAR(255) NOT NULL,
  status        ENUM('unseen', 'correct', 'incorrect', 'flagged') NOT NULL DEFAULT 'unseen',
  -- Grade that was in effect before the question was flagged, so unflagging can
  -- restore 'correct'/'incorrect' faithfully instead of guessing.
  pre_flag_status ENUM('unseen', 'correct', 'incorrect') NOT NULL DEFAULT 'unseen',
  last_answer   VARCHAR(20)  NOT NULL DEFAULT '',
  attempts      INT          NOT NULL DEFAULT 0,
  updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_question (user_id, exam_code, question_url),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
