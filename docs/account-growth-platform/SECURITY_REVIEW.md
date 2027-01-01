# Security review before the first release

In two parts, both by agents that had not written the code they looked at: January 1, 2027, everything up to `f3e42f4`; and January 2, on `68f3506`, what came after it (the section "Second part"). It is no substitute for a test by an outside company, and nobody has tried the real Google, a real hosting or a real phone yet (see the end).

## Method

- Read all of `website/server/app/V1`, `app/Desk`, the changed parts of `Admin`, `Actions`, `Auth`, `Mailer`, `Mails`, `Retention` and `Config`, the migrations 004 to 007, `.htaccess`, the packaging script, the session, transport, offline document and progress code of the app and the website, the policy of the games' server, and the Android classes for the session, the vault and Google. The screens (Vue) were searched for places that write HTML, not read line by line.
- Attacked a running server: `php -S` with `dev-router.php`, PHP 8.3.6, MariaDB 10.11, with a pretended mail server and a pretended Google with keys of its own.
- Sent 5571 requests with values of the wrong kind (lists, huge numbers, zero bytes, SQL, HTML, dates that do not exist) to every endpoint that takes a body, as a guest, as the app and as a browser. One answered with an error of the server: finding 9. This was a script for once; its finding has a test.
- Each fix has a test that failed before it, in `website/server/tests/parts/9-security.php`; finding 10 in `AccountSessionTest.java`; finding 13 has none (no Apache or LiteSpeed here).

## Found and fixed

No way was found to sign in as somebody else, to read another customer's data, or to get past the checks of Google's token.

| # | Severity | What was wrong | What was done |
| --- | --- | --- | --- |
| 1 | medium | One stranger on one network could use up all codes for somebody's address (6 an hour, 15 a day) or all guesses (30 a day). The owner then got no code on a new device for the rest of the day. | One network gets 4 codes an hour, 8 a day and 15 guesses a day for one address. What it is refused does not count against the address. The limits for an address from everywhere are as before. |
| 2 | medium | The page "E-mails" showed the addresses of customers, also of deleted accounts, to managers, who have no right to them, and to owners without the second step. | These rows say "Address hidden" unless the person may see customers and has done the second step. |
| 3 | medium | With an owner's password alone, without their second step, the settings could be changed. Among them is the site's address, where the link in every mail to customers leads: good for phishing in our own mails. | An owner who has set up a second step needs it for the settings, as for People. |
| 4 | medium (privacy) | Mails to customers that failed or still waited were never deleted. The privacy page promises 90 days. | All of them go after 90 days. |
| 5 | medium (privacy) | Usage figures of a signed-in customer who was never asked were taken if the device said `consent: true`. The promise is: never asked means no. Our own app did not send any in that case. | The server takes them only after the customer's own yes. |
| 6 | low | "Sign out everywhere else" wrote a line into the history each time. A thief could push their own sign-in off the page, which shows the last fifty. | Written down only when a sign-in was ended by it. |
| 7 | low | A session could be exchanged without limit, each time with a new row that stays for a month. | 120 an hour for each session. A refusal signs nobody out. |
| 8 | low | A code could be sent to `root@[127.0.0.1]`, a mailbox of the mail server itself. | Numbers in place of a domain are no address. |
| 9 | low | An achievement with a time in the year 0 made the server answer 503. The app would have tried again for ever, and no progress of that player would have been kept. | It is refused by itself, the rest is kept. |
| 10 | low | Android: signing out while the server was in trouble, and again at the next try, counted as told. The session stayed open on the server, though the tokens were gone from the device. | Told again at the next start, until the server has heard it. |
| 11 | low | While the tables waited for an update, the page of the second step could not be opened. With finding 3 fixed, nobody could have run the update. | That page opens. |
| 12 | low | Nobody noticed when a thief with a password set up the second step in the person's place, or when `allow_http` or `two_step: false` was left on at a real address. | A mail to the person; two warnings on the first page of the dashboard. |
| 13 | low | A private key that lies in the public folder by mistake was shut off as `.pem`, but not as `.key`. | Both are. |

## Tried, and held

"Test" means that a check in the suite does it; "read" means that it was judged from the code alone.

