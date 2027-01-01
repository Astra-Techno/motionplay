-- Accounts of the people who play (customers). The team's own people stay in `users`.
-- Nothing secret is kept readable: of codes and of sign-in tokens only one-way codes.

CREATE TABLE customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  email VARCHAR(160) NOT NULL,
  -- The same mailbox written differently gives the same key, so nobody gets two accounts by accident.
  email_key VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  email_verified_at DATETIME NOT NULL,
  name VARCHAR(60) NOT NULL DEFAULT '',
  picture VARCHAR(300) CHARACTER SET ascii NOT NULL DEFAULT '',
  lang VARCHAR(5) CHARACTER SET ascii NOT NULL DEFAULT 'en',
  country CHAR(2) CHARACTER SET ascii NOT NULL DEFAULT '',
  status VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'active',
  status_why VARCHAR(200) NOT NULL DEFAULT '',
  -- NULL: never asked.
  marketing TINYINT(1) NULL,
  marketing_at DATETIME NULL,
  analytics TINYINT(1) NULL,
  analytics_at DATETIME NULL,
  terms_version VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
  campaign VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- Goes up when a plan or a grant changes, so a device knows that what it kept is old.
  access_version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  last_login_at DATETIME NULL,
  UNIQUE KEY customers_public (public_id),
  UNIQUE KEY customers_email (email_key),
  KEY customers_created (created_at),
  KEY customers_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The ways one customer signs in. `subject`: Google's own number for a person, or the email_key.
CREATE TABLE customer_identities (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  provider VARCHAR(10) CHARACTER SET ascii NOT NULL,
  subject VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  email VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL,
  last_used_at DATETIME NOT NULL,
  UNIQUE KEY customer_identities_who (provider, subject),
  KEY customer_identities_customer (customer_id),
  CONSTRAINT customer_identities_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Something that was begun and has to be finished: a code by e-mail, a visit to Google.
CREATE TABLE customer_challenges (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  -- email_code, delete_code, google_app, google_web, link
  kind VARCHAR(12) CHARACTER SET ascii NOT NULL,
  email VARCHAR(160) NOT NULL DEFAULT '',
  email_key VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT '',
  -- A one-way code made with the server's secret; never the code itself.
  protected_code CHAR(64) CHARACTER SET ascii NOT NULL,
  -- Which installation asked: another one cannot finish it.
  install_hash CHAR(64) CHARACTER SET ascii NOT NULL,
  customer_id INT UNSIGNED NULL,
  details TEXT NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  UNIQUE KEY customer_challenges_public (public_id),
  KEY customer_challenges_email (email_key, kind, consumed_at),
  KEY customer_challenges_end (expires_at),
  CONSTRAINT customer_challenges_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- An installation of the app or a browser, by a random number that it made itself.
CREATE TABLE customer_devices (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  install_hash CHAR(64) CHARACTER SET ascii NOT NULL,
  name VARCHAR(60) NOT NULL DEFAULT '',
  kind VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT 'other',
  os VARCHAR(40) NOT NULL DEFAULT '',
  app_version VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
  first_seen_at DATETIME NOT NULL,
  last_seen_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  UNIQUE KEY customer_devices_public (public_id),
  UNIQUE KEY customer_devices_install (customer_id, install_hash),
  KEY customer_devices_seen (last_seen_at),
  CONSTRAINT customer_devices_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE customer_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  device_id INT UNSIGNED NOT NULL,
  client VARCHAR(4) CHARACTER SET ascii NOT NULL,
  created_at DATETIME NOT NULL,
  last_used_at DATETIME NOT NULL,
  -- Moves on with use, but never past `last_end_at`.
  ends_at DATETIME NOT NULL,
  last_end_at DATETIME NOT NULL,
  ended_at DATETIME NULL,
  ended_why VARCHAR(12) CHARACTER SET ascii NOT NULL DEFAULT '',
  KEY customer_sessions_customer (customer_id, ended_at),
  KEY customer_sessions_device (device_id, ended_at),
  KEY customer_sessions_end (ends_at),
  KEY customer_sessions_ended (ended_at),
  CONSTRAINT customer_sessions_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT customer_sessions_device FOREIGN KEY (device_id) REFERENCES customer_devices (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The pairs of tokens of a session, each made from the one before (`parent`): one family.
CREATE TABLE customer_tokens (
  refresh_hash CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  access_hash CHAR(64) CHARACTER SET ascii NOT NULL,
  session_id INT UNSIGNED NOT NULL,
  parent CHAR(64) CHARACTER SET ascii NULL,
  created_at DATETIME NOT NULL,
  access_ends_at DATETIME NOT NULL,
  -- The device has used it, so it surely arrived.
  proved_at DATETIME NULL,
  -- It was exchanged for a newer pair.
  used_at DATETIME NULL,
  -- Another pair of the family is in use since then: this one is worth nothing any more.
  dead_at DATETIME NULL,
  UNIQUE KEY customer_tokens_access (access_hash),
  KEY customer_tokens_session (session_id),
  KEY customer_tokens_parent (parent),
  KEY customer_tokens_dead (dead_at),
  CONSTRAINT customer_tokens_session FOREIGN KEY (session_id) REFERENCES customer_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What happened to an account: sign-ins, a second way to sign in, devices. The customer can read it.
CREATE TABLE customer_events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  what VARCHAR(30) CHARACTER SET ascii NOT NULL,
  words VARCHAR(200) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  KEY customer_events_list (customer_id, id),
  KEY customer_events_time (created_at),
  CONSTRAINT customer_events_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Accounts that were deleted: when and by whom, and nothing about the person.
CREATE TABLE customer_deletions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  by_whom VARCHAR(10) CHARACTER SET ascii NOT NULL,
  created_on DATE NOT NULL,
  deleted_at DATETIME NOT NULL,
  KEY customer_deletions_time (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mails to customers have a designed version beside the plain one, and go away with the customer.
ALTER TABLE mails
  ADD COLUMN html MEDIUMTEXT NULL AFTER words,
  ADD COLUMN customer_id INT UNSIGNED NULL AFTER enquiry_id,
  ADD KEY mails_customer (customer_id),
  ADD KEY mails_old (created_at),
  ADD KEY mails_kind (kind, created_at),
  ADD CONSTRAINT mails_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE;

-- The second step at the team's sign-in (a code from an app), needed for the customers' pages.
ALTER TABLE users
  ADD COLUMN step_secret VARCHAR(200) CHARACTER SET ascii NULL AFTER password_hash,
  ADD COLUMN step_last INT UNSIGNED NOT NULL DEFAULT 0 AFTER step_secret,
  ADD COLUMN step_spare TEXT NULL AFTER step_last;

ALTER TABLE sessions
  ADD COLUMN step_at DATETIME NULL AFTER ends_at;
