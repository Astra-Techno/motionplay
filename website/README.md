# The website

A business website for the motion gaming platform: solutions, business opportunities, technology, live
demonstrations, and an enquiry form with a dashboard behind it. English and Tamil. Not online yet.

| Read this                                                                                                                                  | For                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| [`BUSINESS_REQUIREMENTS.md`](BUSINESS_REQUIREMENTS.md)                                                                                     | what the site is for, and what it may say |
| [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md)                                                                                                     | colours, type, layout, parts              |
| [`CONTRACTS.md`](CONTRACTS.md)                                                                                                             | what pages, server and pictures agree on  |
| [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md)                                                                                               | putting it online, updating, going back   |
| [`server/README.md`](server/README.md)                                                                                                     | the server and the dashboard in detail    |
| [`media/README.md`](media/README.md)                                                                                                       | what each film and picture is             |
| [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md), [`TEST_REPORT.md`](TEST_REPORT.md), [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) | where it stands                           |

## Working on it

Once in the root of the repository: `npm ci`. Then in `website/`:

```
npm run dev          http://localhost:5190, hands /api and /admin on to the PHP server (server/README.md, 8)
npm run build        type check, then plain files into dist/
npm run preview      shows dist/ at http://localhost:4190
npm test             browser tests of dist/ (Chromium)
node tools/build.mjs private    one page for the owner to look at, into dist-private/
node tools/screens.mjs <folder> 1440,390 /,/ta/   pictures of pages at the sizes that are checked
node tools/speed.mjs /,/ta/                       how much a first visit loads
```

## Where things are

| Change                                                              | File                                                                                |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Name, logo, colours, contacts, social pages, currency, app download | `site.config.ts`, or Settings in the dashboard                                      |
| Texts of the pages                                                  | `src/content/`, both languages in one file                                          |
| Menu, footer, form words                                            | `src/words/ui.ts`                                                                   |
| Titles and descriptions for search engines                          | `src/content/meta/`                                                                 |
| The customer's account: requests, words, parts                      | `src/account/`; what the server answers: `docs/account-growth-platform`             |
| Texts of the live demonstrations                                    | `src/demos/words/`                                                                  |
| Another language                                                    | a line in `src/i18n.ts`; the type check then lists every text that is missing       |
| Another page                                                        | a view in `src/pages/`, a line in `src/router.ts`, its title in `src/content/meta/` |
| Example figures of the calculator                                   | `src/lib/calculator.ts`, or Settings in the dashboard                               |

The live demonstrations use the games' own tracker and stages from `packages/` and `apps/web`, read only.
