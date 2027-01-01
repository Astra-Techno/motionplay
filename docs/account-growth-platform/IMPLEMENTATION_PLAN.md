# How it was built

Written from the code and the history of `feature/account-growth-platform-v1` up to `68f3506`, January 2, 2027. All of it is in draft pull request #51; nothing is merged and nothing is online.

## Order of work

1. `ada62fb`: tables 004 to 007, the router, and the contracts that all parts build on (`API_CONTRACTS.md`, `website/contracts/*.json`).
2. `464360e`: room for new pages in the dashboard, behind a second step.
3. Six parts side by side, each on a branch of its own: sign-in, access, players with progress and figures, website, app pages, Android.
4. Joined; then mended until the build, the types and the unit tests were clean (`02bb3aa`).
5. First audit, security review, the customers' pages and the team's endpoints (`53475d2`), then what the audit had missed: the question about figures, errors, levels, achievements (`4be68e5`).
6. Real browsers, pictures, speed and five databases on GitHub (`1627982`); second security review and second audit ([SECURITY_REVIEW.md](SECURITY_REVIEW.md), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)).

## Phases of the plan

| Phase | Built | Open |
| --- | --- | --- |
| **A Foundation** | Tables, sign-in by e-mail code and Google, sessions, Free Plan for every new and old customer | A real mailbox and a real Google project |
| **B In the app** | Sign-in, players, account, devices, privacy, deletion; the Android part with its Keystore; guest play as before; the website's account pages | Real phones and TVs |
| **C Access** | Catalogue of eight games, one decision for all, remote settings with history and way back, signed offline document, game access page, room for plans | Nothing that is needed while all is free |
| **D Growth** | Players, progress that joins, figures with their page, announcements, groups and gifts for early customers, one question about figures, errors, achievements in two games, customers' pages | A player's language, difficulty and aids: no game reads them |
| **E Checks** | Unit tests, server tests on five databases, browser tests, whole-path tests, pictures, speed, two security reviews, two audits, Android build | The faults that the pictures showed, a second look at them, real devices |

## Decisions, and why

| Decision | Why |
| --- | --- |
| **Off twice.** The app has no server address (`config/accounts.json`), and the server says `accounts_off` (`config.php`) | It can be merged and tried without anybody noticing. Off, the app loads five small files and asks nobody |
| **The same PHP server, no framework, no packages** | Shared hosting; nothing new to learn or to pay |
| **Codes of six digits, kept as a one-way code with the server's secret** | A copy of the database alone opens no account |
| **The same answer for a known and an unknown address** | Nobody can find out who has an account |
| **Google does not join an account by the address alone** when Google does not run that address; a code is asked for once | An address can change hands. This stops a takeover |
| **Two tokens, the long one changes each time** | A stolen one is noticed, ends the sign-in, and the customer gets a mail |
| **In the app, only the native part holds the tokens** | The games' pages can neither read nor lose them |
| **One decision, written twice (PHP and TypeScript), held to the same 116 cases** | The app has to decide without internet, and must not decide otherwise than the server |
| **Subscriptions cannot be switched on**, even by the owner | There is no billing. A wrong click must not lock games |
| **Progress is joined by rules, never replaced** | Two devices in any order give the same result; nobody loses a best score |
| **Nothing is asked or sent while a game is on the screen** | Games must not stutter |
| **Children are players in an adult's account** | No address, no birth date. Figures of a child carry no code for account or device |
| **`PATCH` and `DELETE` go as `POST` with a header** | Many shared hostings refuse them |

## Risks

| Risk | What is done about it |
| --- | --- |
| Mails are late or land in spam: then nobody gets in | EMAIL_OTP_SETUP.md; try with Gmail and Outlook before switching on; guests play on regardless |
| The hosting is different (PHP 8.2, MySQL instead of MariaDB) | Tests run on MySQL 5.7 and 8.0, MariaDB 10.3 and PHP 8.2. The hosting itself is untried: try on a copy first |
| TVs without Google's services | They show the e-mail code only |
| The Commercial Edition changes the same files | Decide the order; see REPOSITORY_AUDIT.md |
| A new app goes to everybody with each merge to `main` | Accounts are off in it |
| The app's signing key is public | Good enough for tests. An own key before any shop |
| Rules for children's data | A lawyer, before accounts are switched on |

## The way back

From the smallest step to the largest. Games work in each case.

1. **Dashboard, App settings:** "Back to this one" brings back earlier settings.
2. **`accounts.on` to `false`** in `config.php`: the website shows no account, the app lets everybody play. Nothing is deleted.
3. **An app without the address:** empty `api` in `config/accounts.json` and build anew.
4. **The code before:** put back the copied folders. The steps only add tables and columns with default values, and the older server runs with them (tried on one computer: dashboard, settings, a new enquiry).
5. **The tables before:** `php bin/tables.php back`, once for each of 007, 006, 005, 004. Do it before step 4, because the older code does not have those files. **This deletes all accounts and their progress.** Putting back a copy of the database is safer.
