# What the parts of the website agree on

Kept short on purpose: what one part may expect from another.

Names that all of them build on (details in DESIGN_SYSTEM.md):

- `<PhotoPanel image alt title text to go shape keep>` in `.tiles`: a picture that is a link.
- `<CompactCalculator :model="'event-rental'">`: the six figures and three results on any page; it
  uses `lib/calculator.ts` and hands its figures over to the full calculator. On a dark ground.
- `<QuickEnquiry :title :lead :kind :category :solution :setup :message :calculator>`: the short form as a
  section of its own (`id="enquiry"`), with a way to the detailed one. It stands at the end of the home
  page, the industry, business, hardware and calculator pages. Only `title` and `lead` are needed, and
  every one of them may change while the page is open (a chosen installation, a changed calculation).
  What it was opened from goes along by itself: the page, `kind` (what the button said), `solution`,
  `setup` (`station`, `arena`, `mega`), `message` and the `calculator` block of `forEnquiry()`. The
  visitor sees it as "This enquiry is about: ...". `category` only chooses for them; they can change it.
- `<QuickForm>`: the same without title and section, for a place that has its own (the contact page).
- Both take what was typed over into the detailed form, in the same place, before sending or after it.
  `EnquirySection` (the detailed form at once) stays for a page that wants it.
- `/contact/?kind=quote&solution=malls&setup=arena` opens the short form with that; `&form=full` the
  detailed one.
- `contactPath(kind, solution)`: any other button that leads to a form.
- Pictures: `hero`, `hero-tall`, `scene-<industry>`, `config-<station|arena|mega>`, `business`,
  `tracking`, the covers by the name of the game. A page never shows the same picture twice.

The brand name can change again. No part writes "MoveNWow" into code, tables, file names or
pictures it makes: the name comes from the settings. (Films of the games show it on their boards;
that is known.) Never write the names of past companies, invented customers, partners, numbers or
certificates.

## 1. Enquiries: `POST /api/enquiries`

JSON in, JSON out, same origin only (`Content-Type: application/json`, and `Origin` checked when
sent). The lists of allowed values and the longest texts are in `contracts/enquiry.json`, the only
place where they are written.

| Field            | Needed         | What                                                                                                                                                |
| ---------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`            | yes            | UUID made by the page for this form. The same key twice is the same enquiry: same reference, no second row                                          |
| `form`           | no             | `full` (also when it is missing) or `quick`: the short form, see below                                                                              |
| `kind`           | yes            | one of `kinds`                                                                                                                                      |
| `name`           | yes            | contact name                                                                                                                                        |
| `company`        | no             | company or institution                                                                                                                              |
| `category`       | yes            | one of `categories` (who they are)                                                                                                                  |
| `email`          | one of the two |                                                                                                                                                     |
| `phone`          | one of the two | digits, spaces, `+ ( ) -`; 7 to 15 digits                                                                                                           |
| `country`        | yes            | ISO 3166-1 alpha-2, capital letters, for example `IN`                                                                                               |
| `region`, `city` | no             | state, city                                                                                                                                         |
| `existing`       | no             | their present business                                                                                                                              |
| `space`          | no             | one of `spaces` (square metres: under 10, 10 to 25, 25 to 60, over 60)                                                                              |
| `budget`         | no             | one of `budgets` (rupees: under 2 lakh, 2 to 5, 5 to 15, 15 to 50, over 50 lakh)                                                                    |
| `solution`       | no             | one of `solutions` (what they are interested in)                                                                                                    |
| `setup`          | no             | one of `setups`: the installation it is about                                                                                                       |
| `timeline`       | no             | one of `timelines` (months)                                                                                                                         |
| `message`        | no             |                                                                                                                                                     |
| `contactBy`      | yes            | one of `contactBy`; `email` needs `email`, the other two need `phone`                                                                               |
| `consent`        | yes            | `true`; the server keeps the time and `consentVersion`                                                                                              |
| `consentVersion` | yes            | for example `2026-12`                                                                                                                               |
| `lang`           | yes            | `en` or `ta`; any `xx` later                                                                                                                        |
| `page`           | yes            | address the form stood on, without `?` and `#`                                                                                                      |
| `source`         | no             | `utm_source/utm_medium/utm_campaign` or the host of the referrer                                                                                    |
| `calculator`     | no             | see below                                                                                                                                           |
| `website`        | no             | **trap**: people never see it. Filled in: answered like any other, and kept as Spam for 30 days, so a browser that fills it by itself loses nothing |
| `seconds`        | yes            | how long the form was open. Under 3: treated as the trap                                                                                            |

Unknown fields are ignored. Empty texts mean "not given".

