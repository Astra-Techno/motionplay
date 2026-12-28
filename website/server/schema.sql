-- The weekly top 10 (MySQL 5.7 or newer, MariaDB 10.3 or newer; also works in SQLite).
CREATE TABLE IF NOT EXISTS top10 (
  week INTEGER NOT NULL,
  how VARCHAR(5) NOT NULL,
  name VARCHAR(12) NOT NULL,
  points INTEGER NOT NULL,
  made_at INTEGER NOT NULL
);
CREATE INDEX top10_week ON top10 (week, how, points);

-- Who sent something in the last hour, as a one-way code. Older rows are removed by themselves.
CREATE TABLE IF NOT EXISTS top10_sent (
  sender CHAR(64) NOT NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX top10_sent_by ON top10_sent (sender);
