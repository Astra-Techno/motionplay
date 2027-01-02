# Figures about the use of the games

Code: `website/server/app/V1/Usage.php` (taking, adding up, forgetting), `Figures.php` (every figure with its definition), `app/Desk/Figures.php` (the page). What may be sent: `website/contracts/usage.json`. No outside service is used.

## What is collected, and what never

Only the events in `usage.json`: the app was opened; a game was loaded, started, played to the end or left, with its seconds; the camera worked or why not; tracking was lost; frames per second; an error by its short name in our code; the level, in games that have one. With each: the day and minute, the kind of device, the version of the app.

Since MoveNWow Connect also visits, pauses, why a round was left, and which command was given by voice ([events](../movenwow-connect/ANALYTICS_EVENT_TAXONOMY.md)).

Anything else is refused by the server: an unknown type, an unknown field, a sentence where a short name belongs.

Never: pictures, sound, body points, names, e-mail addresses, places, network addresses, advertising numbers. The network address is used for a moment to limit how often something is sent, as a one-way code that ends within the hour.

## Consent

Nothing is kept without a yes:

1. The device sends only after its people agreed, and says `consent: true` with every request. Without it: `403 no_consent`.
2. A signed-in customer who said no in the account is refused, whatever the device says. When the short token is over, the server answers `401 sign_in` and does not take the events as a guest's, because then the "no" would be lost.
3. Rounds that a signed-in customer sends for their own history make them "active" only when their account says yes. Never asked is not a yes.
4. `analytics_enabled` in the app's settings switches all of it off at once: `403 analytics_off`.

## Who stands behind an event

| Who | Kept as |
| --- | --- |
| A signed-in customer | a one-way code of the customer, made with the server's secret |
| A guest | a one-way code of the installation. Installed again, it is a new one |
| A child's player (`child: true`) | nobody. No code, no version, and only the day, not the time. It makes nobody "active" |

A family's players are not told apart in the events. Raw events have no running number, because that would show between which device's events a child's event came in. Rounds of a player whose age group is under 18 make nobody active either.

`Usage::forget($customer)` takes the customer's code off all events and deletes their lines from the list of who was active. It has to be called when a customer says no later, and before an account is deleted, while its number is still known. The figures of the last days can go down by that one.

## How long

| | |
| --- | --- |
| Single events | 60 days |
| Who was active on which day (code, kind of device, version) | 400 days |
| Sums of each day (`usage_days`), without anybody behind them | stay |

Both numbers of days can be set in the private `config.php` (`accounts.figuresDays`): 15 to 400 for events, because they may come 14 days late, and 62 to 800 for who was active. The privacy page names them, so it has to change first. Nothing is sampled: a round makes about four events.

`Retention` and `bin/tidy.php` do it. Every batch marks its days as open. The sums of an open day are made again by tidying up and before the page shows figures, so events that come up to 14 days late are in them. Making them again any number of times gives the same. A day whose events are deleted keeps its sums.

## What each figure means

The words on the page come from `Figures::WHAT`; this is the longer form. Days are days in the time zone of the settings (at first India). Changing the time zone does not move events that are counted already.

**Four things are counted apart and never added up:** accounts, players in accounts, signed-in devices, guest installations. None of them is a number of people: a family is one account with five players, and one person can be there as a guest as well.

| Figure | Counted how |
| --- | --- |
| Registered customers | accounts that exist now, paused ones too, deleted ones not |
| New today, each day, each month | accounts opened then that still exist |
| Players in accounts | rows of players, whether they play or not |
| Active devices | signed-in devices last in touch since the chosen time began. Known only for a time that lasts until today, because only the last time is kept |
| Guest installations | different installations without a sign-in that sent something in the chosen time |
| Active on the last day, in 7, in 30 days | different customers active on the last day of the chosen time, or in the 7 or 30 days that end with it |
| Rounds started | `game_started` |
| Average length | seconds of `game_completed` and `game_left`, divided by the number of those that sent seconds |
| Played to the end | `game_completed` / (`game_completed` + `game_left`). A round that was cut off is in neither |
| Most played games | `game_started` for each game |
| Came back | of those active in the chosen time, the ones active on a day after their very first one. Customers and guests apart |
| Back after 1, 7, 30 days | of those whose first day was exactly so many days before a finished day of the chosen time, the ones active again on exactly that day. Customers and guests apart |
| Versions, kinds of devices | the last one of each customer and each installation in the chosen time |
| Camera did not work | `camera_failed` / (`camera_ok` + `camera_failed`), with the reasons |
| Errors | `app_error` for each day, and the most common names |

A share never stands alone: beside "60%" stands "3 of 5". Where nothing was sent the page says "no data yet", which is not 0. Somebody who was away for more than 400 days counts as new.

All figures except the accounts are only of those who agreed. They show how things change and compare games. They are not the whole of what is played.

## Limits

50 events and 24,000 bytes in a request, 120 requests an hour from one installation, 1,200 from one network. Events up to 14 days old. An event counts once by its `id`. Every event that is refused comes back with a reason, so the device can drop it.

Anybody can write a program that sends made-up events; the limits keep that small, but the figures are no proof of anything.

## Announcements

`GET /announcements` chooses on the server by version, kind of device, language and, for signed-in customers, groups and plans. A promotion goes to nobody who said no to offers; a guest was never asked and gets it. What is about plans goes to nobody while `subscription_enabled` is off. It is not counted who has read what. Nothing is sent by e-mail.

## Invented figures

`website/server/bin/dev-figures.php` fills a developer's database so that the page can be looked at. It refuses unless `allow_http` is on and the name of the database ends in `_test` or `_dev`, every page of the dashboard then says "Invented test data", and it is not packed for the hosting.
