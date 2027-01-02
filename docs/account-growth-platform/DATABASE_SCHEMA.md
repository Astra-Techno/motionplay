# The tables behind accounts

Four steps of the tables belong to this platform: `website/server/migrations/004` to `007`. They add 26 tables and a few columns to three older ones. Steps 001 to 003 (enquiries, quotations, the team) are not described here.

MySQL 5.7 or newer, or MariaDB 10.3 or newer. InnoDB, `utf8mb4`. All times are UTC. Columns that end in `_at` are moments, those that end in `_day` or are called `day` are days in the owner's time zone.

**Two kinds of numbers.** `id` is our own and never leaves the server, except in the dashboard's addresses. `public_id` is random (UUID) and is what apps and files see.

## Step 004: accounts and signing in

| Table | One row is | Keys and what hangs on it |
| --- | --- | --- |
| `customers` | an account | `public_id`, `email_key` unique. Almost everything else hangs on it and goes with it (`ON DELETE CASCADE`) |
| `customer_identities` | one way to sign in | `(provider, subject)` unique; customer |
| `customer_challenges` | something begun: a code by e-mail, a visit to Google | `public_id` unique; customer, or none when nobody is signed in yet |
| `customer_devices` | an installation of the app, or a browser | `public_id`, `(customer_id, install_hash)` unique; customer |
| `customer_sessions` | a sign-in | customer, device |
| `customer_tokens` | a pair of tokens of a sign-in | `refresh_hash` primary, `access_hash` unique; session |
| `customer_events` | a line of the account's history, which the customer can read | customer |
| `customer_deletions` | an account that was deleted | on its own: it holds nothing of the person |

**`customers`**

| Columns | What |
| --- | --- |
| `email`, `email_key`, `email_verified_at` | The address as typed, and in the one form that makes two spellings of a mailbox the same. Both readable |
| `name`, `picture`, `lang`, `country` | Optional. `picture` is an address at Google |
| `status`, `status_why` | `active` or `suspended`, and the team's reason while it is paused. There is no "being deleted": deleting happens at once |
| `marketing`, `marketing_at`, `analytics`, `analytics_at` | Yes, no, or `NULL` for never asked, and when they decided |
| `terms_version`, `campaign` | Which terms held when the account was opened, and the word from the link they came by |
| `access_version` | Goes up when a plan, a group, a grant or the status changes, so devices notice that what they kept is old |
| `created_at`, `updated_at`, `last_login_at` | |

**`customer_identities`:** `provider` is `google` or `email`; `subject` is Google's number of the person, or the `email_key`. Google's number is kept readable, because it has to be found again; the dashboard, the API and the customer's export never show it.

**`customer_challenges`:** `kind` is `email_code`, `delete_code`, `google_app`, `google_web` or `link`; `protected_code`, `install_hash`, `attempts`, `details` (JSON: where to go back to, which Google account waits to be joined), `created_at`, `expires_at`, `consumed_at`.

**`customer_devices`:** `install_hash`, `name`, `kind`, `os`, `app_version`, `first_seen_at`, `last_seen_at`, `revoked_at` (taken off the list). No network address, no serial number.

**`customer_sessions`:** `client` (`app` or `web`), `created_at`, `last_used_at`, `ends_at` (moves on with use), `last_end_at` (never later than this), `ended_at`, `ended_why`.

**`customer_tokens`:** `parent` (the pair it was made from), `created_at`, `access_ends_at`, `proved_at`, `used_at`, `dead_at`. What they mean: [SESSION_SECURITY.md](SESSION_SECURITY.md).

**New columns in older tables**

| Table | Column | What |
| --- | --- | --- |
| `mails` | `html` | the designed version beside the plain one |
| `mails` | `customer_id` | whose account it is about; the mail goes with the customer |
| `mails` | indexes on `created_at` and on `(kind, created_at)` | deleting old mails without reading all of them ([SERVER_SPEED.md](SERVER_SPEED.md)) |
| `users` | `step_secret`, `step_last`, `step_spare` | the second step of somebody in the team |
| `sessions` | `step_at` | when it was done in this session |

## Step 005: games, plans, what was given, settings

| Table | One row is | Keys and what hangs on it |
| --- | --- | --- |
| `games` | a game: names, texts, category, `enabled`, `access`, `early`, `promo_until`, `min_version`, `devices` (JSON, empty: all), `status`, `position` | `id` (its short name) primary, `slug` unique |
| `plans` | a plan: `kind`, `active`, `billing_required`, `all_games`, `config` (JSON with limits) | `code` unique. One row: `free` |
| `plan_games`, `plan_features` | what a plan holds | plan, game |
| `customer_plans` | a plan of a customer: `starts_at`, `ends_at`, `state`, `source` | customer, plan |
| `subscriptions` | for later; **nothing writes here**, and the access decision never reads it | customer, plan |
| `cohorts` | a group: `name`, `badge`, `rule` (JSON: days, campaign) | `code` unique |
| `cohort_members` | a customer in a group, `source` `rule` or `admin` | both together primary; group, customer |
| `grants` | something given to a customer **or** a group: `resource_type`, `resource_id`, `kind`, `source`, `note`, `made_by`, `starts_at`, `ends_at`, `revoked_at` | customer, group, user (who leaves the team: `NULL`) |
| `app_config` | a version of the ten app settings (JSON), with note and who | `version`; the newest counts, nothing is overwritten |