| Attack | Result |
| --- | --- |
| A copied refresh token, used before, after or together with the owner; twelve exchanges at once | the session ends for both, with a mail; twelve at once sign nobody out (test) |
| Session planted before sign-in; an app's tokens as cookies | a sign-in always makes new tokens; each kind is good for its own client only (test) |
| Another website's page: no or wrong `Origin`, `null`, `Sec-Fetch-Site`, no `X-Client`, `text/plain`, method override | refused, nothing changed (test) |
| CORS with an address that only begins like ours | refused (test) |
| Google's way back: another browser, a second time, too late, another nonce, another PKCE, a stranger's code | refused (test) |
| `return` to a stranger's page in nine spellings | refused (test) |
| ID token: `none`, HS256 with the public key, RS512, a stranger's key, changed, old, from the future, other `aud` or `iss`, several `aud`, no `sub`, second use | refused (test) |
| Taking over an account through Google: an address Google does not run, another Workspace domain, unchecked Gmail, look-alike | a code to the mailbox is asked for, and the answer is the same without an account (test) |
| Deleted and opened again with the same address | another account, nothing of the old one (test) |
| Codes: five tries, also thirty at once; another device; an older one; a deletion code for signing in | refused (test) |
| A code in the database, log, subject, answer or list of mails | not there (test) |
| Whether an address has an account: words, headers, time (five each, here) | the same (test) |
| Somebody else's device, player, progress, rounds | not there (test) |
| Fields that nobody may set (`email`, `status`, `customer_id`, `access_version`, plan) | not looked at (test) |
| SQL in values | all values are bound; the few pieces put into SQL are numbers or come from the code (test and read) |
| Script in names: dashboard, website, app, mails | escaped; no `v-html` or `innerHTML` in website, kit or web app; names stay out of mails (test and read) |
| TOTP: the same code twice and five times at once, too many, somebody else's form; spare codes | refused (test) |
| Roles: a manager or agent at customers', games' or settings' pages; a new owner made with a password alone | refused (test) |
| Offline document: another device, another algorithm or key, changed, clock turned back | refused (test, in the app's own code) |
| Progress with absurd sizes, names such as `__proto__`, times in the future | refused or cut (test) |
| `azp` in Google's token | not checked. It names the app that asked, and `aud` and our own nonce decide. Nothing was found that it would stop (read) |
| CSV | the only export as CSV is the old one for enquiries, which marks formulas. The customers' export is JSON (read) |
| Secrets in the repository or the package for the hosting | none found in the files or the history of the branch; the package holds no `.env`, key, test or `dev-` script (searched) |
| `mail: file`, a pretended Google, `dev-figures` on a real hosting | each needs `allow_http` in `config.php`; `dev-figures` also a database named `_test` or `_dev`, and is not packed (test and read) |
| Deleting | nothing of the person is left in any text column except the goodbye mail, 7 days (test) |

## Second part: the customers' pages, the team's endpoints, and what came later

Read and attacked: `app/Desk/Players.php`, `app/V1/CustomerBook.php`, `app/V1/AdminApi.php`, the pages `customers` and `customer`, and the later changes: the question about usage figures, `app_error`, `accounts.figuresDays`, and the address of the account server in the policy of `apps/server` (`accounts-address.json`). About 2000 requests with odd values went to the endpoints under `/admin/` and to both pages, and one kind of request eight times at once for each thing the team can do. The checks that stay are in `tests/parts/9-t-team.php`, `9-1-customers-desk.php`, `9-2-admin-api.php` and `tests/unit/security.test.ts`.

**Found and fixed.** Each has a test that failed before.

| # | Severity | What was wrong | What was done |
| --- | --- | --- | --- |
| 14 | medium | The page "Activity" opened with an owner's password alone, also where they have a second step. It holds the reasons for what was done with customers' accounts, and the network addresses of the team. The endpoint `/admin/audit-logs` asked for the step already. | The page asks for it as well, as "People" and the settings do. |
| 15 | low | A zero byte in a day (`from=%00`) made the figures answer with an error of the server, in the page and in the endpoint. | It is no day. The same check holds for all dates that the dashboard takes. |
| 16 | low | Two of the team who removed the same device at the same moment both heard that they did it, with two lines in the log and in the customer's history. | One does it, the other hears that it is gone. |
| 17 | low | Unknown fields inside `give` (`customer`, `cohort`, `source`) were left out in silence, so a mistake looked like done. They never had an effect. | Refused by name, like everywhere else. |
| 18 | low | An account address such as `https://*` in our own build file would have opened the app's policy to every address. It needs somebody who can write our files. | The name of the server has letters, digits, dots and dashes only. |

**Tried, and held**

| Attack | Result |
| --- | --- |
| Every address under `/admin/` and every button of the two pages: a stranger, a customer in the app and in a browser, an agent, a manager, an owner without the second step, another website, no form token, somebody else's | refused, nothing changed (test) |
| A device, a present or a group's present of another customer | not there (test) |
| Fields that nobody may set, two things in one request, a plain form in place of JSON | refused (test) |
| Every change without a reason, with an address in the reason, or too long | refused; each change is in the log with who, whom and why, without an e-mail address (test) |
| Pause, open, take back, delete, change a game, change the settings: eight at once | done once, one line in the log, one mail (test) |
| Hostile words in 25 text columns of 12 tables | only words on 12 pages and in 6 endpoints (test) |
| One-way codes, tokens, Google's number, network addresses, players' names and ages on the pages or in an answer | not there; the export has the players' names, because it is the customer's own file (test) |
| Export | JSON only, so no formulas; a file to save, never shown; 30 an hour for each person of the team; in the log and in the customer's own history (test) |
| Deleting | needs the account's address typed (test) |
| Usage figures after "no", never asked, paused, in an exhibition, for a child | not asked, not sent, not taken (tests in `tests/unit/account.test.ts`, `8-3-usage.php`) |
| `app_error` with a sentence, an address or a name as its code | the app knows a fixed list of words and never reads the message; the server takes one short word; at most three a round, 60 different ones a day in the sums (test and read) |
| `figuresDays` as text, 0 or a million | the usual days, or the nearest allowed ones, so nothing is deleted early by a slip (test) |
| `accounts-address.json` | written by a test build only, holds nothing but the public address, adds one address to `connect-src` and changes nothing else (test) |

## What remains

Accepted or to be decided by the owner; none of them stops the release in this reviewer's eyes, except the first if it is ignored.

1. **Set up the second step on the first day.** An owner who has none yet is protected by the password alone: whoever has it can set up the second step in their place. Now a mail tells of it.
2. **`allow_http` must be false on the hosting.** Everything that exists for developers hangs on it.
3. **A thief with several networks** (three or more) can still use up the codes for one address. The customer gets in on a device used before, or with Google. Without a limit from everywhere, their mailbox could be flooded.
4. **Guessing at many accounts at once.** One network has 300 guesses an hour over all addresses, each good for one in a million, and needs to send a mail for every five. Many networks have more. There is no alarm for that; the error log does not show it.
5. **The step code can be blocked for a day** (40 tries) by somebody who knows an owner's password. Another owner or the setup key helps.
6. **The mailbox is the account.** Whoever gets the mailbox, also a later owner of the address or domain, gets in by code. For a company's Google domain we believe Google's word that it belongs to it.
7. **The random number in `auth/google/web?install=`** comes from the address. Somebody could lead a person there with a number of their own. That person signs in to their own account as usual; the effect is only that a later sign-in with that number would bring no mail about a new device.
8. **An offline document stays good** until it ends, 30 days at most, also after a device was taken off or an account paused. In a browser both the document and the number of the device can be copied. While all games are free it gives nothing.
9. **Campaign words are no secret.** Whoever opens an account with a word gets into its group, and gets what the group was given. Do not give something of value to a group by campaign alone.
10. **Guests' usage figures can be made up.** Anybody can send figures as a guest: up to 1200 batches of 50 an hour from one network. They are numbers to look at, not to count on.
11. **Looking is not written down.** Only changes and exports are in the activity log. Whoever has an owner's open browser, after the second step, can page through all customers (100 at a time) without a trace. Only owners can; the fewer there are, the better.
12. **What is searched for stands in the address** of the page (`find=`), so the hosting's own access log can hold a customer's e-mail address. Set that log to be deleted after a few weeks.
13. **A child without an age group** counts as grown-up in the figures, and the history of rounds holds children's rounds under the player's name for the account's owner. Both are in PRIVACY_AND_SECURITY.md for the lawyer.

## Not looked at, or not possible here

- **Real Google:** its page, its keys, Android's sheet, and the settings in its console. Only the pretended one was used.
- **Real LiteSpeed or Apache:** the rules of `.htaccess` were read, and the patterns tried on file names, but no such server ran. After uploading, open `/.env`, `/find.php`, `/site-private/`, `/site-private/config.php` and `/api/v1/config`; the first four have to be refused. Check there that `Authorization` reaches PHP.
- **Real Android Keystore:** the vault was read only. The session's rules, the requests and the parts without Android ran on a computer (38 tests, with javac and JUnit, not with Gradle).
- **Real browsers over https:** the whole path runs in Chromium on GitHub, but over http on one computer. Cookies with `__Host-`, `Secure` and `SameSite` were checked as headers.
- **MySQL and PHP 8.2:** not installed here, but GitHub runs the whole server suite on MySQL 5.7 and 8.0, MariaDB 10.3 and PHP 8.2. The checks of the second part have not run there yet.
- **Timing** was measured on one computer with few requests. It shows no gross difference, not that there is none.
- The packages from outside were searched for known holes only with `npm audit`, in the first audit: `ws` 8.23.0 of the room server has one of high severity, which was there before this work (KNOWN_LIMITATIONS.md). Those of Gradle were not searched.
