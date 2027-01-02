# What the website counts

First switch Google Analytics on: [GA4_GTM_SETUP.md](GA4_GTM_SETUP.md). Everything here happens only for
visitors who pressed "Allow".

## The events

The website can send these and no others (`website/src/analytics/events.ts`). Every event also carries the
plain address of the page, its title and where the visitor came from, without anything after a `?` or `#`.

| Event | When | Values | Key event |
| --- | --- | --- | --- |
| `page_view` | A page is shown, also when somebody goes on inside the website. Once each time | | |
| `download_click` | Somebody presses a button or link that leads to the app | `place`: `header`, `footer` or the page, such as `home` | |
| `file_download` | The app file itself is asked for. The same press also counts as `download_click` | `file_name`, `file_extension`, `place` | **yes** |
| `game_view` | The page of a game is shown | `game` | |
| `demo_start` | Somebody begins a demonstration in the browser | `demo` | |
| `demo_complete` | They reach its end: the dance or the 30 seconds are over, the plan or the room picture is saved or sent. The gesture demonstration has no end, so it never counts here | `demo` | |
| `generate_lead` | The server has kept a new enquiry. A failed one does not count, nor do details added later | `kind`, `solution` | **yes** |
| `demo_request` | The same enquiry, when it asks for a demonstration | `solution` | |
| `whatsapp_click` | Somebody presses a WhatsApp link | `place`: the page, or `after-enquiry` | **yes** |
| `calculator_use` | The first figure is changed in the revenue calculator. Once for each page | | |
| `language_change` | The same page is opened in the other language | `to`: `en` or `ta` | |
| `guide_read` | Somebody has scrolled through three quarters of a guide and had it open for 30 seconds | `guide` | |
| `sign_up` | **Off, never sent.** An account is opened on `/account/`, where nothing is counted, and accounts are not open yet. The server knows the number of accounts itself | | |

Not among them, and technically kept out: names, email addresses, phone numbers, messages, the figures in
the calculator, pictures, and how a demonstration went. A value that is not one of our own short words is
dropped before it is sent.

What cannot be counted here: an app that is fetched by typing `movenwow.com/app` on a TV, because the TV then
gets the file without opening a page. Updates inside the app are not counted either.

## Mark the key events

Key events are the ones that matter for the business. Google shows them in every report.

1. In Google Analytics: **Admin**, **Data display**, **Events**.
2. If `generate_lead` is in the list already, press the star beside it.
3. If it is not: press **Create event**, type the name exactly as above, turn on "Mark as key event" and save.
4. The same for `file_download` and `whatsapp_click`.

Do not mark `demo_request` as well: it is part of `generate_lead`, so one enquiry would count twice.
Google counts a key event from the day it was marked, not before. A report needs up to 24 hours.

## Make the values readable

Google keeps `place`, `game` and the others, but shows them in reports only after you have named them:

1. **Admin**, **Data display**, **Custom definitions**, **Custom dimensions**, **Create custom dimensions**.
2. Name `Place`, scope **Event**, event parameter `place`. Save.
3. The same for `game`, `demo`, `kind`, `solution`, `guide` and `to`.

Names cannot contain hyphens. The first figures come after 24 to 48 hours.

## Check it in DebugView

1. Open `tagassistant.google.com`, add `https://movenwow.com` and connect. The website
   opens in a window of its own.
2. In that window press **Allow** in the white bar. Before that there is nothing to see, and that is right.
3. In Google Analytics open **Admin**, **Data display**, **DebugView**.
4. Go through the website and look whether the events come:
   - open a game page: `page_view`, `game_view`;
   - change the language: `page_view`, `language_change`;
   - press the download button: `download_click`, then on the download page `file_download`;
   - change a figure in the calculator: `calculator_use`;
   - send a test enquiry with "Test" as the name: `generate_lead`. Delete it in the dashboard afterwards.
5. Click on one `page_view` and look at `page_location`. It must end with a `/`, without `?` or `#`.
6. Look for events that are not in the table. `first_visit`, `session_start` and `user_engagement` come from
   Google by themselves. If you see `click`, `scroll` or `form_start`, enhanced measurement is still on: see
   step 2 in the setup.

If nothing comes at all: a blocker in your browser, "Do Not Track", or the answer was "No thanks". Use a
private window, and **Visitor statistics** at the foot of the page to change the answer.

## Once a month

- **Reports**, **Acquisition**: where do people come from who send an enquiry or download the app?
- `download_click` beside `file_download`: many presses and few files mean that the download page loses people.
- `generate_lead` by `solution`: which industries ask? Compare with the enquiries in the dashboard, which are
  complete.
- `guide_read` by `guide`: which guides are read to the end, and which are only opened?

Small numbers jump. Under a hundred visits a month, read single enquiries and not percentages.

## Google's pages

- [Mark events as key events](https://support.google.com/analytics/answer/13128484?hl=en)
- [Custom dimensions](https://support.google.com/analytics/answer/14239696?hl=en)
- [DebugView](https://support.google.com/analytics/answer/7201382?hl=en)
- [Recommended events](https://support.google.com/analytics/answer/9267735)
- [Personal data that must not be sent](https://support.google.com/analytics/answer/6366371)
