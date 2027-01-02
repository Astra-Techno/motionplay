# Baseline audit, 2 January 2027

Before any change. Code: `main` at 55dd8e3. Live site: read by a GitHub machine at 8:17 AM India time
(`website/tools/seo/live.mjs`, workflow "Website discovery", run 53237796332). Nothing was sent to the site.

## The website online

| Looked at | Found |
| --- | --- |
| Addresses in the site map | 78, all answer 200, each names itself as canonical, none is closed to search |
| First byte | 247 ms in the middle, 744 ms at most, from a GitHub machine and not from India |
| Compression, security headers, CSP | present |
| Search and AI robots | all that were tried get 200 |
| Missing pages | real 404 |
| `.env`, `.git`, `find.php` | 403. `/admin/` says noindex |
| **Fault** `https://www.movenwow.com/` | answers 200: a second copy of the whole website. `http://www` needs two steps |
| **Fault** `/index.html`, `/technology/index.html`, `//technology/` | answer 200: more copies |
| **Fault** `/favicon.ico` | missing |
| `/en/` | 404 |
| Search Console, Bing, Analytics, Tag Manager | nothing set up in the site. Whether the owner has accounts is not known |

## The code

- 82 pages and the 404 page, finished HTML, English and Tamil. One H1 each, pictures with alternative text, canonical, hreflang, Open
  Graph, Organization and BreadcrumbList were there.
- Private or not for search: `/account/`, `/admin/`, `/api/`, `/v1/`, `/demos/party-page/` (one guest's results).
- **Games:** two released games, Motion Warriors and Ring Rivals, had no page and were named nowhere. Paint Your World was called "not yet
  released" although it is in the app. Pages said "six experiences" beside eight games.
- **Home page:** neither "motion" nor "games" in the title; written for businesses, with the download far down.
- **Metadata:** no robots line, no x-default in the site map, no date of change, one share picture for nearly all pages.
- **Structured data:** organization and breadcrumbs only. Nothing on the app, the games, the films, the services.
- **Content:** no guides, questions spread over pages with some answered twice.
- **Legal:** the camera page left out what Paint Your World and Wall Volley keep, and did not say that party photos are on from the start.
- **Contrast:** 71 places under WCAG 2.2 AA (`website/tools/seo/contrast.mjs`), most of them small grey or light blue words.
- **Speed** on a slowed-down phone, in the laboratory: see [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md).
- The new checker found 395 faults against the rules that are now in force.
