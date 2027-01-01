# Who may play: the access decision

One function decides, for the server, the app and the dashboard's preview: `website/server/app/V1/Decide.php`. It reads nothing itself. It gets the facts and gives back an answer with its reason, so the same facts always give the same answer. The app has its own copy in TypeScript for the time without the internet. Both play the same cases: `website/contracts/access-cases.json`.

**As it is now:** every game is free, for guests too. A premium mark is only a note for the team. It blocks nothing, and no player sees it.

## The order

The first line that fits decides.

| | Question | Answer (`detail`) |
| --- | --- | --- |
| 1 | Is the app older than `minimum_app_version`? | `app_too_old` |
| | Is it older than the game's own least version? | `game_needs_update` |
| 2 | Is the account paused? | `account_suspended` |
| | Was this device signed out by the customer? | `device_revoked` |
| 3 | Does nobody know the game? | `unknown_game` |
| | Is it switched off or retired? | `switched_off` |
| | Is it in early access, and the customer has no early access? | `early_access` |
| 4 | Does it not run on this kind of device? | `wrong_device` |
| 5 | Must everybody sign in, and nobody is? | `sign_in` |
| 6 | Are subscriptions off, or are all games free? | `free_for_all` |
| 7 | Is the game free? | `free_game` |
| | Was it given (a present, a promotion, founding members, a purchase)? | `granted` |
| | Is it free for a while? | `promotion` |
| | Is it in the plan? | `in_plan` |
| | Is there a commercial licence, or one that ran out? | `licensed`, `licence_over` |
| | Otherwise | `premium_sign_in` for a guest, `needs_plan` |

In this release nobody gets past line 6, because subscriptions cannot be switched on.

- **A switched-off game is off for everybody.** No plan, grant or licence opens it.
- **Early access** is not a present: it lets somebody into an early game, and nothing else.
- **A version that is not there** means a test build. It counts as new enough. 1.10 is newer than 1.9, and 1.4 is the same as 1.4.0.
- **Ends** do not belong to the time any more: a grant until 10:00 is over at 10:00. Of several grants the one with the latest end counts.
- **A paused account** can still play as a guest after signing out, as long as guests may play. Pausing protects the account, it is no ban from the games.

Codes, details and the words in English and Tamil are in `website/contracts/access.json`.

## Commercial use

`commercial_use` is the only feature with a decision of its own. While `commercial_license_required` is off, the answer is `not_enforced`: nobody is asked, **and nobody has been given a right**. It is in no offline document. When it is on, a licence or a grant is needed. Being in a plan is not enough. Licences belong to the commercial edition; this server has none yet, so the fact is always "none".

## In the program

| | |
| --- | --- |
| `Entitlements::canAccessGame($customer, $game)` | yes or no. `$customer`: a row, an id, or `null` for a guest |
| `Entitlements::canAccessFeature($customer, $feature)` | the same for a feature |
| `Entitlements::getAccessDecision($customer, $name, 'game')` | with the reason, in the caller's language |
| `Entitlements::getEffectiveEntitlements($customer)` | everything, as `GET /entitlements` |
| `Entitlements::refreshEntitlements($customer)` | the same, read again after a change in this request |
| `Entitlements::changed($id)` | call it after changing a plan, a group or a grant: it raises `customers.access_version` |

## Plans, groups and grants

- **Plans** (`Plans`): every account gets the free plan, without any payment (`assignFree`; giving it again changes nothing). `limit($customer, 'players')` is 0 for no limit. Whoever has no plan is treated as having the free one; the page Plans writes it down for them.
- **Groups** (`Cohorts`): founding members, a campaign, testers. People come in when they open an account, by day and campaign, or by hand. Being in a group gives a badge and **nothing else**. The program promises nothing for life, and refuses such words in a badge.
- **Grants** (`Grants`): what the team gives to a customer or a group, with a reason, a first and a last day, a note and who gave it. They are taken back, not deleted, so the history stays. The team cannot give a `purchase`: only a payment could make one, and there are none.

Every change is in the activity log, with customer numbers and never with names or addresses.

## The list of games

The table `games` decides, not the app. A game that the table does not know is not available, so **a new game needs its line in a step of the tables before the app with it is published**. `website/contracts/games.json` has the same list.

In the dashboard (Games) a change that takes the game away from somebody is shown first: how many customers, which devices, which versions. It is saved only after a tick, and the tick counts for exactly that change. Guests have no account, so they cannot be counted.
