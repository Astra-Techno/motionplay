-- Usage figures of devices whose people agreed, and announcements in the app.

-- Raw events, kept for a short time. `who` is a one-way code: of a customer, of an installation, or
-- empty for a child's profile. They have no running number on purpose: it would show which device's
-- events a child's event came in between.
CREATE TABLE usage_events (
  event_id CHAR(36) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  kind VARCHAR(20) CHARACTER SET ascii NOT NULL,
  -- customer, install or none
  who_kind VARCHAR(8) CHARACTER SET ascii NOT NULL,
  who CHAR(64) CHARACTER SET ascii NOT NULL DEFAULT '',
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
  device_kind VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT 'other',
  app_version VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
  data VARCHAR(600) NOT NULL DEFAULT '{}',
  -- The day in the owner's time zone.
  day DATE NOT NULL,
  -- To the minute; for a child's profile only the day, here and below.
  occurred_at DATETIME NOT NULL,
  received_at DATETIME NOT NULL,
  KEY usage_events_day (day, kind),
  KEY usage_events_who (who, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who was active on which day, for active and returning counts.
CREATE TABLE usage_active (
  day DATE NOT NULL,
  who_kind VARCHAR(8) CHARACTER SET ascii NOT NULL,
  who CHAR(64) CHARACTER SET ascii NOT NULL,
  first_day DATE NOT NULL,
  device_kind VARCHAR(16) CHARACTER SET ascii NOT NULL,
  app_version VARCHAR(20) CHARACTER SET ascii NOT NULL,
  PRIMARY KEY (day, who_kind, who),
  KEY usage_active_first (who_kind, first_day, day),
  KEY usage_active_who (who_kind, who, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sums for each day, kept after the events are gone. `part` splits a number: a game, a version. The
-- metric `open` marks a day whose sums have to be made again, because something came in for it.
CREATE TABLE usage_days (
  day DATE NOT NULL,
  metric VARCHAR(30) CHARACTER SET ascii NOT NULL,
  part VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
  amount BIGINT NOT NULL,
  PRIMARY KEY (day, metric, part),
  KEY usage_days_metric (metric, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE announcements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) CHARACTER SET ascii NOT NULL,
  -- game, update, maintenance, promotion, subscription or security
  kind VARCHAR(12) CHARACTER SET ascii NOT NULL,
  title_en VARCHAR(80) NOT NULL,
  title_ta VARCHAR(160) NOT NULL DEFAULT '',
  words_en VARCHAR(400) NOT NULL,
  words_ta VARCHAR(800) NOT NULL DEFAULT '',
  -- {"versions":{"from":"1.2","to":""},"devices":[],"langs":[],"cohorts":[],"plans":[]}; empty means everybody
  audience TEXT NOT NULL,
  critical TINYINT(1) NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 0,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  made_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY announcements_public (public_id),
  KEY announcements_now (enabled, starts_at),
  CONSTRAINT announcements_by FOREIGN KEY (made_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
