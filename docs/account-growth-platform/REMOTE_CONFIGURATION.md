# The app's remote settings

Fifteen settings count for every installed app. The team changes them in the dashboard (App settings); the app gets them from `GET /config`. The list with types and starting values: `website/contracts/app-settings.json`. Code: `website/server/app/V1/AppSettings.php`.

| Setting | At the start | What it does |
| --- | --- | --- |
| `guest_play_enabled` | on | Everybody can play without an account |
| `login_required` | off | Everybody has to sign in before playing |
| `registration_enabled` | on | New people may open an account |
| `all_games_free` | on | Every game is free, whatever its mark says |
| `subscription_enabled` | off, **locked** | Premium games would need a plan |
| `payment_enabled` | off, **locked** | Payments |
| `commercial_license_required` | off | Earning money with the games needs a licence. Off: nobody is asked, which gives no right |
| `maintenance_mode` | off | Signing in rests. Games go on |
| `minimum_app_version` | none | Older apps ask for an update and open no game |
| `analytics_enabled` | on | Usage figures are taken, from devices whose people agreed |
| `feedback_enabled` | on | Players may write to us and rate a game |
| `feedback_prompt_days` | 7 | The app asks by itself at most once in so many days (1 to 365) |
| `feedback_min_rounds` | 3 | And only after so many rounds that were played to the end (1 to 100) |
| `voice_navigation_enabled` | on | Players may switch voice control on. Off: nobody is listened to |
| `gesture_navigation_enabled` | on | The menu can be used with the hands |

**Locked:** there is no billing in this release, and the customers' move to paid plans is not built. So the two cannot be switched on: not in the dashboard, and not by writing into the database either (the server reads them as off).

## What is refused

- `login_required` together with `guest_play_enabled`.
- Keeping guests out while neither e-mail nor Google is set up for signing in. Nobody could play.
- A least version above the newest one that the download page knows.
- A change from a page that was opened before somebody else's change.

These are saved only after a tick, because they take something away: keeping guests out, closing registration at the same time as guest play, a least version, the licence question, maintenance.

## History and back

Every change is a new row in `app_config`, with who, when and a note. Nothing is overwritten. "Back to this one" copies an old version as a new one, with the same checks. Each change is in the activity log too.

## How fast it counts

- A browser may keep the answer for 60 seconds.
- An app gets it when it asks, normally at its start. **An app without the internet keeps what it got last.**
- The server itself uses the new settings at once.

Before keeping guests out: children play without accounts today. Look at the number of guests in the figures first, and try the sign-in on a real TV and phone.

## Adding a setting

1. Add it to `website/contracts/app-settings.json`, with a default that changes nothing.
2. Add its words to `WORDS` in `website/server/app/Desk/Games.php`.
3. Say in `AppSettings::taken` what switching it takes away, if anything.

Old rows lack the new setting and get its default.
