# Accounts in the game app

Code: `packages/game-kit/src/account/` (rules and storage), `packages/game-kit/src/pages/account/` (pages). Contract: [API_CONTRACTS.md](API_CONTRACTS.md).

## Off means off

`config/accounts.json` has an empty `api`: there is no chip, no page (`/account/...` is "nothing here"), no request, no stored data. The app always loads only five small files: `config.ts`, `door.ts`, `hooks.ts`, `keys.ts`, `shapes.ts`. `tests/unit/accountOff.test.ts` and the first test of `tests/e2e/account.spec.ts` hold this.

- **Browser:** the address in the config decides. It has to be `https://` (or this very computer).
- **Android app:** the page asks its native part once ("hello"); the answer decides. Without accounts the native part answers `on: false` and does nothing else.
- **Tests and trial builds:** `VITE_ACCOUNTS_API=https://... npm run build`, or `window.__mpAccounts = { api }` before the page starts (development server only).
- When the address is set, `apps/server` adds its origin to `connect-src`. A build with `VITE_ACCOUNTS_API` notes its address in `dist/accounts-address.json`, and the server allows that one instead; no other build has this file. Another web server that hosts the games has to do the same, and the account server has to list the games' origin under `accounts.origins`.
- **Exhibition mode** counts as off: no account page, chip, announcement or question, and no round, figure or record goes to anybody.

## When it asks the server

| What | When |
| --- | --- |
| `/config`, then `/account` and `/profiles` (signed in), then `/games`, `/entitlements`, `/announcements`, then the active player's progress | after the menu is shown, at most every 15 minutes (every minute while the server does not answer), on return to the app, and when the internet comes back |
| progress, rounds, usage figures | 4 seconds after a round, when a game is left, once a minute if something waits; only when the page is idle and visible |

Nothing is asked from the 3-2-1 to the end of a round, and no start of a game waits for an answer. `/account` comes before the open addresses because it renews the session; otherwise they would take the caller for a guest.

A server that cannot be reached is never a sign-out. In the browser one renewal runs at a time over all tabs (`navigator.locks`; an older browser leaves a note with an end time in the storage). Only the server's `401 signed_out` signs out.

## May this game open?

`gate.ts` is asked at three places: the menu, the choice of a camera for a game, and the route to a game. In this order:

1. the server's newest answer in this run of the app;
2. the signed offline document and the last settings and games, decided by `decide.ts`, the twin of `website/server/app/V1/Decide.php` (shared cases: `website/contracts/access-cases.json`);
3. nothing was ever heard of a server, or its accounts are switched off: everything opens.

A change counts from the next time a game is opened, never inside one. A game that does not open leads to `/account/closed/<game>`: the reason, what to do (sign in, update, other games), nothing to buy.

The document has to be for this installation, signed with a key from `offlineKeys`, and not over. The device keeps the latest time it has ever known, so turning the clock back does not make it longer. A device whose clock is wrong by more than ten minutes is measured against the server's time.

Remote settings that have a wrong type, a locked switch turned on, or "everybody has to sign in" together with "guests may play" are not taken; the last good ones stay.

## Players and their records

The games keep one set of records on a device and know nothing about accounts. `progress/locker.ts` puts the right set into the games' storage:

- Every player, the guest and the hall (exhibition) have their own documents. Switching reads the games' storage for the one who goes and writes it for the one who comes. The guest's and the hall's never leave the device.
- **Counters** (experience, fights) come from the cloud as the total of all devices. `base` remembers how much of the number on this device came from others; only what is above it is counted as this device's own. So a total is never counted twice.
- **Choices** (who runs, how hard): one that was simply there when the player came is dated 2000, so that a real choice from another device wins.
- A game that was opened in this page keeps its records in memory. Its storage is then not touched, and if somebody else plays next, the page is loaded again before a game opens.
- The first time there is a player, the family is asked once whose the guest's records are. They are added; nothing in the cloud is replaced.
- Account deleted: the active player's records stay on the device as the guest's. Signed out: they are sent first and then leave the device.

| Game | Goes along | Stays on the device |
| --- | --- | --- |
| every game | best score of finished rounds, number of finished rounds | |
| Motion Warriors (`motion-warriors.save`) | experience, wins, losses, draws, fight figures, best combo; difficulty, seated, less flashing, less movement | the venue's board, language, loudness |
| Skybound (`skybound.distance.v1`, `.easy.v1`, `skybound.runner`) | best distances, who runs | party board with names and photos |
| Ring Rivals (`motionplay.ring-rivals`) | best score against each robot, who was beaten | |
| Wall Volley (`wallvolley.rally.v1`) | best rally | turns, teams, names, body checks, settings |
| Six Ball Challenge, Brain Jump, Dance Twin, Paint Your World | only the first line | day's board, settings, looks, paintings |

