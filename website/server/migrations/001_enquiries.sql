-- Enquiries, the people who answer them, settings and limits.
-- Every statement ends with a semicolon at the end of a line: the installer splits there.

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NULL,
  role VARCHAR(10) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  last_login_at DATETIME NULL,
  UNIQUE KEY users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Links to choose a password: only a one-way code of the link is kept.
CREATE TABLE user_links (
  code CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  ends_at DATETIME NOT NULL,
  KEY user_links_user (user_id),
  CONSTRAINT user_links_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  code CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  form_token CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  device VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL,
  seen_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  KEY sessions_user (user_id),
  CONSTRAINT sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE enquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(24) CHARACTER SET ascii NOT NULL,
  request_key CHAR(36) CHARACTER SET ascii NOT NULL,
  kind VARCHAR(20) NOT NULL,
  name VARCHAR(80) NOT NULL,
  company VARCHAR(120) NOT NULL DEFAULT '',
  category VARCHAR(30) NOT NULL,
  email VARCHAR(160) NOT NULL DEFAULT '',
  phone VARCHAR(24) NOT NULL DEFAULT '',
  country CHAR(2) NOT NULL,
  region VARCHAR(80) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL DEFAULT '',
  existing TEXT NOT NULL,
  space VARCHAR(20) NOT NULL DEFAULT '',
  budget VARCHAR(20) NOT NULL DEFAULT '',
  solution VARCHAR(30) NOT NULL DEFAULT '',
  timeline VARCHAR(20) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  contact_by VARCHAR(10) NOT NULL,
  consent_at DATETIME NOT NULL,
  consent_version VARCHAR(20) NOT NULL,
  lang VARCHAR(5) NOT NULL,
  page VARCHAR(120) NOT NULL,
  source VARCHAR(200) NOT NULL DEFAULT '',
  calculator LONGTEXT NULL,
  stage VARCHAR(15) NOT NULL DEFAULT 'new',
  lost_reason VARCHAR(200) NOT NULL DEFAULT '',
  owner_id INT UNSIGNED NULL,
  follow_up_on DATE NULL,
  spam TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY enquiries_reference (reference),
  UNIQUE KEY enquiries_key (request_key),
  KEY enquiries_list (spam, created_at),
  KEY enquiries_stage (stage, updated_at),
  KEY enquiries_owner (owner_id, stage),
  KEY enquiries_follow_up (follow_up_on),
  CONSTRAINT enquiries_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Everything that happened to an enquiry. Only added to, never changed.
CREATE TABLE enquiry_events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  kind VARCHAR(20) NOT NULL,
  words TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  KEY enquiry_events_list (enquiry_id, id),
  CONSTRAINT enquiry_events_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT enquiry_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mail is written down in the same step as the enquiry and sent afterwards, so none gets lost.
CREATE TABLE mails (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NULL,
  kind VARCHAR(20) NOT NULL,
  recipient VARCHAR(160) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  words TEXT NOT NULL,
  state VARCHAR(10) NOT NULL DEFAULT 'waiting',
  tries TINYINT UNSIGNED NOT NULL DEFAULT 0,
  next_at DATETIME NOT NULL,
  problem VARCHAR(200) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  sent_at DATETIME NULL,
  KEY mails_next (state, next_at),
  KEY mails_enquiry (enquiry_id),
  CONSTRAINT mails_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settings (
  name VARCHAR(30) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  value LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- How often somebody did something lately. `bucket` is a one-way code, not an address.
CREATE TABLE limits (
  bucket CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  ends_at INT UNSIGNED NOT NULL,
  hits INT UNSIGNED NOT NULL,
  KEY limits_end (ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Plain counts, for example how often the trap for robots closed on a day.
CREATE TABLE counts (
  name VARCHAR(30) CHARACTER SET ascii NOT NULL,
  day DATE NOT NULL,
  hits INT UNSIGNED NOT NULL,
  PRIMARY KEY (name, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who did what in the dashboard. `who` stays readable after a user is gone.
CREATE TABLE audit (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  who VARCHAR(160) NOT NULL,
  what VARCHAR(40) NOT NULL,
  about VARCHAR(80) NOT NULL DEFAULT '',
  words VARCHAR(400) NOT NULL DEFAULT '',
  address VARCHAR(45) CHARACTER SET ascii NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  KEY audit_time (created_at),
  KEY audit_what (what, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The weekly challenge.
CREATE TABLE top10 (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  week INT UNSIGNED NOT NULL,
  how VARCHAR(5) CHARACTER SET ascii NOT NULL,
  name VARCHAR(12) NOT NULL,
  points SMALLINT UNSIGNED NOT NULL,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  KEY top10_list (week, how, hidden, points)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rounds that were handed in: each counts once.
CREATE TABLE top10_used (
  round CHAR(32) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  ends_at INT UNSIGNED NOT NULL,
  KEY top10_used_end (ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
