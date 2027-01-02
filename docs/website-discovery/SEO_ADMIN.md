# Search: the dashboard's area for search engines

Dashboard, menu line **Search**. Only owners see it (the right `settings`); who has set up a second step needs it here as well.

## What is where

| Tab | What you do there |
| --- | --- |
| Overview | See what is saved and not online yet, and **publish** it. See the site map, the services that are set, and what the check of all pages found |
| Pages | For each page, English and Tamil side by side: title, description, picture for link cards, and whether it may be found. With the length while you type, and an example of a search result and a link card |
| Guides and questions | Which guides there are and when each was last read through (marked after 180 days), all questions with answers, and in which file the words are |
| Redirects | An old or misprinted address leads to a page |
| Search engines | Codes of Google Search Console and Bing, IDs of Google Analytics and the Tag Manager, whether robots may read the site to train AI models, IndexNow |
| History | The last 30 times something was published, by whom and what; "Go back to this" |

## Saved and published

1. **Save** keeps a change in the dashboard. The website does not change. Every tab says how many changes wait.
2. **Publish** (Overview) puts all of them online at once, for visitors and search engines. All or nothing: if the hosting
   refuses one file, every file stays as it was and the dashboard says why.
3. **Throw these changes away** takes back what is saved and not published.

Search engines need days or weeks until they show a new title, and they sometimes write one of their own.

**Going back:** History, "Go back to this". It publishes the earlier version at once, as a new version, so you can also go back
from going back. If something is saved and not online, it asks first, because that would be lost. Pages that are no longer on the
website are left out.

**After an update of the website** its pages are as they were built. The update publishes your words again by itself at its end.
If that did not work, GitHub shows a warning and the Overview says "The website was renewed by an upload": press **Publish again**.
Between the upload and that moment (about a minute) the built words are online.

## Rules for the fields

- **Title:** 15 to 65 letters, 25 to 60 is good. **Description:** 50 to 165, 70 to 158 is good. Between good and possible there is
  a hint and no refusal. A Tamil letter with its sign counts as one.
- Plain words only: no markup, no `{brand}`, no web address. No other page of the same language may have the same. What you
  write stands exactly so, without "| MoveNWow" behind it: write the name yourself if you want it.
- Empty means: the website's own words.
- **Pictures** are those the website was built with, in the page's language or without words.
- **May be found, off:** the page stays on the website and in its menus. It says `noindex`, leaves the site map, and the other
  language stops naming it. The front page cannot be taken out. Pages that are only for one visitor or one device
  (`/account/`, `/app/`, a party's results) are kept out by the code and cannot be opened here.
- **Redirects** start only where nothing lies, never at a page, the app, `/api`, `/admin` and the like, and lead only to a page of
  this website. Chains and circles are refused. 301 is for good (browsers remember it), 302 for a while.
- **Codes:** you may paste the whole line that Google or Bing shows. Publish first, then press "Verify" there.
- **Robots that train AI models:** a request in `robots.txt`. Search engines and AI answers that fetch a page because somebody
  asked are not touched ([CRAWLER_POLICY.md](CRAWLER_POLICY.md)).
- **IndexNow** is off at first. On: the server makes a key and shows it at `/<key>.txt`. Then a button tells Bing, Yandex, Naver and
  Seznam which pages changed since the last time, at most once an hour. Nothing is ever sent without pressing it. Google does not
  take part.

## What changes only in the code

The words on the pages, headings, guides, questions and answers, prices, menus, structured data apart from the title, description
and picture, new pages, addresses, the review date of a guide (`website/src/guides.ts`), new pictures for link cards
(`website/tools/media/share.mjs`), and which robots count as "training" (`website/tools/seo/files.mjs`). A new title for all time
belongs into `website/src/content/meta/`: the dashboard is for trying and for quick changes, and always wins over the code.

## How it works

- The build writes `seo-pages.json`: every page with its title, description, picture, words, headings, links and a mark (SHA-256) of its
  file (`website/tools/seo/pages.mjs`). `server/bin/package.mjs` puts it into the private folder. It is the dashboard's list of pages.
- Draft, published values, the last 30 versions and what IndexNow was told are four rows in the table `settings` (`search-...`),
  so there is no step for the database. Changes, publishing and going back stand in the activity log.
- `Site\Seo\Publisher` writes the finished files: pages, `robots.txt` and `sitemap.xml` that are in the list, nothing else, and
  never through a link out of the public folder. It always starts from the build's own file, kept by its mark in
  `site-private/seo/originals`. New files are written beside the old ones, read again, checked and then renamed. A journal
  brings everything back if the program is cut off. The result is letter for letter what a build with the same words gives.
- `site-private/seo/live.json` holds what is published for the redirects and the browser. `GET /api/settings` hands the changed
  pages on as `seo.pages`, so that the title is also right on the way from one page to the next.
- An unknown address goes to `public/lost.php` (`.htaccess`): no database, a look into `live.json`, otherwise `404.html` with status
  404, also while the server is not set up.

Tests: `php website/server/tests/seo.php` (no database), the same with `website/dist` behind it after a build, and
`server/tests/parts/9-v-search.php` with a database.

## Uploads and the changed files

Looked at on 2 January 2027: the upload (`deploy-website.yml`) keeps no list of its own. `lftp mirror --transfer-all` sends every page
each time and only skips files in `assets/` with the same name and size. A page that the dashboard changed is therefore simply
replaced by the new one, and the end of the upload publishes again. Two things had to change: the comparison of the live front page
with the uploaded one now comes **before** that step, and the step reports how publishing went. Any other way to upload (by
hand, a hosting's own tool) works as well, with "Publish again" in the dashboard afterwards.

## Limits

- The hosting has to let PHP write the website's files. Most shared hostings run PHP as the owner of the files. If not, the Overview
  says so; you can save, and nothing is published.
- A cache in front of the website (Cloudflare, LiteSpeed Cache) may show the old page for a while. Pages are sent with
  `no-cache`, so by default they are asked for again.
- Files changed by hand on the hosting are replaced by the next publishing, if it concerns them.
- nginx: `.htaccess` does nothing there. The line for `lost.php` is in `website/server/README.md`; not tried.
- The check reads the website's own files. Whether Google has taken a page in stands only in the Search Console.