Motion Warriors works out rank, unlocks, accuracy and defence from these numbers itself.

### Achievements

`progress/achievements.ts` works them out from the documents above, so the games know nothing of them: first fight won, ten perfect dodges, rank Warrior (Motion Warriors); first robot, Crown, all four robots (Ring Rivals). The day is when a device first noticed it; the server keeps the earliest. They stand with each player under "Who is playing?". A code never changes its meaning.

## What is kept on the device

All under `motionplay.account.`; none of it signs anybody in, and no e-mail address is in it.

| Key | What |
| --- | --- |
| `hints.v1` | signed in or not, language, active player, usage figures yes or no, a "no" the server has not heard yet, whether a round was ever finished, why the server ended the last session (paused, signed out from another device, protected) until the next sign-in |
| `install.v1` | the browser installation's random number (the app has its own) |
| `server.v1` | last settings, games, offline document, latest known time |
| `players.v1` | the players' names and pictures, for playing without internet |
| `records.v1` | the documents of players, guest and hall |
| `rounds.v1`, `usage.v1` | what waits to be sent: at most 300 rounds and 90 days, 400 figures and 14 days, 120 kB each |
| `news.v1` | announcements that were closed |
| `refresh.v1`, `refresh.v1.lease` | when the session was renewed last, and by which tab |

## Usage figures

Only after a yes: of the account, or of the device for a guest. The menu asks once, after the first finished round (`mayAskUsage` in `account.ts` has all conditions); later the choice is under `/account/privacy`. Not asked yet means no. Whoever says no as a guest is not asked again on this device after signing in. Allowed kinds and fields come from `website/contracts/usage.json`. For a player under 18 each event carries `child: true`. One summary of picture rate, camera readings and model time for each round, taken from the numbers the diagnostics have anyway.

`GamePage.vue` tells `hooks.ts` when a round changes, the camera starts or fails, the game is loaded and left. A game that has levels says which one a round has (`game.setLevel`). What breaks goes along as one word from `errors.ts` (never the message), three at most for each round. These are plain calls that end at once while nobody listens; there is none for each frame.

## Messages to the Android app

The native part (`Account*.java`) does the calls and keeps the tokens in the Keystore. The page names a path, never an address, and never sees a token (`transport.ts` also takes `tokens` out of any answer).

```
page -> app  {"t":"account","do":"hello"}
             {"t":"account","do":"call","id":n,"method":"GET","path":"/games","body":{...}?,"lang":"en"|"ta"}
             {"t":"account","do":"google","id":n,"link":false,"lang":"en"|"ta"}
             {"t":"account","do":"cancel","id":n}
app -> page  {"t":"account","state":"ready","on":bool,"google":bool,"signedIn":bool,"install":"uuid",
              "device":{"kind","name","os"},"version":"1.4"|""}
             {"t":"account","id":n,"status":200,"body":{...}}
             {"t":"account","id":n,"problem":"offline"|"timeout"|"cancelled"|"no_google"|"failed"}
             {"t":"account","state":"signedOut","why":"..."}
```

The page waits 30 seconds for an answer and five minutes for Google's window, then sends `cancel`. An app that does not know "hello" never answers: after 1.5 seconds the page goes on without accounts.

## Pages

| Address | For | What |
| --- | --- | --- |
| `/account/sign-in` | all | Google (only when the server and, in the app, the device offer it), e-mail code, language, "Play without an account" |
| `/account/players` | signed in | who plays; add, change, remove; the question about the guest's records |
| `/account` | signed in | name, language, country, plan |
| `/account/devices` | signed in | rename, sign out |
| `/account/privacy` | all | usage figures, news by mail, sign out here and everywhere (then the sign-in page) |
| `/account/delete` | signed in | what goes and what stays, then a code |
| `/account/closed/<game>` | all | why a game does not open |

On a TV the code is typed on a number pad on the screen, and the address of the terms is written out, because there is no second window. The name and the mark come from `site.ts` and `BrandMark.vue`; terms and privacy are `/terms/` and `/privacy/` of the website beside the account server (`api.` in front of the host is left out).

Not there yet: level and "made easier" (seated, less flashing ...) of a player are in the contract, but no game reads them, so no page offers them. Downloading one's own data and the security history are on the website's account page; `/account` leads there, on a TV with the address to read.
