# Putting the accounts online

For shared hosting with PHP 8.2 and MySQL. **Nothing of this has been done yet, and nobody does it without the owner's yes.** These steps were written from the code and the other guides; they were never tried on real hosting. So go through them once with a copy first, if you can.

Time: about half a day, and up to a day more until the mail entries are known everywhere.

**Passwords, secrets and keys go from the panel into the file on the hosting. Never into a chat, a mail, a picture or the repository.**

The two switches are apart. You can do steps 1 to 8 and nobody sees anything.

| Switch | Where | What it opens |
| --- | --- | --- |
| `accounts.on` | `config.php` on the hosting | Sign-in on the website, at once |
| `api` | `config/accounts.json`, then a new app | Sign-in in the app |

## Before you start

- The website with its dashboard is online and has https. If not: `website/server/README.md`, parts 1 and 2, first.
- PHP 8.2 or newer with `pdo_mysql`, `mbstring`, `openssl` and `curl`. MySQL 5.7 or MariaDB 10.3, or newer.
- The security review, the browser tests and the merge are done. See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), the top, and TEST_REPORT.md.
- A lawyer has read the privacy policy and the terms (questions in PRIVACY_AND_SECURITY.md).

## 1. Choose the address

**Simplest: `https://movenwow.com/api/v1`.** Nothing to set up. The website and the accounts are one place.

`https://api.movenwow.com/v1` works too: make a subdomain in the panel that points to the **same** public folder, with https of its own. Then add `https://movenwow.com` to `accounts.origins`. More to look after, and nothing gained as long as there is one server.

If the games also run in a browser, their address has to end in `movenwow.com`, such as `https://play.movenwow.com`, and stand in `accounts.origins`. From another address, such as one ending in `railway.app`, browsers do not send the sign-in along.

## 2. Back up

1. phpMyAdmin, your database, Export, "Quick", SQL. Keep the file on your own computer.
2. Download the public folder and `site-private`, with `config.php`.
3. In the panel, turn on the daily backup if there is one.

Try putting the copy back once, into a second, empty database: phpMyAdmin, Import. On our own computer this gave the same 42 tables with the same content; on a hosting it has not been tried.

Keep all of it until everything has run well for some weeks. It holds customers' data: nobody else gets it.

## 3. Upload

When "Automatic updates from GitHub" is set up (`website/DEPLOYMENT_GUIDE.md`), this happens by itself after every change on `main`, switched off and with the tables waiting. Then go on with step 4. By hand:

1. On your computer, in `website/`: `npm run build`, then `node server/bin/package.mjs`. This makes `dist-package/public` and `dist-package/site-private`.
2. Upload `site-private` over the one on the hosting. Your `config.php` stays, as it is not in the package.
3. Upload the content of `dist-package/public`, with `.htaccess`.

## 4. The tables

Sign in to `/admin/` as an owner. It shows a button for the open steps. Press it. Or, with a terminal: `php bin/tables.php look`, then `php bin/tables.php`.

Steps 004 to 007 are new: accounts, games and plans, players and figures. They add tables, and a few columns to `users`, `sessions` and `mails`. Enquiries are not touched.

## 5. The team's second step

Everybody with a role sets up the code from an authenticator app under "Your account", and keeps the eight spare codes on paper. Do this on the same day. Until then the pages about customers and the apps only lead there.

## 6. `config.php`

Open the new `config.sample.php` beside yours and take over what is missing, above all the part `accounts`. Leave `'on' => false`.

| Entry | What to put there |
| --- | --- |
| `secret` | It is there already. Do not change it: all codes that are on their way would stop working |
| `accounts.origins` | Empty with the simple address; see step 1 |
| `accounts.terms` | The date of the terms that the lawyer read, such as `2027-02` |
| `accounts.two_step` | `true` |
| `allow_http` | `false` |

The same values can stand in a file `.env` beside it (`.env.example`).

## 7. Mail, Google, offline key

