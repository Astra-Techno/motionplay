# Status of every requirement

As of 2 January 2027, before the merge. Numbers are the parts of the owner's plan. Parts 1 to 3, 42 and 47 describe aim, rules and order of the work and are kept in the whole. "Pending" under Online means: cannot be seen before the merge. Paths are under `website/` unless they name a document here.

**Code readiness is not visibility.** Nothing in this table says that Google or an AI shows the website.

| Part | Requirement | Status | Where | What shows it | Online | Still needs |
| --- | --- | --- | --- | --- | --- | --- |
| 4 | Audit before the work, code and live site apart | Implemented and verified | BASELINE_AUDIT.md, tools/seo/live.mjs | GitHub run 53237796332, 78 addresses read | done online |  |
| 5 | Keyword research, groups, mapping | Partially implemented | kept in the owner's project folder | Groups and mapping done from public result pages. No volume or difficulty: no such tool was available, all targets are marked as guesses |  | Search Console, Keyword Planner of the owner |
| 6 | One brand entity | Implemented and verified | src/seo/schema.ts, site.config.ts, BRAND_ENTITY.md | check.mjs, search for the old name and the company form in the pages: none | pending |  |
| 7 | Brand colours, contrast, logo unchanged | Implemented and verified | src/style.css, DESIGN_SYSTEM.md | contrast.mjs: 118 pages, nothing under AA |  |  |
| 8 | Home page | Implemented and verified | src/pages/HomePage.vue, src/content/home.ts | site.spec, two rounds of pictures | pending |  |
| 9 | Game pages from one source | Implemented and verified | src/catalogue.ts, src/content/game-facts.ts | websiteCatalogue.test, pages.spec. Age advice only for Brain Jump, because no other game has any | pending |  |
| 10 | Six industry pages | Implemented and verified | src/content/solutions/ | pages.spec, business.spec | pending |  |
| 11 | Knowledge centre | Implemented and verified | src/guides.ts, src/content/guides/ | 12 guides in two languages; two proposed addresses joined with others, see IMPLEMENTATION_PLAN.md | pending | a Tamil reader |
| 12 | Direct answers to 16 questions | Implemented and verified | src/content/faq/entries.ts | each compared with the app's code; websiteFaq.test | pending |  |
| 13 | Central question system | Implemented and verified | src/content/faq/, src/pages/FaqPage.vue | 44 questions, discovery.spec without script | pending |  |
| 14 | Understandable for AI search | Implemented, production verification pending | GEO_STRATEGY.md | discovery.spec. Whether an AI quotes it is not in our hands | pending | time |
| 15 | llms.txt | Implemented, production verification pending | src/seo/llms.ts | made at each build; the longer file left out with reason | pending |  |
| 16 | Structured data | Implemented, production verification pending | src/seo/schema.ts, src/head.ts | check.mjs on all pages. Google's and Schema.org's validators need the page online | pending | step 8 of the checklist |
| 17 | SoftwareApplication | Implemented, production verification pending | src/seo/schema.ts, src/seo/version.ts | site.spec: version comes from the server | pending |  |
| 18 | VideoGame | Implemented and verified | src/seo/schema.ts | eight games, none for the mode | pending |  |
| 19 | Video | Partially implemented | contracts/films.json | VideoObject with length and date, words beside each film, pause. Films have no sound, so no captions. No video sitemap | pending | films of real players |
| 20 | Metadata | Implemented and verified | src/content/meta/, src/head.ts | check.mjs, discovery.spec after moving between pages | pending |  |
| 21 | Canonical addresses and redirects | Implemented, production verification pending | server/public/.htaccess, lost.php | tools/seo/rules.mjs on a real Apache, GitHub | pending | the hosting's own server |
| 22 | Site map | Implemented and verified | tools/seo/files.mjs, src/seo/indexing.ts | check.mjs: in and out, both languages, true dates | pending | submitting it: owner |
| 23 | Robots policy | Implemented and verified | tools/seo/files.mjs, CRAWLER_POLICY.md | check.mjs, seo.php | pending |  |
| 24 | Languages | Partially implemented | src/i18n.ts, MULTILINGUAL_SEO.md | check.mjs. Nobody who reads Tamil has checked the texts | pending | a Tamil reader |
| 25 | Places | Partially implemented | CONTENT_STRATEGY.md | Only true places are named. No profile steps for a studio that does not exist |  | a place or service area that customers can visit |
| 26 | Comparison | Implemented and verified | src/content/guides/kinect-and-nex-playground-alternatives.ts | makers' own pages, read 2 January 2027, linked. Some points say "not found" | pending | reading prices again every half year |
| 27 | Internal links, crumbs | Implemented and verified | src/crumbs.ts, content/ | check.mjs: no broken link, no page without a link | pending |  |
| 28 | Search Console | Blocked | SEARCH_CONSOLE_SETUP.md, dashboard field | code field and steps ready; nothing verified or submitted | not done | the owner's Google account |
| 29 | Bing and IndexNow | Blocked | BING_WEBMASTER_SETUP.md, server/app/Seo/ | IndexNow built and off, sending tested with a played service; nothing submitted | not done | the owner's Bing account |
| 30 | Analytics, Tag Manager, consent, events | Implemented, production verification pending | src/analytics/, GA4_GTM_SETUP.md, CONVERSION_TRACKING.md | analytics.spec with a played Google. 11 of 12 events; registration is off while accounts are closed | not done | the owner's ID, a lawyer |
| 31 | Share pictures | Implemented, production verification pending | tools/media/share.mjs | 110 pictures, 1200 x 630, looked at. Not seen inside WhatsApp, Facebook, LinkedIn, X | pending | step 8 of the checklist |
| 32 | Speed | Implemented, production verification pending | PERFORMANCE_REPORT.md | laboratory: largest part 1.1 to 2.3 s, shift 0. INP not measured | pending | real visitors |
| 33 | Access | Partially implemented | ACCESSIBILITY_REPORT.md | programs find no fault; no person with a screen reader has tried it |  | a tester |
| 34 | Administration | Partially implemented | server/app/Seo/, server/app/Desk/Search.php, SEO_ADMIN.md | 183 tests without, one part with a database. Texts of guides and questions are listed, not edited there | pending | the hosting's file rights |
| 35 | Trust | Partially implemented | about, guides, camera page | limits, sources, dates and what is kept are said. No customers, cases or device list are claimed, because there are none yet |  | real cases, device tests |
| 36 | Free today, business apart | Implemented and verified | catalogue, faq, schema Offer | read in the app's access rules; nowhere "for ever" | pending |  |
| 37 | Ways to download and to ask | Implemented and verified | home, download, solutions | site.spec, business.spec, enquiry.spec; the QR code on the download page is a real one now | pending |  |
| 38 | Security and privacy | Implemented, production verification pending | .htaccess, content/legal/ | rules.mjs for headers, analytics.spec, seo.php for markup in fields. No new dependency | pending | a lawyer |
| 39 | Automatic tests | Implemented and verified | tools/seo/, tests/, website-discovery.yml | see SEO_TEST_REPORT.md |  |  |
| 40 | Nothing else broken | Implemented, production verification pending | tests/, server/tests/ | browser tests all pass; server with databases on GitHub. Google sign-in and mail codes: accounts are closed, tested with played services | pending | a try on a phone and a TV |
| 41 | Pictures before and after | Implemented and verified | owner's project folder | 1440, 820, 390 px, English and Tamil, two rounds |  |  |
| 43 | Documents | Partially implemented | this folder | all written; three are kept outside the public repository until the owner decides |  | the owner's word |
| 44 | Measuring after the launch | Blocked | owner's project folder, 90 day plan | plan and tables ready, no figures | not done | being online, Google and Bing accounts |
| 45 | Check of every requirement | Implemented and verified | this table |  |  |  |
| 46 | Pull request | Implemented and verified | GitHub | not merged |  | the owner's yes |

**Together:** 21 implemented and verified, 10 implemented, production verification pending, 8 partially implemented, 3 blocked.
