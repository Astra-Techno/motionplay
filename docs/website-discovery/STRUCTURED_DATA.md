# Structured data

One JSON-LD graph for each page (`website/src/seo/schema.ts`, put together in `website/src/head.ts`). Things keep the same `@id` everywhere, so that
pages speak of one organization, one app, one game.

| Type | Where | Comes from |
| --- | --- | --- |
| Organization, WebSite | every page | settings, brand text |
| WebPage, AboutPage, ContactPage, CollectionPage | every page | title, description, dates |
| BreadcrumbList | every page below the front page | `crumbs.ts` |
| SoftwareApplication with Offer 0 | front page, download | the app's contract. Version and size only after the page has asked the server for the newest build |
| VideoGame | eight game pages | `catalogue.ts`. Dance Twin Studio is a mode and has none |
| VideoObject | pages with a film | `contracts/films.json`: real length, first publication |
| Service | industry pages | title, description |
| ItemList | games, guides | catalogue, list of guides |
| Article | guides | publication and review date, the brand as author |
| FAQPage | only `/faq/` | the visible answers |

**Left out on purpose:** ratings, reviews, counts, awards, LocalBusiness and addresses (there is no place open to visitors), a company form, a price
for commercial use. BlogPosting: there is no blog.

**Expect no stars or fold-out questions in Google.** Google shows software results only with real ratings, and ended the FAQ display in May 2026. The data
helps machines to understand the page; it is no ranking promise.

`tools/seo/check.mjs` reads every graph: it parses, ids lead somewhere, names and descriptions are those of the page, pictures exist. The
validators of Schema.org and Google need the page online: step 8 of [DEPLOYMENT_CHECKLIST](DEPLOYMENT_CHECKLIST.md).
`<` is written as `\u003c`, so no text can end the block.