1. **Mail:** EMAIL_OTP_SETUP.md. Without it nobody can sign in. Go on only when Gmail shows PASS three times. The sender is `hello@movenwow.com`.
2. **Google:** GOOGLE_SIGNIN_SETUP.md. Can also come later; then there is no Google button. The fingerprints for the Android app are in its step 4.
3. **Offline key:** OFFLINE_ACCESS.md. **Can wait.** While all games are free, everybody can play offline without it.

   `php bin/offline-key.php /home/YOU/site-private/offline-key.pem`

   Put the path into `accounts.offline_key`, and what it prints into `offlineKeys` in `config/accounts.json`. Keep a copy of the file in a safe place.

## 8. The regular job

In the panel, Cron jobs, every 10 minutes:

`php /home/YOU/site-private/bin/tidy.php`

It sends waiting mails again, deletes what is too old, and adds up the figures. Some panels need the full path of PHP 8.2, such as `/opt/alt/php82/usr/bin/php`.

## 9. Look from outside

| Open | Has to show |
| --- | --- |
| `/find.php`, `/.htaccess`, `/site-private/config.php` | not the file |
| `/api/v1/config` | `accounts_off` |
| `/api/enquiries` through the website's form | an enquiry arrives in the dashboard |
| `/admin/` | sign-in, then the second step for App settings |

## 10. Switch on, the website first

1. Dashboard, App settings: registration on, sign-in not required, guests may play, subscriptions off. This is how it comes.
2. `'on' => true` in `config.php`. **The website shows "Sign in" at once**, so choose a quiet hour.
3. `/api/v1/config` now shows the settings.
4. Try it with your own address: sign in with a code, sign in with Google, add a player, look at the devices, download everything, sign out. Then with a second address: delete the account.
5. Once more in Tamil, and with an Outlook address.
6. Look at the hosting's error log.

Wait some days before the app.

## 11. The app

1. In the repository, `config/accounts.json`:

   ```json
   "api": "https://movenwow.com/api/v1",
   "googleWebClientId": "1234567890-abc.apps.googleusercontent.com",
   "offlineKeys": {}
   ```

   Only public values. Never the client secret or the private key.
2. In the same change, `tests/unit/accountOff.test.ts` asks that `api` is empty. Change that line too, or the checks stop.
3. Build it **on a branch** first and put that APK on your own phone and TV. The list is in ANDROID_AND_TV.md, "Test list for the owner".
4. If the games run in a browser as well, build and start `apps/server` anew. It reads the same file and allows the address.
5. **Merging to `main` gives the new app to everybody** through the Update button. That is a yes of its own.

## 12. The first days

- Dashboard, E-mails: has anything failed?
- Dashboard, Figures: new accounts. Usage figures count only people who said yes.
- The first page of the dashboard, once a day: it says how many errors the server noted. The owners also get one mail on a day with errors. What it was stands in the hosting's error log.
- A large event on one Wi-Fi: raise `perNetworkHour` for that day.

## The way back

The gentlest first. People can play in each case.

| What | How | What is lost |
| --- | --- | --- |
| A setting was wrong | Dashboard, App settings, "Back to this one" | nothing |
| Accounts make trouble | `'on' => false` in `config.php` | nothing. The website hides them, the app lets everybody play |
| The app makes trouble | Empty `api`, and the test line back, then build | nothing. Android takes the new build like an update |
| The server makes trouble | Put back the two folders of step 2 | nothing. Leave the tables as they are: the server from before runs on them (tried on one computer: dashboard, settings and a new enquiry) |
| Everything has to go | `php bin/tables.php back`, four times (007, 006, 005, 004), while the **new** `site-private` is still there | **all accounts, players and progress** |
| The database is broken | Import the copy of step 2 | everything since then. Accounts that were deleted since are there again and must be deleted once more: see `customer_deletions` |

Export enquiries that came after the copy before you import it.

## What shared hosting cannot do

- No program runs all the time. Waiting mails and figures depend on the cron job, or on visitors without it.
- Many hostings limit mails for each hour. Each sign-in by e-mail is one mail.
- Errors are in the hosting's log. The server counts them and mails the owners once a day, by the cron job. If the database itself is away it can tell nobody: a free service that opens `/api/v1/config` every few minutes would notice.
- nginx does not read `.htaccess`. The rules for it are in `website/server/README.md`; they were never tried.
- The meeting point of phone and screen (`apps/server`, Node.js) does not run there. It stays where it is.
