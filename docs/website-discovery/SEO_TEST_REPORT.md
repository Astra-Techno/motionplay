# Tests

| Test | What it asks | Where it runs | Result on 2 January 2027 |
| --- | --- | --- | --- |
| `tools/seo/check.mjs` | every finished page: title, description, unique, canonical, robots, hreflang both ways, language, one H1, heading order, alternative text, share picture exists, links lead somewhere, structured data, site map in and out, mostly Tamil under `/ta/` | computer, GitHub | 118 pages and 404, nothing wrong |
| `tests/discovery.spec.ts` | words without script; head and data follow when a visitor moves on; 404 is not for search | browser | 3 of 3 |
| `tests/pages.spec.ts` | every page in several sizes | browser | all |
| `tests/analytics.spec.ts` | nothing without an ID, nothing before yes, nothing after no, no private page, no personal data | browser, Google played | all |
| All browser tests of the website together | also calculators, enquiry, WhatsApp, demonstrations, account pages, device page | browser | 239 passed, 6 left out because they need a server with a database |
| `server/tests/seo.php`, `seo-ids.php` | publishing, going back, redirects, codes, markup in fields, a disk that refuses | PHP without database | 183 and 39 right |
| `server/tests/run.php`, part `9-v-search` | rights, form token, history with a real database | GitHub, MySQL 5.7 and 8.0, MariaDB 10.3 | see the checks of the pull request |
| `tools/seo/rules.mjs` | a real Apache with PHP: one address for each page, no circles, `/app` for Android and others, 404, closed files, security headers | GitHub | see the checks of the pull request |
| Unit tests `tests/unit/website*` | catalogue, questions, calculator, statistics, QR code | computer, GitHub | all |
| `tools/seo/live.mjs` | the website as it stands online | GitHub, by hand | before the change only, see [BASELINE_AUDIT](BASELINE_AUDIT.md) |

No test uses a paid service, sends an enquiry to the real website or talks to Google.

**Not tested:** previews inside WhatsApp, Facebook, LinkedIn and X (they read only pages that are online), Google's and Schema.org's own validators (same reason), LiteSpeed, a real phone or TV.