**The quick enquiry** (`"form": "quick"`) needs `name`, `email` or `phone`, `category`, `city` or
`country`, and the consent, besides what the page fills in (`key`, `kind`, `lang`, `page`, `seconds`,
`consentVersion`). `contactBy` may be missing. A city alone leaves `country` empty: nothing is guessed.
Everything else holds as for the detailed form: checks, limits, trap, one enquiry for one key.

**Details afterwards** are the detailed form (`"form": "full"`) with the **same key**. They go into the
same enquiry, under the same reference; the answer is 200 with that reference. Empty answers take
nothing away from what the quick form said. What they change is kept as a note, the team gets one more
mail, and the enquiry is marked "Quick, details added". More than a day later only empty fields are
filled in, and the rest is written into the history, because somebody may be at work on it.

`calculator`, when the enquiry comes from the calculator:

```json
{
  "model": "gaming-centre",
  "currency": "INR",
  "scenario": "expected",
  "inputs": {
    "investment": 350000,
    "stations": 1,
    "price": 100,
    "sessionsPerDay": 25,
    "eventsPerMonth": 0,
    "daysPerMonth": 26,
    "rental": 0,
    "staff": 18000,
    "venue": 15000,
    "software": 3000,
    "maintenance": 2000,
    "marketing": 3000,
    "other": 2000
  },
  "results": {
    "monthlyRevenue": 65000,
    "annualRevenue": 780000,
    "monthlySurplus": 22000,
    "annualSurplus": 264000,
    "breakEvenSessionsPerDay": 16.5,
    "paybackMonths": 15.9
  }
}
```

`scenario` is `low`, `expected` or `high`. All numbers are finite; money is in whole units of the
currency. `breakEvenSessionsPerDay` and `paybackMonths` are `null` when there is none (surplus zero
or below). The server stores the block as JSON after checking types, and never recomputes it.

Answers:

```
201 {"ok":true,"reference":"ENQ-2701-7K4QX"}          kept in the database; also for a repeated key (200)
422 {"ok":false,"error":"invalid","fields":{"email":"invalid","name":"required","message":"too_long"}}
429 {"ok":false,"error":"rate_limited","retryAfter":600}
415, 403, 405 {"ok":false,"error":"..."}
503 {"ok":false,"error":"unavailable"}                 nothing was kept; the page keeps what was typed
```

The reference is `<prefix>-<yymm>-<5 letters or digits without 0 O 1 I L>`; the prefix is a setting
(`ENQ`). The row is written **before** any mail is tried. A mail that fails is kept as failed and
shown in the admin; the visitor still gets the reference.

The page shows the reference, and offers WhatsApp with the reference in the text when a number is set.

## 2. Settings: `GET /api/settings`

The build bakes `site.config.ts` into the pages. After a page is shown, it asks
`GET /api/settings` once per visit and lays the answer over the baked values, so a change in the
admin shows without a new build. Names and colours in the finished pages change with the next build:
`node tools/build.mjs --settings settings.json` takes a file that the admin can export. Titles and descriptions of single
pages are published from the dashboard ("Search") into the finished pages themselves (docs/website-discovery/SEO_ADMIN.md).

The answer has the same shape as `SiteSettings` in `src/settings.ts`, every part optional, with only
public values:

```json
{
  "brand": {
    "name": "MoveNWow",
    "logo": null,
    "domain": "movenwow.com",
    "tagline": { "en": "", "ta": "" },
    "colours": { "accent": "#2563EB", "accent2": "#38BDF8" }
  },
  "company": { "name": "", "place": { "en": "Sivakasi, Tamil Nadu, India", "ta": "" } },
  "contact": { "email": "", "phone": "", "whatsapp": "" },
  "social": { "linkedin": "", "youtube": "", "instagram": "", "facebook": "", "x": "" },
  "currency": "INR",
  "download": { "url": "", "version": "", "preview": true },
  "hiddenCategories": [],
  "calculator": { "INR": { "gaming-centre": { "investment": 350000 } } },
  "packages": { "station": { "space": "", "screen": "", "setup": "", "power": "", "needs": "" } },
  "seo": { "title": { "en": "", "ta": "" }, "about": { "en": "", "ta": "" }, "google": "" },
  "analytics": { "ga4": "", "gtm": "" }
}
```

`seo.pages` is in the answer only when the owner has published something for single pages, by address, with only what differs:
`{"/ta/faq/": {"title": "", "about": "", "image": "/assets/....jpg", "hidden": true}}`. The finished pages hold the same; the browser
uses it on the way from one page to the next. `hidden`: not to be found by searching. It is not in the exported file.