The step also writes the eight games, the free plan with all of them, the first settings, and the free plan for customers who were there before.

## Step 006: players and progress

| Table | One row is | Keys and what hangs on it |
| --- | --- | --- |
| `players` | a player of the family: `name` (20 letters), `avatar`, `age_group` (or empty), `lang`, `difficulty`, `access` (JSON with aids) | `(customer_id, public_id)` unique; customer |
| `player_progress` | how far one player got in one game: `version`, `data` (JSON) | player and game primary; player |
| `player_achievements` | something reached | player, game, code primary; player |
| `play_sessions` | a round: game, times, `seconds`, `score`, `result`, `difficulty` | `(customer_id, event_id)` unique; customer. Player and device become `NULL` when they go |

No e-mail and no date of birth of a player, anywhere.

## Step 007: figures and announcements

| Table | One row is | Keys |
| --- | --- | --- |
| `usage_events` | one event of the use of a game | `event_id` primary |
| `usage_active` | somebody was active on this day | day, kind, `who` primary |
| `usage_days` | a sum of a day | day, metric, part primary |
| `announcements` | an announcement in both languages, `audience` (JSON), `critical`, `enabled`, from, until, who wrote it | `public_id` unique; user |

The three usage tables hang on **no** customer by a key: `who` is a one-way code, and empty for a child's player. That is why deleting an account calls `Usage::forget` first.

## What is hashed or locked

| Column | How |
| --- | --- |
| `customer_challenges.protected_code` | one-way code with the server's secret (HMAC-SHA-256) |
| `customer_challenges.install_hash`, `customer_devices.install_hash` | the same, of the installation's own random number |
| `customer_tokens.refresh_hash`, `access_hash`, `parent` | SHA-256 of 256 random bits |
| `sessions.code` (the team) | SHA-256 of 256 random bits |
| `users.password_hash` | `password_hash` of PHP |
| `users.step_secret` | locked with the server's secret (AES-256-GCM): it has to be read again to check a code |
| `users.step_spare` | one-way codes with the server's secret |
| `usage_events.who`, `usage_active.who` | one-way code with the server's secret, of the customer or the installation |
| `limits.bucket` | the same, of what is counted (address, installation, network) |

The server's secret is in the private `config.php`, not in the database. A copy of the database alone opens no account. It does hold e-mail addresses, names, players and rounds in readable form, so **a copy is personal data and has to be kept like that.**

## How long rows are kept

`website/server/app/Retention.php` and `Usage::tidy` delete; they run with `bin/tidy.php`, and now and then after an answer.

| Rows | How long |
| --- | --- |
| `customers` and all that hangs on it, `players`, `player_progress`, `player_achievements`, `play_sessions`, `customer_plans`, `cohort_members`, grants to a customer | until the customer (or the team for them) deletes it, then at once. Nobody is deleted for being away |
| `customer_devices` | with the account. One that was taken off stays as a row with `revoked_at` |
| `customer_challenges` | 1 day after they end |
| `customer_tokens` | 30 days after they died, or with their session |
| `customer_sessions` | 90 days after they ended |
| `customer_events` | 24 months |
| `mails` that were sent, or that were not to be sent | 90 days, and the goodbye mail after a deletion 7 days, both also when they never got out. One to the team or to an enquirer that failed stays until somebody sends it again |
| `audit` (the team's activity log) | 24 months |
| `usage_events` | 60 days |
| `usage_active` | 400 days |
| `usage_days` | for good: sums without anybody behind them |
| `customer_deletions` | for good, until a lawyer says otherwise ([PRIVACY_AND_SECURITY.md](PRIVACY_AND_SECURITY.md)) |
| `games`, `plans`, `cohorts`, grants to a group, `app_config`, `announcements` | for good |
| `limits` | until the time they count for is over, a day at most |

## Running the steps, and going back

**Forward:** upload the new files, sign in as an owner and press the button that the dashboard then shows, or run `php bin/tables.php`. `php bin/tables.php look` only says what is open. The endpoints of accounts answer `503` until step 007 is there; enquiries go on all the time. A step that stopped in the middle can leave a part of its tables behind, because the database cannot take back making a table: then import the copy and start again. So:

**Make a copy of the database first.** Every time.

**Back:** `php bin/tables.php back` takes the **newest** step back, one at a time, and asks for the name of the database before.

| Step back | Deletes for good | Stays |
| --- | --- | --- |
| 007 | all figures, all announcements | accounts, players, games |
| 006 | all players with progress, achievements and rounds | accounts, games, settings |
| 005 | games list, plans, groups, everything that was given, app settings with their history | accounts |
| 004 | all accounts, mails to customers, and the team's second steps | enquiries, quotations, the team, the activity log |

Going all four back and forward again was tried on a test database: the tables are the same afterwards, and empty. Enquiries, the team and the log were untouched.

Going back is for a mistake on the day of an update. **Once people have accounts, switch accounts off instead** (`accounts.on` in `config.php`): the app and the website then work as before, nothing is deleted, and switching it on again brings everybody back. With an older version of the program but the newer tables, the older version leaves these tables alone, but it also deletes nothing in them when its time is up.

Later tables: messages from players, step 008 ([MoveNWow Connect](../movenwow-connect/DATABASE_SCHEMA.md)).
