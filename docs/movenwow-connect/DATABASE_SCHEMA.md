# Tables

One migration, `website/server/migrations/008_feedback.sql`, with its way back in `migrations/back/`. The way back deletes the messages.

| Table | What is in it |
| --- | --- |
| `feedback` | one message: kind, 1 to 5, category, game, words, language, kind of device, version, facts that were ticked, state, who works on it, link to an issue |
| `feedback_words` | answers of the team, replies of the customer, notes of the team |

`feedback.public_id` is made by the device and is unique, so the same message sent twice is kept once. `customer_id` is set only when somebody signed in asked for an answer. Deleting the customer deletes their messages.

## Names in the brief that are not new tables

| Suggested | Where it is |
| --- | --- |
| `app_installations` | not a table of its own: a one-way code in `usage_active` (guests who agreed) and in `customer_devices` |
| `user_devices`, `installation_account_links` | `customer_devices` |
| `app_sessions`, `voice_command_stats`, `app_error_reports`, `analytics_events` | `usage_events` with the types `app_session`, `voice_used`, `app_error` |
| `game_sessions` | `game_sessions` for the customer's own list of rounds; `usage_events` for figures |
| `game_daily_stats`, `device_daily_stats` | `usage_days` |
| `retention_cohorts` | worked out from `usage_active` |
| `support_requests`, `feedback_replies` | `feedback` with kind `help`; `feedback_words` |
| `privacy_preferences` | on `customers`, and on the device for guests |
| `app_settings`, `audit_logs` | `app_config`, `audit` |