`whatsapp` is digits with the country code. `logo` is an address on the same site (SVG or PNG), or
null for the drawn mark. An empty text means "not set" and leaves the baked value. If the server
does not answer, the page keeps the baked values and says nothing.

`analytics` switches visitor statistics on: an ID of Google Analytics (`G-` and ten signs) or of a Tag Manager (`GTM-` and six
to eight); `Site\Seo\Ids` checks it on the server, `safe()` in `src/settings.ts` again in the browser. Only the running server
can say it: a built page never does, also not with exported settings, so an ID that is taken out is gone at once. Without an ID
there is no question, no script and no request; with one, `src/analytics/` asks the visitor first. Events come from the table in
`src/analytics/events.ts` and nowhere else.

`"accounts": {"on": true}` stands in the answer only when `accounts.on` is set in the server's `config.php`. It is the one
thing that opens accounts on the website: a built page never does, also not with settings exported from the dashboard. Until
then no page has a way to sign in and nothing is asked of `/api/v1` (`settings.accounts.on`, `heard` in `src/settings.ts`).

## 2b. The version of the app: `GET /api/app`

`{"build":1798738307,"size":47473705,"version":"1.4"}`, or all `null` when it cannot be read. `build` is the time at which the
newest app was built, in seconds; the page writes it in India time. `version` counts up by itself with each build of main
(1.0, 1.1 ... 1.9, 1.10; `scripts/app-version.sh`) and is the number Android shows for the app. It is `null` for a build from
before there were numbers; the page then shows none. The app itself lies on this website: every main build puts `movenwow.apk` and then
`movenwow-version.txt` into the public folder (`website/tools/hosting/app-to-website.sh`), and the server reads that text. While the text is
not about the file beside it, all three are `null` and the button stands without a number. Nobody edits anything after a new
build, and no visitor is ever sent to another site for the app.

| Address | What |
| --- | --- |
| `/movenwow.apk` | the newest app, as a plain file: it can go on after a break (`Range`), and needs no PHP |
| `/app` | for an Android user agent, the same file, by an address that a TV's remote can type; for every other device (LG webOS, Samsung Tizen, iPhone, computer) the smart download page, which shows the one install path for that device. `/app?page=1` shows the page on Android too, and `/app/tv-test/` is the TV capability self-test |
| `/movenwow-version.txt` | `build`, `size`, `sha256`, `version`: what the app's Update button reads |

The addresses for the pages are in `contracts/app.json`. It gets into the public scripts, so nothing private belongs there.

An address of the app that the owner sets in the dashboard has only the version that is typed there.

## 3. Weekly challenge: `/api/top10`

The scores were easy to make up. Now the server gives out a round and counts the points itself.

```
POST /api/top10/round  {"week":3,"how":"moves"}                     201 {"token":"..."}
POST /api/top10        {"token":"...","name":"Kavi","caught":[[0,612],[1,1490]]}   200 [ {"name","points"} , ...]
GET  /api/top10?week=3&how=moves                                     200 [ {"name","points"} , ...] (ten best)
```

- `token`: signed, for one round, tied to week and `how`, good for 10 minutes, used once, and not
  before 30 seconds after it was given.
- `caught`: `[star id, milliseconds from the start]`, in the order caught. The server makes the same
  stars from the week (`src/lib/week.ts`: `seeded`, `starsOf`, `worth`, points never below 0), drops
  a star that was not there at that moment (150 ms either way) or comes twice, and counts.
- `name`: at most 12 letters; numbers of 5 digits and more, addresses and blocked words are refused
  with 422 `{"ok":false,"error":"name"}`.

`website/contracts/stars.json` holds the stars of weeks 0 to 5 to test against.

## 4. Addresses

| Address                                                                                   | What                                                |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `/`, `/solutions/...`, `/experiences/...`, `/technology/`, `/business/...`, `/about/` ... | prerendered pages; Tamil under `/ta/`               |
| `/api/...`                                                                                | the server, `Cache-Control: no-store`               |
| any other ordinary address at which nothing lies | `lost.php`: a redirect from the dashboard, else `404.html` with status 404 |
| `/account/`                                                                               | the customer's account; `noindex`, links to it only while accounts are on |
| `/account/delete/`                                                                        | deleting an account without the app; can be found by search engines |
| `/admin/`                                                                                 | the dashboard, `noindex`, no link to it on the site |

On the hosting: what is in `website/dist` and `website/server/public` goes into the public folder;
everything else of `website/server` lies next to it, outside, with the private settings file.
`website/server/public/.htaccess` holds the rules for `/api`, caching, security headers and the 404
page. Its content policy must allow, for the camera demos: `script-src 'self' 'wasm-unsafe-eval'`,
`worker-src 'self' blob:`, `media-src 'self' blob:`, `img-src 'self' data: blob:`,
`connect-src 'self'`, and `Permissions-Policy: camera=(self)`. For visitor statistics it also names the hosts that Google
Analytics needs without advertising, and no others; they are used only after a visitor's yes.

