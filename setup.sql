CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS progress (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  exam_code     VARCHAR(50)  NOT NULL,
  question_url  VARCHAR(255) NOT NULL,
  status        ENUM('unseen', 'correct', 'incorrect', 'flagged') NOT NULL DEFAULT 'unseen',
  last_answer   VARCHAR(20)  NOT NULL DEFAULT '',
  attempts      INT          NOT NULL DEFAULT 0,
  updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_question (user_id, exam_code, question_url),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
