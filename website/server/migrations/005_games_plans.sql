-- The game catalogue, plans, what somebody was given, and the app's remote settings.

CREATE TABLE games (
  id VARCHAR(40) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  -- Empty: the same name in Tamil.
  name_ta VARCHAR(120) NOT NULL DEFAULT '',
  slug VARCHAR(60) CHARACTER SET ascii NOT NULL,
  about_en VARCHAR(300) NOT NULL DEFAULT '',
  about_ta VARCHAR(600) NOT NULL DEFAULT '',
  category VARCHAR(20) CHARACTER SET ascii NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  -- free or premium. While subscriptions are off, premium games are free as well.
  access VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'free',
  -- Only for customers with an early access grant.
  early TINYINT(1) NOT NULL DEFAULT 0,
  promo_until DATETIME NULL,
  min_version VARCHAR(20) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- Kinds of devices as a JSON list; an empty list means all.
  devices VARCHAR(300) CHARACTER SET ascii NOT NULL DEFAULT '[]',
  -- released, beta or retired
  status VARCHAR(10) CHARACTER SET ascii NOT NULL DEFAULT 'released',
  position SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY games_slug (slug),
  KEY games_position (position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plans (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) CHARACTER SET ascii NOT NULL,
  name VARCHAR(60) NOT NULL,
  -- free, individual, family, school, studio, event, commercial, enterprise
  kind VARCHAR(12) CHARACTER SET ascii NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 0,
  billing_required TINYINT(1) NOT NULL DEFAULT 0,
  -- Every game, or only those in plan_games.
  all_games TINYINT(1) NOT NULL DEFAULT 0,
  -- Limits and, one day, billing periods. 0 or missing: no limit.
  config TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY plans_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plan_games (
  plan_id INT UNSIGNED NOT NULL,
  game_id VARCHAR(40) CHARACTER SET ascii NOT NULL,
  PRIMARY KEY (plan_id, game_id),
  KEY plan_games_game (game_id),
  CONSTRAINT plan_games_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE CASCADE,
  CONSTRAINT plan_games_game FOREIGN KEY (game_id) REFERENCES games (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plan_features (
  plan_id INT UNSIGNED NOT NULL,
  feature VARCHAR(40) CHARACTER SET ascii NOT NULL,
  config TEXT NOT NULL,
  PRIMARY KEY (plan_id, feature),
  CONSTRAINT plan_features_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Which plan a customer has. One that is over stays as history.
CREATE TABLE customer_plans (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  -- active or ended
  state VARCHAR(8) CHARACTER SET ascii NOT NULL DEFAULT 'active',
  -- registration, migration, admin or billing
  source VARCHAR(14) CHARACTER SET ascii NOT NULL,
  created_at DATETIME NOT NULL,
  KEY customer_plans_customer (customer_id, state),
  KEY customer_plans_plan (plan_id, state),
  CONSTRAINT customer_plans_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT customer_plans_plan FOREIGN KEY (plan_id) REFERENCES plans (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- For later: what a payment provider says about a paid plan. Nothing writes here in this release, and
-- the access decision never reads it: billing ends in a customer_plans row, or in nothing.
CREATE TABLE subscriptions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NOT NULL,
  provider VARCHAR(20) CHARACTER SET ascii NOT NULL,
  provider_ref VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  period VARCHAR(8) CHARACTER SET ascii NOT NULL,
  state VARCHAR(12) CHARACTER SET ascii NOT NULL,
  trial_ends_at DATETIME NULL,
  period_ends_at DATETIME NULL,
  cancelled_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY subscriptions_ref (provider, provider_ref),
  KEY subscriptions_customer (customer_id, state),
  CONSTRAINT subscriptions_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT subscriptions_plan FOREIGN KEY (plan_id) REFERENCES plans (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Groups of customers: founding members, a campaign, beta testers.
CREATE TABLE cohorts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) CHARACTER SET ascii NOT NULL,
  name VARCHAR(60) NOT NULL,
  badge VARCHAR(40) NOT NULL DEFAULT '',
  -- Who belongs by rule: {"from":"2027-01-01","to":"2027-03-31","campaign":"x"}; {} for members added by hand only.
  rule TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY cohorts_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cohort_members (
  cohort_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  -- rule or admin
  source VARCHAR(8) CHARACTER SET ascii NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (cohort_id, customer_id),
  KEY cohort_members_customer (customer_id),
  CONSTRAINT cohort_members_cohort FOREIGN KEY (cohort_id) REFERENCES cohorts (id) ON DELETE CASCADE,
  CONSTRAINT cohort_members_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What was given to one customer or to a whole cohort, apart from any plan or payment.
CREATE TABLE grants (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NULL,
  cohort_id INT UNSIGNED NULL,
  -- game, feature or all_games
  resource_type VARCHAR(10) CHARACTER SET ascii NOT NULL,
  resource_id VARCHAR(40) CHARACTER SET ascii NOT NULL DEFAULT '',
  -- promotional, complimentary, founding, early_access or purchase
  kind VARCHAR(14) CHARACTER SET ascii NOT NULL,
  source VARCHAR(14) CHARACTER SET ascii NOT NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  made_by INT UNSIGNED NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  KEY grants_customer (customer_id, revoked_at),
  KEY grants_cohort (cohort_id, revoked_at),
  CONSTRAINT grants_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT grants_cohort FOREIGN KEY (cohort_id) REFERENCES cohorts (id) ON DELETE CASCADE,
  CONSTRAINT grants_by FOREIGN KEY (made_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The app's remote settings. Each change is a new row; the newest counts. Going back copies an old one.
CREATE TABLE app_config (
  version INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  value TEXT NOT NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  made_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT app_config_by FOREIGN KEY (made_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO games (id, name, slug, about_en, about_ta, category, position, created_at, updated_at) VALUES
  ('motion-warriors', 'Motion Warriors', 'motion-warriors', 'One-to-one fighting with your whole body: punch, block, duck and unleash your power.', 'உங்கள் முழு உடலால் ஒருவருக்கு ஒருவர் மோதல்: குத்துங்கள், தடுங்கள், குனியுங்கள், உங்கள் சக்தியை வெளிப்படுத்துங்கள்.', 'gaming', 15, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('skybound', 'Skybound', 'skybound', 'Race across a broken jungle bridge. Change lanes, leap across gaps and slide under gates.', 'உடைந்த காட்டுப் பாலத்தில் ஓடுங்கள். பாதை மாறுங்கள், இடைவெளிகளைத் தாண்டுங்கள், வாயில்களுக்குக் கீழே குனிந்து செல்லுங்கள்.', 'gaming', 18, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('wall-volley', 'Wall Volley', 'wall-volley', 'Keep a volleyball rally going against the wall: set, bump, smash and dig.', 'சுவரில் பந்தை அடித்து ஆட்டத்தைத் தொடருங்கள். பந்து கீழே விழாமல் பார்த்துக்கொள்ளுங்கள்.', 'gaming', 19, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('dance-twin', 'Dance Twin', 'dance-twin', 'Your cartoon twin copies every move you make.', 'நீங்கள் ஆடுவதை எல்லாம் உங்கள் கார்ட்டூன் இரட்டையர் அப்படியே ஆடிக் காட்டும்.', 'entertainment', 25, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('cricket', 'Six Ball Challenge', 'six-ball-challenge', 'Cricket in your room: hold a light bat, a stick or nothing at all, and swing.', 'உங்கள் அறையிலேயே கிரிக்கெட்: லேசான மட்டை, ஒரு குச்சி அல்லது வெறும் கையால் வீசி அடியுங்கள்.', 'gaming', 30, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('paint-your-world', 'Paint Your World', 'paint-your-world', 'Turn your movements into digital artwork, using only your hands.', 'உங்கள் கை அசைவுகளை அழகான டிஜிட்டல் ஓவியமாக மாற்றுங்கள்.', 'relaxation', 31, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('brain-jump', 'Brain Jump', 'brain-jump', 'Moti asks in Tamil or English. Step to the right answer and raise your hand.', 'மோட்டி தமிழிலோ ஆங்கிலத்திலோ கேள்வி கேட்கும். சரியான விடைப் பக்கம் நகர்ந்து கையை உயர்த்துங்கள்.', 'learning', 40, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
  ('ring-rivals', 'Ring Rivals', 'ring-rivals', 'Box against a robot: duck and step aside when its glove glows, then punch.', 'ஒரு ரோபோவுடன் குத்துச்சண்டை: அதன் கையுறை ஒளிரும்போது குனியுங்கள் அல்லது விலகுங்கள், பிறகு குத்துங்கள்.', 'gaming', 41, UTC_TIMESTAMP(), UTC_TIMESTAMP());

INSERT INTO plans (code, name, kind, active, billing_required, all_games, config, created_at, updated_at) VALUES
  ('free', 'Free', 'free', 1, 0, 0, '{"price":0,"players":0,"devices":0}', UTC_TIMESTAMP(), UTC_TIMESTAMP());

INSERT INTO plan_games (plan_id, game_id) SELECT p.id, g.id FROM plans p CROSS JOIN games g WHERE p.code = 'free';

-- Customers that were there before plans were.
INSERT INTO customer_plans (customer_id, plan_id, starts_at, state, source, created_at)
  SELECT c.id, p.id, c.created_at, 'active', 'migration', UTC_TIMESTAMP() FROM customers c CROSS JOIN plans p WHERE p.code = 'free';

INSERT INTO app_config (value, note, created_at) VALUES
  ('{"registration_enabled":true,"login_required":false,"guest_play_enabled":true,"subscription_enabled":false,"payment_enabled":false,"all_games_free":true,"maintenance_mode":false,"commercial_license_required":false,"minimum_app_version":null,"analytics_enabled":true}', 'The first settings', UTC_TIMESTAMP());
