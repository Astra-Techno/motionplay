# Technical base

| What | Where | How it works |
| --- | --- | --- |
| What may be found | `website/src/seo/indexing.ts` | One list. Metadata, robots line, site map and checks all read it. Closed: `/account/`, `/app/`, `/app/tv-test/`, `/demos/party-page/`, the 404 page |
| Titles, descriptions | `website/src/content/meta/` | Both languages for each page. The dashboard may override them ([SEO_ADMIN](SEO_ADMIN.md)) |
| Head of a page | `website/src/head.ts` | The same function writes the finished page and changes the head when a visitor moves on |
| Site map | `website/tools/seo/files.mjs` | Only pages that may be found, both languages and x-default. `lastmod` only from `website/contracts/pages.json` |
| Dates | `website/tools/seo/dates.mjs` | Writes today's date for pages whose words changed, and only for them. Run it as the last step before a merge |
| One address | `website/server/public/.htaccess` | http, www, `index.html` and double slashes lead in one 301 to `https://movenwow.com/...`. The name is written in the file, never taken from the request |
| Old and guessed addresses | same | `/en/...` to the English page, `/games/...` to `/experiences/...`. More in the dashboard under Redirects |
| Missing pages | `website/server/public/lost.php` | Looks for a redirect, else the 404 page with status 404 |
| Crumbs | `website/src/crumbs.ts` | The visible line above the foot and the structured data come from it |
| Share pictures | `website/tools/media/share.mjs` | 1200 x 630, 31 to 119 KB, one for each page and language |
| A list for the dashboard | `dist/seo-pages.json` | Goes into the private folder, closed to visitors |

`X-Forwarded-Proto` is read only to avoid a circle behind a proxy: a false one keeps a visitor on http at most, and cannot lead them elsewhere.

A new page needs: a route and an address in `router.ts`, a name in `crumbs.ts`, title and description in both languages. `npm run build` and
`node tools/seo/check.mjs` say what is missing. A new guide needs three places: `src/guides.ts`, `src/content/guides/`.
