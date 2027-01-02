# The server: enquiries, dashboard, weekly challenge

Plain PHP and one MySQL database, for ordinary shared hosting. Nothing to install with Composer, no
Node.js, Redis or Docker on the hosting. What the website sends and gets is written in
[`../CONTRACTS.md`](../CONTRACTS.md).

| Folder | What | Where on the hosting |
| --- | --- | --- |
| `public/` | `api/`, `admin/`, `.htaccess`, `find.php` | in the public folder, together with the built website |
| `app/`, `migrations/`, `bin/`, `config.sample.php` | the program, the tables, helpers | in a folder `site-private` **beside** the public one |
| `tests/`, `dev-router.php` | for working on it | not on the hosting |

## 1. Does the hosting fit?

It needs **PHP 8.2 or newer** and **MySQL 5.7+ or MariaDB 10.3+**, over **https**.

- **PHP:** in cPanel "Select PHP Version" or "MultiPHP Manager", in hPanel "PHP Configuration". Choose
  8.2 or newer there. The extensions `pdo_mysql` and `mbstring` have to be on (`intl` is nice: country
  names instead of codes). With an older PHP, `/admin/` says so.
- **Database:** the setup page checks the version, changes nothing when it is too old, and says so. To look
  before: phpMyAdmin shows it on its first page at "Database server".
- **https:** the padlock has to be there before the setup. The dashboard does not open without it.

## 2. Install

1. **Pack:** in `website/` run `npm run build`, then `node server/bin/package.mjs`. It makes
   `dist-package/public` and `dist-package/site-private`.
2. **Database:** in the hosting panel make a database and a user for it with all rights on it. Write
   down the three names and the password.
3. **Private folder:** upload `site-private` so that it lies beside the public folder:

   ```
   /home/YOU/public_html/        the content of dist-package/public
   /home/YOU/site-private/       dist-package/site-private
   ```

   A website in a folder inside `public_html` works too: `site-private` may lie up to three folders
   higher. Anywhere else: write its place into `site-private-is-here.php` (see `public/find.php`).
4. **Settings file:** in `site-private` copy `config.sample.php` as `config.php` and fill it in. For
   `secret` and `setup_key` make two different long random texts (`php bin/secret.php`, or type at
   least 40 random letters).
5. **Public folder:** upload the content of `dist-package/public`, with `.htaccess` (some programs hide
   it).
6. **Set up:** open `https://YOUR-SITE/admin/?p=setup`, type the setup key, and choose your own
   password. This makes the tables and the first owner. There is no password from the factory.
7. **Close it:** empty `setup_key` in `config.php`. The overview reminds you until it is done.
8. **Try it:** send an enquiry on the website. It has to show in the dashboard, with its reference.

Check from outside that these three are **not** shown: `/find.php`, `/.htaccess`,
`/site-private/config.php`.

### E-mail

`mail.how` in `config.php` is `off` at first: enquiries are kept and shown, nobody is mailed. With `smtp`
and an e-mail account of the site's own domain, set who is told under Settings, E-mail, and press "Send
a test mail". An enquiry is always written into the database first. A mail that fails is tried five
times in about 15 hours, stays visible under E-mails, and can be sent again.

### Accounts of the people who play

Off at first (`accounts.on` in `config.php`), and then nobody sees anything of them. Before you switch them
on, read [EMAIL_OTP_SETUP.md](../../docs/account-growth-platform/EMAIL_OTP_SETUP.md) and
[GOOGLE_SIGNIN_SETUP.md](../../docs/account-growth-platform/GOOGLE_SIGNIN_SETUP.md). Signing in with Google
needs the PHP extensions `curl` and `openssl`.

Values can also come from a file `.env` beside `config.php`, or from the hosting's environment: copy
`.env.example`. The environment goes before `.env`, and that goes before `config.php`.

### Regular work (cron)

Not needed, but good: every 10 minutes `php /home/YOU/site-private/bin/tidy.php`. It sends waiting mails
and deletes what is too old. When the server noted an error, it also writes one mail a day to the owners. Without
it, all this happens now and then when somebody visits.

### nginx instead of Apache or LiteSpeed

`.htaccess` does nothing there. The server's own settings need the same rules:

