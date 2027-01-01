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
- `/api/app` answers with the newest build, and `/download/` shows its version, such as 1.4. `null` for all three means that the
  hosting does not let PHP open GitHub: ask its support to allow outgoing https; the button works meanwhile.
- A live demonstration starts the camera (only over https).
- `robots.txt` names the site map, and `sitemap.xml` holds the right domain.

## Update

1. Export the database, and copy both folders on the hosting.
2. Build, pack, upload both parts. `config.php` is never in the package, so yours stays.
3. Open the dashboard. If the tables need a step, it shows a button for it. The quick enquiry brings such a step
   (`003_quick_enquiry.sql`, two columns); a new installation has it from the start.

Upload `assets/` first and the pages last: then nobody gets a page whose files are not there yet. Old files in
`assets/` can stay for some days.

## Go back

Put the two copied folders back. If the tables had a step, see [`server/README.md`](server/README.md), part 4:
importing the database copy is the safe way; enquiries that came after it have to be exported before.

## Other servers

- **nginx:** the rules are in `server/README.md`; not tried.
- **Only static hosting:** the pages work, the enquiry form says that nothing could be saved. Do not use it so.
