-- The family's players under one account, and how far they got. No e-mail, no date of birth.

CREATE TABLE players (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  name VARCHAR(20) NOT NULL,
  avatar VARCHAR(20) CHARACTER SET ascii NOT NULL,
  -- under8, 8to12, 13to17, adult, or '' when not told
  age_group VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '',
  lang VARCHAR(5) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- easy, normal, hard, or '' for the game's own
  difficulty VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- {"seated":false,"lessFlash":false,"lessMotion":false,"bigText":false}
  access TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY players_public (customer_id, public_id),
  CONSTRAINT players_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One document for each player and game; two of them always join in the same way (contracts/progress.json).
CREATE TABLE player_progress (
  player_id INT UNSIGNED NOT NULL,
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL,
  version INT UNSIGNED NOT NULL,
  data MEDIUMTEXT NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (player_id, game_id),
  CONSTRAINT player_progress_player FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE player_achievements (
  player_id INT UNSIGNED NOT NULL,
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL,
  code VARCHAR(40) CHARACTER SET ascii NOT NULL,
  unlocked_at DATETIME NOT NULL,
  PRIMARY KEY (player_id, game_id, code),
  CONSTRAINT player_achievements_player FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The rounds somebody signed in has played: their own history.
CREATE TABLE play_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_id CHAR(36) CHARACTER SET ascii NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  player_id INT UNSIGNED NULL,
  device_id INT UNSIGNED NULL,
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL,
  started_at DATETIME NOT NULL,
  ended_at DATETIME NOT NULL,
  seconds INT UNSIGNED NOT NULL,
  score INT NULL,
  -- completed or left
  result VARCHAR(10) CHARACTER SET ascii NOT NULL,
  difficulty VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT '',
  received_at DATETIME NOT NULL,
  UNIQUE KEY play_sessions_event (customer_id, event_id),
  KEY play_sessions_list (customer_id, started_at),
  KEY play_sessions_player (player_id, game_id),
  CONSTRAINT play_sessions_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT play_sessions_player FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE SET NULL,
  CONSTRAINT play_sessions_device FOREIGN KEY (device_id) REFERENCES customer_devices (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