While working: `php -S 127.0.0.1:8090 -t website/server/public website/server/dev-router.php`;
`npm run dev` hands `/api` and `/admin` on to it.

## 5. Films and pictures: `website/media/`

The front end looks each one up by name (`src/media.ts`) and shows the game's cover while it is
missing, so they can come one by one. Pictures are WebP (quality about 80) in two widths: `name.webp`
and `name-800.webp`. Films are MP4 (H.264, yuv420p, faststart, no sound), with a poster of the same
name. No text, logo or name laid over any of them, except in `share/`: the page writes its own words in two languages.

| Name                                                                                                                       | Size                                                        | For                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `skybound`, `cricket`, `wall-volley`, `brain-jump`, `dance-twin`, `dance-studio` (`.mp4`, `.webp`, `-800.webp`)            | 1280x720, 10 to 15 s, up to 2.5 MB; poster 1600x900         | home, experiences, industry pages                                                                    |
| `ring-rivals`, `motion-warriors` (`.mp4`, `.webp`, `-800.webp`) | 1280x720, 10 to 15 s, up to 2.5 MB; poster 1600x900 | their pages, home, experiences |
| `ring-rivals-duck`, `ring-rivals-power`, `motion-warriors-dodge`, `motion-warriors-plasma` (`.webp`, `-800.webp`) | 1600x900 | pictures from the two games for their pages |
| `hero.mp4`, `hero.webp`                                                                                                    | 1920x1080, 12 to 18 s that loops without a jump, up to 5 MB | home, first screen: the technology in use. The left 45 % is calm, words stand there                  |
| `hero-tall.mp4`, `hero-tall.webp`                                                                                          | 900x1200, the same film cut for phones, up to 2.5 MB        | home on a phone; the lower half is calm                                                              |
| `tracking.mp4`, `tracking.webp`                                                                                            | 1280x720, 8 to 12 s                                         | home and technology: a player from behind or the side and the points and lines that the tracker sees |
| `scene-schools`, `scene-play-areas`, `scene-malls`, `scene-events`, `scene-corporate`, `scene-home` (`.webp`, `-800.webp`) | 2000x1250                                                   | industry pages and home. Rendered rooms with a real game picture on the screen                       |
| `config-station`, `config-arena`, `config-mega` (`.webp`, `-800.webp`)                                                     | 1600x1200                                                   | the three installations, plain dark studio ground                                                    |
| `business.webp`, `business-800.webp`                                                                                       | 2000x1250                                                   | business pages: a gaming station with an operator                                                    |
| `play-<experience id>` (`.webp`, `-800.webp`)                                                                              | 1600x1000                                                   | home gallery and the page of each experience: somebody playing it                                    |
| `paint-world`, `paint-free`, `paint-living`, `paint-galaxy`, `paint-symmetry`, `paint-celebration` (`.mp4`, `.webp`, `-800.webp`) | 1280x720, 12 to 25 s, up to 2.5 MB | page of Paint Your World and the overview, made by `scripts/paint_world/film.mjs` |
| `paint-event`, `paint-tools`, `paint-pond`, `paint-sea`, `paint-rain` (`.webp`, `-800.webp`) | 1280x720 | page of Paint Your World: pictures from the software |
| `live` (`.webp`, `-800.webp`)                                                                                              | 1600x900                                                    | home: the live demonstration                                                                         |
| `step-camera`, `step-points`, `step-gesture` (`.webp`, `-800.webp`)                                                        | 1000x1250                                                   | technology page, the steps from camera to game                                                       |
| `technology.mp4`, `technology.webp`                                                                                        | 1920x960, 3 to 10 s                                         | technology page, first screen: player, points and game side by side, called an illustration there    |
| `share.jpg`, `share-<solution id>.jpg`                                                                                     | 1200x630, up to 300 KB                                      | link previews, without any name on them                                                              |
| `share/<page>-<en or ta>.jpg` | 1200x630, up to 300 KB | link previews with the page's name, one for each page and language, by `tools/media/share.mjs`; `<page>` is the English address with `--` for a slash, `home` for the front page |

Every `scene-*`, `config-*`, `business` and rendered part of `hero` is a **concept picture**; the
page says so beside it ("Concept picture, not a real installation"). People in them are rendered,
invented adults; children only from behind or far away. `website/media/README.md` lists for each
file what it is: `game` (recorded from the game), `render` or `mixed`.
