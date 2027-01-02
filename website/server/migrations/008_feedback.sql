-- What players tell us, and the team's work on it.

-- `customer_id` is set only when somebody signed in asked for an answer. Everything else belongs to nobody:
-- no account, no installation, not even as a code.
CREATE TABLE feedback (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  -- Made by the device, so that the same message sent twice is kept once.
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  customer_id INT UNSIGNED NULL,
  kind VARCHAR(12) CHARACTER SET ascii NOT NULL,
  -- 1 to 5; empty where nobody was asked for one
  rating TINYINT UNSIGNED NULL,
  category VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT 'general',
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
  words TEXT NOT NULL,
  lang CHAR(2) CHARACTER SET ascii NOT NULL DEFAULT 'en',
  -- From a child's profile: no words, no account, and only the day.
  child TINYINT(1) NOT NULL DEFAULT 0,
  device_kind VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT 'other',
  app_version VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- Numbers about the device, only when somebody agreed to send them.
  details VARCHAR(600) NOT NULL DEFAULT '{}',
  state VARCHAR(14) CHARACTER SET ascii NOT NULL DEFAULT 'new',
  owner_id INT UNSIGNED NULL,
  issue VARCHAR(300) NOT NULL DEFAULT '',
  -- The team answered, and the customer has not looked yet.
  unread TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY feedback_public (public_id),
  KEY feedback_state (state, id),
  KEY feedback_created (created_at, game_id),
  KEY feedback_customer (customer_id, id),
  KEY feedback_updated (updated_at),
  CONSTRAINT feedback_of FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT feedback_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Answers of the team, what the customer wrote back, and the team's own notes, which no customer ever gets.
CREATE TABLE feedback_words (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  feedback_id INT UNSIGNED NOT NULL,
  -- team, customer or note
  by_whom VARCHAR(8) CHARACTER SET ascii NOT NULL,
  user_id INT UNSIGNED NULL,
  words TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  KEY feedback_words_of (feedback_id, id),
  CONSTRAINT feedback_words_of FOREIGN KEY (feedback_id) REFERENCES feedback (id) ON DELETE CASCADE,
  CONSTRAINT feedback_words_by FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
