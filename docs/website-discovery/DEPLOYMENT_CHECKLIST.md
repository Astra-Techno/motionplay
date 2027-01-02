# Going online

**Merging into `main` is going online:** the upload starts by itself (`deploy-website.yml`).

## Before the merge

1. [ ] The owner has looked at the new pages and said yes to the merge.
2. [ ] All checks of the pull request are green.
3. [ ] If the merge comes later than the last text change: nothing to do, dates stay true. After a text change: `npm run build`, `node tools/seo/dates.mjs`, `npm run build` in `website/`.
4. [ ] Somebody has downloaded a copy of the public folder and the database in the hosting panel.

No table is added by this work, and no setting has to be filled in.

## Right after

5. [ ] The run "Deploy website" is green.
6. [ ] Open on a phone: the front page, `/ta/`, `/guides/`, `/download/`. On the TV: `movenwow.com/app` still gives the app.
7. [ ] GitHub, Actions, "Website discovery", Run workflow: reads the live site. Compare with [BASELINE_AUDIT](BASELINE_AUDIT.md). `https://www.movenwow.com/` must lead to `https://movenwow.com/`.
8. [ ] One page each in Google's Rich Results test and validator.schema.org: front page, a game, a guide. Share one page in WhatsApp.
9. [ ] Dashboard, Search: the overview names no problem with writing files. Send one enquiry of your own and see it arrive.

## The same week

10. [ ] [Search Console](SEARCH_CONSOLE_SETUP.md), then [Bing](BING_WEBMASTER_SETUP.md).
11. [ ] [Analytics](GA4_GTM_SETUP.md), only after a lawyer has read the new part of the privacy page.

## Way back

- **The website is broken or shows error 500:** the rules file is the first suspect. In the hosting's file manager put the earlier `.htaccess` back (copy from step 4). Then revert the merge on GitHub: the upload puts the earlier site back.
- **Only a title is wrong:** dashboard, Search, History, "Go back to this".
- **Statistics shall stop:** dashboard, Search, Search engines: empty the ID, publish.
