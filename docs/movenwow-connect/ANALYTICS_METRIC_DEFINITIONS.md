# What each figure means

The words on the page come from `Figures::WHAT`, so the page and this list cannot drift far apart. The older figures: [ANALYTICS_ARCHITECTURE.md](../account-growth-platform/ANALYTICS_ARCHITECTURE.md). All are only of those who agreed.

| New figure | Counted how |
| --- | --- |
| Visits | number of `app_session` |
| Time in the app | its `active` seconds, added up. A screen that only stands there does not count |
| Usual length of a round | the median of `seconds`, as long as single events are kept (60 days) |
| Played again at once | `game_started` with `nth` of 2 or more, of all that say which |
| Why a round was left | `game_left` by `exit` |
| How hard | `game_started` by `difficulty`, only games with levels |
| Voice control | `voice_used` by `result`, with the most used commands |
| Time to do it | average `ms`, from what was heard to the command being done. The time that the recogniser took is **not** in it |
| Time before | the same number of days just before the chosen time |

Rating of a game: average only from five ratings on. "Comes up often": the same game and category at least three times in the chosen time, in problems and ratings of 1 or 2.

Days are days in the time zone of the settings. None of the numbers is a number of people. They are no proof of anything and must not be used for bills.
