# Test report

December 28, 2026, branch `feature/premium-business-website`. All on a computer (Linux, Chromium). **No phone,
tablet, TV or real hosting was used.**

| What                                                                                                                                                                                                                                                                  | How                                                                                         | Result                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Lint                                                                                                                                                                                                                                                                  | `npm run lint`                                                                              | 0 errors, 7 older warnings outside the website                                        |
| Types                                                                                                                                                                                                                                                                 | `npm run typecheck`, `vue-tsc` in `website/`                                                | clean                                                                                 |
| Unit tests of the whole repository                                                                                                                                                                                                                                    | `npm test`                                                                                  | 1,491 passed, 82 of them for the website                                              |
| Every page (76) at 360, 390, 768, 1024, 1440 and 1920 px: nothing wider than the screen, one main heading, no error, no broken link inside the site, demos load nothing before the press                                                                              | `tests/pages.spec.ts`                                                                       | passed                                                                                |
| Menus (also with the keyboard and a turned tablet), language, back button, enquiry with faults, lost answers, reload and storage switched off, calculator into the enquiry, a part that does not load, reduced motion                                                 | `tests/site.spec.ts`                                                                        | passed                                                                                |
| Live demonstrations without a camera: gestures, class activity to the end, room picture, planner, results link                                                                                                                                                        | `tests/demos.spec.ts`                                                                       | 5 passed                                                                              |
| Pages and server together behind Apache with the `.htaccess` that is shipped: setup, a Tamil enquiry into the dashboard, name, colour, WhatsApp number and package texts from the dashboard on the pages, weekly challenge, private parts shut, other origins refused | `tests/server.spec.ts`                                                                      | 4 passed                                                                              |
| Server: visitors, team, attackers, mails, limits, updating and stepping back                                                                                                                                                                                          | `server/tests/run.php`, PHP 8.3, MariaDB 10.11 (an earlier run of 332 also on MySQL 8.0.46) | 340 checks passed                                                                     |
| Body tracking and gestures with the camera                                                                                                                                                                                                                            | simulated camera with a drawn player, also under the shipped content policy                 | the character follows; gesture screen reaches its menu                                |
| Weekly challenge by tapping, until the server has counted it                                                                                                                                                                                                          | by hand                                                                                     | 47 points entered and listed                                                          |
| Contrast (4.5 to 1, large type 3 to 1), order of headings, labels, names of buttons, double ids on all 76 pages                                                                                                                                                       | own script in the browser                                                                   | nothing open; only switched-off buttons are paler                                     |
| A build with another name, domain and colour                                                                                                                                                                                                                          | `tools/build.mjs --settings`                                                                | the old name is on no page; titles, canonical addresses and site map have the new one |
| Every kind of page looked at in pictures of all six sizes                                                                                                                                                                                                             | `tools/screens.mjs`                                                                         | faults found were fixed                                                               |

Two reviews by agents that had not written the site went through all texts and the code; what they found is fixed
or listed in [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md).

Pictures of 21 pages at the six sizes: [`docs/screens`](docs/screens).

## Loading

First visit on a phone-sized screen with a slow line (1.6 Mbit/s, 150 ms) and a processor slowed four times,
`tools/speed.mjs`. Not a Lighthouse score.

| Page          | Largest part visible | Moves while loading | Loaded before scrolling |
| ------------- | -------------------- | ------------------- | ----------------------- |
| Home          | 0.8 s                | 0.000               | 273 KB, then the film   |
| Play areas    | 1.7 s                | 0.000               | 321 KB                  |
| Calculator    | 1.2 s                | 0.000               | 221 KB                  |
| Technology    | 1.0 s                | 0.000               | 363 KB                  |
| Experiences   | 2.8 s                | 0.000               | 428 KB, then the film   |
| Hardware      | 1.1 s                | 0.000               | 237 KB                  |
| Home in Tamil | 0.9 s                | 0.062               | 273 KB, then the film   |

## Found and fixed while testing

- After a lost answer an enquiry could be stored twice after a reload, or a correction was dropped. Now it keeps
  its key, and the server takes the correction and notes what stood there before.
- A reload could make a person look like a robot (too fast) and put the enquiry into Spam.
- A tablet turned with the small menu open could not close it any more.
- Settings given to the build were on the finished page, but not in its script.
- Long Tamil words made the home page 16 to 35 pixels wider than a phone.
- Headings that a jump had passed stayed invisible when somebody scrolled back.
- The WhatsApp link on the contact page did not show unless an e-mail or phone number was set too.
- Package texts from the dashboard reached one of two pages only.
- The privacy page named other periods than the server keeps.
- Pages moved by up to a quarter of the screen when their styles and fonts arrived late.
