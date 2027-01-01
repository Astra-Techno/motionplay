# What was there before

The state of `main` at `465a852` (January 1, 2027), from which `feature/account-growth-platform-v1` starts. It was the newest state with all eight games in it: the merge of the finished work (`61cd262`) and the version numbers 1.0, 1.1 (`465a852`) were the last two steps.

## The parts

| Part | Where | Built with |
| --- | --- | --- |
| Games | `apps/web/src/games/<id>/`, found by their folder | TypeScript, Vue 3, Babylon.js 9, Havok |
| Everything around a game | `packages/game-kit` | Vue 3 |
| Tracking | `packages/motion-core` | MediaPipe in the browser, no Vue and no Babylon.js |
| Meeting point of phone and screen | `apps/server` | Node.js, Express, `ws`. Rooms and signalling only |
| Android app, phone and TV | `android/` | Java, a WebView, own camera tracking |
| Website, English and Tamil | `website/src` | Vue, finished pages made beforehand |
| Website's server and dashboard | `website/server` | PHP 8.2 without a framework, MySQL or MariaDB |

**The games:** `skybound`, `wall-volley`, `cricket` (Six Ball Challenge), `brain-jump`, `dance-twin`, `paint-your-world`, `motion-warriors`, `ring-rivals`. These folder names are the ids in the new catalogue; a test keeps the two lists equal.

## The website's server

- **Endpoints:** enquiries, settings, app version, weekly top ten.
- **Tables, steps 001 to 003:** `users`, `user_links`, `sessions`, `enquiries`, `enquiry_events`, `mails`, `settings`, `limits`, `counts`, `audit`, `top10`, `top10_used`, `demos`, `quotes`, `quote_items`.
- **Dashboard:** enquiries, demos, quotations, e-mails, top ten, people, settings, activity log.
- **Who signs in:** the team only, with e-mail and password (bcrypt), a role (owner, manager, team member), form tokens and limits against guessing. No second step.
- **Log of what the team does:** `audit`. **Old data goes by itself:** `Retention.php`.

## What was not there

- Accounts of players, sign-in with Google or a code, sessions for players.
- Plans, access rules, remote settings. Each game was open to everybody.
- Figures about use. The exhibition mode had a tally on the device only.
- Progress outside the device. Each game kept its own numbers in the browser's storage.

## Other work going on

`feature/commercial-edition-v1-fp7utw` (studios, licences, billing) was merged into `main` in part and goes on. It starts at the same commit as this work. At the time of this audit, 14 files had been changed by both, and a trial merge clashed in eight:

`android/app/build.gradle.kts`, `AndroidManifest.xml`, `MainActivity.java`, `packages/game-kit/src/app.ts`, `input/nativeApp.ts`, `pages/GamePage.vue`, `pages/HomePage.vue`, `pages/SettingsPage.vue`.

It had added no database step of its own yet. If it does, its numbers have to come after 007.

## What was used again, and why

| Used again | Why |
| --- | --- |
| `website/server`: `Db`, `Config`, `Limit`, `Mails`, `Mailer`, `Settings`, `Migrations`, `Retention`, `Audit` | It runs on the hosting that the owner has. A second server would mean a second place to look after |
| The dashboard with its sign-in and roles | The plan asks for no second one. A second step was added for the pages about customers and the apps |
| `apps/web` and the kit's pages, buttons and remote control | The account pages feel like the rest and work with a TV remote |
| Each game's own storage | It works. The new part reads and writes it from outside; no game was rewritten |
| The website's pages, words and tests | One look, both languages |

| Kept apart | Why |
| --- | --- |
| Customers (`customers`) and the team (`users`) | Other people, other rights, other ways in. A fault in one must not open the other |
| The account server and the meeting point of phone and screen | A slow or broken account server must never touch a game |
| Access and payment | Free and given access must not need a payment |
