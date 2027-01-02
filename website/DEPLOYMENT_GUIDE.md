# Putting the website online

For ordinary shared hosting (cPanel, hPanel or similar) with **PHP 8.2 or newer**, **MySQL 5.7+ or
MariaDB 10.3+** and **https**. Nothing runs all the time on the hosting: no Node.js, Redis, Docker or
graphics card. Nothing here has been done yet; it waits for the owner's word.

## Before the first time

1. **Settings:** fill in `site.config.ts` (or later in the dashboard): the name MoveNWow and movenwow.com are in; still empty: e-mail, phone,
   WhatsApp number with the country code, company name.
2. **Texts:** a lawyer reads `/privacy/`, `/terms/`, `/camera-privacy/` and `/safety/`; a native reader reads the
   Tamil. Then set `legalReviewed` to true in `site.config.ts` and build
   again: the line "Draft. A lawyer still has to review this page." disappears.
3. **App download:** `download.preview` stays `true` as long as the app is a debug build. The page then says so.

## Build and pack (on a computer, in `website/`)

```
npm run build                      plain files into dist/
node server/bin/package.mjs        dist-package/public and dist-package/site-private
```

If the settings were changed in the dashboard, export them there first, and build with
`node tools/build.mjs --settings settings.json`, so that titles and link previews have the same name.

## Install

Follow [`server/README.md`](server/README.md), part 2: database, private folder **beside** the public one,
`config.php`, upload, `/admin/?p=setup`, close the setup key, one enquiry to try. Then:

- `/find.php`, `/.htaccess` and `/site-private/config.php` must **not** open.
- `/api/settings` answers with JSON, `/nothing/` shows the "not here" page.
- An enquiry from a phone shows in the dashboard with the same reference.
- `/api/app` answers with the newest build, and `/download/` shows its version, such as 1.4. `null` for all three means that
  `movenwow.apk` and `movenwow-version.txt` are not both in the public folder: run "Deploy website" or the app's build again.
- `movenwow.com/app` downloads the app on an Android TV or phone, without showing another address on the way; on an LG, Samsung, iPhone or computer it shows the install path for that device instead.
- A live demonstration starts the camera (only over https).
- `robots.txt` names the site map, and `sitemap.xml` holds the right domain.

## Update

1. Export the database, and copy both folders on the hosting.
2. Build, pack, upload both parts. `config.php` is never in the package, so yours stays.
3. Open the dashboard. If the tables need a step, it shows a button for it. The quick enquiry brings such a step
   (`003_quick_enquiry.sql`, two columns); a new installation has it from the start.

Upload `assets/` first and the pages last: then nobody gets a page whose files are not there yet. Old files in
`assets/` can stay for some days.

## Automatic updates from GitHub

`.github/workflows/deploy-website.yml` builds, packs and uploads by itself after every change of the website on
`main`. It can do the first upload too. It stays off until it knows the hosting:

1. **https:** in cPanel, "SSL/TLS Status", run AutoSSL for movenwow.com and wait for the padlock. The script
   uploads nothing before that, because the website sends everybody to https.
2. **Copy:** if the public folder holds something you want to keep, copy it. Files with the same name are replaced.
3. **On GitHub:** Settings, Secrets and variables, Actions:

   | Kind | Name | Value |
   | --- | --- | --- |
   | Secret | `HOSTING_FTP_USER` | an FTP account only for this website, full name with the domain. It starts in `public_html/movenwow`, so it cannot reach the other websites |
   | Secret | `HOSTING_FTP_PASSWORD` | its password |
   | Variable | `HOSTING_FTP_HOST` | the hosting's own server name, such as `peace.herosite.pro`. Not movenwow.com: the certificate would not fit |
   | Variable | `HOSTING_PUBLIC_DIR` | the website's folder, from where the FTP account starts: `public`. movenwow.com's Document Root in cPanel is the same folder, `public_html/movenwow/public` |
   | Variable | `HOSTING_PRIVATE_DIR` | the private folder beside it, from the same place: `site-private` |

   Without both folders it stops: other websites live on the same hosting, so it never guesses.

4. **First run:** Actions, "Deploy website", Run workflow. Then make `config.php` and the dashboard:
   `server/README.md`, part 2, steps 2, 4, 6, 7 and 8.

Good to know:

- `config.php` belongs into the private folder, here `public_html/movenwow/site-private/`. The script writes
  `site-private-is-here.php` into the public folder, so that the website finds it.
- **The app** comes along: each main build of the app puts `movenwow.apk` and `movenwow-version.txt` there
  (`.github/workflows/android.yml`), always under the same names, so old ones do not pile up. When the hosting has no app
  yet, "Deploy website" puts up the newest one. The website never fetches anything from GitHub itself, so this also works
  when the repository is private.
- It deletes nothing on the hosting. A page that was taken out of the website has to be deleted there by hand.
- **Tables:** a change of the database is a new file in `server/migrations/`, with the next number (`008_...sql`), and its
  way back in `migrations/back/`. After the upload, the open ones run by themselves, once and in order. A file that
  has run is never changed again: write a new one.
- Before that, the server puts a copy of the whole database into `site-private/backups/`: the newest five, 30 days at
  the longest. To go back to one: download it, empty the database in phpMyAdmin, and import it there. Enquiries that
  came after it are then missing. The copies hold customers' data and lie on the same hosting, so they do not
  replace the hosting's own backup.
- If a step fails, the run on GitHub turns red and the copy is there. MySQL cannot take half a step back by itself:
  look at the hosting's error log before you start it again.
- It builds with `site.config.ts`. A name or colour changed in the dashboard reaches the finished pages only when it is written
  there too. Titles and descriptions from the dashboard ("Search") are put into the new pages at the end of the upload by
  themselves. If that fails, the run shows a warning: press "Publish again" there.
- To stop it, delete the variable `HOSTING_FTP_HOST`. To go back, revert the change on `main`.

## Go back

Put the two copied folders back. If the tables had a step, see [`server/README.md`](server/README.md), part 4:
importing the database copy is the safe way; enquiries that came after it have to be exported before.

## Other servers

- **nginx:** the rules are in `server/README.md`; not tried.
- **Only static hosting:** the pages work, the enquiry form says that nothing could be saved. Do not use it so.
