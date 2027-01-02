# Requests

New ones. All others: [API_CONTRACTS.md of the accounts](../account-growth-platform/API_CONTRACTS.md). Limits, errors and headers are the same as there.

| Request | Who | What |
| --- | --- | --- |
| `POST /v1/feedback` | everybody | `id`, `kind`, `rating`, `category`, `game`, `words`, `details`, `child`, `answer`. `answer: true` needs a sign-in, else `401` |
| `GET /v1/account/feedback` | signed in | own messages, and how many have news |
| `GET /v1/account/feedback/{id}` | signed in | one with its answers, never with notes. Marks it as read |
| `POST /v1/account/feedback/{id}/reply` | signed in | `words`. At most 30 replies |
| `POST /v1/account/feedback/{id}/close` | signed in | "This is done" |

`403 feedback_off` while the team has switched feedback off. A message of somebody else is "not found".

`POST /v1/analytics/batch` takes the new types and fields of `usage.json` (see [ANALYTICS_EVENT_TAXONOMY.md](ANALYTICS_EVENT_TAXONOMY.md)). `GET /v1/config` has five more settings. The team's interface has the feedback too (`AdminApi::feedback`).

## Between the phone and the game

Two messages on the pairing socket, checked by `packages/shared/src/protocol.ts` at each of the three places:

| Message | From | What |
| --- | --- | --- |
| `voice_offer` | game | `on`, `lang`: whether the phone may show "Talk to Moti" |
| `command` | phone | `seq`, `command`, and `game` or `level` where needed. A field for words does not exist, and a message with one is refused |

## Names in the brief that were not added

`/v1/installations/*`, `/v1/app-sessions`, `/v1/diagnostics/batch`, `/v1/privacy/preferences` and `/v1/voice/commands`: the first would register people who did not agree (owner's decision, [INSTALLATION_TRACKING.md](INSTALLATION_TRACKING.md)), the others are in `analytics/batch`, `account` and the app itself.
