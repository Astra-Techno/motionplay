# Events

The list that counts is `website/contracts/usage.json`; the server refuses everything that is not in it. New in this work: **bold**.

| Event | Fields | In the brief |
| --- | --- | --- |
| `app_opened` | - | `app_opened`, `app_first_launch` (the first day of a code) |
| **`app_session`** | `active`, `away` seconds, `rounds`, `end` closed, rested or unknown | `app_session_started/ended`, `app_backgrounded/foregrounded` |
| `game_started` | `difficulty`, `input`, **`nth`** of this visit to the game | starts, replays |
| `game_completed` | `seconds`, **`paused`**, **`pauses`**, `difficulty` | completions |
| `game_left` | the same and **`exit`** left, restarted, not_seen, camera_lost | abandonment |
| `game_loaded`, `camera_ok`, `camera_failed`, `tracking_lost`, `performance`, `app_error` | as before | diagnostics |
| **`voice_switched`** | `to`, `lang`, `engine` | `voice_enabled/disabled` |
| **`voice_used`** | `result`, `command`, `lang`, `engine`, `ms` | voice figures |
| **`feedback_asked`** | `answer` later or given | `feedback_submitted` is a message of its own |

Each event has a number of its own, the day and minute, the kind of device and the version. The server adds when it arrived. A child's event has no code and only the day.

**Left out on purpose:** sign-ins (the server knows them for its security list), `profile_selected` (it would tell the players of a family apart), `settings_opened` and `game_catalogue_viewed` (nobody would act on them).

**Not built:** calibration begun, done or failed; a crash of the whole app told at the next start; heat of the device; a mode within a game; the number of players; where somebody came from.
