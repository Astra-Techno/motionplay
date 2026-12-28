# The website

Plain files for any web server (also simple shared hosting), made with Vue and Vite from this
repository's own packages. It shows the real games: their covers, films, Dance Twin and Brain Jump
are used as they are. Nothing in `apps/`, `packages/` or `android/` is changed by it, and nothing
here gets into the Android app.

```
npm ci && npm run setup:assets     once, from the repository's root
cd website
npm run dev                        while working: http://localhost:5190
npm run build                      the website, in website/dist
node tools/build.mjs private       one page to look at before anything is public, in website/dist-private
```

Checks: `npm run typecheck` here, and `npm run lint` and `npm test` in the root (`tests/unit/website.test.ts`).

## Not settled yet: `site.config.ts`

Name, web address, WhatsApp number, e-mail, the app's download, the top 10's server and clips of
real players are in that one file. Change it and build again.

- **Name:** it is also written inside the films (boards in the stadium and the hall). After the
  games themselves carry the new name, film them again: `node website/tools/capture.mjs skybound
  cricket wall-volley dance-twin brain-jump`, with the games running at `http://localhost:5180`.
- **WhatsApp number:** without one the booking works in test mode, and says so on the page.
- **Clips of real players:** put `name.mp4` and `name.jpg` into `public/clips/` and list them. Only
  people who agreed to be shown on the website, and for a child a parent. MP4 (H.264), without
  sound, up to about 3 MB each.

## What needs a server

| Part | Without a server | With one |
| --- | --- | --- |
| Top 10 of the week | each visitor sees their own scores, and the page says so | one list for everybody: `server/README.md` |
| Everything else | works | the same |

Booking opens WhatsApp with the message written; there is no enquiry form, admin page or stored
enquiry. Party pages and class games travel inside their link, after the `#`: browsers do not send
that part to servers, and nobody can list or search such pages. Whoever has the link can read it.

## Putting it online

1. Set `address` in `site.config.ts` and build.
2. Copy what is in `website/dist` into the public folder of the hosting. Every page is a folder with
   its own `index.html`, so no rewrite rules are needed. Use `404.html` as the page for errors.
3. It needs https: browsers give no camera to a page without it.

## The camera

It starts only on a press. The tracker (about 20 MB, `tools/tracking.mjs`) is loaded only then, from
the website itself, and reads the picture on the visitor's device. When a camera is not there, not
allowed or does not start, the page shows the film, or lets them tap or swipe.