```
location ^~ /api/   { try_files $uri /api/index.php$is_args$args; }
location = /find.php { deny all; }
location = /seo-pages.json { deny all; }
# Android gets the app file at once; every other device gets the page in app/.
location ~* ^/app/?$ {
  if ($http_user_agent ~* "android") { rewrite ^ /movenwow.apk last; }
  try_files $uri $uri/ =404;
}
location ~ /\.(?!well-known) { deny all; }
error_page 404 /404.html;
# Ordinary addresses at which nothing lies: a redirect from the dashboard (Search), else the same page:
location ~ "^/(?:(?:[a-z0-9-]+/)*[a-z0-9-]+/?|[0-9a-f]{32}\.txt)$" { try_files $uri $uri/ /lost.php$is_args$args; }
```

plus the headers written in `public/.htaccess`. This has not been tried.

## 3. Update

1. **Copy first:** export the database in phpMyAdmin, and keep a copy of `site-private` and the public
   folder.
2. Upload the new `site-private` (it holds no `config.php`, so yours stays) and the new public files.
3. Sign in as an owner. If the tables need a step, the dashboard shows only that, with a button
   (or `php bin/tables.php`). The website goes on taking enquiries meanwhile. With the automatic updates from
   GitHub this happens by itself, after a copy of the database ([`../DEPLOYMENT_GUIDE.md`](../DEPLOYMENT_GUIDE.md)).

   Step 003 (quick enquiries) adds two columns to the enquiries and changes nothing that is there.

## 4. Back to the version before

1. Put back the folders you copied.
2. If the tables had a step: `php bin/tables.php back` takes the newest one back. It **deletes what
   that step added, with all it holds**, and asks before. (Step 003 back: the enquiries stay, only the marks
   "Quick" and the installation go.) Safer: import the database copy in phpMyAdmin. Enquiries that
   came after the copy are then missing, so export them first (Enquiries, Export).

## 5. Who may do what

| | Owner | Manager | Team member |
| --- | --- | --- | --- |
| Enquiries, demos, quotations | all | all | only those given to them |
| Give to somebody, spam, export, e-mails, top 10 names | yes | yes | no |
| Delete an enquiry, people, settings, activity log, search engines | yes | no | no |
| Figures about the use of the games | yes | yes | no |
| Customers, games, plans, groups, app settings, announcements | yes | no | no |

What each of the pages about players and games does, and what to do on the first day:
[ADMIN_GUIDE.md](../../docs/account-growth-platform/ADMIN_GUIDE.md). The tables behind them:
[DATABASE_SCHEMA.md](../../docs/account-growth-platform/DATABASE_SCHEMA.md).

Titles, descriptions, redirects and codes for search engines, with saving, publishing and going back:
[SEO_ADMIN.md](../../docs/website-discovery/SEO_ADMIN.md). Publishing changes the finished pages in the public folder, so PHP has to
be allowed to write there; the dashboard says so if it is not. It keeps its own files in `site-private/seo/`.

New people get a link to choose their own password. It works once, for three days, and you pass it on
yourself.

**Nobody can sign in any more?** Write a new `setup_key` into `config.php`, open `/admin/?p=setup`, and
type an owner's e-mail and a new password. Empty the key again. This also takes that owner's second step away.

**The second step.** Pages about customers and the apps need a code from an authenticator app on the phone,
once in each session. Each person sets it up under "Your account"; until then those pages lead there.
Whoever has it also needs it for the page People and for the settings. Eight spare codes, shown once, help when the phone is
gone; an owner can reset it for somebody else.

## 6. What is kept, and for how long

| What | How long |
| --- | --- |
| Enquiries with notes, demos, quotations and mails | 24 months after the last activity (Settings, Enquiries). Won ones, those with an accepted quotation, and those with a date ahead stay |
| Spam, also what a robot (or a browser that fills in everything) put into the hidden field | 30 days |
| Mails that were sent | 90 days |
| Scores with nicknames | 8 weeks |
| Activity log, with the network address of the team | 24 months |
| Accounts of players, with everything in them | until they delete it; then at once |
| The goodbye mail after that, with the address | 7 days |
| That an account was deleted: its random number, the two days, and by whom | for good; nothing about the person |
| Sign-in codes that were begun | 1 day |
| Sessions that are over | 90 days |
| History of an account (sign-ins, devices) | 24 months |
| Players, progress and rounds of an account | until the customer deletes the player or the account |
| Single events of the use of the games | 60 days; who was active on which day, by a one-way code: 400 days; the sums of each day stay. Both numbers can be changed in `config.php` (`figuresDays`) |
| Codes for counting how often somebody sent something | up to a day; a one-way code, no address |

The privacy page has to say the same.

## 7. How it is guarded

- **Enquiries:** checked on the server, 12 in 10 minutes and 60 a day from one network, counted in one step in
  the database so that requests at the same moment all count. The same form twice is one enquiry.
- **Dashboard:** hashed passwords of 12 letters or more, 6 tries in 15 minutes, sessions that end after 2
  hours without a click, every change with a form token and a check where it came from, strict
  content policy, no other website may frame it. Each page and action names who may use it in one place
  (`app/Admin.php`); each enquiry is read through one check (`app/Leads.php`).
- **Export:** owners and managers only, written into the activity log, harmless in Excel.
- **Weekly challenge:** the server gives out rounds and counts the points from the stars themselves. A
  number cannot be made up any more, and a round counts once. Still, the game runs on the player's
  device: somebody who writes a program can hand in a perfect round. **Good for fun, not for prizes.**
- **Accounts:** see AUTHENTICATION_ARCHITECTURE.md and SESSION_SECURITY.md in `docs/account-growth-platform`.

## 8. Working on it

```
cp server/config.sample.php server/config.php     your local database, 'allow_http' => true
php server/bin/tables.php
php -S 127.0.0.1:8090 -t server/public server/dev-router.php
npm run dev                                       hands /api and /admin on to it
```

(`config.php` here is kept out of git.)

Signing in by e-mail without a mail account: `'how' => 'file'` and a `'folder'` under `mail` in your own
`config.php`. Each mail is then a file there, with the real code in it. It works only with `allow_http`.
To look at the figures in the dashboard without players: `php server/bin/dev-figures.php` fills in
invented ones (`clear` takes them out again). It runs only with `allow_http` and a database whose name ends
in `_test` or `_dev`, every page of the dashboard then says "Invented test data", and it is not packed for
the hosting.

With many people in it: `php server/bin/dev-speed.php fill` makes 20,000 customers and 500,000 events in an empty
database of that kind, and `time http://127.0.0.1:8090/api/v1` measures what the dashboard and the apps ask for.
What came out: [SERVER_SPEED.md](../../docs/account-growth-platform/SERVER_SPEED.md).

To try the area "Search": `npm run build`, and in your `config.php` `'website' => ['folder' => '/path/to/a/copy/of/website/dist']`. It
changes the pages there. Its tests need no database: `php server/tests/seo.php`, and with the whole website
`php server/tests/seo.php dist`. After a change of `src/head.ts` make their small pages anew: `node server/tests/seo-site.mjs`.

Tests: a real database, whose name has to end in `_test` because it is **emptied**. They start the server,
play visitors, the team and attackers, and send mail only to a pretended mail server:

```
TEST_DB_PORT=3306 TEST_DB_NAME=site_test TEST_DB_USER=site TEST_DB_PASSWORD=... php server/tests/run.php
```

`TEST_PARTS='6-'` in front runs only the setup and the files of `tests/parts` that begin so. Those that start
with 6 play players, thieves and a pretended Google; those with 9 need all parts before them.

In a real browser, with the app, this website, the dashboard, mails in files and a pretended Google
(`tests/accounts`; the database is emptied as well, and `.github/workflows/accounts.yml` runs the same):

```
node tests/accounts/build.mjs
TEST_DB_NAME=site_test TEST_DB_PASSWORD=... npx playwright test -c tests/accounts --project=whole
```

Other projects: `team` (what the dashboard changes for players), `pictures-app`, `pictures-website` and
`pictures-dashboard` (into `reports/accounts/pictures`). `node tests/accounts/servers.mjs` only starts it all, to
click through by hand: the codes are in the files of `reports/accounts/server/mails`.
